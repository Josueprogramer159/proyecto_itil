import { ensure, today } from '../domain.js'
import { S, rerender, view, goAdmin, isAdmin, canImport } from './state.js'
import { api } from '../api.js'
import { e, btn, line, tag, notice } from './model.js'
import { field } from './fields.js'
import { modal, enhanceAuth } from './modal.js'
import { streamChanges, queueSync } from './timeline.js'

export const roles = ['Administrador', 'Auditor', 'Revisor', 'Lector']

export const shield = '<svg width="54" height="57" viewBox="0 0 36 38" aria-hidden="true"><path fill="#35d6bb" d="M18 0L35 6V18Q34 30 18 38Q1 30 1 18V6Z"/><path d="M9 18l6 6 12-13" fill="none" stroke="#10273f" stroke-width="4"/></svg>'

export function newCredentials() {
  return field('login', 'Usuario en minúsculas', '', 'text', 3, 24, 'autocomplete="username" pattern="[a-z][a-z0-9._\\-]{2,23}"') +
    field('name', 'Nombre y apellido', '', 'text', 4, 48) + passwordFields()
}

export function passwordFields() {
  return field('password', 'Contraseña de 12 a 128 caracteres', '', 'password', 0, 0, 'minlength="12" maxlength="128" autocomplete="new-password"') +
    field('confirm', 'Confirmar contraseña', '', 'password', 0, 0, 'autocomplete="new-password"')
}

// Devuelve el estado del acceso: 'login' | 'setup' | 'waiting'.
export async function signIn() {
  S.account = null
  S.sessionKey = ''
  S.a = null
  S.all = []
  S.team = []
  S.authMode = 'busy'
  rerender()
  try {
    const { setup, waiting } = await api('status')
    S.authMode = waiting ? 'waiting' : setup ? 'setup' : 'login'
    rerender()
  } catch (err) {
    notice(err.message)
    S.authMode = 'login'
    rerender()
  }
}

// Crea la cuenta inicial o inicia sesión. LoginPage.vue entrega los valores.
export async function authenticate(setup, v) {
  if (setup) ensure(v.confirm === v.password, 'Las contraseñas no coinciden.')
  delete v.confirm
  const result = await api(setup ? 'setup' : 'login', v)
  S.sessionKey = result.token
  S.account = result.user
  try { sessionStorage.setItem('traza.login', v.login) } catch {}
  S.authMode = 'ready'
  rerender()
  let currentDay = today()
  if (S.heartbeat) clearInterval(S.heartbeat)
  S.heartbeat = setInterval(() => {
    api('ping').catch(() => location.reload())
    if (currentDay !== today()) { currentDay = today(); queueSync() }
  }, 30000)
  streamChanges(S.sessionKey)
  await refresh()
}

export async function refresh() {
  try {
    S.managing = false
    S.team = await api('team')
    S.all = await api('list')
    S.a = S.all.find(d => d.id === S.a?.id) || S.all[0]
    rerender()
  } catch (err) { notice(err.message) }
}

export async function logout() {
  try { await api('logout') } finally { location.reload() }
}

export function changePassword() {
  modal('Cambiar contraseña', field('current', 'Contraseña actual', '', 'password', 0, 0, 'autocomplete="current-password"') + passwordFields(), async v => {
    ensure(v.confirm === v.password, 'Las contraseñas no coinciden.')
    await api('password', v)
    location.reload()
  }, 'Guardar', 'Confirma tu contraseña actual y define la nueva.')
  queueEnhance()
}

function queueEnhance() {
  import('./modal.js').then(({ modalState }) => {
    modalState.enhance = () => enhanceAuth()
  })
}

export function eIdentity(u) { return u.name + ' (@' + u.login + ') · ' + u.role }

export async function administration() {
  try {
    const { users, events, network } = await api('accounts')
    S.managing = true
    S.directory = users
    S.events = events
    S.network = network
    goAdmin()
  } catch (err) { notice(err.message) }
}

export function editUser(i) {
  const u = S.directory[i]
  modal(u ? 'Gestionar @' + e(u.login) : 'Crear usuario',
    (u ? field('active', 'Acceso', u.active ? 'Activo' : 'Inactivo', ['Activo', 'Inactivo']) : newCredentials()) +
    (u ? field('reason','Justificación del cambio','','text',8,240) : '') + field('role', 'Rol', u?.role || 'Lector', roles), async v => {
      if (u) await api('update', { login: u.login, active: Number(v.active === 'Activo'), role: v.role, reason:v.reason })
      else {
        ensure(v.password === v.confirm, 'Las contraseñas no coinciden.')
        delete v.confirm
        await api('add', v)
      }
      closeModalDialog()
      await administration()
    }, u ? 'Guardar' : 'Crear')
  if (!u) queueEnhance()
}

function closeModalDialog() {
  import('./modal.js').then(({ closeModal }) => closeModal())
}

// HTML de la página de administración (Usuarios · actividad reciente).
export function adminSection() {
  const users = S.directory, events = S.events
  const connection = S.network ? '<div class="card"><h2>Acceso desde la red local</h2><p>Comparte esta dirección con el equipo.</p><b>' + e(S.network.url) + '</b><p>Huella SHA-256 del certificado de Traza</p><code>' + e(S.network.fingerprint) + '</code></div><br>' : '<p>Acceso disponible solo en el servidor.</p>'
  return connection + '<div class="card"><div class="row"><h1>Usuarios</h1>' + btn('Crear usuario', 'editUser()', 'primary') + '</div>' +
    '<p>Solo acceden la administración, el creador y los miembros del equipo asignado. Auditoría registra y cierra. Revisión verifica correcciones. Administración también gestiona cuentas e importa copias.</p>' +
    users.map((u, i) => line(e(eIdentity(u)) + ' ' + tag(u.active ? 'Activo' : 'Inactivo', u.active ? 'ok' : 'warn'),
      u.login === S.account.login ? 'Tu cuenta' : btn('Gestionar', 'editUser(' + i + ')'))).join('') +
    '</div><br><div class="card"><h2>Actividad reciente · últimos 100 eventos</h2>' +
    events.map(x => line(e(x.action) + (x.audit ? ' · ' + e(x.audit.slice(0, 8)) : ''), e('@' + x.login) + ' · ' + new Date(x.time).toLocaleString('es-EC'))).join('') + '</div>'
}

export function emptyAuditsHtml() {
  return '<div class="card"><h1>Expedientes</h1><p>Todavía no hay auditorías registradas.</p>' +
    (['Administrador', 'Auditor'].includes(S.account?.role) ? btn('Nueva auditoría', 'plan(true)', 'primary') : '') +
    (isAdmin() ? btn('Restaurar copia cifrada', 'importDialog()') + btn('Importar JSON v1', 'importDialog(true)') : '') + '</div>'
}

export { canImport }
