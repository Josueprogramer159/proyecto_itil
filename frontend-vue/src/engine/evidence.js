import { ensure, today, targets } from '../domain.js'
import { S } from './state.js'
import { api } from '../api.js'
import { e, hash, bytes, photo, btn, tag, line } from './model.js'
import { field, area, check } from './fields.js'
import { modal } from './modal.js'
import { commit } from './storage.js'
import { notice } from './model.js'
import { imageFile } from './model.js'

export function evidence(i = '', j = null) {
  let correction = j !== null
  modal(correction ? 'Verificar corrección · H' + (j + 1) : 'Registrar evidencia', (correction ? '<p class="full">' +
    e(S.a.finds[j].condition) + ' · Adjunta una evidencia nueva y distinta de la original.</p>' : field('target', 'Prueba vinculada', i, targets)) +
    field('source', correction ? 'Revisor de la sesión' : 'Fuente o custodio', correction ? S.account?.name : '', 'text', 3, 140, correction ? 'readonly' : '') + field('date', correction ? 'Fecha de verificación' : 'Fecha de obtención', today(), 'date', 0, 0, 'max="' +
      today() + '"' + (correction ? ' readonly' : '')) + (correction ? area('desc', 'Cómo se comprobó la corrección') : field('desc', 'Descripción')) +
    field('file', 'Archivo · PNG, JPG, PDF, CSV o TXT · máximo 5 MiB', '', 'file', 0, 0, 'accept=".jpg,.jpeg,.png,.pdf,.txt,.csv"') +
    check('He revisado el archivo y ocultado credenciales y datos sensibles.'), async (v) => {
    let d = structuredClone(S.a)
    ensure(!d.closed, 'Expediente cerrado.')
    if (correction) {
      let h = d.finds[j]
      ensure(h && h.state !== 'Verificado', 'Hallazgo ya verificado.')
      v.target = h.target
      v.correction = j
      h.state = 'Verificado'
    }
    let f = v.file
    if (!f.size || f.size > 5242880 || !/[.](png|jpe?g|txt|csv|pdf)$/i.test(f.name))
      throw Error('Archivo vacío, demasiado grande o de formato incorrecto.')
    const mime={png:['image/png'],jpeg:['image/jpeg'],jpg:['image/jpeg'],txt:['text/plain'],pdf:['application/pdf'],csv:['text/csv','text/plain','application/vnd.ms-excel']}
    ensure(!f.type||mime[f.name.split('.').pop().toLowerCase()].includes(f.type),'El formato declarado no coincide con el archivo.')
    let buf = await f.arrayBuffer(), sum = await hash(buf)
    if (S.a.files.some(x => x.sum === sum && x.target === v.target))
      throw Error('Este archivo ya está asociado a la prueba.')
    delete v.file
    d.files.push({
      ...v, sum, name: f.name, data: await new Promise((res, rej) => {
        let r = new FileReader()
        r.onload = () => res(r.result.split(',')[1])
        r.onerror = rej
        r.readAsDataURL(f)
      })
    })
    const { checkFile } = await import('./validation.js')
    await checkFile(d.files.at(-1))
    return commit(d, (correction ? 'H' + (j + 1) + ' verificado por ' + v.source + ' · ' : '') +
      'Evidencia E' + d.files.length + ' · ' + targets[v.target] + ' · ' + sum, correction ? 'verify' : 'file', j, d.files.at(-1))
  })
}

export function download(data, name) {
  let u = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), link = document.createElement('a')
  link.href = u
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(u), 10000)
}

export async function access(kind, index) {
  if (S.simulation) return true
  try {
    await api('access', { kind, index, id: S.a.id })
    return true
  } catch (err) { notice(err.message); return false }
}

export async function downloadProof(i) {
  const file = S.a.files[i]
  if (await access('file', i)) {
    const data=bytes(file)
    if(await hash(data)!==file.sum)return notice('Descarga cancelada. Huella diferente.')
    download(data,file.name)
  }
}

export async function printReport() {
  if (await access('print')) window.print()
}

export async function verify(i) {
  if (!await access('hash', i)) return
  let f = S.a.files[i]
  notice(await hash(bytes(f)) === f.sum ? 'SHA-256 coincide con el registro.' : 'Advertencia: la huella no coincide.')
}

export function evidenceList() {
  return S.a.files.map((f, i) => '<details><summary>E' + (i + 1) + ' · ' + e(f.name) + (f.correction === undefined ? '' : ' · Corrección H' +
    (f.correction + 1)) + ' · ' + e(targets[f.target]) + '</summary><p>' + e(f.source) + ' · ' + e(f.date) +
    ' · ' + e(f.desc) + '</p>' + photo(f) + '<p>SHA-256 ' + e(f.sum) + '</p>' + btn('Verificar', 'verify(' +
    i + ')') + ' ' + btn('Descargar', 'downloadProof(' + i + ')') + '</details>').join('') || '<div class="card">Aún no hay archivos. Adjunta evidencias desde aquí o desde cada prueba.</div>'
}

export async function manifest() {
  if (!await access('manifest')) return
  download(JSON.stringify(S.a.files.map(({ name, target, source, date, desc, sum, correction }, i) => ({
    name, target, source, date, desc, sum, correction, code: 'E' + (i + 1), test: targets[target]
  })), null, 2), 'manifiesto-sha256.json')
}
