import { ensure, shape, record, maxBackup } from '../domain.js'
import { S } from './state.js'
import { api } from '../api.js'
import { field } from './fields.js'
import { modal } from './modal.js'
import { closeModal } from './modal.js'
import { notice } from './model.js'
import { commit } from './storage.js'
import { verifyAudit } from './validation.js'
import { download } from './evidence.js'
import { validate, today } from '../domain.js'

const encoder = new TextEncoder(), magic = encoder.encode('TRAZA02')

async function backupKey(password, salt) {
  let base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({
    name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256'
  }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function seal(d, password) {
  ensure(password.trim().length >= 12, 'Usa al menos 12 caracteres.')
  await verifyAudit(d)
  let data = encoder.encode(JSON.stringify({ version: d.records?4:3, audit: d }))
  ensure(data.length + 51 <= maxBackup, 'El respaldo supera 160 MiB.')
  let salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
  let encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: magic }, await backupKey(password, salt), data)
  return new Blob([magic, salt, iv, encrypted])
}

export async function readBackup(file, password) {
  ensure(file.size > 0 && file.size <= maxBackup, 'El archivo debe pesar entre 1 byte y 160 MiB.')
  let raw = new Uint8Array(await file.arrayBuffer())
  if (password !== undefined) {
    ensure(raw.length > 51 && magic.every((v, i) => raw[i] === v), 'Formato de respaldo cifrado inválido.')
    try {
      raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(23, 35), additionalData: magic }, await backupKey(password, raw.slice(7, 23)), raw.slice(35))
    }
    catch {
      throw Error('Contraseña incorrecta o respaldo alterado.')
    }
  }
  let obj
  try {
    obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw))
  }
  catch {
    throw Error('Respaldo ilegible.')
  }
  shape(obj, 'version audit', 'Respaldo')
  ensure((password === undefined ? obj.version === 1 : [2, 3, 4].includes(obj.version)) && record(obj.audit) && obj.audit.log?.length, 'Respaldo incompatible.')
  let d = obj.audit
  if (obj.version === 1) {
    ensure(record(d.plan) && !('mode' in d.plan), 'Modo incompatible con la versión 1.')
    upgradeDemo(d)
  }
  if (obj.version < 3) {
    ensure(!('schema' in d))
    migrate(d)
  }
  await verifyAudit(d)
  return d
}

export function backup() {
  modal('Crear respaldo cifrado', '<p class="full">Guarda la contraseña en un lugar seguro. Sin ella no podrás recuperar la copia.</p>' +
    field('password', 'Contraseña de 12 caracteres o más', '', 'password', 0, 0, 'autocomplete="new-password" minlength="12"') +
    field('confirm', 'Repite la contraseña', '', 'password', 0, 0, 'autocomplete="new-password"'), async (v) => {
    ensure(v.password === v.confirm, 'Las contraseñas no coinciden.')
    let d = S.a, blob = await seal(d, v.password)
    if (!S.simulation) await api('access', { kind: 'backup', id: d.id })
    download(blob, 'Traza-' + d.id.slice(0, 8) + '-' + today() + '.traza')
    closeModal()
    notice('Descarga iniciada. Comprueba que se guardó la copia.')
  }, 'Descargar copia')
}

export async function restore(v) {
  let d = await readBackup(v.file, v.password)
  ensure(S.simulation === Boolean(d.sim || d.demo), S.simulation ? 'Usa una copia de simulación en este entorno.' : 'Abre las copias de práctica desde Simulación.')
  d.id = crypto.randomUUID()
  d.history = [...(d.history || []), ...d.log]
  d.log = []
  await commit(d, 'Copia importada desde respaldo', 'import', null, d)
}

export function importDialog(legacy = false) {
  modal(legacy ? 'Importar JSON de la versión 1' : 'Restaurar copia cifrada', field('file', 'Archivo de Traza', '', 'file', 0, 0, legacy ? 'accept=".json"' : 'accept=".traza"') +
    (legacy ? '<p class="full">Usa solo copias propias. El JSON antiguo contiene evidencias sin cifrar.</p>' : field('password', 'Contraseña', '', 'password', 0, 0, 'autocomplete="current-password"')), restore, 'Restaurar como copia')
}

export function upgradeDemo(d) {
  if (!d.demo || !record(d.tests))
    return
  for (let i = 0; i < 4; i++) {
    let t = d.tests[i]
    if (t && t.reason === undefined && t.sample === 'Muestra ilustrativa del portal') {
      t.reason = 'Resultado ilustrativo del portal.'
      if (i !== 3) {
        delete t.total
        delete t.met
      }
    }
  }
  let h = d.finds?.[0]
  if (h?.condition === 'Despliegue sin autorización registrada' && h.notes === undefined)
    h.notes = 'Seguimiento ilustrativo.'
}

// Los formatos 1 y 2 guardaban las cantidades como texto.
export function migrate(d) {
  if (d.schema !== undefined)
    return
  upgradeDemo(d)
  const convert = (obj, k) => {
    if (typeof obj?.[k] === 'string' && /^\d{1,7}$/.test(obj[k]))
      obj[k] = Number(obj[k])
  }
  for (const k of ['total', 'met'])
    convert(d.tests?.[3], k)
  if (Array.isArray(d.finds))
    for (const h of d.finds) {
      for (const k of ['impact', 'prob'])
        convert(h, k)
      if (h?.state === 'Verificado')
        h.state = 'Verificación histórica'
    }
  d.schema = 3
}
