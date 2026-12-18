import { defineStore } from 'pinia'
import { computed } from 'vue'
import { S, view, rerender } from '../engine/state.js'
import { refresh } from '../engine/auth.js'
import { commit } from '../engine/storage.js'

export const useAuditsStore = defineStore('audits', () => {
  const all = computed(() => S.all)
  const current = computed(() => S.a)
  const team = computed(() => S.team)
  const select = audit => { S.a = audit; S.currentAudit = ''; view(0) }
  const reload = async () => refresh()
  const save = (...args) => commit(...args)
  return { all, current, team, select, reload, commit: save, rerender }
})
