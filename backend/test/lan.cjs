const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const https=require('node:https')
const {once}=require('node:events')
const os=require('node:os')
const path=require('node:path')
const fs=require('node:fs')
const {isolated}=require('./isolated.cjs')
const {configure,inNetwork,selectNetwork}=require('../src/lan.cjs')
const {today}=require('../src/domain.cjs')

async function check(){
  const wifi={address:'192.168.20.7',cidr:'192.168.20.7/24'}
  const selected=selectNetwork({docker0:[wifi],wifi:[wifi]})
  assert(inNetwork(selected)('192.168.20.90'))
  assert(!inNetwork(selected)('192.168.21.90'))
  assert(!inNetwork(selected)('8.8.8.8'))
  assert.throws(()=>selectNetwork({vpn:[wifi],wifi:[wifi]}))
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'traza-lan-'))
  const lan=configure(dir)
  assert.equal(configure(dir).fingerprint,lan.fingerprint)
  const app=await isolated(lan)
  try{
    app.listen(0,'127.0.0.1')
    await once(app,'listening')
    app.lan.listen(0,lan.address)
    await once(app.lan,'listening')
    const base='http://127.0.0.1:'+app.address().port
    const tls='https://'+lan.address+':'+app.lan.address().port
    async function local(op,data={},authorization=''){
      const r=await fetch(base+'/api/'+op,{method:'POST',headers:{origin:base,'content-type':'application/json',authorization},body:JSON.stringify(data)})
      assert.equal(r.status,200)
      return r.json()
    }
    function remote(op,data={},authorization='',status=200,origin=tls){
      return new Promise((resolve,reject)=>{
        const req=https.request(tls+'/api/'+op,{method:'POST',ca:lan.cert,headers:{origin,'content-type':'application/json',authorization}},res=>{
          let body=''
          res.on('data',chunk=>body+=chunk)
          res.on('end',()=>{
            try{
              assert.equal(res.statusCode,status,op+' '+res.statusCode)
              resolve(body&&JSON.parse(body))
            }catch(err){reject(err)}
          })
        })
        req.on('error',reject)
        req.end(JSON.stringify(data))
      })
    }
    async function page(route){
      return new Promise((resolve,reject)=>{
        https.get(tls+route,{ca:lan.cert},res=>{
          let html=''
          res.on('data',chunk=>html+=chunk)
          res.on('end',()=>resolve({html,status:res.statusCode,csp:res.headers['content-security-policy']}))
        }).on('error',reject)
      })
    }
    const main=await page('/')
    assert.match(main.html,/assets\/main-/)
    const practice=await page('/simulacion')
    assert.equal(practice.status,200)
    assert.match(practice.csp,/connect-src 'none'/)
    assert.match(practice.html,/assets\/simulacion-/)
    assert.equal((await page('/data/traza.sqlite')).status,403)
    const password=randomUUID()
    const first={login:'admin',name:'Ana Díaz',password}
    assert((await remote('status')).waiting)
    await remote('setup',first,'',403)
    await remote('status',{},'',403,base)
    await remote('list',{},'',401)
    const admin=(await local('setup',first)).token
    assert(!(await remote('status')).waiting)
    for(const [login,role] of [['aud','Auditor'],['lector','Lector']])
      await local('add',{login,name:'Luis Vera',role,password},admin)
    const actor=(await remote('login',{login:'aud',password})).token
    const reader=(await remote('login',{login:'lector',password})).token
    const value={org:'Organización',auditor:'Luis Vera',mode:'Profesional',service:'Portal',ref:'REF',scope:'Alcance completo',method:'Muestreo aleatorio',start:today(),end:today()}
    const doc=await remote('save',{op:'create',value},actor)
    await remote('save',{op:'import',value:{...doc,sim:true}},admin,400)
    assert.deepEqual(await local('list',{},admin),[doc])
    assert.deepEqual(await remote('list',{},reader),[])
    await local('membership',{id:doc.id,login:'lector',active:true,reason:'Consulta autorizada'},admin)
    assert.equal((await remote('list',{},reader))[0].log[0].user,'Luis Vera (@aud)')
    const edit={op:'plan',version:1,id:doc.id,value:{...value,service:'Soporte'}}
    await remote('save',edit,reader,403)
    await local('save',edit,admin)
    assert.match((await remote('save',edit,actor,400)).error,/otra sesión/)
    await local('update',{reason:'Cambio de funciones',login:'aud',role:'Auditor',active:0},admin)
    await remote('list',{},actor,401)
    console.log('OK · HTTPS, origen, alta local, roles, concurrencia y revocación en '+lan.address)
  }finally{
    app.close()
    fs.rmSync(dir,{recursive:true,force:true})
  }
}
check().catch(err=>{console.error(err);process.exitCode=1})
