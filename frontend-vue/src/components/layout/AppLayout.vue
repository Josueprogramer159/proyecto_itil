<script setup>
import { useRoute } from 'vue-router'
import { computed } from 'vue'
import { S, tick, canEdit } from '../../engine/state.js'
import { emptyAuditsHtml } from '../../engine/auth.js'
import AppSidebar from './AppSidebar.vue'
import AppHeader from './AppHeader.vue'
import AuditSelector from '../audits/AuditSelector.vue'
import ModalDialog from '../ui/ModalDialog.vue'

defineProps({ simulation: { type: Boolean, default: false } })

const route = useRoute()
const empty = computed(() => {
  tick.value
  return !S.a && !S.simulation && route.path !== '/usuarios' ? emptyAuditsHtml() : ''
})
const environment = computed(() => S.simulation ? 'Simulación · datos ficticios' : 'Versión 5.0 · Local')
</script>

<template>
  <aside>
    <strong>
      <svg width="36" height="38" viewBox="0 0 36 38"><path fill="#35d6bb" d="M18 0L35 6V18Q34 30 18 38Q1 30 1 18V6Z"/><path d="M9 18l6 6 12-13" fill="none" stroke="#10273f" stroke-width="4"/></svg>
      Traza
    </strong>
    <nav><AppSidebar :simulation="simulation" /></nav>
    <nav v-if="!simulation" aria-label="Práctica">
      <small>Formación</small>
      <a id="practice" href="/simulacion" target="_blank" rel="noopener noreferrer"
        title="Abrir la simulación en otra pestaña">
        <span aria-hidden="true">▷</span> Simulación <span aria-hidden="true">↗</span>
      </a>
    </nav>
    <div v-else class="practice-label">Simulación · datos ficticios</div>
    <small>{{ environment }}</small>
  </aside>
  <main>
    <header id="top">
      <AppHeader :simulation="simulation" />
      <AuditSelector v-if="S.a" :simulation="simulation" />
    </header>
    <section>
      <div v-if="empty" v-safe="empty"></div>
      <router-view v-else></router-view>
    </section>
  </main>
  <ModalDialog />
  <div id="msg" role="status"></div>
</template>
