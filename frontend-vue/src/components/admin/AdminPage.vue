<script setup>
import { computed, onMounted } from 'vue'
import { S, tick, isAdmin } from '../../engine/state.js'
import { adminSection } from '../../engine/auth.js'
import { administration } from '../../engine/auth.js'

const html = computed(() => {
  tick.value
  return S.directory.length ? adminSection() : ''
})
onMounted(() => { if (isAdmin() && !S.directory.length) administration() })
</script>

<template>
  <div v-if="html" v-html="html"></div>
  <div v-else class="card"><p>Cargando cuentas y actividad…</p></div>
</template>
