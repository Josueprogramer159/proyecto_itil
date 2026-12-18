'use strict'
const express=require('express')
const {readFile}=require('node:fs/promises')
const path=require('node:path')
const {inNetwork}=require('./lan.cjs')
const {maxBackup}=require('./domain.cjs')

const frontend=path.resolve(__dirname,'../../frontend-vue/dist')

function apiRoutes(service){
  const api=express.Router({caseSensitive:true,strict:true})
  const small=express.json({limit:4096,inflate:false})
  const audit=express.json({limit:maxBackup,inflate:false})

  // Rechazar accesos no autorizados antes de leer archivos grandes.
  api.use((req,res,next)=>{
    if(req.method!=='POST'||req.get('origin')!==res.locals.origin||!req.is('application/json')){
      return res.status(403).end()
    }
    if(!['/status','/setup','/login'].includes(req.path)&&!service.authenticated(req.get('authorization'))){
      return res.status(401).json({error:'Inicia sesión de nuevo.'})
    }
    next()
  })
  api.post('/stream',small,(req,res)=>service.subscribe(req.get('authorization'),res))
  for(const op of ['status','setup','login','logout','password','ping','team','access','list','save','accounts','add','update']){
    api.post('/'+op,op==='save'?audit:small,async(req,res)=>{
      const result=await service.execute(op,req.body,req.get('authorization'),req.secure)
      res.json(result)
    })
  }
  return api
}

function createApp(service,lan,development=false){
  const app=express()
  const allowed=lan&&inNetwork(lan)
  app.disable('x-powered-by')
  app.disable('etag')
  app.enable('case sensitive routing')
  app.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
    if(req.secure&&(!allowed||!allowed(req.socket.remoteAddress)))return res.status(403).end()
    const host=(req.secure?lan.address:'127.0.0.1')+':'+req.socket.localPort
    if(req.get('host')!==host)return res.status(403).end()
    res.locals.origin=req.protocol+'://'+host
    next()
  })

  // Documentos públicos y recursos estáticos de la aplicación Vue.
  app.get(['/','/simulacion'],async(req,res)=>{
    const practice=req.path!=='/'
    if(practice)res.set('Content-Security-Policy',"connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
    const page=practice?'simulacion/index.html':'index.html'
    res.type('html').end(await readFile(path.join(frontend,page)))
  })
  app.use('/assets',express.static(path.join(frontend,'assets'),{maxAge:'1y',immutable:true}))
  app.use('/api',apiRoutes(service))
  app.use((_req,res)=>res.status(403).end())
  app.use((err,req,res,next)=>{
    if(res.headersSent)return next(err)
    if(err.type==='entity.too.large')return res.status(413).json({error:'Solicitud demasiado grande.'})
    if(err.type||err instanceof SyntaxError||err instanceof TypeError){
      return res.status(400).json({error:'Solicitud inválida.'})
    }
    if(err.code)return res.status(500).json({error:'No se pudo procesar la solicitud.'})
    res.status(err.status||400).json({error:err.message})
  })
  return app
}
module.exports={createApp}
