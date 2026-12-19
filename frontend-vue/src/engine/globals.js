// Acciones de la interfaz heredada, invocadas desde safe.js sin evaluar código.
import { S, view, goAdmin } from './state.js'
import { notice } from './model.js'
import { closeModal } from './modal.js'
import { plan, test, conclusion, closeAudit } from './forms.js'
import { signIn, refresh, administration, editUser, changePassword, logout } from './auth.js'
import { evidence, downloadProof, printReport, verify, manifest } from './evidence.js'
import { finding } from './findings.js'
import { backup, importDialog, seal, readBackup } from './backups.js'
import { allAlerts, openAlerts, goAuditTask, inspectTask, taskEdit, reschedule, decide, openSource, setTab, setZoom, toggleMine, setFocusDate, jumpFocus, moveFocus, taskById } from './timeline.js'
import { exportTasks } from './exports.js'
import { toggleAgenda, report } from './report.js'
import { runSim, togglePause, nextScene, finishNow, pickCharacter } from './sim.js'

export function installGlobals() {
  Object.assign(window, {
    view, goAdmin, closeModal, notice,
    plan, test, conclusion, closeAudit,
    signIn, refresh, administration, editUser, changePassword, logout,
    evidence, downloadProof, printReport, verify, manifest,
    finding, backup, importDialog, seal, readBackup,
    allAlerts, openAlerts, goAuditTask, inspectTask, taskEdit, reschedule, decide,
    openSource, setTab, setZoom, toggleMine, setFocusDate, jumpFocus, moveFocus, taskById,
    exportTasks, toggleAgenda, report,
    runSim, togglePause, nextScene, finishNow, pickCharacter
  })
  window.S = S
}
