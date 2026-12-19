import {analyze} from '../../shared/analytics.mjs'
import assert from 'node:assert/strict'
const catalog=[0,1,2,3].map(id=>({id,activa:true,svc:[1],dimensiones:[1]}))
const d={files:[],finds:[],tests:{},records:[]}
assert.equal(analyze(d,catalog).all.reached,null)
d.tests={0:{state:'Cumple'},1:{state:'No aplica'},2:{state:'Parcial'}}
d.records=[0,1,2].map(practice=>({type:'maturity',data:{practice,initial:0,reached:practice,target:5,weight:practice+1}}))
const a=analyze(d,catalog)
assert.equal(a.all.initial,0)
assert.equal(a.all.count,3)
assert.equal(a.all.measured,2)
assert.equal(a.by('svc',1).reached,1.5)
assert.equal(a.by('dimensiones',2).coverage,null)
console.log('OK · pesos, no aplica, cobertura incompleta y cero')
