import { defineStore } from 'pinia'
import { computed } from 'vue'
import { S, rerender, isAdmin, canEdit, canReview, canImport } from '../engine/state.js'
import { signIn, authenticate, logout, changePassword, refresh } from '../engine/auth.js'

export const useAuthStore = defineStore('auth', () => {
  const account = computed(() => S.account)
  const sessionKey = computed(() => S.sessionKey)
  const mode = computed(() => S.authMode)
  const login = async (setup, v) => authenticate(setup, v)
  const load = async () => signIn()
  const reload = async () => refresh()
  return {
    account, sessionKey, mode,
    isAdmin, canEdit, canReview, canImport,
    login, logout, changePassword, load, reload, rerender
  }
})
