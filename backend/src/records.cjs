'use strict'
const forms=require('../../shared/records.json')
const options=require('../../shared/options.json')
const {ensure,today}=require('./domain.cjs')
const {rows,write,sqlDate,isoDate}=require('./database.cjs')
const {catalog}=require('./catalog.cjs')
const {authorize}=require('./access.cjs')
const limits={dimensiones:4,principios:7,svc:6}
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max
function validateFields(type,data,d){
  ensure(Object.hasOwn(forms,type)&&data&&typeof data==='object'&&!Array.isArray(data))
  const {fields,required=[],links=[]}=forms[type]
  ensure(required.every(k=>Object.hasOwn(data,k)),'Faltan campos obligatorios.')
  for(const [k,v] of Object.entries(data)){
    if(links.includes(k)){
      ensure(Array.isArray(v)&&new Set(v).size===v.length&&v.every(n=>integer(n,1,limits[k])))
      continue
    }
    ensure(Object.hasOwn(fields,k))
    let ok
    if(options[k])ok=options[k].includes(v)
    else if(['initial','target','reached'].includes(k))ok=integer(v,0,5)
    else if(k==='revision')ok=integer(v,1,1000000)
    else if(type==='assessment'&&k==='result')ok=typeof v==='string'&&v.length<=400
    else if(['baseline','objective','result'].includes(k))ok=Number.isFinite(v)&&Math.abs(v)<=1e12
    else if(['rto','rpo','recovery','loss'].includes(k))ok=integer(v,0,5256000)
    else if(k==='satisfaction')ok=integer(v,0,10)
    else if(['incidentRef','eventRef'].includes(k))ok=integer(v,1,d.records?.length||0)&&d.records[v-1].type===(k==='incidentRef'?'incident':'event')
    else if(k==='days')ok=integer(v,1,3650)
    else if(['date','start','due','expiry','reviewDate'].includes(k))ok=typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v)&&(k!=='date'||v<=today())
    else if(k==='practice')ok=integer(v,0,45)&&(v<6||v>=18)
    else if(k==='evidence')ok=integer(v,1,d.files.length)
    else if(k==='finding')ok=integer(v,1,d.finds.length)
    else if(k==='parent')ok=integer(v,1,d.records?.length||0)
    else ok=typeof v==='string'&&v.trim().length>=(['notes','reason','action'].includes(k)?8:1)&&v.length<=600&&!/[\x00-\x08\x0b-\x1f]/.test(v)
    ensure(ok,'Revisa '+fields[k])
  }
  if(type==='assessment')ensure(integer(data.revision,1,1000000)&&['Cumple','Parcial','No cumple','No aplica'].includes(data.state))
  if(data.expiry)ensure(data.expiry>=data.start,'Vigencia invertida.')
  if(data.reviewDate)ensure(data.reviewDate>=data.date,'Revisión anterior al registro.')
  if(type==='context')ensure(Object.keys(data).some(k=>k!=='svc'),'Indica el contexto del servicio.')
  if(data.due)ensure(data.due>=(data.start||data.date),'Plazo anterior al inicio.')
  if(data.owner)ensure([data.owner,data.supervisor].every(login=>/^[a-z][a-z0-9._-]{2,23}$/.test(login)),'Cuenta inválida.')
  if(data.owner)ensure(data.owner!==data.supervisor,'Separa responsable y supervisor.')
  if(type==='cir')ensure(data.direction==='Aumentar'?data.objective>data.baseline:data.objective<data.baseline,'Revisa la meta y su sentido.')
}

async function buildEntries(db,user,d,input){
  const {type,items}=input
  ensure(typeof type==='string'&&Object.hasOwn(forms,type)&&Array.isArray(items)&&integer(items.length,1,type==='maturity'?34:1))
  ensure(type!=='assessment')
  const review=['efficacy','approval'].includes(type)
  ensure((review?['Revisor','Administrador']:['Auditor','Administrador']).includes(user.role),'Rol no autorizado.')
  const practices=await catalog(db)
  const result=[]
  for(const item of items){
    validateFields(type,item,d)
    const data=structuredClone(item)
    const control=forms[type].control
    if(control!==undefined){
      ensure(Number(d.files[data.evidence-1].target)===control,'Vincula evidencia de la práctica seleccionada.')
      ensure(!data.finding||Number(d.finds[data.finding-1].target)===control,'Hallazgo de otra práctica.')
    }
    if(data.owner){
      ensure(user.login!==data.supervisor,'El autor no puede supervisar su propio registro.')
      for(const [login,role] of [[data.owner,'Auditor'],[data.supervisor,'Revisor']]){
        const [member]=await rows(db,'SELECT login,rol AS role FROM usuarios WHERE login=? AND activo=1',login)
        ensure(member&&[role,'Administrador'].includes(member.role),'Cuenta no disponible para esa función.')
        try{await authorize(db,member,d.id)}catch(error){
          if(!error.deniedBy)throw error
          throw Error('Asigna primero la cuenta al equipo del expediente.')
        }
      }
    }
    if(type==='classify')ensure(data.dimensiones?.length&&data.svc?.length&&data.principios?.length,'Clasifica el hallazgo en las tres perspectivas.')
    if(type==='maturity'){
      const p=practices.find(p=>p.id===data.practice)
      const t=d.tests[data.practice]
      ensure(p?.activa&&t&&t.state!=='No aplica'&&Number(d.files[data.evidence-1].target)===data.practice,'Se requiere una prueba aplicable y evidencia de la misma práctica.')
      ensure(!result.some(r=>r.data.practice===data.practice),'Práctica duplicada.')
      ensure(data.date>=d.files[data.evidence-1].date,'La evidencia es posterior a la evaluación.')
      Object.assign(data,{revision:p.revision,criterion:p.criterio,weight:p.peso,state:t.state,dimensiones:p.criterionDimensions})
    }
    if(data.date&&data.evidence)ensure(d.files[data.evidence-1].date<=data.date,'La evidencia es posterior al registro.')
    if(data.parent){
      const origin=d.records[data.parent-1], policy=['approval','monitor'].includes(type)
      ensure(origin.type===(policy?'policy':'cir')&&!origin.imported,'Referencia no válida.')
      const root=origin.data
      const children=d.records.filter(x=>x.data.parent===data.parent)
      const previous=children.at(-1)
      const expected={implement:'cir',efficacy:'implement',follow:'efficacy',approval:'policy',monitor:'approval'}
      ensure((previous||origin).type===expected[type],'Etapa fuera de secuencia.')
      ensure(data.date>=(previous?.data.date||root.start||root.date),'Fecha fuera de secuencia.')
      ensure(user.login===(review?root.supervisor:root.owner),'Solo la cuenta asignada puede realizar este paso.')
      if(review)ensure(user.login!==origin.user&&user.login!==previous?.user,'La revisión requiere independencia.')
      if(type==='efficacy'){
        ensure((Date.parse(data.date)-Date.parse(previous.data.date))/86400000>=root.days,'Periodo de observación sin completar.')
        ensure(data.evidence!==previous.data.evidence&&d.files[data.evidence-1].date>=previous.data.date&&d.files[data.evidence-1].date<=data.date,'Adjunta evidencia posterior independiente.')
        data.effective=data.recurrence==='No'&&(root.direction==='Aumentar'?data.result>=root.objective:data.result<=root.objective)
      }
    }
    result.push({type,user:user.login,time:new Date().toISOString(),data})
  }
  return result
}

async function storeRecords(db,d,offset){
  for(let i=offset;i<(d.records?.length||0);i++){
    const {data,type,user,time,imported}=d.records[i]
    const key={auditoria_id:d.id,numero:i+1}
    await write(db,'registros_itil',{...key,tipo:type,practica:forms[type].control??data.practice,revision:imported?null:data.revision,
      hallazgo:data.finding,evidencia:data.evidence,autor:imported?null:user,fecha:sqlDate(time),
      datos:JSON.stringify({data,...(imported?{user}:{})}),importado:imported?1:0})
    for(const name of Object.keys(limits))
      for(const referencia of data[name]||[])await write(db,'registro_'+name,{...key,referencia})
  }
}
function loadRecords(data,d){
  for(const r of data.registros_itil){
    const payload=typeof r.datos==='string'?JSON.parse(r.datos):r.datos
    ;(d.records??=[]).push({type:r.tipo,user:r.autor||payload.user,time:isoDate(r.fecha),data:payload.data,...(r.importado?{imported:true}:{})})
  }
}
module.exports={buildEntries,storeRecords,loadRecords,validateFields}
