import { validate, auditGaps, ensure } from '../domain.js'
import { S } from './state.js'
import { hash, bytes, imageFile } from './model.js'

export async function checkFile(f) {
  let b = bytes(f)
  ensure(b.length && b.length <= 5242880 && await hash(b) === f.sum, 'Archivo dañado o huella inválida.')
  if (imageFile(f)) {
    let sig = /png$/i.test(f.name) ? [137, 80, 78, 71, 13, 10, 26, 10] : [255, 216, 255]
    ensure(sig.every((n, i) => b[i] === n), 'La captura debe ser PNG o JPEG.')
    let bitmap = await createImageBitmap(new Blob([b]))
    bitmap.close()
  }
  else if (/\.pdf$/i.test(f.name))
    ensure(new TextDecoder().decode(b.slice(0, 5)) === '%PDF-', 'PDF inválido.')
  else
    ensure(!b.includes(0), 'Se requiere un archivo de texto.')
}

export async function verifyAudit(d) {
  validate(d)
  for (let f of d.files)
    await checkFile(f)
}

export const gaps = (d = S.a) => auditGaps(d)
