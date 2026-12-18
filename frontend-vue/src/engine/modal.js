import { reactive, nextTick } from 'vue'
import { S } from './state.js'

// Sustituye al modal() global original. ModalDialog.vue renderiza este estado
// conservando los identificadores #fields, #error y #save.
export const modalState = reactive({
  open: false,
  title: '',
  note: '',
  html: '',
  label: 'Guardar',
  error: '',
  showSave: true,
  onSave: null,
  onClose: null,
  enhance: null
})

export function showModal(config) {
  Object.assign(modalState, {
    error: '',
    showSave: true,
    enhance: null,
    onClose: null,
    onSave: null
  }, config, { open: true })
  modalState.error = ''
  const errorEl = document.querySelector('dialog[open] p#error') || document.getElementById('error')
  if (errorEl) errorEl.textContent = ''
  nextTick(() => {
    try { modalState.enhance?.() } catch {}
  })
}

export function closeModal() {
  if (!modalState.open) return
  const clear = modalState.onClose
  modalState.open = false
  modalState.onSave = null
  modalState.onClose = null
  modalState.enhance = null
  const form = window.form
  if (form)
    for (let el of form.querySelectorAll('input[type=password]'))
      el.value = ''
  try { clear?.() } catch {}
}

export function modalError(message) {
  modalState.error = message || ''
  const el = document.getElementById('error')
  if (el) el.textContent = modalState.error
}

// Firma compatible con el modal(title, html, save, label, note) original.
export function modal(title, html, save, label = 'Guardar', note = 'Completa los campos obligatorios.') {
  showModal({ title, html, label, note, onSave: save })
}

export function modalSaving(disabled) {
  const el = document.getElementById('save')
  if (el) el.disabled = disabled
}

// El mismo medidor y aviso de Bloq Mayús del acceso original.
export function enhanceAuth(box = document.getElementById('fields')) {
  if (!box) return
  for (const input of box.querySelectorAll('input[type=password]')) {
    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'peek'
    toggle.tabIndex = -1
    toggle.setAttribute('aria-label', 'Mostrar u ocultar la contraseña')
    toggle.textContent = '👁'
    toggle.onclick = () => {
      const show = input.type === 'password'
      input.type = show ? 'text' : 'password'
      toggle.textContent = show ? '🙈' : '👁'
    }
    const caps = document.createElement('p')
    caps.className = 'hint'
    caps.hidden = true
    caps.textContent = 'Bloq Mayús activado'
    input.insertAdjacentElement('afterend', caps)
    input.insertAdjacentElement('afterend', toggle)
    const detect = ev => { if (ev.getModifierState) caps.hidden = !ev.getModifierState('CapsLock') }
    input.addEventListener('keydown', detect)
    input.addEventListener('keyup', detect)
    const confirm = box.querySelector('input[name=confirm]')
    if (!confirm) continue
    const meter = document.createElement('div')
    meter.className = 'meter t0'
    meter.setAttribute('aria-hidden', 'true')
    meter.innerHTML = '<i></i><i></i><i></i><i></i>'
    const strength = document.createElement('p')
    strength.className = 'hint'
    strength.textContent = 'La contraseña necesita al menos 12 caracteres.'
    input.insertAdjacentElement('afterend', strength)
    input.insertAdjacentElement('afterend', meter)
    const match = document.createElement('p')
    match.className = 'hint'
    confirm.insertAdjacentElement('afterend', match)
    const labels = ['Muy corta', 'Débil', 'Aceptable', 'Buena', 'Excelente']
    const update = () => {
      const v = input.value
      let score = 0
      if (v.length >= 12) score++
      if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++
      if (/\d/.test(v)) score++
      if (/[^\w\s]/.test(v) || v.length >= 20) score++
      meter.className = 'meter t' + score
      for (const bar of meter.children) bar.classList.toggle('on', [...meter.children].indexOf(bar) < score)
      strength.textContent = v ? (labels[score] + ' · longitud ' + v.length + ' de 12 a 128') : 'La contraseña necesita al menos 12 caracteres.'
      const ok = confirm.value && input.value === confirm.value
      match.textContent = confirm.value ? (ok ? 'Las contraseñas coinciden.' : 'Todavía no coinciden.') : ''
      match.classList.toggle('good', !!ok)
      match.classList.toggle('bad', !!confirm.value && !ok)
    }
    input.addEventListener('input', update)
    confirm.addEventListener('input', update)
  }
}

export const modalBusy = () => S.busy || S.playing
