<script setup>
import {S,canReview,canEdit} from '../../engine/state'
import {targets,today,sev,risk} from '../../domain'
import {finding} from '../../engine/findings'
import {evidence,downloadProof} from '../../engine/evidence'
import {files} from '../../engine/model'
function participated(i){
  return S.a.log.some(x=>x.user.endsWith('(@'+S.account.login+')')&&(x.action.startsWith('Hallazgo H'+(i+1)+' ')||x.action.startsWith('Copia importada')))
}
const correction=i=>S.a.files.findIndex(f=>f.correction===i)
const verifier=i=>S.a.log.find(x=>x.action.startsWith('Corrección H'+(i+1)+' verificada ·'))?.user||'Antecedente sin autenticar'
</script>
<template>
 <template v-if="S.a">
  <div class="row"><h1>Hallazgos · {{S.a.finds.length}}</h1><button class="primary" v-if="canEdit()&&!S.a.closed" @click="finding()">＋ Hallazgo</button></div>
  <p>Riesgo = impacto × probabilidad · Bajo 1–4 · Medio 5–9 · Alto 10–15 · Crítico 16–25</p>
  <article class="card line" v-for="(h,i) in S.a.finds" :key="i">
    <div class="row"><h2>H{{i+1}} · {{targets[h.target]}}</h2><span class="tag" :class="{bad:risk(h)>=10}">{{sev(h)}} · {{risk(h)}}/25</span></div>
    <progress :value="h.state==='Verificado'?3:h.state==='En proceso'?2:1" max="3" :aria-label="h.state"/> {{h.state}} · {{h.owner}} · {{h.due}}
    <span v-if="h.state!=='Verificado'&&h.due<today()" class="tag bad">Vencido</span>
    <p>{{h.condition}} · Criterio {{h.criterion}}</p><p>Causa · {{h.cause}} · Efecto · {{h.effect}}</p>
    <p>Acción · {{h.rec}} · Verificación · {{h.notes}}</p>
    <p>Seguimiento · {{S.a.schedule?.items['H'+(i+1)]?.owner||'Sin asignar'}}</p>
    <template v-if="correction(i)>=0">
      <p>{{verifier(i)}} · {{S.a.files[correction(i)].date}} · {{S.a.files[correction(i)].desc}}</p>
      <button @click="downloadProof(correction(i))">Descargar corrección E{{correction(i)+1}}</button>
    </template>
    <div class="row" v-else-if="!S.a.closed">
      <button v-if="canEdit()" @click="finding(i)">Editar y dar seguimiento</button>
      <button v-if="!files(h.target).length&&canEdit()" @click="evidence(h.target)">Adjuntar evidencia original</button>
      <template v-else-if="canReview()&&files(h.target).length">
        <span v-if="participated(i)" class="tag">Requiere otro revisor</span>
        <button v-else @click="evidence(h.target,i)">Verificar corrección</button>
      </template>
    </div>
  </article>
 </template>
</template>
