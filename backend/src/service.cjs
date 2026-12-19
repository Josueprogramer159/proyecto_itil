'use strict'
const {randomBytes,scryptSync,timingSafeEqual}=require('node:crypto')
const {person,ensure}=require('./domain.cjs')
const {changeAudit,logEvent,listAudits}=require('./repository.cjs')
const {authorize,membership,deny,reason}=require('./access.cjs')
const roles=['Administrador','Auditor','Revisor','Lector']
const token=()=>randomBytes(32).toString('hex')
const derive=(password,salt)=>scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:96*1024*1024})
function passwordData(password){
  ensure(typeof password==='string'&&password.trim().length>=12&&password.length<=128,'Usa de 12 a 128 caracteres para la contraseña.')
  const salt=token()
  return [salt,derive(password,salt).toString('hex')]
}
const {rows,transaction,isoDate}=require('./database.cjs')

function createService(pool){
  const minutes=Number(process.env.TRAZA_SESSION_MINUTES||480)
  ensure(Number.isInteger(minutes)&&minutes>=5&&minutes<=1440,'Duración de sesión inválida.')
  let network=null
  const sessions=new Map(), failures=new Map()
  const streams=new Map()
  function broadcast(sender){
    for(const [res,key] of streams){
      if(!sessions.has(key))res.end()
      else if(key!==sender)res.write('data: refresh\n\n')
    }
  }
  const lookup=async(db,login,lock=false)=>(await rows(db,
    'SELECT login,nombre AS name,rol AS role,activo AS active,salt,digest FROM usuarios WHERE login=?'+(lock?' FOR UPDATE':''),login))[0]
  const publicUser=({login,name,role,active})=>({login,name,role,active})
  const log=(db,user,action)=>logEvent(db,user,{op:'account',action,time:new Date().toISOString()})
  function revoke(login){
    for(const [key,s] of sessions)if(s.login===login)sessions.delete(key)
  }
  async function add(db,v,first){
    const role=first?'Administrador':v.role
    ensure(typeof v.login==='string'&&/^[a-z][a-z0-9._-]{2,23}$/.test(v.login),'Usuario inválido. Usa de 3 a 24 caracteres en minúsculas y empieza con una letra.')
    ensure(typeof v.name==='string'&&v.name.trim().length>=4&&v.name.length<=48&&roles.includes(role),'Nombre o rol inválido.')
    person(v.name)
    ensure(!await lookup(db,v.login),'Ese usuario ya existe.')
    await rows(db,'INSERT INTO usuarios (login,nombre,rol,activo,salt,digest) VALUES(?,?,?,1,?,?)',v.login,v.name.trim(),role,...passwordData(v.password))
  }
  async function route(db,endpoint,v,key,remote,after){
    const setup=async()=>!(await rows(db,'SELECT 1 FROM usuarios LIMIT 1')).length
    if(remote&&endpoint==='setup')throw Object.assign(Error('La primera cuenta se crea en el servidor.'),{status:403})
    if(remote&&endpoint==='status')return {setup:false,waiting:await setup()}
    if(endpoint==='status')return {setup:await setup()}
    if(endpoint==='setup'){
      await rows(db,"SELECT nombre FROM roles WHERE nombre='Administrador' FOR UPDATE")
      ensure(await setup(),'Ya existe una cuenta de administración.')
      await add(db,v,true)
      await log(db,await lookup(db,v.login),'Configuración inicial')
      endpoint='login'
    }
    if(endpoint==='login'){
      ensure(typeof v.login==='string'&&v.login.length<=24&&typeof v.password==='string'&&v.password.length<=128)
      const now=Date.now(), recent=(failures.get(v.login)||[]).filter(t=>now-t<300000)
      ensure(recent.length<6,'Demasiados intentos. Espera cinco minutos.')
      const u=await lookup(db,v.login,true)
      const ok=timingSafeEqual(derive(v.password,u?.salt||token()),Buffer.from(u?.digest||'00'.repeat(64),'hex'))
      if(!ok||!u?.active){
        failures.set(v.login,[...recent,now])
        throw Error('Usuario o contraseña incorrectos.')
      }
      failures.delete(v.login)
      const sid=token()
      after.push(()=>sessions.set(sid,{login:u.login,expires:now+minutes*60000}))
      await log(db,u,'Inicio de sesión')
      return {token:sid,user:publicUser(u)}
    }
    const session=sessions.get(key)
    const user=session&&await lookup(db,session.login,endpoint==='password')
    if(!user?.active||sessions.get(key)!==session||session.expires<=Date.now()){
      sessions.delete(key)
      throw Object.assign(Error('Inicia sesión de nuevo.'),{status:401})
    }
    const login=user.login
    if(endpoint==='permissions')return require('./access.cjs').permissions(db,user,v,logEvent)
    if(endpoint==='mappings')return require('./standards.cjs').mappings(db,user,v)
    if(endpoint==='catalog')return require('./catalog.cjs').catalog(db)
    if(endpoint==='configure'){
      if(user.role!=='Administrador')deny(user,v.id)
      return require('./catalog.cjs').configure(db,user,v)
    }
    if(endpoint==='membership')return membership(db,user,v,logEvent)
    if(!['ping','logout'].includes(endpoint)){
      const permission=endpoint==='save'?v.op:endpoint
      if(typeof permission!=='string'||!(await rows(db,`SELECT 1 FROM roles_permisos rp
        LEFT JOIN restricciones_rol x ON x.rol=rp.rol AND x.permiso=rp.permiso
        WHERE rp.rol=? AND rp.permiso=? AND COALESCE(x.habilitado,1)=1`,user.role,permission)).length)
        deny(user,v.id)
    }
    switch(endpoint){
      case 'logout': after.push(()=>sessions.delete(key));await log(db,user,'Cierre de sesión');return {}
      case 'ping':return {}
      case 'team':return rows(db,'SELECT login,nombre AS name,rol AS role FROM usuarios WHERE activo=1 ORDER BY nombre')
      case 'access': {
        ensure(typeof v.id==='string')
        await authorize(db,user,v.id)
        const labels=new Map([['schedule','Exportación de cronograma'],['backup','Respaldo cifrado'],['print','Impresión del informe'],['manifest','Manifiesto SHA-256'],['file','Descarga de evidencia'],['hash','Comprobación de huella']])
        ensure(labels.has(v.kind))
        let label=labels.get(v.kind)
        if(['file','hash'].includes(v.kind)){
          ensure(Number.isSafeInteger(v.index)&&(await rows(db,'SELECT 1 FROM evidencias WHERE auditoria_id=? AND numero=?',v.id,v.index+1)).length)
          label+=' E'+(v.index+1)
        }
        await logEvent(db,user,{time:new Date().toISOString(),op:'access',audit:v.id,
          evidence:['file','hash'].includes(v.kind)?v.index+1:null,action:'Solicitud · '+label+' · '+user.role})
        return {}
      }
      case 'list': {
        await log(db,user,'Consulta de expedientes · '+user.role)
        return listAudits(db,user)
      }
      case 'save':return changeAudit(db,user,v)
      case 'password':
        ensure(typeof v.current==='string'&&v.current.length<=128&&timingSafeEqual(derive(v.current,user.salt),Buffer.from(user.digest,'hex')),'Contraseña actual incorrecta.')
        await rows(db,'UPDATE usuarios SET salt=?,digest=? WHERE login=?',...passwordData(v.password),login)
        after.push(()=>revoke(login));await log(db,user,'Cambio de contraseña');return {}
    }
    ensure(user.role==='Administrador','Solo administración puede gestionar cuentas.')
    if(endpoint==='accounts'){
      const events=await rows(db,'SELECT fecha,actor AS login,operacion AS op,auditoria_id AS audit,hallazgo,accion AS action FROM eventos ORDER BY id DESC LIMIT 100')
      return {network,users:await rows(db,'SELECT login,nombre AS name,rol AS role,activo AS active FROM usuarios ORDER BY login'),
        events:events.map(({fecha,hallazgo,...e})=>({...e,time:isoDate(fecha),item:hallazgo==null?null:hallazgo-1}))}
    }
    if(endpoint==='add'){
      await add(db,v,false)
      await log(db,user,'Alta de @'+v.login+' · '+v.role)
    }else if(endpoint==='update'){
      const old=typeof v.login==='string'&&await lookup(db,v.login,true)
      ensure(v.login!==login&&old&&roles.includes(v.role)&&[0,1].includes(v.active),'Cuenta o permisos inválidos.')
      await rows(db,'UPDATE usuarios SET rol=?,activo=? WHERE login=?',v.role,v.active,v.login)
      after.push(()=>revoke(v.login))
      await log(db,user,'@'+v.login+' · '+old.role+'/'+old.active+' → '+v.role+'/'+v.active+' · '+reason(v.reason))
    }else throw Error('Operación desconocida.')
    return {}
  }
  const clean=setInterval(()=>{
    for(const [key,s] of sessions)if(s.expires<=Date.now())sessions.delete(key)
    for(const [res,key] of streams){
      if(!sessions.has(key))res.end()
      else res.write(': ping\n\n')
    }
    for(const [login,times] of failures)if(Date.now()-times.at(-1)>=300000)failures.delete(login)
  },60000).unref()
  function authenticated(key){
    return sessions.has(key)&&sessions.get(key).expires>Date.now()
  }
  function subscribe(key,res){
    if(!authenticated(key))return res.status(401).end()
    res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'})
    streams.set(res,key)
    res.on('close',()=>streams.delete(res))
    res.write(': ready\n\n')
  }
  async function execute(op,input,key,remote){
    const after=[]
    const result=await transaction(pool,async db=>{
      // El bloqueo precede a la primera lectura consistente de la transacción.
      if((op==='save' && !['create','import'].includes(input.op))||op==='membership'){
        ensure(typeof input.id==='string')
        await rows(db,'SELECT id FROM auditorias WHERE id=? FOR UPDATE',input.id)
      }
      return route(db,op,input,key,remote,after)
    }).catch(async err=>{
      if(err.deniedBy)await logEvent(pool,err.deniedBy,{op:'denied',time:new Date().toISOString(),action:'Acceso denegado · '+op+' · '+err.resource})
      throw err
    })
    for(const apply of after)apply()
    if(['save','add','update','logout','password'].includes(op)||op==='membership'&&input.login||op==='permissions'&&input.rol)broadcast(key)
    return result
  }
  return {
    authenticated,subscribe,execute,
    setNetwork(value){network=value},
    close(){clearInterval(clean)}
  }
}
module.exports={createService}
