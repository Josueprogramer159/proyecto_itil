<script setup>
import {ref,computed,onMounted} from 'vue'
import {S,canEdit,isAdmin} from '../../engine/state'
import {usePageSection} from '../../composables/usePage'
import {useCatalog} from '../../stores/catalog'
import {test} from '../../engine/forms'
import {finding} from '../../engine/findings'
import {evidence} from '../../engine/evidence'
import {notice} from '../../engine/model'
import seed from '../../../../shared/itil.json'
const html=usePageSection(2), catalog=useCatalog()
const q=ref(''), group=ref(''), dimension=ref(''), svc=ref(''), active=ref(''), critical=ref(''), edit=ref(null)
onMounted(catalog.refresh)
const matches=computed(()=>catalog.list.filter(p=>
  (!group.value||group.value===p.categoria)&&(!dimension.value||p.dimensiones.includes(dimension.value))&&
  (!svc.value||p.svc.includes(svc.value))&&(active.value===''||active.value===p.activa)&&
  (!critical.value||critical.value===p.criticidad)&&
  (p.codigo+' '+p.nombre+' '+p.criterio).toLowerCase().includes(q.value.toLowerCase())))
const windowScroll=()=>window.scrollTo(0,0)
async function save(){
  try{await catalog.configure(edit.value);edit.value=null;notice('Versión guardada')}
  catch(e){notice(e.message)}
}
</script>
<template>
 <div v-if="S.simulation" v-safe="html"></div>
 <template v-else-if="S.a">
  <h1>Prácticas ITIL · {{matches.length}} de 34</h1>
  <p>{{S.a.plan.service}} · Códigos, pesos y criterios internos de TRAZA. Las prácticas adicionales entran al alcance al registrar pruebas o evidencias.</p>
  <div class="work-grid card">
    <label>Buscar<input type="search" v-model.trim="q" placeholder="Nombre, criterio o código"></label>
    <label>Categoría<select v-model="group"><option value="">Todas</option><option>GG</option><option>GS</option><option>GT</option></select></label>
    <label>Dimensión<select v-model="dimension"><option value="">Todas</option><option v-for="(x,i) in seed.dimensions" :value="i+1">{{x}}</option></select></label>
    <label>Cadena de valor<select v-model="svc"><option value="">Todas</option><option v-for="(x,i) in seed.svc" :value="i+1">{{x}}</option></select></label>
    <label>Estado<select v-model="active"><option value="">Todos</option><option :value="1">Activa</option><option :value="0">Inactiva</option></select></label>
    <label>Criticidad<select v-model="critical"><option value="">Todas</option><option v-for="n in 5" :value="n">{{n}}</option></select></label>
  </div>
  <form v-if="edit" class="card work-grid" @submit.prevent="save">
    <h2>{{edit.nombre}} · Nueva revisión</h2>
    <label>Criterio<textarea required v-model="edit.criterio" minlength="8" maxlength="180"/></label>
    <label>Evidencias<textarea required v-model="edit.evidencia" maxlength="255"/></label>
    <label>Peso<input required v-model.number="edit.peso" type="number" min="1" max="100"></label>
    <label>Criticidad<input required v-model.number="edit.criticidad" type="number" min="1" max="5"></label>
    <fieldset><legend>Dimensiones del criterio</legend><label v-for="(x,i) of seed.dimensions"><input type="checkbox" :value="i+1" v-model="edit.criterionDimensions">{{x}}</label></fieldset>
    <label><input type="checkbox" v-model="edit.activa"> Activa</label>
    <button class="primary">Publicar revisión</button><button type="button" @click="edit=null">Cancelar</button>
  </form>
  <div class="grid">
    <article v-for="p of matches" :key="p.id" class="card">
      <small>{{p.codigo}} · v{{p.revision}} · Peso {{p.peso}} · Criticidad {{p.criticidad}}</small>
      <h2>{{p.nombre}}</h2><span class="tag">{{p.activa?S.a.tests[p.id]?.state||'Pendiente':'Inactiva'}}</span>
      <p>{{p.proposito}}. {{p.criterio}}</p><p><b>Evidencia sugerida</b> · {{p.evidencia}}</p>
      <details><summary>Dimensiones, SVC y principios</summary><p>{{p.dimensiones.map(i=>seed.dimensions[i-1]).join(' · ')}}</p><p>{{p.svc.map(i=>seed.svc[i-1]).join(' · ')}}</p><p>{{p.principios.map(i=>seed.principles[i-1]).join(' · ')}}</p></details>
      <template v-if="S.a.tests[p.id]"><p>{{S.a.tests[p.id].sample}} · {{S.a.tests[p.id].criterion}}</p><p>{{S.a.tests[p.id].result}} · {{S.a.tests[p.id].reason}}</p></template>
      <details v-if="S.a.records?.some(r=>r.type==='assessment'&&r.data.practice===p.id)">
        <summary>Historial de evaluaciones</summary>
        <p v-for="r of S.a.records.filter(r=>r.type==='assessment'&&r.data.practice===p.id)">{{r.time.slice(0,10)}} · @{{r.user}} {{r.imported?'(importado)':''}} · v{{r.data.revision}} · {{r.data.criterion}} · {{r.data.state}} · {{r.data.result}} · {{r.data.reason}}</p>
      </details>
      <div class="row">
        <template v-if="p.activa&&canEdit()&&!S.a.closed">
          <button class="primary" @click="test(p.id,p.criterio)">Evaluar</button>
          <button @click="evidence(p.id)">Evidencia</button>
          <button v-if="S.a.tests[p.id]&&S.a.tests[p.id].state!=='No aplica'" @click="finding(-1,p.id)">Hallazgo</button>
        </template>
        <button v-if="!p.activa&&canEdit()&&!S.a.closed&&(p.id<6||S.a.tests[p.id]||S.a.files.some(f=>+f.target===p.id))" @click="test(p.id,p.criterio,true)">Justificar exclusión</button>
        <button v-if="isAdmin()"  @click="edit={...p,activa:!!p.activa};windowScroll()">Configurar</button>
      </div>
    </article>
  </div>
 </template>
</template>
