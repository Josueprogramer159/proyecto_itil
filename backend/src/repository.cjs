'use strict'
const {write,rows,sqlDate,isoDate}=require('./database.cjs')
const {storeSchedule,loadSchedule}=require('./schedule.cjs')
const {authorize,visible}=require('./access.cjs')
const {save}=require('./audits.cjs')
const {ensure}=require('./domain.cjs')

async function logEvent(db,user,event,version=null){
  const {time,op,audit,item,action,control,evidence,activity}=event
  await write(db,'eventos',{fecha:sqlDate(time),actor:user.login,nombre_actor:user.name,rol:user.role,
    operacion:op,accion:action,auditoria_id:audit,version_registro:version,
    hallazgo:item==null?null:item+1,evidencia:evidence,actividad:activity,control_id:control})
}

async function loadAudit(db,id,user){
  await authorize(db,user,id)
  return reconstruct(db,id)
}
const tables={
  auditorias:'',cronogramas:'',actividades:' ORDER BY LENGTH(codigo),codigo',
  reprogramaciones:' ORDER BY numero',pruebas:'',hallazgos:' ORDER BY numero',
  evidencias:' ORDER BY numero',informes:'',
  eventos:' AND version_registro IS NOT NULL ORDER BY version_registro',
  antecedentes_importados:' ORDER BY numero',registros_itil:' ORDER BY numero'
}
async function batch(db,ids){
  if(!ids.length)return []
  const groups=new Map(ids.map(id=>[id,{}]))
  for(const [table,suffix] of Object.entries(tables)){
    const key=table==='auditorias'?'id':'auditoria_id'
    const sql='SELECT * FROM '+table+' WHERE '+key+' IN ('+ids.map(()=>'?').join(',')+')'+suffix
    for(const group of groups.values())group[table]=[]
    for(const row of await rows(db,sql,...ids))groups.get(row[key])[table].push(row)
  }
  return ids.map(id=>assemble(groups.get(id)))
}
async function listAudits(db,user){
  const ids=(await visible(db,user)).map(a=>a.id)
  const docs=[]
  for(let i=0;i<ids.length;i+=100)docs.push(...await batch(db,ids.slice(i,i+100)))
  return docs
}
// Uso interno de la migración para contrastar el resultado antes del COMMIT.
async function reconstruct(db,id){return (await batch(db,[id]))[0]}
function assemble(data){
  const [a]=data.auditorias
  ensure(a,'Expediente inexistente.')
  const d={schema:3,id:a.id,closed:!!a.cerrada,demo:false,plan:{
    mode:a.modo,org:a.organizacion,service:a.servicio,auditor:a.auditor,ref:a.autorizacion,
    scope:a.alcance,method:a.muestreo,start:a.periodo_inicio,end:a.periodo_fin
  },tests:{},finds:[],files:[],report:{},log:[],schedule:loadSchedule(data)}
  for(const t of data.pruebas){
    d.tests[t.control_id]={sample:t.muestra,criterion:t.criterio,result:t.resultado,reason:t.justificacion,state:t.dictamen,
      ...(t.comando?{cmd:t.comando}:{}),...(t.sla_total?{total:t.sla_total,met:t.sla_cumplidos}:{})}
  }
  for(const h of data.hallazgos){
    d.finds.push({target:String(h.control_id),owner:h.responsable,condition:h.condicion,criterion:h.criterio,
      cause:h.causa,effect:h.efecto,rec:h.recomendacion,notes:h.plan_verificacion,impact:h.impacto,
      prob:h.probabilidad,due:h.vencimiento,state:h.estado})
  }
  for(const f of data.evidencias){
    d.files.push({target:String(f.control_id),name:f.archivo,data:f.contenido.toString('base64'),
      sum:f.sha256.toString('hex'),source:f.fuente,desc:f.descripcion,date:f.fecha,
      ...(f.hallazgo_corregido?{correction:f.hallazgo_corregido-1}:{})})
  }
  const [r]=data.informes
  if(r)d.report={conclusion:r.conclusion,...(r.integrante?{partner:r.integrante,diff1:r.comparacion_1,
    diff2:r.comparacion_2,diff3:r.comparacion_3,bridge:r.conexion_profesional}:{})}
  for(const e of data.eventos){
    ensure(e.version_registro===d.log.length+1,'Secuencia de bitácora inválida.')
    if(e.operacion==='import')d.history=[]
    d.log.push({time:isoDate(e.fecha),user:e.nombre_actor+' (@'+e.actor+')',action:e.accion+' · '+e.rol})
  }
  ensure(a.version_registro===d.log.length,'Versión del expediente inconsistente.')
  for(const h of data.antecedentes_importados){
    (d.history??=[]).push({time:isoDate(h.fecha),user:h.autor_declarado,action:h.accion})
  }
  require('./records.cjs').loadRecords(data,d)
  return d
}

async function storeAudit(db,d,event,previous=null,authors={}){
  const auditoria_id=d.id,p=d.plan,r=d.report
  const fields={modo:p.mode||'Académico',organizacion:p.org,servicio:p.service,auditor:p.auditor,
    autorizacion:p.ref,alcance:p.scope,muestreo:p.method,periodo_inicio:p.start,periodo_fin:p.end,
    actualizada:sqlDate(event.time),version_registro:d.log.length,cerrada:Number(d.closed)}
  if(!previous){
    await write(db,'auditorias',{id:d.id,...fields,creada_por:event.login,creada:sqlDate(d.log[0].time)})
    for(const [i,h] of (d.history||[]).entries()) await write(db,'antecedentes_importados',{
      auditoria_id,numero:i+1,fecha:sqlDate(h.time),autor_declarado:h.user,accion:h.action})
  }else{
    const result=await rows(db,'UPDATE auditorias SET '+Object.keys(fields).map(k=>k+'=?').join(',')+
      ' WHERE id=? AND version_registro=?',...Object.values(fields),d.id,previous.log.length)
    ensure(result.affectedRows===1,'Hay cambios de otra sesión. Actualiza los expedientes.')
  }
  for(const [key,t] of Object.entries(d.tests)){
    if(previous && (event.op!=='test'||Number(key)!==event.control))continue
    await write(db,'pruebas',{auditoria_id,control_id:Number(key),muestra:t.sample,criterio:t.criterion,
      resultado:t.result,justificacion:t.reason,dictamen:t.state,comando:t.cmd,sla_total:t.total,
      sla_cumplidos:t.met,evaluador:previous?event.login:authors.tests?.[key]},['auditoria_id','control_id'])
  }
  for(const [j,h] of d.finds.entries()){
    if(previous && JSON.stringify(previous.finds[j])===JSON.stringify(h))continue
    await write(db,'hallazgos',{auditoria_id,numero:j+1,control_id:Number(h.target),responsable:h.owner,
      condicion:h.condition,criterio:h.criterion,causa:h.cause,efecto:h.effect,recomendacion:h.rec,
      plan_verificacion:h.notes,impacto:h.impact,probabilidad:h.prob,vencimiento:h.due,estado:h.state},
      ['auditoria_id','numero'])
  }
  for(let i=previous?.files.length||0;i<d.files.length;i++){
    const f=d.files[i],author=previous?event.login:authors.files?.[i]
    await write(db,'evidencias',{auditoria_id,numero:i+1,control_id:Number(f.target),archivo:f.name,
      contenido:Buffer.from(f.data,'base64'),sha256:Buffer.from(f.sum,'hex'),fuente:f.source,
      descripcion:f.desc,fecha:f.date,registrada_por:author,hallazgo_corregido:f.correction==null?null:f.correction+1,
      verificada_por:f.correction==null?null:author})
  }
  if(r.conclusion&&(!previous||event.op==='report'))await write(db,'informes',{
    auditoria_id,conclusion:r.conclusion,elaborado_por:previous?event.login:authors.report,
    integrante:r.partner,comparacion_1:r.diff1,comparacion_2:r.diff2,comparacion_3:r.diff3,
    conexion_profesional:r.bridge},['auditoria_id'])
  await storeSchedule(db,d)
  await require('./records.cjs').storeRecords(db,d,previous?.records?.length||0)
}

async function changeAudit(db,user,input){
  const fresh=['create','import'].includes(input.op)
  if(!fresh)ensure(typeof input.id==='string')
  const before=fresh?null:await loadAudit(db,input.id,user)
  const members=await rows(db,'SELECT login,rol AS role FROM usuarios WHERE activo=1')
  const authors=fresh?[]:await rows(db,"SELECT actor,hallazgo FROM eventos WHERE auditoria_id=? AND operacion IN ('finding','import')",input.id)
  const policy={member:login=>members.find(u=>u.login===login),
    participated:(login,j)=>authors.some(a=>a.actor===login&&(a.hallazgo===null||a.hallazgo===j+1))}
  if(input.op==='record'){
    ensure(!before.closed&&input.version===before.log.length,'Expediente cerrado o desactualizado.')
    policy.entries=await require('./records.cjs').buildEntries(db,user,before,input.value)
  }
  if(input.op==='test'){
    ensure(Number.isInteger(input.index))
    const [practice]=await rows(db,`SELECT p.activa,c.revision FROM practicas p JOIN criterios c ON c.practica=p.id
      WHERE p.id=? ORDER BY revision DESC LIMIT 1`,input.index)
    const inScope=input.index<6||before.tests[input.index]||before.files.some(f=>Number(f.target)===input.index)
    ensure(!practice||practice.activa||(inScope&&input.value?.state==='No aplica'),
      'Práctica inactiva. Solo se admite una exclusión justificada dentro del alcance.')
    policy.revision=practice?.revision
  }
  const {d,event}=save(policy,before,user,input)
  d.plan.mode??='Académico'
  if(input.op==='import'){
    const accounts=new Set((await rows(db,'SELECT login FROM usuarios')).map(u=>u.login))
    const s=d.schedule
    const assigned=[s.owner,...Object.values(s.items).flatMap(t=>[t.owner,t.supervisor]),
      ...s.requests.flatMap(r=>[r.by,r.decided])]
    const missing=[...new Set(assigned.filter(login=>login&&!accounts.has(login)))]
    ensure(!missing.length,'Faltan cuentas del cronograma en el servidor. Revisa las asignaciones de '+missing.join(', '))
  }
  await storeAudit(db,d,event,before)
  await logEvent(db,user,event,d.log.length)
  return d
}
module.exports={listAudits,reconstruct,loadAudit,storeAudit,changeAudit,logEvent}
