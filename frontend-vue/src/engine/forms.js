import { targets, statuses, modes, academic, integer, ensure, dateRange, shiftDay, today } from '../domain.js'
import { S, view, rerender } from './state.js'
import { e } from './model.js'
import { modal, modalError, modalSaving, closeModal, enhanceAuth } from './modal.js'
import { commit } from './storage.js'
import { verifyAudit, gaps } from './validation.js'
import { field as fieldInput, area, check } from './fields.js'

export { area, check, modal, closeModal, fieldInput as field }

export function plan(fresh = false) {
  let p = fresh ? {} : S.a.plan
  modal(fresh ? 'Nueva auditoría' : 'Editar plan', (fresh ? fieldInput('mode', 'Modo de auditoría', modes[0], modes) +
    '<p>El modo se fija al crear el expediente. Académico exige laboratorio, dos hallazgos y análisis en pareja. Profesional permite trabajo individual, laboratorio opcional y cierre sin hallazgos si procede.</p>' : '') +
    fieldInput('org', 'Organización', p.org, 'text', 2, 80) + fieldInput('service', 'Servicio auditado', p.service, 'text', 3, 80) +
    fieldInput('auditor', 'Auditor responsable', p.auditor || S.account?.name, 'text', 4, 80) + fieldInput('ref', 'Referencia de autorización', p.ref) +
    fieldInput('start', 'Inicio del período', p.start || today(), 'date', 0, 0, 'max="' + today() + '"') + fieldInput('end', 'Fin del período', p.end || today(), 'date', 0, 0, 'max="' +
      today() + '"') + area('scope', 'Objetivo, alcance y exclusiones', p.scope) + area('method', 'Población y método de muestreo', p.method) +
    (fresh && !S.simulation ? fieldInput('execStart', 'Inicio de ejecución', today(), 'date') + fieldInput('execEnd', 'Fin de ejecución', shiftDay(today(), 27), 'date') + '<p class="full">Estas fechas organizan el cronograma y pueden ser futuras. El período auditado describe los datos que vas a revisar.</p>' : '') +
    check('Cuento con autorización para revisar este alcance.'), v => {
    if (v.end < v.start)
      throw Error('El fin debe ser igual o posterior al inicio.')
    if (!fresh && p.mode)
      v.mode = p.mode
    const execution = fresh && !S.simulation ? { start: v.execStart, end: v.execEnd } : undefined
    if (execution) ensure(dateRange(execution.start, execution.end), 'Revisa el período de ejecución.')
    delete v.execStart
    delete v.execEnd
    let d = fresh ? emptyAudit(v) : copyAudit()
    if (fresh && S.simulation)
      d.sim = true
    d.plan = v
    if (fresh)
      S.page = 0
    return commit(d, fresh ? 'Apertura de auditoría' : 'Plan actualizado', fresh ? 'create' : 'plan', null, v, execution)
  })
}

function emptyAudit(v) { return emptyPlan(v) }
function copyAudit() { return structuredClone(S.a) }

import { empty as emptyDoc } from '../domain.js'
function emptyPlan(v) { return emptyDoc(v) }

export function test(i,suggestion='',exclude=false) {
  let t = S.a.tests[i] || {}, lab = i >= 6 && i<18
  modal(e(targets[i]), '<p class="full">' + (lab ? 'Registra la prueba ejecutada en el equipo autorizado.' : e(suggestion||controlsText(i)||targets[i])) +
    '</p>' + fieldInput('sample', lab ? 'Equipo y prueba' : 'Muestra y referencias', t.sample) + fieldInput('criterion', 'Criterio de evaluación', t.criterion||suggestion, 'text', 5, 180) +
    (i>=6 ? area('cmd', lab?'Comando utilizado':'Procedimiento de verificación', t.cmd, 500) : '') + area('result', 'Resultado observado', t.result) +
    (i === 3 ? fieldInput('total', 'Tickets evaluables', t.total, 'number', 1, 1000000) + fieldInput('met', 'Dentro del SLA', t.met, 'number', 0, 1000000) : '') +
    fieldInput('state', 'Dictamen', exclude?'No aplica':t.state, exclude?['No aplica']:statuses) + area('reason', 'Conclusión o justificación de exclusión', t.reason), v => {
    if (i === 3 && +v.met > +v.total)
      throw Error('Los tickets dentro del SLA superan el total.')
    let d = structuredClone(S.a)
    d.tests[i] = v
    return commit(d, targets[i] + ' · ' + v.state, 'test', i, v)
  })
}

const controlTexts = [
  'Contrastar interrupciones con tickets, prioridad, escalamiento y resolución.',
  'Verificar que los incidentes recurrentes tengan análisis de causa raíz y seguimiento.',
  'Cruzar despliegues con autorizaciones previas, pruebas, reversión e incidentes posteriores.',
  'Comparar tiempos reales con el SLA acordado y sus exclusiones.',
  'Contrastar activos y dependencias del servicio con el inventario vigente.',
  'Verificar responsables, indicadores y eficacia de las acciones de mejora.'
]
const controlsText = i => controlTexts[i]

export function conclusion() {
  let r = S.a.report
  if (!academic(S.a))
    return modal('Análisis profesional', area('conclusion', 'Conclusión y limitaciones', r.conclusion), v => {
      let d = structuredClone(S.a)
      d.report = v
      return commit(d, 'Análisis final actualizado', 'report', null, v)
    })
  modal('Análisis de la pareja', fieldInput('partner', 'Segundo integrante', r.partner, 'text', 4, 80) +
    [1, 2, 3].map(i => area('diff' + i, 'Comparación Windows y Linux ' + i, r['diff' + i], 180)).join('') +
    area('bridge', 'Conexión con la práctica profesional', r.bridge) + area('conclusion', 'Conclusión y limitaciones', r.conclusion), v => {
    if (new Set([v.diff1, v.diff2, v.diff3].map(x => x.toLowerCase())).size < 3)
      throw Error('Incluye tres comparaciones diferentes.')
    let d = structuredClone(S.a)
    d.report = v
    return commit(d, 'Análisis final actualizado', 'report', null, v)
  })
}

export function closeAudit() {
  modal('Cerrar expediente', '<p class="full">El expediente quedará en modo de lectura. Los hallazgos abiertos conservarán su estado. Exporta un respaldo antes de cerrar.</p>' +
    check('Revisé las pruebas, los hallazgos y la vista de impresión.'), async () => {
    if (gaps().length)
      throw Error('Hay pendientes.')
    let d = structuredClone(S.a)
    d.closed = true
    await verifyAudit(d)
    return commit(d, 'Cierre del expediente', 'close')
  }, 'Confirmar cierre')
}
