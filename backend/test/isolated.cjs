'use strict'
const {randomBytes}=require('node:crypto')
const {createMySQLPool,checkMySQL}=require('../src/mysql.cjs')
const {instalar}=require('../sql/install.cjs')
const {createServer}=require('../server.cjs')

async function isolated(lan){
  const suffix='_test_'+randomBytes(8).toString('hex')
  const name='auditoria_itil'+suffix
  const admin=createMySQLPool()
  let created=false
  const cleanup=async()=>{
    try{
      if(created)await admin.query('DROP DATABASE ??',[name])
    }finally{await admin.end()}
  }
  try{
    if((await checkMySQL(admin)).db!=='auditoria_itil')throw Error('Base inesperada')
    await admin.query('CREATE DATABASE ?? CHARACTER SET utf8mb4',[name])
    created=true
    await instalar(suffix)
    const app=createServer(createMySQLPool(suffix),lan)
    app.once('close',cleanup)
    return app
  }catch(error){await cleanup();throw error}
}
module.exports={isolated}
