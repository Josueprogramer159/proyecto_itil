import { computed } from 'vue'
import { S, tick } from '../engine/state.js'
import { allAlerts, openAlerts, goAuditTask } from '../engine/timeline.js'

export function useAlerts() {
  const alerts = computed(() => {
    tick.value
    S.all.length
    return S.simulation ? [] : allAlerts()
  })
  return { alerts, openAlerts, goAuditTask }
}
