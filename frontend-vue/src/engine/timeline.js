import { activities, scheduleStats, days, shiftDay, today, manualKey, phases, priorities, ensure, targets } from '../domain.js'
import { S, view, rerender, isAdmin, canEdit, canReview } from './state.js'
import { api } from '../api.js'
import { btn, tag, line, e, go } from './model.js'
import { field, area, check, selectTask } from './fields.js'
import { modal, closeModal } from './modal.js'
import { commit } from './storage.js'
import { notice } from './model.js'
import { schedulePrint } from './exports.js'
import { signatureSection } from './report.js'
import { simulationSummary } from './sim.js'

export const detailedSchedule = () => S.includeAgenda
export const pretty = day => day ? day.split('-').reverse().join('/') : '—'
export const teamName = login => S.team.find(u => u.login === login)?.name || (login ? '@' + login : 'Sin asignar')
export const taskClass = t => t.pct === 100 ? 'done' : t.left < 0 ? 'late' : t.left <= 3 ? 'soon' : t.pct ? 'doing' : 'todo'
export const taskById = id => activities(S.a).find(t => t.id === id)
export const isMine = t => !!S.account && (t.owner === S.account.login || t.supervisor === S.account.login)

export async function streamChanges(key) {
  let reconnect = false
  while (key && S.sessionKey === key) {
    try {
      const res = await fetch('/api/stream', { method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' }, body: '{}' })
      if (res.status === 401) { if (S.sessionKey === key) location.reload(); return }
      ensure(res.ok)
      if (reconnect) queueSync()
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let pending = ''
      while (key === S.sessionKey) {
        const { value, done } = await reader.read()
        if (done) break
        const parts = (pending + value).split('\n\n')
        pending = parts.pop()
        if (parts.some(msg => msg.startsWith('data:'))) queueSync()
      }
    } catch {}
    reconnect = true
    await new Promise(resolve => setTimeout(resolve, 3000))
  }
}

// Nunca reemplazar los datos de un formulario mientras alguien está trabajando.
export function queueSync() {
  if (S.streamPending) return
  S.streamPending = true
  if (window.dlg?.open) notice('Hay cambios de otra sesión. Se actualizarán al salir del formulario.')
  async function sync() {
    if (window.dlg?.open || S.busy || S.managing) return setTimeout(sync, 800)
    S.streamPending = false
    if (!S.account) return
    const key = S.sessionKey, old = S.a?.id
    try {
      const [users, docs] = await Promise.all([api('team'), api('list')])
      if (key !== S.sessionKey) return
      if (window.dlg?.open || S.busy || S.managing || S.a?.id !== old || docs.some(d => S.all.some(x => d.id === x.id && x.log.length > d.log.length))) return queueSync()
      const offset = window.scrollY
      S.team = users
      S.all = docs
      S.a = S.all.find(d => d.id === old) || S.all[0]
      if (S.a) { rerender(); window.scrollTo(0, offset); notice('Datos actualizados desde otra sesión') }
    } catch { setTimeout(queueSync, 3000) }
  }
  setTimeout(sync, 100)
}

export function allAlerts() {
  const list = []
  S.all.forEach((d, i) => {
    if (d.closed) return
    for (const t of activities(d)) {
      const add = text => list.push({ i, t, text })
      if (t.pending && isAdmin()) add('Solicitud por resolver')
      if (t.pct === 100) continue
      if (isMine(t)) add('Asignada a ti')
      if (t.left <= 7) add(t.left < 0 ? 'Vencida hace ' + (-t.left) + ' días' : !t.left ? 'Vence hoy' : t.left === 1 ? 'Vence mañana' : 'Vence en ' + t.left + ' días')
      if (t.id.startsWith('H')) {
        if (t.priority === 'Crítica') add('Hallazgo crítico')
        if (t.pct === 50 && canReview()) add('Pendiente de verificación')
      }
    }
  })
  return list.sort((x, y) => x.t.left - y.t.left)
}

export function openAlerts() {
  const alerts = allAlerts()
  return import('./modal.js').then(({ showModal }) => showModal({
    title: 'Avisos de todos los expedientes',
    note: '',
    html: '<h2>Avisos de todos los expedientes</h2>' + (alerts.map(({ i, t, text }) =>
      line(tag(text, t.left < 0 ? 'bad' : 'warn') + ' ' + e(S.all[i].plan.org) + ' · ' + e(t.title),
        btn('Abrir ' + t.id, "goAuditTask(" + i + ",'" + t.id + "')"))).join('') || '<p>Sin avisos activos.</p>'),
    showSave: false
  }))
}

export function goAuditTask(i, id) {
  closeModal()
  S.a = S.all[i]
  view(9)
  inspectTask(id)
}

export function scheduleSummary() {
  const rows = activities(S.a), s = scheduleStats(rows)
  return '<div class="card summary">' + line('<h2>Cronograma · ' + s.actual + '% real</h2><p>' + s.planned + '% planificado · ' + s.done + ' de ' + rows.length + ' completas · ' + s.late + ' vencidas</p>', go(9, 'Abrir cronograma →')) + '</div>'
}

export function taskEdit(id = '') {
  const t = id ? taskById(id) : { start: today(), end: today(), title: '', phase: phases[1], priority: 'Media', pct: 0, owner: S.account?.login, after: '', notes: '' }
  const manual = !id || manualKey(id)
  const members = role => [['', 'Sin asignar'], ...S.team.filter(u => [role, 'Administrador'].includes(u.role)).map(u => [u.login, u.name + ' · @' + u.login])]
  const dep = [['', 'Ninguna'], ...activities(S.a).filter(x => x.id !== id && x.id !== 'C').map(x => [x.id, x.id + ' · ' + x.title])]
  modal(id ? 'Editar ' + id : 'Nueva actividad manual',
    (manual ? field('title', 'Actividad', t.title) + field('phase', 'Fase', t.phase, phases) + field('priority', 'Prioridad', t.priority, priorities) +
      field('pct', 'Avance real (%)', t.pct, 'number', 0, 100) : '<p class="full">' + e(t.title) + ' · Avance calculado por el sistema.</p>') +
    (!id ? field('start', 'Inicio previsto', t.start, 'date') + field('end', 'Fin previsto', t.end, 'date') : '') +
    selectTask('Responsable', 'owner', members('Auditor'), t.owner) + selectTask('Supervisor', 'supervisor', members('Revisor'), t.supervisor) +
    (manual ? selectTask('Depende de', 'after', dep, t.after) : '') +
    '<label class="full">Observaciones (opcional)<textarea maxlength="400" name="notes">' + e(t.notes) + '</textarea></label>',
    v => commit(S.a, 'Actividad', 'activity', id, { after: '', ...v }))
}

export function reschedule(id) {
  const t = taskById(id)
  modal('Reprogramar ' + id, field('start', 'Nuevo inicio', t.start, 'date') + field('end', 'Nuevo fin', t.end, 'date') +
    area('reason', 'Justificación', ''), v => commit(S.a, 'Reprogramación', 'request', id, v), 'Enviar a administración')
}

export function decide(id, approve) {
  modal(approve ? 'Aprobar cambio' : 'Rechazar cambio', check('Confirmo la decisión sobre ' + id), () => commit(S.a, 'Decisión', 'decision', id, { approve }), 'Confirmar')
}

export function inspectTask(id) {
  const t = taskById(id)
  const j = Number(id.slice(1)) - 1
  const target = id.startsWith('T') ? j : id.startsWith('H') ? Number(S.a.finds[j].target) : -1
  const history = (S.a.schedule?.requests || []).filter(r => r.id === id)
  const link = (name, call) => btn(name, 'closeModal();' + call)
  const source = t.link === 9 ? '' : link('Ver origen', 'openSource(' + t.link + ',' + j + ')')
  return import('./modal.js').then(({ showModal }) => showModal({
    title: id + ' · ' + t.title,
    note: '',
    html: '<h2>' + id + ' · ' + e(t.title) + '</h2>' + tag(t.state) + ' ' + tag(t.priority) + ' ' + t.pct + '%' +
      (t.contact ? line('Responsable de corregir', e(t.contact)) : '') +
      line('Responsable · supervisor', e(teamName(t.owner)) + ' · ' + e(teamName(t.supervisor))) +
      line('Fechas originales', pretty(t.baseStart) + ' — ' + pretty(t.baseEnd)) +
      line('Plan actual · ' + t.length + ' días', pretty(t.start) + ' — ' + pretty(t.end)) +
      line('Inicio y fin registrados', pretty(t.began) + ' — ' + pretty(t.finished)) +
      line('Retraso', t.delay + ' días') + line('Días restantes', Math.max(0, t.pct === 100 ? 0 : t.left)) + (t.after ? line('Depende de', t.after + (t.blocked ? ' · pendiente' : ' · completa')) : '') +
      '<p>' + e(t.notes) + '</p>' + (target < 0 ? '' : S.a.files.map((f, i) => +f.target === target ? line('E' + (i + 1) + ' · ' + e(f.name) + ' · ' + pretty(f.date), btn('Descargar', 'downloadProof(' + i + ')')) : '').join('') +
        S.a.finds.map((h, i) => +h.target === target ? line('H' + (i + 1) + ' · ' + e(h.condition), link('Ver hallazgo', 'openSource(5,' + i + ')')) : '').join('')) +
      history.map(r => '<div class="line"><b>' + r.state + '</b> · @' + e(r.by) + ' · ' + pretty(r.on) + '<p>' + pretty(r.oldStart) + ' — ' + pretty(r.oldEnd) + ' → ' + pretty(r.start) + ' — ' + pretty(r.end) + '</p><p>' + e(r.reason) + '</p>' + (r.at ? '@' + e(r.decided) + ' · ' + pretty(r.at) : '') + '</div>').join('') +
      '<div class="row">' + source + (!S.a.closed && canEdit() ? link('Editar', "taskEdit('" + id + "')") +
        (!t.pending && t.pct < 100 ? link('Reprogramar', "reschedule('" + id + "')") : '') : '') +
        (!S.a.closed && t.pending && isAdmin() ? link('Rechazar', "decide('" + id + "',false)") + (t.pct < 100 ? link('Aprobar', "decide('" + id + "',true)") : '') : '') + '</div>',
    showSave: false
  }))
}

export function openSource(n, j) {
  view(n)
  setTimeout(() => {
    const el = n === 5 ? document.querySelectorAll('section .line')[j] : [2, 3].includes(n) ? document.querySelectorAll('section .grid .card')[n === 3 ? j - 6 : j] : null
    if (el) { el.scrollIntoView({ block: 'center' }); el.animate([{ outline: '3px solid #087969' }, { outline: '3px solid transparent' }], 1800) }
  }, 80)
}

export function taskButton(t, text = t.title) {
  return '<button type="button" class="taskLink" data-task="' + t.id + '" onclick="inspectTask(\'' + t.id + '\')">' + e(text) + '</button>'
}

function addMonths(date, n) {
  const d = new Date(date)
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 10)
}

export function moveFocus(dir) {
  S.focusDate = dir === 0 ? today() : S.timelineTab === 'Calendario' || S.zoom === 'Mes' ? addMonths(S.focusDate, dir * (S.timelineTab === 'Calendario' ? 1 : 6)) : shiftDay(S.focusDate, dir * (S.zoom === 'Día' ? 14 : 56))
  view(9)
}

export function setTab(x) { S.timelineTab = x; view(9) }
export function setZoom(x) { S.zoom = x; view(9) }
export function toggleMine() { S.mine = !S.mine; view(9) }
export function setFocusDate(input) { if (input.value && input.validity.valid) { S.focusDate = input.value; view(9) } }
export function jumpFocus(date) { S.focusDate = date; view(9) }

function calendarGrid(rows) {
  const first = addMonths(S.focusDate, 0), start = shiftDay(first, -((new Date(first).getUTCDay() + 6) % 7))
  let cells = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(x => '<b>' + x + '</b>').join('')
  for (let i = 0; i < 42; i++) {
    const day = shiftDay(start, i)
    cells += '<div class="' + (day === today() ? 'now' : day.slice(0, 7) !== first.slice(0, 7) ? 'outside' : '') + '"><b>' + Number(day.slice(-2)) + '</b>' +
      rows.filter(t => t.start <= day && t.end >= day).map(t => '<div class="' + taskClass(t) + '">' + taskButton(t, t.id + ' ' + t.title) + '</div>').join('') + '</div>'
  }
  return '<h2>' + new Date(first).toLocaleDateString('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' }) + '</h2><div class="scroll"><div class="month">' + cells + '</div></div>'
}

function gantt(rows) {
  const count = S.zoom === 'Día' ? 14 : S.zoom === 'Semana' ? 8 : 6
  const tickFn = i => S.zoom === 'Mes' ? addMonths(S.focusDate, i) : shiftDay(S.focusDate, i * (S.zoom === 'Día' ? 1 : 7))
  const start = tickFn(0), stop = tickFn(count), width = days(start, stop)
  const pos = d => Math.min(100, Math.max(0, days(start, d) * 100 / width))
  let ticks = ''
  for (let i = 0; i < count; i++) {
    const label = S.zoom === 'Mes' ? tickFn(i).slice(0, 7) : pretty(tickFn(i)).slice(0, 5)
    ticks += '<span style="left:' + pos(tickFn(i)) + '%">' + label + '</span>'
  }
  const guide = today() >= start && today() < stop ? '<i class="marker" style="left:' + pos(today()) + '%"></i>' : ''
  return '<p>' + pretty(start) + ' — ' + pretty(shiftDay(stop, -1)) + ' · Línea roja de hoy · Selecciona una actividad para ver su detalle.</p>' +
    '<div class="scroll"><div class="gantt"><b>Actividad / responsable</b><div class="ticks">' + ticks + '</div><b>Real</b>' +
    rows.map(t => {
      const length = pos(shiftDay(t.end, 1)) - pos(t.start)
      return '<div>' + taskButton(t, t.id + ' · ' + t.title) + '<p>' + e(teamName(t.owner)) + ' · ' + pretty(t.end) + '</p></div><div class="track">' +
        (length > 0 ? '<button title="' + e(t.title) + ' · ' + pretty(t.start) + ' — ' + pretty(t.end) + '" onclick="inspectTask(\'' + t.id + '\')" class="band ' + taskClass(t) + '" style="left:' + pos(t.start) + '%;width:' + length + '%"><i style="width:' + t.pct + '%"></i></button>' :
          btn(t.end < start ? '← Anterior' : 'Posterior →', "jumpFocus('" + t.start + "')")) + guide + '</div><div><b>' + t.pct + '%</b><br>' + tag(t.blocked ? 'Bloqueada' : t.state, t.left < 0 && t.pct < 100 ? 'bad' : '') + '</div>'
    }).join('') + '</div></div>'
}

export function timeline() {
  const rows = activities(S.a).filter(t => !S.mine || isMine(t)), s = scheduleStats(rows)
  const pending = rows.filter(t => t.pending)
  const tabs = ['Gantt', 'Calendario', 'Lista']
  const metrics = [['Avance real', s.actual + '%', s.done + ' de ' + rows.length + ' completas'], ['Planificado', s.planned + '%', (s.delta > 0 ? '+' : '') + s.delta + ' puntos de desviación'], ['En proceso', s.ongoing, (rows.length - s.done - s.ongoing) + ' pendientes'], ['Vencidas', s.late, pending.length + ' solicitudes']]
  return (S.simulation ? simulationSummary() : '') + '<div class="noprint schedule"><div class="row"><div>' + tabs.map(x => btn(x, "setTab('" + x + "')", S.timelineTab === x ? 'primary' : '')).join('') + ' ' +
    (S.account ? btn(S.mine ? 'Ver todas' : 'Mis actividades', 'toggleMine()', S.mine ? 'active' : '') : '') + '</div>' +
    (canEdit() && !S.a.closed ? btn('＋ Actividad manual', 'taskEdit()', 'primary') : '') + '</div>' +
    '<p>El plan avanza de forma lineal por días. Cada actividad pesa lo mismo. Las fechas de ejecución son independientes del período auditado.</p>' +
    '<div class="metrics">' + metrics.map(([k, v, l]) => '<div class="card">' + k + '<b class="big">' + v + '</b><p>' + l + '</p></div>').join('') + '</div>' +
    pending.map(t => line('Cambio pendiente · ' + e(t.title), taskButton(t, 'Revisar ' + t.id))).join('') +
    '<div class="card">' + (S.timelineTab === 'Lista' ? '' : '<div class="row">' + btn('←', 'moveFocus(-1)') + btn('Hoy', 'moveFocus(0)') +
      '<input aria-label="Fecha visible" type="date" value="' + S.focusDate + '" min="1000-01-01" max="9998-01-01" onchange="setFocusDate(this)">' + btn('→', 'moveFocus(1)') +
      (S.timelineTab === 'Gantt' ? ['Día', 'Semana', 'Mes'].map(x => btn(x, "setZoom('" + x + "')", S.zoom === x ? 'primary' : '')).join('') : '') + '</div>') +
    '<p class="legend">● Completada　<span>● En proceso</span>　<span>● Por vencer</span>　<span>● Vencida</span>　<span>● Pendiente</span></p>' +
    (!rows.length ? '<p>No tienes actividades asignadas en este expediente.</p>' : S.timelineTab === 'Calendario' ? calendarGrid(rows) : S.timelineTab === 'Gantt' ? gantt(rows) :
      rows.map(t => line(taskButton(t, t.id + ' · ' + t.title) + '<p>' + e(t.phase) + ' · ' + e(teamName(t.owner)) + ' · ' + pretty(t.start) + ' — ' + pretty(t.end) + '</p>', tag(t.priority) + ' ' + tag(t.state + ' · ' + t.pct + '%', t.state === 'Vencida' ? 'bad' : '') + (t.blocked ? ' · Depende de ' + t.after : ''))).join('')) +
    '</div><div class="row exports"><b>Exportar selección</b>' + ['PDF', 'Excel', 'CSV', 'ICS'].map(x => btn(x, "exportTasks('" + x + "')")).join('') + '</div></div>' +
    '<div class="onlyPrint"><h2>' + e(S.a.plan.org) + ' · ' + e(S.a.plan.service) + ' · Cronograma</h2>' + schedulePrint(rows) + signatureSection(S.a) + '</div>'
}
