'use strict'
const {DatabaseSync,backup}=require('node:sqlite')
const {createHash}=require('node:crypto')
const {isDeepStrictEqual}=require('node:util')
const fs=require('node:fs')
const path=require('node:path')
const {createMySQLPool}=require('../src/mysql.cjs')
const {rows,write,transaction,isoDate}=require('../src/database.cjs')
const {reconstruct,storeAudit,logEvent}=require('../src/repository.cjs')
const {fingerprint}=require('../src/audits.cjs')
const {validate,ensure,initialSchedule,targets}=require('../src/domain.cjs')
const {instalar}=require('./install.cjs')

function readSource(file){
  const source=new DatabaseSync(file,{readOnly:true})
  try{
    const all=sql=>source.prepare(sql).all().map(row=>({...row}))
    ensure(all('PRAGMA integrity_check')[0].integrity_check==='ok','SQLite dañado.')
    return {users:all('SELECT * FROM users ORDER BY login'),audits:all('SELECT * FROM audits ORDER BY id'),
      events:all('SELECT * FROM events ORDER BY rowid')}
  }finally{source.close()}
}

async function snapshot(file){
  const dir=path.join(path.dirname(file),'backups')
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const out=path.join(dir,'pre-mysql-'+Date.now()+'.sqlite')
  const db=new DatabaseSync(file,{readOnly:true})
  try{await backup(db,out)}finally{db.close()}
  fs.chmodSync(out,0o600)
  const copy=readSource(out)
  console.log('Respaldo verificado en',out)
  return copy
}

function prepare(source){
  const docs=[]
  const annotations=new Map()
  for(const {body,id,updated} of source.audits){
    const d=JSON.parse(body)
    validate(d)
    ensure(id===d.id&&!d.sim&&!d.demo,'Expediente no válido para el servidor.')
    d.files.forEach(fingerprint)
    d.plan.mode??='Académico'
    d.schedule??=initialSchedule(d)
    const events=source.events.filter(e=>e.audit===id&&e.op!=='access')
    ensure(events.length&&events.length===d.log.length&&updated===events.at(-1).time,'Bitácora incompleta.')
    const authors={tests:{},files:{}}
    for(const [i,e] of events.entries()){
      const entry=d.log[i]
      const role=entry.action.slice(e.action.length+3)
      ensure(entry.time===e.time&&entry.action===e.action+' · '+role,'La bitácora no coincide con los eventos.')
      const meta={version:i+1,role}
      if(e.op==='test'){
        const index=targets.findIndex(t=>e.action.startsWith(t+' · '))
        ensure(index>=0)
        authors.tests[index]=e.login
        meta.control=index
      }
      if(e.op==='report')authors.report=e.login
      if(['verify','file'].includes(e.op)){
        const n=Number(e.action.match(/ · E(\d+) · /)?.[1])
        ensure(d.files[n-1]&&e.action.endsWith(d.files[n-1].sum))
        authors.files[n-1]=e.login
        meta.evidence=n
        meta.control=Number(d.files[n-1].target)
      }
      if(['activity','request','decision'].includes(e.op))
        meta.activity=e.action.match(/\b(?:[THM]\d+|P|R|C)\b/)?.[0]
      annotations.set(e,meta)
    }
    docs.push({d,authors,event:{...events[0],time:updated}})
  }
  return {docs,annotations}
}

async function transfer(pool,source){
  const hash=createHash('sha256').update(JSON.stringify(source)).digest('hex')
  const {docs,annotations}=prepare(source)
  await pool.query(`CREATE TABLE IF NOT EXISTS migraciones (
    origen VARCHAR(40) PRIMARY KEY, huella CHAR(64) NOT NULL, fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`)
  await transaction(pool,async db=>{
    await rows(db,"SELECT nombre FROM roles WHERE nombre='Administrador' FOR UPDATE")
    const [marker]=await rows(db,"SELECT huella FROM migraciones WHERE origen='sqlite-v1'")
    if(marker){
      ensure(marker.huella===hash,'El origen cambió tras la migración. No se sobrescribieron datos.')
      console.log('Origen ya migrado. No se repitió la carga.')
      return
    }
    for(const table of ['usuarios','auditorias','eventos'])
      ensure(!(await rows(db,'SELECT 1 FROM '+table+' LIMIT 1')).length,'Destino ocupado. Se canceló la carga.')
    for(const u of source.users)await write(db,'usuarios',{login:u.login,nombre:u.name,rol:u.role,activo:u.active,salt:u.salt,digest:u.digest})
    for(const {d,event,authors} of docs)await storeAudit(db,d,event,null,authors)
    for(const e of source.events){
      const user=source.users.find(u=>u.login===e.login)
      ensure(user,'Evento sin autor.')
      const {version,role,...links}=annotations.get(e)||{}
      const recorded=e.op==='access'||e.action.startsWith('Consulta de expedientes · ')
        ? e.action.match(/ · (Administrador|Auditor|Revisor|Lector)$/)?.[1] : null
      await logEvent(db,{...user,role:role||recorded||user.role},{...e,...links},version)
    }
    const users=await rows(db,'SELECT login,nombre AS name,rol AS role,activo AS active,salt,digest FROM usuarios ORDER BY login')
    ensure(isDeepStrictEqual(users,source.users),'Diferencia en cuentas o hashes.')
    const events=await rows(db,'SELECT fecha,actor AS login,operacion AS op,auditoria_id AS audit,hallazgo,accion AS action FROM eventos ORDER BY id')
    ensure(isDeepStrictEqual(events.map(({fecha,hallazgo,...e})=>({...e,time:isoDate(fecha),item:hallazgo==null?null:hallazgo-1})),source.events),'Diferencia en eventos.')
    for(const {d} of docs){
      const loaded=await reconstruct(db,d.id)
      validate(loaded)
      ensure(isDeepStrictEqual(loaded,d),'Diferencia al reconstruir el expediente.')
    }
    await write(db,'migraciones',{origen:'sqlite-v1',huella:hash})
    console.log('Verificados',users.length,'usuarios,',docs.length,'expedientes y',events.length,'eventos')
  })
}

async function migrate(dev){
  process.umask(0o077)
  const suffix=dev?'_dev':''
  const file=path.resolve(__dirname,'../data',dev?'development':'','traza.sqlite')
  const source=await snapshot(file)
  await instalar(suffix)
  const pool=createMySQLPool(suffix)
  try{await transfer(pool,source)}finally{await pool.end()}
}
module.exports={transfer,snapshot,readSource}
if(require.main===module)migrate(process.argv.includes('--dev')).catch(err=>{
  console.error('Migración detenida',err.code||err.message)
  process.exitCode=1
})
