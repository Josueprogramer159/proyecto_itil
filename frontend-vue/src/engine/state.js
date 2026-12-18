import { ref, shallowReactive } from 'vue'
import { today } from '../domain.js'

// Estado compartido del motor portado desde los módulos originales.
export const S = shallowReactive({
  simulation: false,
  db: null,
  a: null,
  all: [],
  team: [],
  account: null,
  sessionKey: '',
  page: 0,
  busy: false,
  heartbeat: null,
  directory: [],
  events: [],
  network: null,
  authMode: 'busy', // busy | login | setup | waiting
  managing: false,
  currentAudit: '',
  focusDate: today(),
  mine: false,
  timelineTab: 'Gantt',
  zoom: 'Semana',
  includeAgenda: false,
  streamPending: false,
  playing: false,
  fast: false,
  paused: false,
  skipScene: false
})

// Las páginas Vue recalculan su HTML cuando cambia este contador.
export const tick = ref(0)
export function rerender() { tick.value++ }

let navigator = null
export function setNavigate(fn) { navigator = fn }

export function view(n) {
  S.page = n
  rerender()
  if (navigator) return navigator(n)
}

export function goAdmin() {
  S.managing = true
  rerender()
  if (navigator) navigator('admin')
}

export const isAdmin = () => S.account?.role === 'Administrador'
export const canEdit = () => S.simulation || !S.account || ['Administrador', 'Auditor'].includes(S.account?.role)
export const canReview = () => S.simulation || ['Administrador', 'Revisor'].includes(S.account?.role)
export const canImport = () => S.simulation || isAdmin()
