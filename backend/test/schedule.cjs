const assert=require('node:assert/strict')
const {save}=require('../src/audits.cjs')
const {activities,today}=require('../src/domain.cjs')
const users={ana:'Administrador',juan:'Auditor',eva:'Revisor',luis:'Lector'}
const user=login=>({login,role:users[login],name:'Ana Vera'})
const policy={member:user,participated:()=>false}
let d
const change=(op,index,value,login='juan')=>{
  d=save(policy,d,user(login),{id:d?.id,version:d?.log.length,op,index,value}).d
}
const task=id=>activities(d).find(t=>t.id===id)
change('create',null,{org:'Empresa',service:'Atención',auditor:'Ana Vera',mode:'Profesional',ref:'Ref',scope:'Todo el servicio',method:'Muestra anual',start:today(),end:today()})
assert.equal(activities(d).length,9)
const v={owner:'juan',supervisor:'eva',title:'Entrevista',notes:'',priority:'Media',phase:'Seguimiento',pct:0,after:''}
const manual={...v,start:today(),end:today()}
for(const u of ['eva','luis'])assert.throws(()=>change('activity','',manual,u))
assert.throws(()=>change('activity','',{...manual,pct:'5'}))
assert.throws(()=>change('activity','',{...manual,owner:'luis'}))
change('activity','',manual)
change('activity','',{...manual,after:'M1'})
assert.throws(()=>change('activity','M1',{...v,after:'M2'}),/circular/)
assert.throws(()=>change('activity','M2',{...v,pct:20,after:'M1'}),/Primero/)
change('activity','M1',{...v,pct:100})
assert.equal(task('M1').finished,today())
change('activity','M2',{...v,pct:30,after:'M1'})
const request={start:today(),end:'2099-01-01',reason:'Nueva coordinación'}
change('request','M2',request)
assert.throws(()=>change('decision','M2',{approve:true}),/administración/)
change('decision','M2',{approve:false},'ana')
assert.equal(task('M2').end,today())
change('request','M2',request)
change('decision','M2',{approve:true},'ana')
assert.equal(task('M2').baseEnd,today())
assert.equal(task('M2').end,request.end)
change('test',0,{state:'Parcial',reason:'Necesita cambios',sample:'Muestra',result:'Registro parcial',criterion:'Completo'})
assert.equal(task('T1').pct,50)
change('finding',0,{assignee:'juan',target:'0',state:'Abierto',condition:'Registro parcial',criterion:'Completo',cause:'Sin tiempo',effect:'Retrasos',rec:'Completar datos',owner:'Técnico',due:today(),impact:5,prob:5,notes:'En revisión'})
assert.equal(task('H1').owner,'juan')
assert.equal(task('H1').priority,'Crítica')
change('request','H1',request)
change('decision','H1',{approve:true},'ana')
assert.equal(d.finds[0].due,request.end)
assert.equal(task('H1').baseEnd,today())
assert.throws(()=>change('finding',0,{...d.finds[0],due:today()}),/Cronograma/)
console.log('OK · dependencias, permisos, revisión de fechas y hallazgos')
