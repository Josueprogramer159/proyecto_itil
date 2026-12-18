<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useAuthStore } from '../../stores/auth.js'

const auth = useAuthStore()

const busy   = ref(false)
const error  = ref('')
const caps   = ref(false)
const show   = ref(false)
const values = reactive({ login: '', name: '', password: '', confirm: '' })

const setup = computed(() => auth.mode === 'setup')
const label = computed(() => setup.value ? 'Crear cuenta de administración' : 'Entrar')

onMounted(() => {
  try {
    const saved = sessionStorage.getItem('traza.login')
    if (saved && !setup.value) values.login = saved
  } catch {}
})

const score = computed(() => {
  const v = values.password
  let s = 0
  if (v.length >= 12) s++
  if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++
  if (/\d/.test(v)) s++
  if (/[^\w\s]/.test(v) || v.length >= 20) s++
  return s
})
const strength = computed(() => {
  const labels = ['Muy corta', 'Débil', 'Aceptable', 'Buena', 'Excelente']
  const v = values.password
  return v ? labels[score.value] + ' · longitud ' + v.length + ' de 12 a 128'
           : 'La contraseña necesita al menos 12 caracteres.'
})
const match = computed(() =>
  values.confirm
    ? values.password === values.confirm ? 'Las contraseñas coinciden.' : 'Todavía no coinciden.'
    : ''
)

function detect(ev) { if (ev.getModifierState) caps.value = !!ev.getModifierState('CapsLock') }

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await auth.login(setup.value, { ...values })
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <!-- Pantalla completa siempre centrada, independiente del layout principal -->
  <div class="auth-screen">

    <!-- Estado: comprobando servidor -->
    <div v-if="auth.mode === 'busy'" class="auth-card">
      <div class="auth-logo">
        <svg width="52" height="55" viewBox="0 0 36 38" aria-hidden="true">
          <path fill="#35d6bb" d="M18 0L35 6V18Q34 30 18 38Q1 30 1 18V6Z"/>
          <path d="M9 18l6 6 12-13" fill="none" stroke="#10273f" stroke-width="4"/>
        </svg>
      </div>
      <div class="auth-spinner"></div>
      <h2>Verificando servidor…</h2>
      <p>Conectando con Traza ITIL</p>
    </div>

    <!-- Estado: sin cuenta de administración -->
    <div v-else-if="auth.mode === 'waiting'" class="auth-card">
      <div class="auth-logo">
        <svg width="52" height="55" viewBox="0 0 36 38" aria-hidden="true">
          <path fill="#35d6bb" d="M18 0L35 6V18Q34 30 18 38Q1 30 1 18V6Z"/>
          <path d="M9 18l6 6 12-13" fill="none" stroke="#10273f" stroke-width="4"/>
        </svg>
        <span class="auth-brand-name">Traza · Auditoría ITIL</span>
      </div>
      <h2>Servidor en espera</h2>
      <p>Aún no existe la cuenta de administración.<br>Créala desde el equipo servidor en <code>http://127.0.0.1:8787</code>.</p>
      <button class="primary auth-btn" @click="auth.load()">Volver a intentar</button>
    </div>

    <!-- Estado: login o setup -->
    <div v-else class="auth-card">

      <!-- Logo + nombre -->
      <div class="auth-logo">
        <svg width="52" height="55" viewBox="0 0 36 38" aria-hidden="true">
          <path fill="#35d6bb" d="M18 0L35 6V18Q34 30 18 38Q1 30 1 18V6Z"/>
          <path d="M9 18l6 6 12-13" fill="none" stroke="#10273f" stroke-width="4"/>
        </svg>
        <span class="auth-brand-name">Traza · Auditoría ITIL</span>
      </div>
      <p class="auth-subtitle">{{ setup ? 'Configuración inicial del servidor' : 'Acceso al espacio de trabajo' }}</p>

      <form @submit.prevent="submit" class="auth-form" novalidate>

        <!-- Setup: usuario en minúsculas -->
        <label v-if="setup" class="auth-field">
          <span>Usuario en minúsculas</span>
          <input v-model="values.login" name="login" type="text"
            required minlength="3" maxlength="24"
            autocomplete="username" autocapitalize="none"
            pattern="[a-z][a-z0-9._\-]{2,23}"
            placeholder="usuario">
        </label>

        <!-- Login: usuario -->
        <label v-else class="auth-field">
          <span>Usuario</span>
          <input v-model="values.login" name="login" type="text"
            required minlength="3" maxlength="24"
            autocomplete="username" autocapitalize="none"
            placeholder="usuario">
        </label>

        <!-- Setup: nombre completo -->
        <label v-if="setup" class="auth-field">
          <span>Nombre y apellido</span>
          <input v-model="values.name" name="name" type="text"
            required minlength="4" maxlength="48"
            placeholder="Nombre Apellido">
        </label>

        <!-- Contraseña -->
        <label class="auth-field auth-pass-wrap">
          <span>Contraseña</span>
          <div class="auth-pass-row">
            <input v-model="values.password" name="password"
              :type="show ? 'text' : 'password'"
              :required="true"
              :minlength="setup ? 12 : 1"
              maxlength="128"
              :autocomplete="setup ? 'new-password' : 'current-password'"
              @keydown="detect" @keyup="detect"
              placeholder="••••••••••••">
            <button type="button" class="auth-peek" @click="show = !show"
              :aria-label="show ? 'Ocultar contraseña' : 'Mostrar contraseña'">
              {{ show ? '🙈' : '👁' }}
            </button>
          </div>
          <p v-if="caps" class="auth-hint warn-text">⚠ Bloq Mayús activado</p>
          <div v-if="setup" class="auth-meter" :data-score="score" aria-hidden="true">
            <i v-for="n in 4" :key="n" :class="{ on: n <= score }"></i>
          </div>
          <p v-if="setup" class="auth-hint">{{ strength }}</p>
        </label>

        <!-- Confirmar contraseña (solo setup) -->
        <label v-if="setup" class="auth-field">
          <span>Confirmar contraseña</span>
          <input v-model="values.confirm" name="confirm" type="password"
            required autocomplete="new-password" placeholder="••••••••••••">
          <p v-if="values.confirm" class="auth-hint"
            :class="{ 'good-text': values.password === values.confirm, 'bad-text': values.password !== values.confirm }">
            {{ match }}
          </p>
        </label>

        <!-- Error -->
        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>

        <!-- Submit -->
        <button type="submit" class="primary auth-btn" :disabled="busy">
          <span v-if="busy" class="auth-spin-sm"></span>
          {{ busy ? 'Verificando…' : label }}
        </button>

      </form>

      <!-- Pie -->
      <p class="auth-foot">
        Sesión de 8 horas · bitácora por cuenta ·
        {{ setup ? 'sin contraseña predeterminada' : 'acceso local' }}
        <template v-if="!setup">
          · <a href="/simulacion" target="_blank" rel="noopener noreferrer">modo de formación ↗</a>
        </template>
      </p>
    </div>

  </div>
</template>
