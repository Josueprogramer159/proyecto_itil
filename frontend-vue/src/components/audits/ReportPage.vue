<script setup>
import {ref} from 'vue'
import {usePageSection} from '../../composables/usePage'
import {S} from '../../engine/state'
import {printReport} from '../../engine/evidence'
import {signatureSection} from '../../engine/report'
import Analytics from './Analytics.vue'
const html=usePageSection(6),mode=ref('Original')
</script>
<template>
 <template v-if="S.a">
  <div v-if="!S.simulation" class="row noprint">
    <h1>Informe</h1>
    <label>Formato<select v-model="mode"><option v-for="m in ['Original','Técnico','Ejecutivo','Madurez','Dimensiones','Hallazgos','Mejora continua','Trazabilidad SVC']">{{m}}</option></select></label>
    <button v-if="mode!=='Original'" @click="printReport()">Imprimir / Guardar PDF</button>
  </div>
  <div v-if="mode==='Original'||mode==='Técnico'" v-safe="html"></div>
  <Analytics v-if="mode!=='Original'" :mode="mode"/>
  <div v-if="!['Original','Técnico'].includes(mode)" v-safe="signatureSection(S.a)"></div>
 </template>
</template>
