<script setup>
import { ref, computed } from 'vue'
import { S, tick, isAdmin } from '../../engine/state.js'
import { refresh, administration, changePassword, logout } from '../../engine/auth.js'
import { runSim, pickCharacter } from '../../engine/sim.js'
import { useAlerts } from '../../composables/useAlerts.js'

defineProps({ simulation: { type: Boolean, default: false } })

const open = ref(false)
const { alerts, openAlerts } = useAlerts()

const initials = computed(() => {
  tick.value
  const name = S.account?.name || ''
  return name.trim().split(/\s+/).map(w => w[0].toUpperCase()).slice(0, 2).join('')
})

function toggle() { open.value = !open.value }
function close() { open.value = false }
function action(fn) { close(); fn() }
function outside(ev) {
  const wrap = document.getElementById('profileWrap')
  if (wrap && !wrap.contains(ev.target)) close()
  else document.addEventListener('click', outside, { once: true })
}
function openMenu() {
  open.value = true
  document.addEventListener('click', outside, { once: true })
}
</script>

<template>
  <div class="row" style="gap:10px">
    <template v-if="simulation">
      <span class="tag">Personaje ficticio</span>
      <select aria-label="Personaje de simulación" @change="pickCharacter($event.target.selectedIndex)">
        <option v-for="(u, i) in S.team" :key="u.login" :selected="u === S.account ? true : undefined">
          {{ u.name }} · {{ u.role }}
        </option>
      </select>
      <button v-if="S.a" @click="openAlerts()">Avisos</button>
    </template>
    <template v-else>
      <button v-if="alerts.length" class="icon-btn" @click="openAlerts()"
        :aria-label="'Avisos (' + alerts.length + ')'" title="Avisos">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        <span class="avatar-badge">{{ alerts.length }}</span>
      </button>
      <div class="profile-wrap" id="profileWrap">
        <button class="avatar-btn" @click="openMenu" aria-haspopup="true"
          :aria-expanded="String(open)" aria-label="Menú de cuenta" id="avatarBtn" :title="S.account?.name || ''">
          <span class="avatar-initials">{{ initials }}</span>
        </button>
        <div class="profile-menu" v-if="open" id="profileMenu">
          <div class="profile-info">
            <div class="avatar-lg"><span>{{ initials }}</span></div>
            <div>
              <b>{{ S.account?.name }}</b>
              <p>@{{ S.account?.login }}</p>
              <span class="tag ok" style="font-size:11px">{{ S.account?.role }}</span>
            </div>
          </div>
          <div class="profile-actions">
            <button class="menu-item" @click="action(refresh)">↻  Actualizar</button>
            <button v-if="isAdmin()" class="menu-item" @click="action(administration)">👥  Usuarios</button>
            <button class="menu-item" @click="action(changePassword)">🔒  Cambiar contraseña</button>
            <hr class="menu-sep">
            <button class="menu-item menu-danger" @click="action(logout)">Cerrar sesión</button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
