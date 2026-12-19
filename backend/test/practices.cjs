'use strict'
const assert=require('node:assert/strict')
const {validateFields}=require('../src/records.cjs')
const forms=require('../../shared/records.json')
const options=require('../../shared/options.json')
const {today}=require('../src/domain.cjs')
const d={records:[{type:'event'},{type:'incident'}],files:[{}],finds:[]}
for(const [type,s] of Object.entries(forms)){
  if(s.control===undefined)continue
  const item=Object.fromEntries(s.required.map(k=>[k,options[k]?.[0]||'Registro controlado']))
  for(const key of ['date','start','expiry','reviewDate'])if(key in item)item[key]=today()
  for(const key of ['loss','recovery','rto','rpo','satisfaction'])if(key in item)item[key]=0
  item.evidence=1
  if(type==='problem')item.incidentRef=2
  validateFields(type,item,d)
  assert.throws(()=>validateFields(type,{...item,evidence:'1'},d))
  if(type==='continuity')assert.throws(()=>validateFields(type,{...item,rpo:-1},d))
  if(type==='problem')assert.throws(()=>validateFields(type,{...item,incidentRef:1},d))
  if(type==='agreement')assert.throws(()=>validateFields(type,{...item,satisfaction:11},d))
}
console.log('OK · validaciones de práctica y referencias operativas')
