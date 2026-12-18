import { targets, levels, tracking, today, ensure } from '../domain.js'
import { S, canEdit, canReview } from './state.js'
import { e, tag, btn, files } from './model.js'
import { field, area, selectTask } from './fields.js'
import { modal } from './modal.js'
import { commit } from './storage.js'
import { risk, sev } from '../domain.js'

export function finding(j = -1, i = '') {
  let h = S.a.finds[j] || {}, t = h.target ?? i
  modal('Hallazgo y acción correctiva', field('target', 'Prueba de origen', t, targets) + field('owner', 'Responsable de corregir', h.owner) +
    (S.account ? selectTask('Cuenta de seguimiento', 'assignee', [['', 'Sin asignar'], ...S.team.filter(u => ['Administrador', 'Auditor'].includes(u.role)).map(u => [u.login, u.name + ' · @' + u.login])], S.a.schedule?.items['H' + (j + 1)]?.owner) : '') +
    area('condition', 'Condición · qué se observó', h.condition) + area('criterion', 'Criterio · qué se esperaba', h.criterion || S.a.tests[t]?.criterion) +
    area('cause', 'Causa identificada', h.cause) + area('effect', 'Efecto o riesgo', h.effect) + area('rec', 'Recomendación y acción', h.rec) +
    field('impact', 'Impacto · 1 mínimo, 5 máximo', h.impact, levels) + field('prob', 'Probabilidad · 1 mínima, 5 máxima', h.prob, levels) +
    field('due', j >= 0 ? 'Fecha compromiso · reprogramar en Cronograma' : 'Fecha compromiso', h.due, 'date', 0, 0, (j >= 0 ? 'readonly ' : '') + 'min="' + (h.due && h.due < today() ? h.due : today()) +
    '"') + field('state', 'Seguimiento', h.state === 'En proceso' ? h.state : 'Abierto', tracking.slice(0, 2)) +
    area('notes', 'Plan o prueba de verificación', h.notes), v => {
    if (!S.a.tests[v.target] || S.a.tests[v.target].state === 'No aplica')
      throw Error('Primero documenta una prueba aplicable.')
    ensure(!S.a.closed && h.state !== 'Verificado' && tracking.slice(0, 2).includes(v.state), 'Usa Verificar corrección.')
    ensure(v.due >= today() || v.due === h.due, 'Fecha de compromiso vencida.')
    let d = structuredClone(S.a), n = j < 0 ? d.finds.length : j
    const { assignee, ...data } = v
    d.finds[n] = data
    return commit(d, 'Hallazgo H' + (n + 1) + ' · ' + v.state + ' · ' + targets[v.target], 'finding', n, v)
  })
}

export function findings(print = false) {
  return S.a.finds.map((h, j) => '<div class="line"><div class="row"><b>H' + (j + 1) + ' · ' + e(targets[h.target]) +
    '</b>' + tag(sev(h) + ' · ' + risk(h) + '/25', risk(h) >= 10 ? 'bad' : 'warn') + '</div>' + ['condition', 'criterion', 'cause', 'effect', 'rec'].map((k, i) => '<b>' +
    ['Condición', 'Criterio', 'Causa', 'Efecto', 'Recomendación'][i] + '</b> ' + e(h[k]) + ' ').join('') +
    '<p>' + e(h.owner) + ' · ' + e(h.due) + ' · ' + e(h.state) + ' · ' + e(h.notes) + '</p>' + ((h.due < today() && h.state !== 'Verificado') ? tag('Vencido', 'bad') : '') +
    verificationInfo(h, j, print) + '</div>').join('') || 'Sin hallazgos registrados.'
}

function verificationInfo(h, j, print) {
  if (h.state === 'Verificado') {
    const index = S.a.files.findIndex(f => f.correction === j)
    const proof = S.a.files[index]
    if (!proof)
      return tag('Falta evidencia de corrección', 'bad')
    return '<p><b>Corrección E' + (index + 1) + '</b> · ' + e(proof.name) + ' · ' + e(S.a.log.find(x => x.action.startsWith('Corrección H' + (j + 1) + ' verificada ·'))?.user || proof.source + ' (registro anterior sin autenticar)') +
      ' · ' + e(proof.date) + '</p><p>' + e(proof.desc) + '</p>' +
      (print ? '' : btn('Descargar corrección', 'downloadProof(' + index + ')'))
  }
  let info = h.state === 'Verificación histórica' ? tag('Sin evidencia específica de corrección', 'warn') : ''
  const assigned = S.a.schedule?.items['H' + (j + 1)]?.owner
  if (assigned) info += tag('Seguimiento · @' + assigned)
  if (print || S.a.closed)
    return info
  const participated = S.account && S.a.log.some(x => x.user === S.account.name + ' (@' + S.account.login + ')' &&
    (x.action.startsWith('Hallazgo H' + (j + 1) + ' ') || x.action.startsWith('Copia importada')))
  return info + '<div class="row">' + (canEdit() ? btn('Editar y dar seguimiento', 'finding(' + j + ')') : '') +
    (files(h.target).length ? (!canReview() ? '' : participated ? tag('Requiere otro revisor', 'warn') : btn('Verificar corrección', 'evidence(' + h.target + ',' + j + ')', 'primary')) :
      !canEdit() ? '' : btn('Adjuntar evidencia original', 'evidence(' + h.target + ')')) + '</div>'
}
