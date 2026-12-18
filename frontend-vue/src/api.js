import { S } from './engine/state.js'
import { ensure } from './domain.js'

export async function api(operation, data = {}) {
  ensure(!S.simulation, 'La simulación trabaja solo en este navegador.')
  const res = await fetch('/api/' + operation, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: S.sessionKey },
    body: JSON.stringify(data)
  })
  const result = await res.json()
  if (res.status === 401) location.reload()
  ensure(res.ok, result.error)
  return result
}
