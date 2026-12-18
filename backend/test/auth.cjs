const {isolated}=require('./isolated.cjs')
const assert=require('node:assert/strict')
const {createHash,randomUUID}=require('node:crypto')
const {today}=require('../src/domain.cjs')
async function run(){
const server=await isolated()
server.listen(0,'127.0.0.1',async()=>{
  const origin='http://127.0.0.1:'+server.address().port
  const password=randomUUID()
  async function call(key,op,data={},status=200){
    const res=await fetch(origin+'/api/'+op,{method:'POST',headers:{origin,authorization:key,'content-type':'application/json'},body:JSON.stringify(data)})
    const obj=await res.json()
    assert.equal(res.status,status,op+' '+obj.error)
    return obj
  }
  try{
    await call('','list',{},401)
    const admin=(await call('','setup',{login:'admin',name:'Ana Pérez',password})).token
    await call('','setup',{},400)
    await call('','login',{login:'admin',password:'incorrecta'},400)
    const keys={}
    for(const [login,role,name] of [['edit','Auditor','Luis Díaz'],['read','Lector','Julia Vera'],['review','Revisor','José Ruiz']]){
      await call(admin,'add',{login,role,name,password})
      keys[login]=(await call('','login',{login,password})).token
    }
    await call(keys.read,'accounts',{},400)
    const value={org:'Organización',auditor:'Otra Persona',mode:'Profesional',service:'Portal',ref:'REF',scope:'Alcance completo',method:'Muestreo aleatorio',start:today(),end:today()}
    await call(keys.read,'save',{op:'create',value},400)
    let doc=await call(keys.edit,'save',{op:'create',value})
    assert.equal(doc.log[0].user,'Luis Díaz (@edit)')
    const change=async(key,op,value,status=200)=>{
      const r=await call(key,'save',{op,value,index:0,id:doc.id,version:doc.log.length},status)
      if(status===200)doc=r
    }
    await change(keys.edit,'test',{state:'No cumple',sample:'ABC',criterion:'Criterio',result:'Resultado',reason:'Justificación'})
    await change(keys.edit,'finding',{state:'Abierto',impact:4,prob:3,target:'0',condition:'Condición',criterion:'Criterio',cause:'Falta de control',effect:'Impacto económico',rec:'Resolver ahora',owner:'Operaciones',due:today(),notes:'Revisión mensual'})
    function proof(text){
      return {source:'Nombre Falso',target:'0',date:today(),desc:'Adjunto de prueba',name:'archivo.txt',data:Buffer.from(text).toString('base64'),sum:createHash('sha256').update(text).digest('hex')}
    }
    await change(keys.edit,'file',proof('antes'))
    await change(keys.edit,'verify',proof('después'),400)
    await change(keys.review,'plan',value,400)
    await change(keys.read,'test',{},400)
    await call(admin,'update',{login:'edit',role:'Revisor',active:1})
    await call(keys.edit,'list',{},401)
    const switched=await call('','login',{login:'edit',password})
    await change(switched.token,'verify',proof('después'),400)
    await change(keys.review,'verify',proof('antes'),400)
    await change(keys.review,'verify',proof('después'))
    assert.equal(doc.files[1].source,'José Ruiz')
    assert.equal(doc.log.at(-1).user,'José Ruiz (@review)')
    assert.equal(doc.finds[0].state,'Verificado')
    assert.deepEqual((await call(admin,'list'))[0],doc)
    const restored=await call(admin,'save',{op:'import',value:doc})
    assert.deepEqual((await call(admin,'list')).find(d=>d.id===restored.id),restored)
    const changePlan={op:'plan',value,id:doc.id,version:doc.log.length}
    const concurrent=await Promise.all([1,2].map(()=>fetch(origin+'/api/save',{method:'POST',
      headers:{origin,authorization:admin,'content-type':'application/json'},body:JSON.stringify(changePlan)})))
    assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,400])
    await call(admin,'update',{login:'review',role:'Revisor',active:0})
    await call(keys.review,'list',{},401)
    await call(keys.read,'logout')
    await call(keys.read,'list',{},401)
    console.log('OK · sesiones, permisos, separación de funciones, bitácora y revocación')
  }catch(err){console.error(err);process.exitCode=1}finally{server.close()}
})

}
run().catch(err=>{console.error(err.code||err.message);process.exitCode=1})
