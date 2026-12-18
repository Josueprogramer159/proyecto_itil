const {createHash,randomUUID} = require('node:crypto')
const {applyScheduleChange}=require('./domain.cjs')
const {initialSchedule,stampSchedule,activities,validate,ensure,today,targets,empty,maxBackup} = require('./domain.cjs')

function fingerprint(file) {
  const data=Buffer.from(file.data,'base64')
  ensure(data.length && data.length<=5242880 && data.toString('base64')===file.data &&
    createHash('sha256').update(data).digest('hex')===file.sum,'Evidencia dañada.')
  const ext=file.name.split('.').pop().toLowerCase()
  const prefix={png:'89504e470d0a1a0a',jpg:'ffd8ff',jpeg:'ffd8ff',pdf:'255044462d'}[ext]
  ensure(prefix ? data.subarray(0,prefix.length/2).toString('hex')===prefix : !data.includes(0),'Formato de archivo inválido.')
}

// Solo se aplican al expediente guardado los campos de la operación autorizada.
function save(policy,document,user,{id,version,op,index,value,execution}) {
  const edit=['Administrador','Auditor'].includes(user.role)
  const permitted=op==='verify' ? ['Administrador','Revisor'].includes(user.role)
    : op==='import' ? user.role==='Administrador' : edit
  ensure(permitted,'No tienes permiso para esta operación.')
  const fresh=['create','import'].includes(op)
  ensure(fresh||document,'Expediente inexistente.')
  let d=fresh ? empty(value) : structuredClone(document)
  if(!fresh){
    ensure(!d.closed,'Expediente cerrado.')
    ensure(d.log.length===version,'Hay cambios de otra sesión. Actualiza los expedientes.')
  }
  if(!fresh&&!d.schedule)d.schedule=initialSchedule(d)
  const previous=!fresh?new Map(activities(d).map(t=>[t.id,t.pct])):null
  const actor=user.name+' (@'+user.login+')'
  let action, file, eventIndex=null
  const position=Number.isSafeInteger(index)&&index>=0
  switch(op){
    case 'activity':case 'request':case 'decision':
      action=applyScheduleChange(policy,d,user,op,index,value)
      break
    case 'create':
      d.schedule=initialSchedule(d,user.login,execution?.start,execution?.end)
      action='Apertura de auditoría';break
    case 'import':
      validate(value)
      ensure(!value.sim&&!value.demo,'Las copias de práctica solo se abren en Simulación.')
      d=value
      d.id=randomUUID()
      d.history=[...(d.history||[]),...d.log]
      d.log=[]
      d.files.forEach(fingerprint)
      action='Copia importada · antecedentes sin autenticar'
      break
    case 'plan':
      ensure(value.mode===d.plan.mode,'El modo está fijado.')
      d.plan=value
      action='Plan actualizado'
      break
    case 'test':
      ensure(position&&index<targets.length)
      d.tests[index]=value
      action=targets[index]+' · '+value.state
      break
    case 'report': d.report=value;action='Análisis final actualizado';break
    case 'finding':
      if(d.finds[index])ensure(value.due===d.finds[index].due,'Cambia el plazo desde Cronograma mediante una solicitud.')
      ensure(position&&index<=d.finds.length&&d.finds[index]?.state!=='Verificado')
      ensure(['Abierto','En proceso'].includes(value.state)&&
        (value.due>=today()||value.due===d.finds[index]?.due),'Estado o plazo inválido.')
      action='Hallazgo H'+(index+1)+(d.finds[index]?' actualizado':' creado')+' · '+value.state
      const {assignee,...finding}=value
      d.finds[index]=finding
      if(assignee!==undefined){
        const id='H'+(index+1)
        const current=d.schedule.items[id]
        applyScheduleChange(policy,d,user,'activity',id,{owner:assignee,supervisor:current?.supervisor||'',notes:current?.notes||'',after:''})
        action+=' · '+(assignee?'@'+assignee:'Sin asignar')
      }
      eventIndex=index
      break
    case 'file':
      ensure(value.correction===undefined)
      file=value
      action='Evidencia'
      break
    case 'verify': {
      const h=d.finds[index]
      ensure(position&&h&&h.state!=='Verificado','Hallazgo inválido.')
      const author=policy.participated(user.login,index)
      ensure(!author,'Debe verificar otra persona. Participaste en el registro del hallazgo.')
      file={...value,source:user.name,date:today(),target:h.target,correction:index}
      eventIndex=index
      h.state='Verificado'
      action='Corrección H'+(index+1)+' verificada'
      break
    }
    case 'close': d.closed=true;action='Cierre del expediente';break
    default: throw Error('Operación desconocida.')
  }
  if(file){
    d.files.push(file)
    action+=' · E'+d.files.length+' · '+targets[file.target]+' · '+file.sum
  }
  const time=new Date().toISOString()
  d.log.push({time,user:actor,action:action+' · '+user.role})
  if(!d.schedule)d.schedule=initialSchedule(d)
  if(op!=='import')stampSchedule(d,previous)
  validate(d)
  if(file)fingerprint(file)
  const body=JSON.stringify(d)
  ensure(Buffer.byteLength(body)+100<maxBackup,'Expediente demasiado grande.')
  return {d,event:{time,login:user.login,op,audit:d.id,item:eventIndex,action,
    control:op==='test'?index:file?Number(file.target):null,
    evidence:file?d.files.length:null,
    activity:['activity','request','decision'].includes(op)?index||Object.keys(d.schedule.items).at(-1):null}}
}
module.exports={save,fingerprint}
