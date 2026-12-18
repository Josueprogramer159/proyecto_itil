import { computed } from 'vue'
import { S, tick } from '../engine/state.js'
import { sectionHtml } from '../engine/views.js'

export function usePageSection(n) {
  return computed(() => {
    tick.value
    if (!S.a) return ''
    return sectionHtml(n)
  })
}
