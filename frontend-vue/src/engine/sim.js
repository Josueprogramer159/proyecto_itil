import { nextTick } from 'vue'
import { targets, today, shiftDay, ensure, applyScheduleChange, activities } from '../domain.js'
import { S, view, rerender } from './state.js'
import { e, btn, tag, notice, hash, bytes } from './model.js'
import { commit } from './storage.js'
import { gaps } from './validation.js'
import { teamName, pretty } from './timeline.js'

const samples = [
  ['INC-01 a INC-20', 'Registrar prioridad y cierre', '20 tickets completos', 'Trazabilidad completa'],
  ['PRB-04 y PRB-05', 'Analizar cada recurrencia', 'Dos causas documentadas', 'Ambas con acción asignada'],
  ['CHG-10 a CHG-14', 'Aprobación previa obligatoria', 'CHG-12 sin aprobación', 'Excepción crítica H1', 'No cumple'],
  ['20 incidentes P2', '95 % en cuatro horas', '18 de 20 en plazo (90 %)', 'Faltan 5 puntos H2', 'Parcial'],
  ['CMDB-01 a 08', 'Inventario con propietario', '8 activos conciliados', 'Inventario consistente'],
  ['MEJ-01 a 03', 'Medir eficacia al cierre', '3 mejoras medidas', 'Seguimiento completo']
]
const lab = [
  ['Versión inventariada', 'Get-ComputerInfo', 'Windows 11 Pro x64', 'Coincide con CMDB'],
  ['Versión inventariada', 'cat /etc/os-release', 'Ubuntu 24.04 LTS', 'Coincide con CMDB'],
  ['Dos administradores aprobados', 'Get-LocalGroupMember Administrators', '2 autorizados de 2', 'Sin privilegios extra'],
  ['Dos operadores aprobados', 'getent group sudo', '2 miembros aprobados', 'Grupo conforme'],
  ['Mínimo 10 caracteres', 'net accounts', 'Mínimo de 12 caracteres', 'Supera el mínimo'],
  ['Mínimo 10 caracteres', 'grep minlen /etc/security/pwquality.conf', 'minlen = 12', 'Supera el mínimo'],
  ['Parche en 30 días', 'Get-HotFix', 'Parche del 25/11/2026', 'Dentro de plazo'],
  ['Sin paquetes pendientes', 'apt list --upgradable', '0 pendientes según índice', 'Sin rezago visible'],
  ['Revisar errores diarios', 'Get-WinEvent -LogName System -MaxEvents 10', 'Error de red INC-03', 'Atendido en 35 min'],
  ['Revisar errores diarios', 'journalctl -p err -n 10', 'Error de disco INC-09', 'Atendido en 48 min'],
  ['Detectar cambios', 'Get-FileHash prueba.txt', 'abc → abd cambia SHA-256', 'Alteración detectada'],
  ['Detectar cambios', 'sha256sum prueba.txt', 'abc → abd cambia SHA-256', 'Alteración detectada']
]
const findingsSim = [
  ['2', 'CHG-12 se publicó sin aprobación previa.', 'El flujo admite omitir la revisión.', 'Una versión defectuosa podría interrumpir las ventas.', 'Bloquear el despliegue sin aprobación y probar cinco cambios.', 'Ana Vega', 5, '5', '4', 'Abierto', 'Validar cinco tickets con firma previa.'],
  ['3', 'INC-07 e INC-18 tardaron 5 y 6 horas.', 'El turno nocturno carecía de escalamiento.', 'El 10 % de los casos superó cuatro horas.', 'Activar alerta a las tres horas y revisar la siguiente muestra.', 'Luis Mora', 12, '4', '3', 'En proceso', 'Alerta en prueba. Revisar 20 casos nuevos.']
]
const simulationPlan = {
  mode: 'Académico', org: 'SIMULACIÓN · Sierra Digital', service: 'Portal de pedidos', auditor: 'Carla Ríos', ref: 'SIM-UTC-2026-12 · Caso académico ficticio', start: '2026-11-01', end: '2026-11-30', scope: 'Evaluar soporte y cambios del portal. Se excluyen pagos externos. Caso íntegramente ficticio.', method: 'Censo de 20 incidentes P2 y cinco cambios de noviembre. Dos equipos de laboratorio simulados.'
}
const analysisSim = {
  partner: 'Diego Paz', diff1: 'Ambos sistemas exigen 12 caracteres frente al mínimo de 10.', diff2: 'Windows muestra parches instalados y Linux enumera paquetes pendientes según su índice local.', diff3: 'PowerShell y sha256sum detectan la misma modificación del archivo de prueba.', bridge: 'Una mesa de servicios puede vincular cada alerta al ticket y conservar una huella de la evidencia para revisiones posteriores.', conclusion: 'Cuatro de seis prácticas cumplen. Priorizar la autorización de cambios y el escalamiento de incidentes. Los resultados solo ilustran este caso ficticio.'
}

export function simTeam() {
  S.team = [
    { login: 'carla', name: 'Carla Ríos', role: 'Auditor' },
    { login: 'diego', name: 'Diego Paz', role: 'Auditor' },
    { login: 'sofia', name: 'Sofía León', role: 'Revisor' },
    { login: 'elena', name: 'Elena Ruiz', role: 'Administrador' }
  ]
  S.account = S.team[0]
}

async function illustration(i, t) {
  let c = document.createElement('canvas')
  c.width = 1000
  c.height = 320
  let x = c.getContext('2d')
  x.fillStyle = '#10273f'
  x.fillRect(0, 0, 1000, 320)
  for (let [j, s] of ['SIMULACIÓN   /   SIN VALOR PROBATORIO      E' + (i + 1), targets[i], t.cmd || t.sample, t.result, t.reason].entries()) {
    x.fillStyle = j ? '#fff' : '#55e6c8'
    x.font = j === 1 ? 'bold 29px Segoe UI' : '23px Consolas'
    x.fillText(s, 35, 48 + j * 55, 930)
  }
  return new File([await new Promise(r => c.toBlob(r))], 'SIM-E' + (i + 1) + '.png', { type: 'image/png' })
}

export function simulationSummary() {
  if (S.playing || !S.a.sim || !S.a.schedule?.requests.length) return ''
  const links = S.a.schedule.requests.map(r => btn(r.id + ' · ' + r.state, "inspectTask('" + r.id + "')")).join(' ')
  return '<div class="simFinish noprint"><h2>Explora el caso de Sierra Digital</h2>' +
    '<p>Abre las decisiones para comparar los plazos. Cambia de personaje y elige «Mis actividades» para ver qué tiene asignado cada persona.</p>' +
    links + ' ' + btn('M2 · Dependencia', "inspectTask('M2')") + '</div>'
}

export function simulationAction(d, op, index, value, action) {
  const policy = {
    member: login => S.team.find(u => u.login === login),
    participated: (login, j) => d.log.some(x => x.user.endsWith('(@' + login + ')') && x.action.startsWith('Hallazgo H' + (j + 1) + ' '))
  }
  if (['activity', 'request', 'decision'].includes(op))
    return applyScheduleChange(policy, d, S.account, op, index, value)
  if (op === 'finding' && value.assignee !== undefined) {
    const id = 'H' + (index + 1), old = d.schedule.items[id]
    applyScheduleChange(policy, d, S.account, 'activity', id, {
      owner: value.assignee, supervisor: old?.supervisor || '', after: '', notes: old?.notes || ''
    })
    return action + ' · @' + value.assignee
  }
  if (op === 'report' && S.playing) return 'Análisis final actualizado · recorrido de cronograma completado'
  return action
}

export function pickCharacter(index) {
  S.account = S.team[index]
  rerender()
}

const waitSim = ms => new Promise(resolve => setTimeout(resolve, ms))

export function togglePause() {
  S.paused = !S.paused
  const el = document.getElementById('pause')
  if (el) el.textContent = S.paused ? 'Continuar' : 'Pausar'
}
export function nextScene() {
  S.skipScene = true
  S.paused = false
  const el = document.getElementById('pause')
  if (el) el.textContent = 'Pausar'
}
export function finishNow() {
  S.fast = true
  S.paused = false
}

export async function runSim() {
  if (S.playing) return
  simTeam()
  S.playing = true
  S.paused = S.fast = S.skipScene = false
  rerender()
  const panel = document.getElementById('player')
  if (panel) panel.hidden = false
  const pauseEl = document.getElementById('pause')
  if (pauseEl) pauseEl.textContent = 'Pausar'
  S.timelineTab = 'Gantt'
  S.zoom = 'Semana'
  S.mine = false
  let scene = 0, step = 0, title = '', finished = false
  function explain(text) {
    const counter = document.getElementById('counter'), progress = document.getElementById('simProgress'), caption = document.getElementById('caption')
    if (counter) counter.textContent = scene + ' / 8 · ' + title + ' · ' + S.account.name
    if (progress) progress.value = scene * 100 / 8
    if (caption) caption.textContent = text
  }
  function chapter(number, label, login) {
    scene = number
    title = label
    S.account = S.team.find(u => u.login === login)
    S.skipScene = false
  }
  async function hold(ms) {
    while (!S.fast && !S.skipScene && (ms > 0 || S.paused)) {
      await waitSim(50)
      if (!S.paused) ms -= 50
    }
  }
  async function show(id, text, ms = 3400) {
    S.timelineTab = 'Gantt'
    await view(9)
    await nextTick()
    explain(text)
    const cell = document.querySelector('.gantt [data-task="' + id + '"]')?.parentElement
    if (cell) {
      cell.classList.add('spot')
      cell.nextElementSibling.classList.add('spot')
      cell.nextElementSibling.nextElementSibling.classList.add('spot')
      cell.scrollIntoView({ block: 'center' })
    }
    await hold(ms)
  }
  async function fillSim(n, open, values, text, delay = 1100) {
    await hold(0)
    S.page = n
    if (S.a) view(n)

    await open()
    await nextTick()
    step++
    if (window.dlg) { window.dlg.append(panel); window.dlg.scrollTop = 0 }
    const form = window.form
    explain(text)
    for (const el of form.elements) {
      if (el.type === 'checkbox') el.checked = true
      else if (el.name) {
        if (el.type === 'file') {
          const dt = new DataTransfer()
          dt.items.add(values.file)
          el.files = dt.files
        } else el.value = values[el.name]
        if (delay > 500) await hold(70)
      }
    }
    if (!form.checkValidity()) throw Error('Revisar ' + form.querySelector(':invalid')?.name)
    await hold(delay / 2)
    if (window.dlg) window.dlg.scrollTop = window.dlg.scrollHeight
    await hold(delay / 2)
    document.body.append(panel)
    form.requestSubmit()
    while (document.getElementById('save')?.disabled) await waitSim(10)
    await waitSim(30)
    if (window.dlg?.open) throw Error(document.getElementById('error')?.textContent || 'Error de formulario')
  }
  async function detail(id, text) {
    view(9)
    const { inspectTask } = await import('./timeline.js')
    await inspectTask(id)
    await nextTick()
    if (window.dlg) { window.dlg.append(panel); window.dlg.scrollTop = window.dlg.scrollHeight }
    explain(text)
    await hold(4300)
    document.body.append(panel)
    const { closeModal } = await import('./modal.js')
    closeModal()
  }
  const date = n => shiftDay(today(), n)
  try {
    const formsApi = await import('./forms.js')
    const timelineApi = await import('./timeline.js')
    const evidenceApi = await import('./evidence.js')
    const findingsApi = await import('./findings.js')
    chapter(1, 'Planificación', 'carla')
    await fillSim(0, () => formsApi.plan(true), simulationPlan, 'Carla crea una auditoría académica. El período auditado corresponde a noviembre. La ejecución empieza hoy.')
    await show('T1', 'El plan genera 21 actividades. Los seis controles y las doce pruebas de laboratorio comienzan en 0 %.')
    chapter(2, 'Avance automático', 'carla')
    for (let i = 0; i < 18; i++) {
      if (i === 3) chapter(3, 'Trabajo de campo', 'carla')
      let [sample, criterion, result, reason, state = 'Cumple'] = samples[i] || [], cmd
      if (i >= 6) {
        [criterion, cmd, result, reason] = lab[i - 6]
        sample = i % 2 ? 'LIN-02' : 'WIN-01'
      }
      const v = { sample, criterion, result, reason, state, cmd, total: '20', met: '18' }
      const delay = i === 0 || i === 2 ? 1100 : 100
      await fillSim(i < 6 ? 2 : 3, () => formsApi.test(i), v, 'Evaluación ' + (i + 1) + ' de 18 · ' + targets[i] + ' · ' + state, delay)
      if (i === 0) await show('T1', 'T1 · Incidentes pasa de 0 % a 50 %. El dictamen ya está registrado, pero aún falta su evidencia.')
      await fillSim(4, () => evidenceApi.evidence(i), {
        target: String(i), source: i < 6 ? 'Mesa simulada' : sample, date: '2026-12-01', desc: 'Ficha ficticia · ' + result, file: await illustration(i, v)
      }, 'Carla adjunta E' + (i + 1) + ' a ' + targets[i] + '. Se calcula la huella del archivo.', delay)
      if (i === 0) await show('T1', 'T1 · Incidentes alcanza el 100 % al guardar E1. El cronograma se actualiza sin editar la actividad.')
      if (i === 2) await show('T3', 'T3 · Cambios queda al 75 %. Existe evidencia, pero el dictamen «No cumple» exige documentar un hallazgo.')
    }
    await show('T18', 'Las doce pruebas de laboratorio ya tienen capturas. Los controles de cambios y niveles de servicio aún requieren hallazgos.')
    chapter(4, 'Seguimiento', 'carla')
    for (const [target, condition, cause, effect, rec, owner, offset, impact, prob, state, notes] of findingsSim) {
      const assignee = target === '2' ? 'diego' : 'carla'
      await fillSim(5, () => findingsApi.finding(-1, target), {
        target, criterion: S.a.tests[target].criterion, condition, cause, effect, rec, owner, assignee, due: date(offset), impact, prob, state, notes
      }, owner + ' corregirá el problema. ' + teamName(assignee) + ' hará el seguimiento desde su cuenta.')
      if (target === '2') {
        await show('T3', 'Registrar H1 completa la documentación de T3. El dictamen sigue siendo «No cumple».')
        await show('H1', 'Aparece H1 al 10 %. Diego debe seguir la corrección de Ana Vega y el plazo vence el ' + pretty(date(5)) + '.')
      }
    }
    chapter(5, 'Actividades manuales', 'carla')
    const m1 = { title: 'Entrevistar al equipo de cambios', phase: 'Trabajo de campo', priority: 'Alta', owner: 'carla', supervisor: 'sofia', after: 'T3', notes: 'Contrastar la aprobación de CHG-12 con el equipo de operaciones.' }
    await fillSim(9, () => timelineApi.taskEdit(), { ...m1, pct: '0', start: today(), end: date(2) }, 'En Cronograma → Actividad manual, Carla programa una entrevista que depende de T3. Sofía supervisará el trabajo.', 2300)
    await show('M1', 'M1 aparece en el Gantt con Carla como responsable. Al ser una actividad manual, el equipo registra su porcentaje.')
    const m2 = { title: 'Redactar el acta de la entrevista', phase: 'Seguimiento', priority: 'Media', owner: 'carla', supervisor: 'sofia', after: 'M1', notes: 'Registrar acuerdos y fechas de seguimiento.' }
    await fillSim(9, () => timelineApi.taskEdit(), { ...m2, pct: '0', start: today(), end: date(3) }, 'Carla añade M2 y elige M1 como dependencia. El acta necesita la entrevista.', 1700)
    await show('M2', 'M2 está bloqueada. No se puede registrar avance hasta completar M1.')
    chapter(6, 'Responsables', 'carla')
    m1.owner = 'diego'
    await fillSim(9, () => timelineApi.taskEdit('M1'), { ...m1, pct: '0' }, 'Carla reasigna la entrevista a Diego Paz. Sofía León conserva la supervisión.', 2100)
    chapter(6, 'Mis actividades', 'diego')
    S.mine = true
    rerender()
    await show('M1', 'Diego abre «Mis actividades». Ve la entrevista M1 y el seguimiento H1 que tiene asignados.')
    S.mine = false
    chapter(7, 'Reprogramación', 'diego')
    await fillSim(9, () => timelineApi.reschedule('H1'), { start: today(), end: date(9), reason: 'Operaciones necesita cuatro días adicionales para validar cinco cambios.' }, 'Diego solicita ampliar H1 del ' + pretty(date(5)) + ' al ' + pretty(date(9)) + '. Debe justificar el cambio.', 2200)
    await show('H1', 'La solicitud sigue pendiente. El plazo del hallazgo todavía es ' + pretty(date(5)) + '.')
    await fillSim(9, () => timelineApi.reschedule('M1'), { start: today(), end: date(4), reason: 'Se propone mover la entrevista hasta recibir los tickets.' }, 'Diego solicita también aplazar la entrevista M1 dos días.')
    chapter(7, 'Decisiones', 'elena')
    await detail('H1', 'Elena, administradora, compara el plazo original con el solicitado y revisa el motivo.')
    await fillSim(9, () => timelineApi.decide('H1', true), {}, 'Elena aprueba los cuatro días adicionales para H1.', 1400)
    await detail('H1', 'La fecha original permanece en el historial. Tanto el cronograma como el hallazgo vencen ahora el ' + pretty(date(9)) + '.')
    await fillSim(9, () => timelineApi.decide('M1', false), {}, 'Elena rechaza el aplazamiento de M1. La entrevista conserva su fecha.', 1500)
    await detail('M1', 'La solicitud rechazada queda registrada junto con el solicitante y la administradora. La fecha de fin no cambia.')
    chapter(8, 'Avance manual', 'diego')
    await fillSim(9, () => timelineApi.taskEdit('M1'), { ...m1, pct: '100' }, 'Diego confirma que realizó la entrevista y registra 100 % en M1.')
    await show('M2', 'Al completar M1 se desbloquea M2. Carla ya puede registrar el avance del acta.')
    chapter(8, 'Resultados', 'carla')
    await fillSim(9, () => timelineApi.taskEdit('M2'), { ...m2, pct: '100' }, 'Carla completa el acta de la entrevista.')
    await fillSim(6, () => formsApi.conclusion(), analysisSim, 'El análisis final alimenta la actividad de informe.')
    for (const f of S.a.files) ensure(await hash(bytes(f)) === f.sum, 'Huella inválida')
    ensure(!gaps().length, gaps()[0])
    await show('R', 'El informe está completo. Los dos hallazgos siguen en seguimiento y el expediente queda abierto para explorar.', 3000)
    finished = true
  } catch (err) {
    console.error(err)
    notice('Paso ' + step + ' · ' + err.message)
  } finally {
    S.playing = false
    rerender()
    if (panel) panel.hidden = true
    document.body.append(panel)
    const { closeModal } = await import('./modal.js')
    if (!finished && window.dlg?.open) closeModal()
    if (finished) {
      view(9)
      notice('Simulación completa · Abre M1 y H1 para revisar las decisiones.')
    }
  }
}
