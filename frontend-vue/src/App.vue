<script setup>
import { computed, watchEffect } from 'vue'
import { S, tick } from './engine/state.js'
import AppLayout from './components/layout/AppLayout.vue'
import LoginPage from './components/auth/LoginPage.vue'

// Muestra el login siempre que no haya sesión activa (incluye estado 'busy' inicial)
const guest = computed(() => {
  tick.value
  return !S.simulation && !S.account
})

watchEffect(() => {
  document.body.classList.toggle('guest', guest.value)
})
</script>

<template>
  <LoginPage v-if="guest" />
  <AppLayout v-else :simulation="false" />
</template>
