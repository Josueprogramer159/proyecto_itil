import { validate, ensure, today, initialSchedule } from '../domain.js'
import { S, rerender, view } from './state.js'
import { api } from '../api.js'
import { notice } from './model.js'
import { closeModal } from './modal.js'
import { validate as validateDoc } from '../domain.js'
import { stampSchedule } from '../domain.js'
import { simulationAction, simTeam } from './sim.js'
import { demo } from './model.js'
import { migrate } from './backups.js'

function transaction(mode, fn) {
  return new Promise((resolve, reject) => {
    let tx = S.db.transaction('audits', mode), r = fn(tx.objectStore('audits'))
    tx.oncomplete = () => resolve(r.result)
    tx.onabort = () => reject(tx.error || Error('El expediente cambió en otra pestaña. Recarga antes de continuar.'))
  })
}

export async function commit(d, action, op, index, value, execution) {
  validate(d)
  if (S.busy)
    throw Error('Espera a que termine el guardado.')
  S.busy = true
  try {
    if (!S.simulation) {
      const saved = await api('save', { id: d.id, version: d.log.length, op, index, value, execution })
      S.a = saved
      S.all = [saved, ...S.all.filter(item => item.id !== saved.id)]
      closeModal()
      rerender()
      notice('Guardado por @' + S.account.login)
      return
    }
    if (d === S.a) d = structuredClone(d)
    if (!d.schedule) d.schedule = initialSchedule(d, S.account.login)
    action = simulationAction(d, op, index, value, action)
    stampSchedule(d)
    validateDoc(d)
    let ver = d.log.length
    d.log.push({ time: new Date().toISOString(), action, user: S.account.name + ' (@' + S.account.login + ')' })
    if (d.files.reduce((n, f) => n + f.data.length, 0) > 160 * 1024 * 1024 - 1048576) {
      ensure(new Blob([JSON.stringify({ version: 3, audit: d })]).size + 51 <= 160 * 1024 * 1024, 'El expediente supera el límite de respaldo de 160 MiB.')
    }
    await transaction('readwrite', s => {
      let req = s.get(d.id)
      req.onsuccess = () => {
        if ((req.result?.log.length || 0) !== ver)
          s.transaction.abort()
        else
          s.put(d)
      }
      return req
    })
    S.a = d
    S.all = [S.a, ...S.all.filter(v => v.id !== S.a.id)]
    closeModal()
    rerender()
    notice(d.closed ? 'Expediente guardado. Conserva una copia cifrada.' : 'Guardado en este navegador')
  }
  finally {
    S.busy = false
  }
}

export async function bootstrapSim() {
  S.simulation = true
  simTeam()
  let req = indexedDB.open('traza-itil-sim-1', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('audits', { keyPath: 'id' })
  req.onerror = () => notice('No hay acceso al almacenamiento local.')
  req.onsuccess = async () => {
    S.db = req.result
    S.all = await transaction('readonly', s => s.getAll())
    S.all.forEach(migrate)
    S.all.sort((x, y) => y.log.at(-1).time.localeCompare(x.log.at(-1).time))
    if (!S.all.some(d => d.log.some(x => x.action.endsWith('recorrido de cronograma completado'))))
      await runSimEntry()
    else if (!S.all.length)
      await commit(demo(), 'Demostración creada')
    else {
      S.a = S.all[0]
      view(9)
    }
  }
}

async function runSimEntry() {
  const { runSim } = await import('./sim.js')
  await runSim()
}
