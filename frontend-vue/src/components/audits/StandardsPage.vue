<script setup>
import {onMounted,ref} from 'vue'
import {api} from '../../api'
import {isAdmin} from '../../engine/state'
import {today} from '../../domain'
import {useCatalog} from '../../stores/catalog'
const store=useCatalog(), draft=ref({}),list=ref([]),msg=ref('')
async function load(save=false){
  try{list.value=await api('mappings',save?draft.value:{});draft.value={};msg.value=save?'Referencia registrada':''}
  catch(e){msg.value=e.message}
}
onMounted(()=>{store.refresh();load()})
</script>
<template>
 <h1>Referencias normativas</h1>
 <p>Biblioteca común. No incluyas información de expedientes. Las relaciones son análisis internos, no acreditan cumplimiento ni certificación. Contrasta la fuente y la edición antes de registrar.</p>
 <form class="card work-grid" v-if="isAdmin()" @submit.prevent="load(true)">
  <label>Norma<input required list="standards" v-model.trim="draft.nombre" maxlength="90"></label>
  <datalist id="standards"><option v-for="n of ['ISO/IEC 27001','ISO/IEC 20000-1','COBIT','NIST CSF','SOC 2','PCI DSS']">{{n}}</option></datalist>
  <label>Edición<input required v-model.trim="draft.edicion" maxlength="60"></label>
  <label>Control o cláusula<input required v-model.trim="draft.referencia" maxlength="120"></label>
  <label>Práctica<select required v-model="draft.practica"><option v-for="p of store.list" :value="p.id">{{p.nombre}}</option></select></label>
  <label>Cobertura<select required v-model="draft.cobertura"><option v-for="n of ['Total','Parcial','Indirecta']">{{n}}</option></select></label>
  <label>Justificación<textarea required minlength="8" maxlength="600" v-model.trim="draft.motivo"/></label>
  <label>Fuente HTTPS<input type="url" required v-model.trim="draft.fuente" maxlength="512"></label>
  <label>Revisión<input type="date" required :max="today()" v-model="draft.revision"></label>
  <button class="primary">Registrar referencia</button>
 </form>
 <p role="status">{{msg}}</p>
 <article class="card line" v-for="m of list" :key="m.id">
  <h2>{{m.nombre}} {{m.edicion}} · {{m.referencia}} → {{m.codigo}}</h2>
  <p>{{m.cobertura}} · {{m.motivo}}</p><a :href="m.fuente" target="_blank" rel="noopener noreferrer">Consultar fuente</a> · {{m.revision}} · @{{m.autor}}
 </article>
</template>
