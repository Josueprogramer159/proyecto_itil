'use strict'
const {rows,write}=require('./database.cjs')
const {today,ensure}=require('./domain.cjs')
const {logEvent}=require('./repository.cjs')
const {deny}=require('./access.cjs')

async function mappings(db,user,v){
  if(Object.keys(v).length){
    if(user.role!=='Administrador')deny(user,v.id)
    const {nombre,edicion,referencia,practica,cobertura,motivo,fuente,revision}=v
    for(const [s,min,max] of [[nombre,2,90],[edicion,1,60],[referencia,1,120],[motivo,8,600],[fuente,10,512]]){
      ensure(typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\x00-\x1f]/.test(s))
    }
    ensure(URL.canParse(fuente)&&new URL(fuente).protocol==='https:'&&!new URL(fuente).username&&!new URL(fuente).password,'Utiliza una referencia HTTPS pública.')
    ensure(typeof revision==='string'&&/^\d{4}-\d\d-\d\d$/.test(revision)&&revision<=today()&&Number.isFinite(Date.parse(revision))&&new Date(revision).toISOString().startsWith(revision))
    ensure(['Total','Parcial','Indirecta'].includes(cobertura)&&Number.isInteger(practica)&&(await rows(db,'SELECT 1 FROM practicas WHERE id=?',practica)).length)
    const norma=(await rows(db,'INSERT INTO normas(nombre,edicion) VALUES(?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',nombre,edicion)).insertId
    const control_norma=(await rows(db,'INSERT INTO controles_norma(norma,referencia) VALUES(?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',norma,referencia)).insertId
    const result=await write(db,'mapeos',{control_norma,practica,cobertura,motivo,fuente,revision,autor:user.login})
    await logEvent(db,user,{time:new Date().toISOString(),op:'mapping',action:'Referencia '+result.insertId+' · '+nombre+' '+edicion+' · '+referencia,control:undefined})
  }
  return rows(db,`SELECT m.*,n.nombre,n.edicion,c.referencia,p.codigo FROM mapeos m
    JOIN controles_norma c ON c.id=m.control_norma JOIN normas n ON n.id=c.norma
    JOIN practicas p ON p.id=m.practica ORDER BY m.id DESC`)
}
module.exports={mappings}
