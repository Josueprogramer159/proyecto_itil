<script setup>
import {computed,onMounted} from 'vue'
import {S} from '../../engine/state'
import {today} from '../../domain'
import {useCatalog} from '../../stores/catalog'
import {analyze} from '../../../../shared/analytics.mjs'
import seed from '../../../../shared/itil.json'
import forms from '../../../../shared/records.json'
const props=defineProps({mode:{type:String,default:'Panel'}})
const store=useCatalog()
onMounted(store.refresh)
const d=computed(()=>S.a)
const a=computed(()=>analyze(d.value,store.list,today()))
const show=(...m)=>['Técnico','Panel',...m].includes(props.mode)
const dims=computed(()=>seed.dimensions.map((name,i)=>({name,...a.value.by('dimensiones',i+1),
  affected:new Set((d.value.records||[]).filter(r=>r.type==='classify'&&r.data.dimensiones?.includes(i+1)).map(r=>r.data.finding)).size})))
const service=computed(()=>seed.svc.map((name,i)=>({name,...a.value.by('svc',i+1),
  codes:store.list.filter(p=>p.svc.includes(i+1)).map(p=>p.codigo).join(', ')})))
const categories=computed(()=>['GG','GS','GT'].map(name=>({name,...a.value.group(store.list.filter(p=>p.categoria===name&&(p.activa||d.value.tests[p.id])))})))
const fmt=n=>n??'—'
const tone=row=>row.reached===null?'unknown':row.reached>=row.target?'cool':row.target-row.reached>=2?'hot':'warm'
const rows=computed(()=>store.list.map(p=>({...p,...a.value.group([p]),m:a.value.history.findLast(r=>r.data.practice===p.id)})))
const revisions=computed(()=>[...new Set(a.value.history.map(r=>store.list.find(p=>p.id===r.data.practice)?.codigo+' v'+r.data.revision))].join(', '))
</script>
<template>
 <div class="insight" v-if="d&&store.list.length">
  <article class="card">
   <h2>{{mode}} · {{d.plan.service}}</h2>
   <p>{{today()}} · {{d.plan.org}} · {{d.id}} · {{d.plan.auditor}}</p>
   <p>Alcance · {{d.plan.scope}} · Criterios de madurez usados · {{revisions||'Sin mediciones'}}</p>
   <div class="metrics">
    <div><b class="big">{{a.all.done}} / {{a.all.count}}</b> Prácticas evaluadas de las aplicables</div>
    <div><b class="big">{{fmt(a.all.reached)}} / 5</b>Madurez · {{a.all.measured}} mediciones vigentes</div>
    <div><b class="big">{{a.proof}} / {{a.tests}}</b>Pruebas aplicables con evidencia</div>
    <div><b class="big">{{a.effective}} / {{a.verified}}</b>Mejoras eficaces de las verificadas</div>
   </div>
   <p>{{a.open}} abiertos · {{a.closed}} verificados · {{a.late}} vencidos · Tiempo medio de cierre {{fmt(a.days)}} días</p>
   <p>Madurez ponderada por peso de revisión · Inicial {{fmt(a.all.initial)}} → alcanzada {{fmt(a.all.reached)}} · Meta {{fmt(a.all.target)}} · {{a.all.count-a.all.measured}} sin medir.</p>
   <small>Se excluyen los «No aplica». Solo cuentan mediciones locales con dictamen aplicable. Los guiones indican ausencia de datos. El cierre medio exige fechas autenticadas. El modelo interno no implica certificación.</small>
  </article>
  <template v-if="show('Ejecutivo','Madurez','Dimensiones')">
   <h2>Madurez por categoría y dimensión</h2>
   <p>Mapa de calor · rojo para brechas de dos niveles o más, amarillo para brechas menores, verde para meta alcanzada, gris sin medición.</p>
   <div class="work-grid">
    <article class="card" v-for="r of [...categories,...dims]" :key="r.name" :class="tone(r)">
      <b>{{r.name}}</b><p>Inicial {{fmt(r.initial)}} · Actual {{fmt(r.reached)}} · Meta {{fmt(r.target)}}</p>
      <progress :value="r.done" :max="r.count||1" :aria-label="r.name"/>
      {{r.done}} / {{r.count}} evaluadas · {{r.measured}} medidas
      <p v-if="r.affected!==undefined">{{r.affected}} hallazgos clasificados</p>
    </article>
   </div>
  </template>
  <article v-if="['Madurez','Técnico'].includes(mode)" class="card scroll">
   <h2>Madurez por práctica</h2>
   <table><thead><tr><th>Práctica</th><th>Dictamen</th><th>Inicial</th><th>Actual</th><th>Meta</th><th>Revisión y responsable</th></tr></thead>
    <tbody><tr v-for="p in rows"><td>{{p.codigo}} · {{p.nombre}}</td><td>{{d.tests[p.id]?.state||'Pendiente'}}</td><td>{{fmt(p.initial)}}</td><td>{{fmt(p.reached)}}</td><td>{{fmt(p.target)}}</td><td>{{p.m?'v'+p.m.data.revision+' · @'+p.m.user:'—'}}</td></tr></tbody></table>
   <h3>Evolución de mediciones</h3>
   <p v-for="r in a.history">{{r.data.date}} · {{store.list.find(p=>p.id===r.data.practice)?.nombre}} · {{r.data.initial}} → {{r.data.reached}} / {{r.data.target}} · E{{r.data.evidence}} · {{r.data.reason}}</p>
  </article>
  <article class="card" v-if="show('Trazabilidad SVC','Ejecutivo')">
    <h2>Cadena de valor · cobertura por actividad</h2>
    <div v-for="r in service" class="line"><b>{{r.name}}</b> · {{r.done}} / {{r.count}} · {{r.coverage===null?'Sin alcance':r.coverage===100?'Cubierta':'Cobertura incompleta'}}
      <progress :value="r.done" :max="r.count||1" :aria-label="r.name"/><small v-if="mode!=='Ejecutivo'">{{r.codes}}</small>
    </div>
    <p v-for="r of (d.records||[]).filter(r=>r.data.svc?.length)">{{r.data.flow}} · {{r.data.svc.map(i=>seed.svc[i-1]).join(' · ')}} · {{r.data.action}}</p>
  </article>
  <article class="card" v-if="show('Ejecutivo','Hallazgos')">
    <h2>Riesgos por impacto × probabilidad</h2>
    <div class="line" v-for="h in a.risks.slice(0,['Panel','Ejecutivo'].includes(mode)?3:undefined)">
      <b>H{{h.n}} · {{h.risk}}/25 · {{h.state}}</b> · {{h.owner}} · {{h.due}}<p>{{h.condition}} · {{h.rec}}</p>
      <p v-if="mode==='Hallazgos'">{{h.criterion}} · {{h.cause}} · {{h.effect}} · {{h.notes}}</p>
    </div>
    <p v-if="!a.risks.length">Sin hallazgos registrados</p>
  </article>
  <article class="card" v-if="['Mejora continua','Técnico'].includes(mode)">
    <h2>Registros y seguimiento</h2>
    <template v-for="(r,i) in d.records">
      <div class="line" v-if="mode==='Técnico'||['cir','implement','efficacy','follow'].includes(r.type)">
        <b>R{{i+1}} · {{forms[r.type]?.title}} · @{{r.user}} · {{r.time.slice(0,10)}} {{r.imported?'· Importado':''}}</b>
        <p v-for="(v,k) of r.data">{{forms[r.type]?.fields[k]||k}} · {{k==='effective'?(v?'Eficaz':'No eficaz'):v}}</p>
      </div>
    </template>
  </article>
 </div>
</template>
