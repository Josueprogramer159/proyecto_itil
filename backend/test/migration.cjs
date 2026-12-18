'use strict'
const {isolated}=require('./isolated.cjs')
const {transfer,readSource}=require('../sql/migrate.cjs')
const {strict:assert}=require('node:assert')
async function test(){
  for(const file of process.argv.slice(2)){
    const source=readSource(file)
    const app=await isolated()
    const pool=app.listeners('request')[0].locals.mysql
    try{
      const bad=structuredClone(source)
      bad.events.push({login:'',op:'account'})
      await assert.rejects(transfer(pool,bad),/sin autor/)
      await transfer(pool,source)
      await transfer(pool,source)
    }finally{app.close()}
  }
}
test().catch(err=>{console.error(err.code||err.message,err.stack.split('\n').slice(1,4));process.exitCode=1})
