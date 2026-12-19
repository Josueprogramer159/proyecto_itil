<script setup>
import {ref,computed,watch,onMounted} from 'vue'
import forms from '../../../../shared/records.json'
import options from '../../../../shared/options.json'
import seed from '../../../../shared/itil.json'
import {useCatalog} from '../../stores/catalog'
import {S,canEdit,canReview} from '../../engine/state'
import {commit} from '../../engine/storage'
const props=defineProps({types:Array,title:String})
const store=useCatalog(), type=ref(''), draft=ref({}), queue=ref([]), error=ref('')
onMounted(store.refresh)
const lists={svc:seed.svc,principios:seed.principles,dimensiones:seed.dimensions}
const entries=computed(()=>(S.a?.records||[]).map((e,i)=>({...e,num:i+1})))
const history=computed(()=>entries.value.filter(r=>props.types.includes(r.type)).reverse())
const spec=computed(()=>forms[type.value])
const allowed=computed(()=>props.types.filter(k=>['approval','efficacy'].includes(k)?canReview():canEdit()))
function reset(){draft.value=Object.fromEntries((spec.value?.links||[]).map(k=>[k,[]]));error.value=''}
watch(()=>[props.types,S.a?.id],()=>{type.value=allowed.value[0]||'';queue.value=[];reset()},{immediate:true})
watch(type,()=>{queue.value=[];reset()})
function choices(k){
  if(options[k])return options[k].map(x=>[x,x])
  if(['initial','target','reached'].includes(k))return seed.levels.map((l,i)=>[i,i+' · '+l])
  if(k==='practice')return store.list.filter(p=>p.activa).map(p=>[p.id,p.nombre])
  if(k==='finding')return S.a.finds.map((h,i)=>[i+1,'H'+(i+1)+' · '+h.condition])
  if(k==='evidence')return S.a.files.flatMap((f,i)=>current.value&&type.value!=='cir'&&+f.target!==current.value.id?[]:[[i+1,'E'+(i+1)+' · '+f.name]])
  if(k==='owner'||k==='supervisor')return S.team.filter(u=>[k==='owner'?'Auditor':'Revisor','Administrador'].includes(u.role)).map(u=>[u.login,u.name+' · @'+u.login])
  if(['incidentRef','eventRef'].includes(k))return entries.value.filter(r=>r.type===(k==='incidentRef'?'incident':'event')).map(r=>[r.num,'R'+r.num+' · '+r.data.reference])
  if(k==='parent')return entries.value.filter(r=>r.type===(['approval','monitor'].includes(type.value)?'policy':'cir')&&!r.imported).map(r=>[r.num,'R'+r.num+' · '+(r.data.title||r.data.policy)])
}
const current=computed(()=>store.list.find(p=>p.id===(spec.value?.control??draft.value.practice)))
function add(){
  queue.value.push(Object.fromEntries(Object.entries(draft.value).filter(([,v])=>v!=='')))
  reset()
}
async function save(){
  const batch=queue.value.length
  if(batch&&!window.confirm('¿Guardar las '+batch+' evaluaciones preparadas?'))return
  if(!batch)add()
  try{
    await commit(S.a,'Registro ITIL','record',null,{type:type.value,items:queue.value})
    queue.value=[];reset()
  }catch(e){
    error.value=e.message
    if(!batch)draft.value=queue.value.pop()
  }
}
function stage(n){
  const last=entries.value.filter(r=>r.data.parent===n).at(-1)
  return ({implement:5,efficacy:6,follow:7})[last?.type]||4
}
const label=(k,v)=>lists[k]?v.map(i=>lists[k][i-1]).join(' · '):k==='practice'?store.list.find(p=>p.id===v)?.nombre:k==='effective'?v?'Eficaz':'No eficaz':String(v)
const extra={revision:'Versión',criterion:'Criterio',weight:'Peso',state:'Dictamen',effective:'Resultado',svc:'Cadena de valor',dimensiones:'Dimensiones',principios:'Principios'}
</script>
<template>
 <template v-if="S.a">
 <h1>{{title}}</h1><p>{{S.a.plan.org}} · {{S.a.plan.service}}</p>
 <template v-if="allowed.length&&!S.a.closed">
  <label>Operación<select v-model="type"><option v-for="t of allowed" :value="t">{{forms[t].title}}</option></select></label>
  <p v-if="type==='maturity'">Escala interna de TRAZA, independiente del dictamen. Registra antes la prueba aplicable y su evidencia. Para un lote, añade cada ficha y confirma al final.</p>
  <p v-if="type==='cir'">Las cuatro primeras etapas se documentan al crear la iniciativa. El responsable registra la implementación, el supervisor verifica el KPI tras la observación y el responsable documenta la continuidad.</p>
  <section v-if="queue.length" class="card">
    <div v-for="(x,i) of queue" class="row">{{label('practice',x.practice)}} · {{x.initial}} → {{x.reached}} / {{x.target}} <button @click="queue.splice(i,1)">Retirar</button></div>
    <button class="primary" @click="save" :disabled="S.busy">Confirmar lote ({{queue.length}})</button>
  </section>
  <form v-if="spec" class="card work-grid" :key="type" @submit.prevent="type==='maturity'&&queue.length?add():save()">
    <p class="wide" v-if="current">{{current.nombre}} · v{{current.revision}} · {{current.criterio}} · {{current.evidencia}}</p>
    <label v-for="(text,k) of spec.fields" :key="k">{{text}}{{spec.required?.includes(k)?' *':''}}
      <select :name="k" v-if="choices(k)" v-model="draft[k]" :required="spec.required?.includes(k)"><option value="">Seleccionar…</option><option v-for="[v,l] of choices(k)" :value="v">{{l}}</option></select>
      <input :name="k" v-else-if="['start','due','date','expiry','reviewDate'].includes(k)" v-model="draft[k]" type="date" :required="spec.required?.includes(k)">
      <input :name="k" v-else-if="['result','baseline','objective','days','rto','rpo','recovery','loss','satisfaction'].includes(k)" type="number" :step="k==='days'?1:'any'" v-model.number="draft[k]" :required="spec.required?.includes(k)">
      <textarea :name="k" v-else v-model.trim="draft[k]" :required="spec.required?.includes(k)" maxlength="600" rows="2"/>
    </label>
    <fieldset v-for="k of spec.links"><legend>{{extra[k]}}</legend>
      <label v-for="(l,i) of lists[k]"><input type="checkbox" v-model="draft[k]" :value="i+1"> {{l}}</label>
    </fieldset>
    <div class="row wide">
      <button class="primary" :disabled="S.busy">{{queue.length?'Añadir al lote':'Guardar registro'}}</button>
      <button type="button" v-if="type==='maturity'&&!queue.length" @click="$event.target.form.reportValidity()&&add()">Preparar lote</button>
    </div>
  </form>
  <p role="alert" v-if="error">{{error}}</p>
 </template>
 <h2>Historial · {{history.length}}</h2>
 <details v-for="r of history" :key="r.num">
   <summary>R{{r.num}} · {{forms[r.type]?.title}} · {{r.data.title||r.data.policy||r.data.flow||label('practice',r.data.practice)}} · {{r.time.slice(0,10)}} · @{{r.user}} {{r.imported?'(importado sin autenticar)':''}}</summary>
   <ol v-if="r.type==='cir'"><li v-for="(l,i) in seed.stages">{{i<stage(r.num)?'✓':'○'}} {{l}}</li></ol>
   <p v-if="r.type==='continuity'">RTO {{r.data.recovery<=r.data.rto?'logrado':'excedido'}} · RPO {{r.data.loss<=r.data.rpo?'logrado':'excedido'}}</p>
   <p v-if="r.type==='configuration'">{{r.data.cmdb===r.data.inventory?'Valores coincidentes':'Diferencia con inventario'}}</p>
   <p v-for="(v,k) of r.data"><b>{{forms[r.type]?.fields[k]||extra[k]||k}}</b> · {{label(k,v)}}</p>
 </details>
 </template>
</template>
