'use strict'
const {rows,write}=require('./database.cjs')
const {ensure}=require('./domain.cjs')
const {logEvent}=require('./repository.cjs')
const seed=require('../../shared/itil.json')

async function installCatalog(db){
  for(const [table,list] of [['dimensiones',seed.dimensions],['principios',seed.principles],['svc',seed.svc]])
    for(const [i,nombre] of list.entries())await write(db,table,{id:i+1,nombre})
  for(const [id,codigo,nombre,proposito,criterio,evidencia,dims,svc,principles] of seed.practices){
    if(id>=18)await write(db,'controles',{id,nombre,objetivo:criterio})
    await write(db,'practicas',{id,codigo,nombre,categoria:codigo.slice(0,2),proposito,descripcion:criterio,principal:Number(dims[0])})
    await write(db,'criterios',{practica:id,revision:1,criterio,peso:1,evidencia})
    for(const [table,refs] of [['dimensiones',dims],['principios',principles],['svc',svc]])
      for(const ref of refs)await write(db,'practica_'+table,{practica:id,referencia:Number(ref)})
    for(const ref of dims)await write(db,'criterio_dimensiones',{practica:id,revision:1,dimension_id:Number(ref)})
  }
}

async function catalog(db){
  const list=await rows(db,`SELECT p.*, c.revision,c.criterio,c.peso,c.evidencia
    FROM practicas p JOIN criterios c ON p.id=c.practica
    JOIN (SELECT practica,MAX(revision) rev FROM criterios GROUP BY practica) u
    ON c.practica=u.practica AND c.revision=u.rev ORDER BY p.codigo`)
  for(const table of ['dimensiones','principios','svc']){
    const links=await rows(db,'SELECT * FROM practica_'+table)
    for(const p of list)p[table]=links.filter(l=>l.practica===p.id).map(l=>l.referencia)
  }
  const dimensions=await rows(db,'SELECT * FROM criterio_dimensiones')
  for(const p of list)p.criterionDimensions=dimensions.filter(l=>l.practica===p.id&&l.revision===p.revision).map(l=>l.dimension_id)
  return list
}
async function configure(db,user,v){
  ensure(user.role==='Administrador'&&Number.isInteger(v.practice))
  const {practice,criterio,peso,evidencia,criticidad,activa}=v
  ensure(typeof criterio==='string'&&criterio.trim().length>=8&&criterio.length<=180&&typeof evidencia==='string'&&evidencia.trim().length>=3&&evidencia.length<=255)
  ensure(Number.isInteger(peso)&&peso>=1&&peso<=100&&Number.isInteger(criticidad)&&criticidad>=1&&criticidad<=5&&typeof activa==='boolean')
  const [old]=await rows(db,'SELECT * FROM criterios WHERE practica=? ORDER BY revision DESC LIMIT 1 FOR UPDATE',practice)
  ensure(old&&old.revision===v.revision,'Actualiza el catálogo antes de editar.')
  const revision=v.revision+1
  await write(db,'criterios',{practica:practice,revision,criterio,peso,evidencia,autor:user.login})
  const dims=v.criterionDimensions
  ensure(Array.isArray(dims)&&dims.length>0&&dims.length<=4&&new Set(dims).size===dims.length&&dims.every(n=>Number.isInteger(n)&&n>=1&&n<=4),'Elige dimensiones del criterio.')
  for(const dimension_id of dims)await write(db,'criterio_dimensiones',{practica:practice,revision,dimension_id})
  await rows(db,'UPDATE practicas SET activa=?,criticidad=? WHERE id=?',Number(activa),criticidad,practice)
  await logEvent(db,user,{op:'criteria',time:new Date().toISOString(),action:'Práctica '+practice+' · revisión '+revision+' · peso '+peso+' · activa '+activa+' · criticidad '+criticidad})
  return catalog(db)
}
module.exports={installCatalog,catalog,configure}
