<script setup>
import { computed } from 'vue'
import { S, tick, canEdit } from '../../engine/state.js'
import { useAuditsStore } from '../../stores/audits.js'
import { plan } from '../../engine/forms.js'
import { runSim } from '../../engine/sim.js'

defineProps({ simulation: { type: Boolean, default: false } })
const audits = useAuditsStore()

const options = computed(() => {
  tick.value
  return S.all.map(d => ({
    label: (d.demo || d.sim ? 'Demo · ' : '') + d.plan.org + ' / ' + d.plan.service + ' · ' + d.id.slice(0, 6),
    selected: d === S.a
  }))
})
</script>

<template>
  <div class="row">
    <select aria-label="Expediente" @change="audits.select(S.all[$event.target.selectedIndex])">
      <option v-for="option in options" :key="option.label" :selected="option.selected ? true : undefined">
        {{ option.label }}
      </option>
    </select>
    <button v-if="simulation" class="primary" @click="runSim()">Repetir simulación</button>
    <button v-else-if="canEdit()" class="primary" @click="plan(true)">＋ Nueva auditoría</button>
  </div>
</template>
