'use strict'
const {randomBytes}=require('node:crypto')
const {writeFileSync}=require('node:fs')
const path=require('node:path')
const keys=['MYSQL_ROOT_PASSWORD','MYSQL_PASSWORD','REDIS_PASSWORD']
const content=keys.map(key=>key+'='+randomBytes(32).toString('hex')).join('\n')+'\n'
writeFileSync(path.resolve(__dirname,'../../.env'),content,{flag:'wx',mode:0o600})
