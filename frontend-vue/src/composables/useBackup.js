import { backup, importDialog, manifest, seal, readBackup } from '../engine/backups.js'

export function useBackup() {
  return { backup, importDialog, manifest, seal, readBackup }
}
