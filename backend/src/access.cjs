'use strict'
const {rows,write}=require('./database.cjs')
const {ensure}=require('./domain.cjs')
const scope=`SELECT a.id,a.creada_por FROM auditorias a
  LEFT JOIN equipo_auditoria m ON m.auditoria_id=a.id AND m.login=? AND m.activo=1
  WHERE (?='Administrador' OR a.creada_por=? OR m.login IS NOT NULL)`
const args=user=>[user.login,user.role,user.login]
const visible=(db,user)=>rows(db,scope+' ORDER BY a.actualizada DESC,a.id',...args(user))
function deny(user,id){
  throw Object.assign(Error('No tienes acceso al expediente.'),{status:403,deniedBy:user,resource:typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id)?id:'inválido'})
}
async function authorize(db,user,id){
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))deny(user,id)
  const [audit]=await rows(db,scope+' AND a.id=?',...args(user),id)
  if(!audit)deny(user,id)
  return audit
}
function reason(text){
  ensure(typeof text==='string'&&text.trim().length>=8&&text.length<=240&&!/[\x00-\x1f]/.test(text),'Justifica el cambio con 8 a 240 caracteres.')
  return text.trim()
}
async function membership(db,user,v,log){
  if(user.role!=='Administrador')deny(user,v.id)
  const audit=await authorize(db,user,v.id)
  if(v.login!==undefined){
    ensure(typeof v.login==='string'&&typeof v.active==='boolean')
    const [u]=await rows(db,'SELECT rol FROM usuarios WHERE login=?',v.login)
    ensure(u&&u.rol!=='Administrador'&&v.login!==audit.creada_por,'El acceso del creador y de administración es inherente.')
    const [old]=await rows(db,'SELECT activo FROM equipo_auditoria WHERE auditoria_id=? AND login=? FOR UPDATE',v.id,v.login)
    ensure(Boolean(old?.activo)!==v.active,'La asignación ya cambió.')
    await write(db,'equipo_auditoria',{auditoria_id:v.id,login:v.login,activo:Number(v.active)},['auditoria_id','login'])
    await log(db,user,{op:'membership',audit:v.id,time:new Date().toISOString(),action:'Equipo @'+v.login+' · '+(v.active?'sin acceso → miembro':'miembro → sin acceso')+' · '+reason(v.reason)})
  }
  return {creator:audit.creada_por,members:(await rows(db,'SELECT login FROM equipo_auditoria WHERE auditoria_id=? AND activo=1',v.id)).map(x=>x.login)}
}
module.exports={authorize,visible,membership,deny,reason}

async function permissions(db,user,v,log){
  if(user.role!=='Administrador')deny(user,v.id)
  const sql=`SELECT rp.rol,rp.permiso,COALESCE(x.habilitado,1) AS enabled FROM roles_permisos rp
    LEFT JOIN restricciones_rol x ON x.rol=rp.rol AND x.permiso=rp.permiso
    WHERE rp.rol<>'Administrador' AND rp.permiso NOT IN ('password','list','team','access')`
  if(Object.keys(v).length){
    ensure(typeof v.rol==='string'&&typeof v.permiso==='string'&&typeof v.enabled==='boolean')
    const [old]=await rows(db,sql+' AND rp.rol=? AND rp.permiso=? FOR UPDATE',v.rol,v.permiso)
    ensure(old&&Boolean(old.enabled)!==v.enabled,'Operación no disponible o ya aplicada.')
    await write(db,'restricciones_rol',{rol:v.rol,permiso:v.permiso,habilitado:Number(v.enabled)},['rol','permiso'])
    await log(db,user,{op:'permission',time:new Date().toISOString(),
      action:'Permiso '+v.rol+' · '+v.permiso+' · '+old.enabled+' → '+Number(v.enabled)+' · '+reason(v.reason)})
  }
  return rows(db,sql+' ORDER BY rp.rol,rp.permiso')
}
module.exports.permissions=permissions
