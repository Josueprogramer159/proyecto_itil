import { controls, empty } from '../domain.js'
import { S, view } from './state.js'
import { upgradeDemo } from './backups.js'

export const $ = s => document.querySelector(s)
export const e = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
export const names = ['Resumen', 'Plan de auditoría', 'Prácticas ITIL', 'Laboratorio', 'Evidencias', 'Hallazgos', 'Informe', 'Bitácora', 'Respaldos']
export const paths = ['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', 'M5 4h14v18H5z M9 2h6v5H9z M8 12h8M8 16h6', 'M3 12l6 6L21 5', 'M3 4h18v13H3z M7 21h10M12 17v4', 'M2 6h8l2 3h10v12H2z', 'M12 2L2 21H22z M12 9v5M12 17v1', 'M5 2h10l5 5v15H5z M9 12h7M9 16h7', 'M3 12a9 9 0 1 0 3-7L3 8M3 2v6h6M12 7v6l4 2', 'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6']

export const btn = (label, action, cls = '') => `<button class="${cls}" data-call="${action}">${label}</button>`
export const go = (p, label, cls) => btn(label, 'view(' + p + ')', cls)
export const tag = (v, c = '') => `<span class="tag ${c}">${e(v)}</span>`
export const line = (x, y) => `<div class="row line"><div>${x}</div><div>${y}</div></div>`

let timer
export function notice(s) {
  const el = document.getElementById('msg')
  if (!el) return
  clearTimeout(timer)
  el.textContent = s
  timer = setTimeout(() => { el.textContent = '' }, 4600)
}

export function demo() {
  let d = empty({
    org: 'Andes Digital', service: 'Portal de ventas', auditor: 'Laura Pérez',
    start: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    end: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    scope: 'Operación del portal y mesa de ayuda. Caso ficticio.', ref: 'Plan simulado UTC',
    method: 'Muestreo dirigido de tickets y cambios del portal.'
  }, true)
  const states = ['Cumple', 'Parcial', 'No cumple', 'Cumple']
  const criteria = ['Todo incidente requiere un ticket', 'Documentar la causa raíz', 'Aprobar antes de desplegar', 'Restaurar en 4 horas']
  const results = ['12 de 12 tickets completos', 'Dos recurrencias sin analizar', 'Un despliegue sin autorización', '12 tickets resueltos a tiempo']
  states.forEach((state, i) => d.tests[i] = {
    state, criterion: criteria[i], result: results[i],
    sample: 'Muestra ilustrativa del portal', total: 12, met: 12,
    reason: 'Resultado ilustrativo del portal.'
  })
  d.finds = [{
    target: '2', condition: 'Despliegue sin autorización registrada', cause: 'Falta de revisión previa',
    effect: 'Posible interrupción del portal', rec: 'Exigir aprobación antes de cada despliegue',
    owner: 'Líder de operaciones',
    due: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    impact: 5, prob: 4, state: 'Abierto', criterion: 'Aprobar antes de desplegar',
    notes: 'Seguimiento ilustrativo.'
  }]
  upgradeDemo(d)
  return d
}

export const copy = () => structuredClone(S.a)
export const hash = async (b) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('')
export const bytes = f => Uint8Array.from(atob(f.data), c => c.charCodeAt(0))
export const photo = f => image(f) ? '<img alt="Captura" src="data:image/' +
  (/png$/i.test(f.name) ? 'png' : 'jpeg') + ';base64,' + f.data + '">' : ''
export const imageFile = f => /[.](png|jpe?g)$/i.test(f.name)
export const files = i => S.a.files.filter(f => f.correction === undefined && +f.target === +i)
export const color = s => s === 'Cumple' ? 'ok' : s === 'No cumple' ? 'bad' : s === 'Parcial' ? 'warn' : ''

export function stats(d = S.a) {
  let ts = Object.entries(d.tests).filter(([i]) => +i < 6).map(x => x[1]),
    valid = ts.filter(t => t.state !== 'No aplica'),
    ok = valid.filter(t => t.state === 'Cumple').length
  return {
    coverage: Math.round(ts.length * 100 / controls.length), done: ts.length, valid: valid.length, ok,
    pct: valid.length ? Math.round(ok * 100 / valid.length) : null
  }
}

// Navegación auxiliar para plantillas generadas.
export { view }
