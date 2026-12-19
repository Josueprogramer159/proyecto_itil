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
    await call(keys.read,'accounts',{},403)
    const catalog=await call(admin,'catalog')
    assert.deepEqual(['GG','GS','GT'].map(g=>catalog.filter(p=>p.categoria===g).length),[14,17,3])
    assert(catalog.every(p=>p.svc.length&&p.dimensiones.length&&p.principios.length))
    const original=catalog.find(p=>p.id===0)
    const settings={...original,practice:0,activa:true,peso:3}
    await call(keys.edit,'configure',settings,403)
    const revised=await call(admin,'configure',settings)
    assert.equal(revised.find(p=>p.id===0).revision,2)
    await call(admin,'configure',settings,400)
    const reference={nombre:'QA',edicion:'1',referencia:'A',practica:0,cobertura:'Indirecta',motivo:'Solo para prueba',fuente:'https://example.org/',revision:today()}
    await call(keys.read,'mappings',reference,403)
    await call(admin,'mappings',{...reference,fuente:'incorrecto'},400)
    assert.equal((await call(admin,'mappings',reference)).length,1)
    assert.equal((await call(admin,'mappings',{...reference,practica:1})).length,2)
    const value={org:'Organización',auditor:'Otra Persona',mode:'Profesional',service:'Portal',ref:'REF',scope:'Alcance completo',method:'Muestreo aleatorio',start:today(),end:today()}
    await call(keys.read,'save',{op:'create',value},403)
    const rule={rol:'Auditor',permiso:'create',reason:'Pausa de prueba',enabled:false}
    await call(admin,'permissions',rule)
    await call(keys.edit,'save',{op:'create',value},403)
    await call(admin,'permissions',{...rule,enabled:true})
    let doc=await call(keys.edit,'save',{op:'create',value})
    await call(admin,'add',{login:'other',name:'Equipo Externo',role:'Auditor',password})
    const outside=(await call('','login',{login:'other',password})).token
    const other=await call(outside,'save',{op:'create',value:{...value,org:'Otro equipo'}})
    assert.deepEqual((await call(outside,'list')).map(d=>d.id),[other.id])
    assert.deepEqual((await call(keys.edit,'list')).map(d=>d.id),[doc.id])
    await call(outside,'save',{op:'plan',id:doc.id,version:1,value},403)
    await call(outside,'membership',{id:doc.id,login:'other',active:true,reason:'Intento desde otro equipo'},403)
    assert.equal(doc.log[0].user,'Luis Díaz (@edit)')
    const inactive=catalog.find(p=>p.id===5)
    await call(admin,'configure',{...inactive,practice:5,activa:false})
    const exclusion={sample:'Área',criterion:'Sin alcance',result:'Fuera del alcance',reason:'Exclusión documentada',state:'No aplica'}
    const excluded={op:'test',id:doc.id,version:doc.log.length,index:5,value:exclusion}
    await call(keys.edit,'save',{...excluded,value:{...exclusion,state:'Cumple'}},400)
    doc=await call(keys.edit,'save',excluded)
    const change=async(key,op,value,status=200)=>{
      const r=await call(key,'save',{op,value,index:0,id:doc.id,version:doc.log.length},status)
      if(status===200)doc=r
    }
    await change(keys.edit,'test',{state:'No cumple',sample:'ABC',criterion:'Criterio',result:'Resultado',reason:'Justificación'})
    await change(keys.edit,'finding',{state:'Abierto',impact:4,prob:3,target:'0',condition:'Condición',criterion:'Criterio',cause:'Falta de control',effect:'Impacto económico',rec:'Resolver ahora',owner:'Operaciones',due:today(),notes:'Revisión mensual'})
    function proof(text){
      return {source:'Nombre Falso',target:'0',date:today(),desc:'Adjunto de prueba',name:'archivo.txt',data:Buffer.from(text).toString('base64'),sum:createHash('sha256').update(text).digest('hex')}
    }
    await change(keys.edit,'file',{...proof('falso'),name:'x.pdf'},400)
    await change(keys.edit,'file',proof('antes'))
    await change(keys.edit,'file',proof('antes'),400)
    const entry=(type,item)=>({type,items:[item]})
    await change(keys.edit,'record',entry('context',{output:'Portal',outcome:'Menos espera',svc:[1,2]}))
    const measure={practice:0,initial:0,target:4,reached:2,date:today(),reason:'Justificación de prueba',evidence:1}
    await change(keys.edit,'record',entry('maturity',{...measure,initial:'0'}),400)
    await change(keys.edit,'record',entry('maturity',measure))
    assert.equal(doc.records.at(-1).data.initial,0)
    assert.equal(doc.records.at(-1).data.weight,3)
    assert.equal(doc.records.find(r=>r.type==='assessment'&&r.data.practice===0).data.revision,2)
    const extra={sample:'ABC',criterion:'Criterio',result:'Resultado',reason:'Justificación',state:'Cumple',cmd:'Contrastar documentos'}
    doc=await call(keys.edit,'save',{op:'test',id:doc.id,index:18,version:doc.log.length,value:extra})
    assert.deepEqual(await call(keys.review,'list'),[])
    await call(keys.review,'access',{id:doc.id,kind:'file',index:0},403)
    await change(keys.review,'verify',proof('después'),403)
    await call(admin,'membership',{id:doc.id,login:'review',active:true,reason:'Revisión asignada'})
    const date=n=>new Date(Date.parse(today())-n*86400000).toISOString().slice(0,10)
    const initiative={title:'Seguimiento',description:'Reducir tiempos',vision:'Atender antes',current:'Demoras',goal:'Responder',cause:'Colas',
      action:'Aumentar capacidad',owner:'edit',supervisor:'review',priority:'Alta',start:date(6),due:today(),kpi:'Minutos',
      baseline:60,objective:20,direction:'Reducir',days:2,finding:1,principios:[1,3]}
    await change(keys.edit,'record',entry('cir',initiative))
    const parent=doc.records.length
    await change(keys.edit,'file',{...proof('prueba previa'),date:date(4)})
    await change(keys.edit,'record',entry('implement',{parent,date:date(4),result:15,evidence:2,notes:'Cambio aplicado'}))
    const verify={parent,date:today(),result:19,recurrence:'No',notes:'Medición posterior',evidence:1}
    await change(keys.edit,'record',entry('efficacy',verify),400)
    await change(keys.review,'record',entry('efficacy',{...verify,date:date(3)}),400)
    await change(keys.review,'record',entry('efficacy',verify))
    assert.equal(doc.records.at(-1).data.effective,true)
    await change(keys.edit,'record',entry('follow',{parent,date:today(),notes:'Control semanal'}))
    await change(keys.edit,'record',entry('policy',{policy:'Política A',decision:'Actualizar',stage:'Dirigir',owner:'edit',supervisor:'review',date:today(),due:today(),evidence:1,reason:'Control interno'}))
    await change(keys.review,'record',entry('approval',{parent:doc.records.length,date:today(),decisionState:'Aprobada',reason:'Alcance revisado',evidence:1}))
    await call(admin,'membership',{id:doc.id,login:'review',active:false,reason:'Fin temporal de acceso'})
    await call(keys.review,'access',{id:doc.id,kind:'backup'},403)
    await call(admin,'membership',{id:doc.id,login:'review',active:true,reason:'Se reanuda revisión'})
    assert((await call(admin,'accounts')).events.some(e=>e.op==='denied'))
    await change(keys.edit,'verify',proof('después'),403)
    await change(keys.review,'plan',value,403)
    await change(keys.read,'test',{},403)
    await call(admin,'update',{reason:'Cambio de funciones',login:'edit',role:'Revisor',active:1})
    await call(keys.edit,'list',{},401)
    const switched=await call('','login',{login:'edit',password})
    await change(switched.token,'verify',proof('después'),400)
    await change(keys.review,'verify',proof('antes'),400)
    await change(keys.review,'verify',proof('después'))
    assert.equal(doc.files.at(-1).source,'José Ruiz')
    assert.equal(doc.log.at(-1).user,'José Ruiz (@review)')
    assert.equal(doc.finds[0].state,'Verificado')
    assert.deepEqual((await call(admin,'list')).find(x=>x.id===doc.id),doc)
    const restored=await call(admin,'save',{op:'import',value:doc})
    assert.deepEqual((await call(admin,'list')).find(d=>d.id===restored.id),restored)
    const changePlan={op:'plan',value,id:doc.id,version:doc.log.length}
    const concurrent=await Promise.all([1,2].map(()=>fetch(origin+'/api/save',{method:'POST',
      headers:{origin,authorization:admin,'content-type':'application/json'},body:JSON.stringify(changePlan)})))
    assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,400])
    await call(admin,'update',{reason:'Cambio de funciones',login:'review',role:'Revisor',active:0})
    await call(keys.review,'list',{},401)
    await call(keys.read,'logout')
    await call(keys.read,'list',{},401)
    console.log('OK · sesiones, permisos, separación de funciones, bitácora y revocación')
  }catch(err){console.error(err);process.exitCode=1}finally{server.close()}
})

}
run().catch(err=>{console.error(err.code||err.message);process.exitCode=1})
