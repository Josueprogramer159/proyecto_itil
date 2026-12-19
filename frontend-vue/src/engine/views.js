import { controls, stations, os, academic, modes, targets, activities, fieldWork } from '../domain.js'
import { S, tick, rerender, canEdit, canImport } from './state.js'
import { names, e, btn, tag, line, go, files, color, stats, photo, imageFile } from './model.js'
import { scheduleSummary } from './timeline.js'
import { timeline } from './timeline.js'
import { findings } from './findings.js'
import { evidenceList } from './evidence.js'
import { report } from './report.js'
import { gaps } from './validation.js'
import { risk } from '../domain.js'

function home() {
  let { done, valid, ok, pct } = stats(), open = S.a.finds.filter(h => h.state !== 'Verificado'), lab = Object.keys(S.a.tests).filter(i=>i>=6&&i<18).length
  return scheduleSummary() + progressPanel() + '<div class="metrics">' + [['Cobertura inicial', stats().coverage + '%', done +
    ' de 6 evaluados'], ['Laboratorio', academic(S.a) ? lab + ' / 12' : lab, academic(S.a) ? 'Pruebas registradas' : 'Pruebas opcionales'], ['Evidencias', S.a.files.length, 'Archivos con SHA-256'], ['Hallazgos pendientes', open.length, open.filter(h => risk(h) >= 10).length +
    ' de riesgo alto o crítico']].map(([k, v, l]) => '<div class="card"><span class="muted">' + k + '</span><b class="big">' +
    v + '</b>' + tag(l, k === 'Hallazgos' && open.length ? 'warn' : '') + '</div>').join('') + '</div><div class="pair"><div class="card"><div class="row"><h2>Prácticas ITIL</h2>' +
    go(2, 'Evaluar →') + '</div>' + controls.map(([s], i) => line(e(s), tag(S.a.tests[i]?.state || 'Pendiente', color(S.a.tests[i]?.state)))).join('') +
    '</div><div class="card"><h2>Cumplimiento observado</h2><div class="ring" style="background:conic-gradient(#0aa88d ' +
    (pct || 0) + '%,#eaf0f5 0)"><div><b class="big">' + (pct === null ? '—' : pct + '%') + '</b>ITIL</div></div><p>' +
    ok + ' de ' + valid + ' controles aplicables evaluados cumplen por completo.</p>' + line('Sin evaluar', 6 - done) +
    line('No aplican', done - valid) + '</div></div><div class="card"><h2>Próximo paso</h2>' + line(e(gaps()[0] || 'Revisar el informe y exportar un respaldo.'), go(6, 'Ver informe')) +
    '</div>'
}

function testCard(i) {
  let t = S.a.tests[i]
  return '<div class="card"><div class="row"><small>' + (i < 6 ? 'ITIL 0' + (i + 1) : os[i % 2]) +
    '</small>' + tag(t?.state || 'Pendiente', color(t?.state)) + '</div><h2>' + e(targets[i].split(' · ')[0]) +
    '</h2><p>' + e(controls[i]?.[1] || '') + '</p>' + (t ? '<p><b>Criterio</b> ' + e(t.criterion) + '</p><p>' +
    e(t.sample) + ' · ' + e(t.cmd) + '</p><p>' + e(t.result) + '</p><p>' + e(t.reason) + '</p>' + (i === 3 ? tag(t.met +
    '/' + t.total + ' dentro del SLA · ' + (100 * t.met / t.total).toFixed(1) + '%') : '') : '') + line(files(i).length +
    ' evidencias', S.a.closed || !canEdit() ? '' : btn(t ? 'Editar' : 'Evaluar', 'test(' + i + ')', 'primary')) + (!S.a.closed && canEdit() ? '<div class="row">' +
    btn('+ Evidencia', 'evidence(' + i + ')') + (t ? btn('+ Hallazgo', 'finding(-1,' + i + ')') : '') + '</div>' : '') +
    '</div>'
}

function progressPanel() {
  const work = fieldWork(S.a)
  return '<div class="card"><div class="row"><h2>Avance del trabajo de campo</h2><b>' + work.percent +
    '%</b></div>' +
    '<p>' + work.complete + ' de ' + work.total + ' pruebas completas con sus evidencias y hallazgos requeridos. Se incluyen las exclusiones justificadas.</p>' +
    '<progress style="width:100%;accent-color:#087969" aria-label="Avance del trabajo de campo" value="' +
    work.complete + '" max="' + work.total + '"></progress></div>'
}

const pages = [
  home,
  () => '<div class="card">' + ['org', 'service', 'auditor', 'ref', 'start', 'end', 'scope', 'method'].map((k, i) => line(['Organización', 'Servicio', 'Responsable', 'Autorización', 'Desde', 'Hasta', 'Alcance', 'Muestreo'][i], e(S.a.plan[k]))).join('') +
    (S.a.closed || !canEdit() ? '' : btn('Editar plan', 'plan()')) + '</div>',
  () => '<p>Evalúa cada práctica contra los criterios acordados. Justifica cualquier exclusión.</p><div class="grid">' +
    controls.map((_, i) => testCard(i)).join('') + '</div>',
  () => '<p>' + (academic(S.a) ? '' : 'Laboratorio opcional. Completa las pruebas que inicies. ') +
    'Usa PowerShell y una terminal Linux en equipos autorizados. Registra resultados reales y una captura por prueba. En la última estación documenta el cambio de hash al modificar una copia.</p>' +
    stations.map((s, i) => '<h2>0' + (i + 1) + ' · ' + s + '</h2><div class="grid">' + testCard(6 + 2 * i) +
    testCard(7 + 2 * i) + '</div>').join(''),
  () => evidenceList(),
  () => '<div class="card"><p>Riesgo = impacto × probabilidad. Escala interna de 1 a 25. Bajo 1–4 · Medio 5–9 · Alto 10–15 · Crítico 16–25.</p>' +
    findings() + '</div>',
  report,
  () => '<div class="card"><p>' + (S.simulation ? 'Simulación con identidades ficticias.' : 'Operaciones autenticadas. Los antecedentes importados se muestran por separado.') + '</p>' +
    [...S.a.log].reverse().map(x => line(e(x.action), e(x.user) + ' · ' + e(new Date(x.time).toLocaleString('es-EC')))).join('') +
    (S.a.history?.length ? '<h2>Historial importado sin autenticar</h2>' + [...S.a.history].reverse().map(x => line(e(x.action), e(x.user) + ' · ' + e(x.time))).join('') : '') +
    '</div>',
  () => '<div class="card"><h2>Conserva tu expediente</h2><p>' + (S.simulation ? 'Simulación local del navegador.' : 'Los expedientes se guardan en el servidor local del equipo.') + ' Exporta una copia al terminar cada sesión. El respaldo admite hasta 160 MiB. Las copias .traza se cifran con contraseña. Los datos locales y el manifiesto de metadatos permanecen sin cifrar.</p><div class="row">' +
    btn('Crear respaldo cifrado', 'backup()', 'primary') + (canImport() ? btn('Restaurar copia cifrada', 'importDialog()') +
    btn('Importar JSON v1', 'importDialog(true)') : '') + btn('Manifiesto SHA-256', 'manifest()') + '</div></div>',
  timeline
]

// Encabezado de sección + contenido, tal como lo armaba view() original.
export function sectionHtml(n) {
  if (!S.a) return ''
  let p = S.a.plan
  const add = ['', '', '', '', 'evidence()', 'finding()'], labels = ['', '', '', '', '＋ Evidencia', '＋ Hallazgo']
  let button = (!S.a.closed && canEdit() && add[n] ? btn(labels[n], add[n], 'primary') : '')
  return '<div class="row noprint"><div><small>' + e(p.org) + ' / ' + e(p.service) +
    '</small><h1>' + (names[n] || 'Cronograma') + '</h1>' + tag(S.a.demo || S.a.sim ? 'Demostración · datos ficticios' : S.a.closed ? 'Cerrada' : 'En curso', S.a.demo ? 'warn' : 'ok') +
    ' ' + tag(p.mode || modes[0]) + ' ' + e(p.auditor) + '</div>' + button +
    '</div><br class="noprint">' + pages[n]()
}

export { names, home, progressPanel, testCard }

export function storageNote(target) {
  const el = document.createElement('p')
  navigator.storage.estimate().then(({ usage, quota }) => {
    el.textContent = 'Almacenamiento del sitio · ' + Math.ceil(usage / 1048576) + ' MiB usados de ' +
      Math.floor(quota / 1048576) + ' MiB estimados.'
  }).catch(() => {})
  target.append(el)
}
