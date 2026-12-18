import { S } from '../engine/state.js'
import { streamChanges, queueSync } from '../engine/timeline.js'

export function useStream() {
  return { start: key => { if (!S.simulation) streamChanges(key) }, queueSync }
}
