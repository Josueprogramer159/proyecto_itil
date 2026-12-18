'use strict'
const os=require('node:os')
const fs=require('node:fs')
const path=require('node:path')
const {isIPv4,BlockList}=require('node:net')
const {execFileSync}=require('node:child_process')
const {X509Certificate,createPrivateKey}=require('node:crypto')

function privateIPv4(ip){
  return isIPv4(ip)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
}
function selectNetwork(interfaces,selected){
  const available=[]
  for(const [name,addresses] of Object.entries(interfaces)){
    if(!selected&&/^(docker|br-|veth|virbr|tun|tap|wg|tailscale|zt)/.test(name))continue
    for(const item of addresses){
      if(item.internal||!privateIPv4(item.address)||!item.cidr)continue
      if(selected&&selected!==item.address)continue
      const prefix=Number(item.cidr.split('/')[1])
      if(!Number.isInteger(prefix)||prefix<1||prefix>30)continue
      available.push({name,address:item.address,prefix})
    }
  }
  if(available.length!==1)throw Error('Selecciona una IPv4 privada del equipo con TRAZA_LAN_IP.')
  return available[0]
}
function inNetwork({address,prefix}){
  const list=new BlockList()
  list.addSubnet(address,prefix)
  return ip=>privateIPv4(ip)&&list.check(ip)
}

// Certificado de servidor para una IP concreta. No se crea una autoridad raíz.
function certificate(dir,address){
  if(!privateIPv4(address)&&address!=='127.0.0.1')throw Error('IPv4 no válida.')
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const keyPath=path.join(dir,'server.key')
  const certPath=path.join(dir,'traza.crt')
  function load(){
    const cert=fs.readFileSync(certPath),key=fs.readFileSync(keyPath)
    const x=new X509Certificate(cert)
    if(!x.checkIP(address)||!x.checkPrivateKey(createPrivateKey(key))||
       Date.parse(x.validTo)<Date.now()+86400000)return null
    return {cert,key,fingerprint:x.fingerprint256}
  }
  if(fs.existsSync(keyPath)&&fs.existsSync(certPath)){
    const saved=load()
    if(saved)return saved
  }
  const tmp=fs.mkdtempSync(path.join(dir,'new-'))
  try{
    execFileSync('openssl',['req','-x509','-newkey','rsa:3072','-nodes','-sha256',
      '-days','365','-subj','/CN=Traza ITIL LAN','-addext','subjectAltName=IP:'+address,
      '-addext','basicConstraints=critical,CA:FALSE','-addext','extendedKeyUsage=serverAuth',
      '-keyout','server.key','-out','traza.crt'],{cwd:tmp,stdio:'pipe'})
    fs.renameSync(path.join(tmp,'server.key'),keyPath)
    fs.renameSync(path.join(tmp,'traza.crt'),certPath)
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
  return load()
}
function configure(dir){
  if(process.env.TRAZA_LOCAL_ONLY==='1')return null
  const network=selectNetwork(os.networkInterfaces(),process.env.TRAZA_LAN_IP)
  return {...network,...certificate(path.join(dir,'tls'),network.address)}
}
module.exports={selectNetwork,inNetwork,certificate,configure}
