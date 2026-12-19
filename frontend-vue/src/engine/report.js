import { targets, statuses, activities, fieldWork, normalize } from '../domain.js'
import { S, canEdit } from './state.js'
import { e, btn, tag, line, files, photo, stats, imageFile, go } from './model.js'
import { controls, stations, os, modes, academic } from '../domain.js'
import { findings } from './findings.js'
import { gaps } from './validation.js'
import { detailedSchedule, teamName, taskClass, pretty } from './timeline.js'
import { days } from '../domain.js'

// El equipo que figura en el expediente no depende de quién imprima el informe.
export function auditSigners(d) {
  const people = []
  const namesByLogin = new Map()
  const actor = value => {
    const match = /^(.+) \(@([a-z][a-z0-9._-]{2,23})\)$/.exec(value)
    return match ? { name: match[1], login: match[2] } : { name: value, login: '' }
  }
  function add(name, role, login = '') {
    if (!name?.trim()) return
    const key = normalize(name)
    let person = login && people.find(p => p.login === login)
    if (!person) person = people.find(p => normalize(p.name) === key && (!login || !p.login))
    if (!person) {
      person = { name: name.trim(), login, roles: new Set() }
      people.push(person)
    }
    if (login) person.login = login
    person.roles.add(role)
  }
  add(d.plan.auditor, 'Responsable de la auditoría')
  add(d.report.partner, 'Integrante del equipo evaluador')
  const evaluations = new Set(targets.flatMap(title => statuses.map(state => title + ' · ' + state)))
  for (const entry of [...(d.history || []), ...d.log]) {
    const { name, login } = actor(entry.user)
    if (login) namesByLogin.set(login, name)
    const action = entry.action.replace(/ · (Administrador|Auditor|Revisor|Lector)$/, '')
    if (evaluations.has(action)) add(name, 'Evaluación', login)
    if (action === 'Análisis final actualizado') add(name, 'Elaboración del informe', login)
  }
  for (const file of d.files) {
    if (file.correction !== undefined) add(file.source, 'Verificación de correcciones')
  }
  function assigned(login, role) {
    if (!login) return
    const name = namesByLogin.get(login) || S.team.find(u => u.login === login)?.name || '@' + login
    add(name, role, login)
  }
  for (const item of activities(d)) {
    assigned(item.owner, 'Responsable de actividades')
    assigned(item.supervisor, 'Supervisión')
  }
  return people
}

export function signatureSection(d) {
  const people = auditSigners(d)
  const cards = people.map(({ name, roles, login }) => {
    const shared = people.some(p => p.login !== login && normalize(p.name) === normalize(name))
    const label = shared && login ? name + ' (@' + login + ')' : name
    return '<div class="signer"><div class="signature-line">Firma</div><b>' + e(label) + '</b>' +
      '<div>' + e([...roles].join(' · ')) + '</div><div class="signed-on">Fecha _____ / _____ / ________</div></div>'
  })
  let html = '<div class="signatures">'
  for (let i = 0; i < cards.length; i += 2) {
    html += '<div class="signature-group">' + (i === 0 ? '<h3>Firmas del equipo de auditoría</h3>' : '') +
      '<div class="signature-row">' + cards.slice(i, i + 2).join('') + '</div></div>'
  }
  return html + '</div>'
}

export function toggleAgenda(checked) {
  S.includeAgenda = checked
  viewPage(6)
}

function viewPage(n) {
  import('./state.js').then(({ view }) => view(n))
}

export function report() {
  let labRows = targets.slice(6,18).map((s, j) => ({ s, i: j + 6 })).filter(({ i }) => academic(S.a) || S.a.tests[i] || files(i).length)
  let r = S.a.report, p = S.a.plan, g = gaps(),
    sheet = (n, title, s) => '<article class="card sheet"><small>TRAZA / ' +
      n + ' · ' + (S.a.demo || S.a.sim ? 'SIMULACIÓN' : S.a.closed ? 'CERRADO' : 'BORRADOR') + ' · ' + (p.mode || modes[0]) +
      ' · ' + e(p.org) + ' · ' + e(S.a.id.slice(0, 8)) + '</small><h2>' + title + '</h2>' + s + '</article>',
    table = (heads, rows) => '<table><tr>' +
      heads.map(h => '<th>' + h + '</th>').join('') + '</tr>' + rows.map(row => '<tr>' + row.map(c => '<td>' +
        c + '</td>').join('') + '</tr>').join('') + '</table>'
  const signatures = signatureSection(S.a)
  return '<div class="noprint card"><p>' + (academic(S.a) ? 'Formato de laboratorio UTC. Revisa la paginación de las firmas y los anexos antes de imprimir.' : 'Informe profesional. Revisa la vista de impresión antes de entregar.') +
    '</p><div class="row">' + (S.a.closed || !canEdit() ? '' : btn('Redactar análisis', 'conclusion()') + (!g.length ? btn('Cerrar expediente', 'closeAudit()') : '')) +
    '<label><input type="checkbox" ' + (S.includeAgenda ? 'checked' : '') + ' data-change="agenda"> Adjuntar cronograma</label>' + btn('Imprimir / Guardar PDF', 'printReport()', 'primary') + '</div>' + (g.length ? '<details><summary>' +
    g.length + ' pendientes de cierre</summary>' + g.map(s => '<p>' + e(s) + '</p>').join('') + '</details>' : '') +
    '</div>' +
    sheet(1, 'Auditoría ITIL · ' + e(p.service), '<p>Avance de campo ' + fieldWork(S.a).percent + '% · Cobertura inicial ' +
      stats().coverage + '% · Cumplimiento observado ' + (stats().pct === null ? '—' : stats().pct + '%') +
      '</p><p>' + e(p.auditor) + (academic(S.a) ? ' / ' + e(r.partner) : '') + ' · ' + e(p.start) + ' — ' + e(p.end) +
      ' · ' + e(p.ref) + '</p><p>' + e(p.scope) + ' ' + e(p.method) + '</p>' + table(['Práctica', 'Muestra y criterio', 'Resultado', 'Dictamen'], targets.flatMap((s,i)=>i<6||i>=18&&S.a.tests[i]?[{s,i}]:[]).map(({s,i}) => {
        let t = S.a.tests[i] || {}
        return [s, e(t.sample) + ' ' + e(t.criterion), e(t.result) + (i === 3 && t.total ? ' · SLA ' +
          e(t.met) + '/' + e(t.total) : ''), e(t.state || 'Pendiente') + ' ' + e(t.reason)]
      })) + (academic(S.a) ? '<h3>Comparativa de estaciones</h3>' + table(['Estación', ...os], stations.map((s, j) => [s, ...os.map((o, k) => {
        let i = 6 + j * 2 + k, t = S.a.tests[i] || {}
        return e(t.cmd) + ' ' + e(t.result) + photo(files(i).find(imageFile) || { name: '' })
      })])) : '')) +
    (labRows.length ? sheet(2, 'Papeles de trabajo', table(['Prueba', 'Comando', 'Resultado', 'Criterio', 'Conclusión'], labRows.map(({ s, i }) => {
      let t = S.a.tests[i] || {}
      return [s + ' ' + e(t.sample), e(t.cmd), e(t.result), e(t.criterion), e(t.state) + ' ' +
        e(t.reason)]
    })) + (academic(S.a) ? '<h3>Comparación entre plataformas</h3>' + [1, 2, 3].map(i => '<p>' + i +
      '. ' + e(r['diff' + i]) + '</p>').join('') : '')) : '') +
    sheet(labRows.length ? 3 : 2, 'Hallazgos y recomendaciones', findings(true) + (academic(S.a) ? '<h3>Conexión profesional</h3><p>' +
      e(r.bridge) + '</p>' : '') + '<h3>Conclusión</h3><p>' + e(r.conclusion) + '</p>' + (detailedSchedule() ? '' : signatures)) +
    (detailedSchedule() ? sheet(labRows.length ? 4 : 3, 'Cronograma de ejecución', schedulePrintBlock(activities(S.a)) + signatures) : '')
}

import { schedulePrint } from './exports.js'
function schedulePrintBlock(rows) { return schedulePrint(rows) }
