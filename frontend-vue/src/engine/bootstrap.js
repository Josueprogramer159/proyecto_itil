import { S } from './state.js'
import { installGlobals } from './globals.js'
import { signIn } from './auth.js'
import { bootstrapSim } from './storage.js'

export async function bootstrapMain() {
  S.simulation = false
  installGlobals()
  await signIn()
}

export async function bootstrapSimulation() {
  S.simulation = true
  installGlobals()
  await bootstrapSim()
}
