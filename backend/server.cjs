'use strict'
const http=require('node:http')
const https=require('node:https')
const fs=require('node:fs')
const path=require('node:path')
const {configure}=require('./src/lan.cjs')
const {createService}=require('./src/service.cjs')
const {createApp}=require('./src/app.cjs')
const {createMySQLPool,checkMySQL}=require('./src/mysql.cjs')

function createServer(mysqlPool,lan=null,development=false){
  const service=createService(mysqlPool)
  const app=createApp(service,lan,development)
  app.locals.mysql=mysqlPool
  const server=http.createServer(app)
  if(lan){
    const secure=https.createServer({key:lan.key,cert:lan.cert,minVersion:'TLSv1.2'},app)
    server.lan=secure
    secure.on('listening',()=>{
      service.setNetwork({url:'https://'+lan.address+':'+secure.address().port+'/',fingerprint:lan.fingerprint})
    })
    secure.on('close',()=>{service.setNetwork(null)})
  }
  function closeResources(){
    service.close()
    mysqlPool?.end().catch(error=>console.error('Error al cerrar MySQL',error.code))
  }
  server.on('close',()=>{
    if(server.lan?.listening)server.lan.close(closeResources)
    else closeResources()
  })
  return server
}
module.exports={createServer}
async function start(){
  process.umask(0o077)
  const development=process.argv.includes('--dev')
  const docker=!development&&process.env.TRAZA_DOCKER==='1'
  const port=docker?Number(process.env.PORT):development?8786:8787
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Puerto inválido')
  const dir=path.join(__dirname,'data',development?'development':'')
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  let lan
  try{if(!development)lan=configure(dir)}catch(err){console.error('Solo acceso local. '+err.message)}
  const mysqlPool=createMySQLPool(development?'_dev':'')
  try{
    const {db}=await checkMySQL(mysqlPool)
    const {targets}=require('./src/domain.cjs')
    const [controls]=await mysqlPool.query('SELECT id,nombre FROM controles ORDER BY id')
    if(controls.length!==targets.length||controls.some((c,i)=>c.id!==i||c.nombre!==targets[i]))
      throw Error('El catálogo de controles no coincide con TRAZA ITIL.')
    await mysqlPool.query('SELECT 1 FROM usuarios,roles_permisos,auditorias,eventos LIMIT 0')
    if(fs.existsSync(path.join(dir,'traza.sqlite'))){
      const [tables]=await mysqlPool.query("SHOW TABLES LIKE 'migraciones'")
      if(!tables.length||!(await mysqlPool.query("SELECT 1 FROM migraciones WHERE origen='sqlite-v1'"))[0].length)
        throw Error('SQLite pendiente de migración. Ejecuta npm run db:migrate'+(development?':dev':''))
    }
    console.log('MySQL disponible · '+db)
  }catch(error){
    await mysqlPool?.end()
    throw error
  }
  const app=createServer(mysqlPool,lan,development)
  app.listen(port,docker?'0.0.0.0':'127.0.0.1',()=>{
    console.log((development?'Traza · desarrollo':'Traza')+' en http://127.0.0.1:'+port)
    if(!app.lan)return
    app.lan.on('error',error=>console.error('LAN no disponible. '+error.message))
    app.lan.listen(8788,lan.address,()=>{
      console.log('Red local · https://'+lan.address+':8788/')
      console.log('Certificado SHA-256 · '+lan.fingerprint)
    })
  })
}
if(require.main===module)start().catch(error=>{
  console.error('No se pudo iniciar TRAZA ITIL',error.code||error.message)
  process.exitCode=1
})
