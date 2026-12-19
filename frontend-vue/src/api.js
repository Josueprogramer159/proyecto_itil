import { S } from './engine/state.js'
import { ensure } from './domain.js'

export async function api(operation, data = {}) {
  ensure(!S.simulation, 'La simulación trabaja solo en este navegador.')

  let res
  try {
    res = await fetch('/api/' + operation, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: S.sessionKey
      },
      body: JSON.stringify(data)
    })
  } catch (err) {
    // Error de red: sin conexión, servidor caído
    throw new Error('No se pudo contactar al servidor. Verifica que esté en ejecución.')
  }

  // 401 → sesión expirada, recargar para volver al login
  if (res.status === 401) {
    location.reload()
    return
  }

  // Leer el cuerpo como texto primero para evitar el crash de json() con body vacío
  const text = await res.text()

  if (!text || !text.trim()) {
    // El servidor devolvió body vacío (403 de seguridad u otro error sin cuerpo)
    if (res.status === 403) throw new Error('Acceso denegado. Recarga la página e inicia sesión.')
    throw new Error('El servidor devolvió una respuesta vacía (HTTP ' + res.status + ').')
  }

  let result
  try {
    result = JSON.parse(text)
  } catch {
    throw new Error('Respuesta del servidor inválida. Recarga la página.')
  }

  if (!res.ok) {
    throw new Error(result.error || 'Error del servidor (HTTP ' + res.status + ').')
  }

  return result
}
