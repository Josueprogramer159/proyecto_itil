'use strict'
const http=require('node:http')
const origin='http://127.0.0.1:'+process.env.PORT
const req=http.request(origin+'/api/status',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'}
},res=>{
  let body=''
  res.on('data',chunk=>{body+=chunk})
  res.on('end',()=>{
    if(res.statusCode!==200||typeof JSON.parse(body).setup!=='boolean')process.exitCode=1
  })
})
req.on('error',()=>{process.exitCode=1})
req.end('{}')
