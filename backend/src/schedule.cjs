'use strict'
const {activities}=require('./domain.cjs')
const {rows,write}=require('./database.cjs')

async function storeSchedule(db,d) {
  const s=d.schedule, auditoria_id=d.id
  await write(db,'cronogramas',{auditoria_id,inicio:s.start,fin:s.end,responsable:s.owner||null},['auditoria_id'])
  const deps=[]
  for(const {id} of activities(d)){
    const item=s.items[id], actual=s.actual[id]
    await write(db,'actividades',{
      auditoria_id,codigo:id,control_id:id.startsWith('T')?Number(id.slice(1))-1:null,
      hallazgo:id.startsWith('H')?Number(id.slice(1)):null,
      responsable:item?.owner||null,supervisor:item?.supervisor||null,notas:item?.notes||'',
      inicio_base:item?.baseStart,fin_base:item?.baseEnd,inicio:item?.start,fin:item?.end,
      inicio_real:actual?.began,fin_real:actual?.finished,titulo:item?.title,fase:item?.phase,
      prioridad:item?.priority,avance_manual:item?.pct,predecesora:null
    },['auditoria_id','codigo'])
    if(item?.after) deps.push([item.after,auditoria_id,id])
  }
  for(const args of deps) await rows(db,'UPDATE actividades SET predecesora=? WHERE auditoria_id=? AND codigo=?',...args)
  for(const [i,r] of s.requests.entries()){
    await write(db,'reprogramaciones',{auditoria_id,numero:i+1,actividad:r.id,
      inicio_anterior:r.oldStart,fin_anterior:r.oldEnd,inicio_propuesto:r.start,fin_propuesto:r.end,
      motivo:r.reason,solicitante:r.by,fecha_solicitud:r.on,estado:r.state,decidido_por:r.decided,fecha_decision:r.at
    },['auditoria_id','numero'])
  }
}

async function loadSchedule(db,id) {
  const [c]=await rows(db,'SELECT * FROM cronogramas WHERE auditoria_id=?',id)
  const s={start:c.inicio,end:c.fin,owner:c.responsable||'',items:{},actual:{},requests:[]}
  for(const t of await rows(db,'SELECT * FROM actividades WHERE auditoria_id=? ORDER BY LENGTH(codigo),codigo',id)){
    const k=t.codigo
    if(t.inicio) s.items[k]={
      owner:t.responsable||'',supervisor:t.supervisor||'',notes:t.notas,after:t.predecesora||'',
      start:t.inicio,end:t.fin,baseStart:t.inicio_base,baseEnd:t.fin_base,
      ...(/^M/.test(k)?{title:t.titulo,phase:t.fase,priority:t.prioridad,pct:t.avance_manual}:{})
    }
    if(t.inicio_real) s.actual[k]={began:t.inicio_real,...(t.fin_real?{finished:t.fin_real}:{})}
  }
  for(const r of await rows(db,'SELECT * FROM reprogramaciones WHERE auditoria_id=? ORDER BY numero',id)){
    s.requests.push({id:r.actividad,oldStart:r.inicio_anterior,oldEnd:r.fin_anterior,start:r.inicio_propuesto,
      end:r.fin_propuesto,reason:r.motivo,by:r.solicitante,on:r.fecha_solicitud,state:r.estado,
      ...(r.decidido_por?{decided:r.decidido_por,at:r.fecha_decision}:{})})
  }
  return s
}
module.exports={storeSchedule,loadSchedule}
