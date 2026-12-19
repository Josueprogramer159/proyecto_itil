<script setup>
import { ref, watch, nextTick } from 'vue'
import { modalState, closeModal, modalError } from '../../engine/modal.js'
import { S } from '../../engine/state.js'
import { integer, ensure } from '../../domain.js'

const dlg = ref(null)
const form = ref(null)
const saving = ref(false)

watch(() => modalState.open, async open => {
  if (!open) return
  await nextTick()
  form.value.reset()
  window.dlg = dlg.value
  window.form = form.value
  dlg.value.showModal()
})

watch(() => modalState.open, open => {
  if (open) return
  const el = dlg.value
  if (el?.open) el.close()
})

function shake() {
  const el = form.value
  if (!el) return
  el.classList.remove('shake')
  void el.offsetWidth
  el.classList.add('shake')
}

function beforeinput(ev) {
  if (!['total', 'met', 'pct'].includes(ev.target.name)) return
  if (ev.data && /[^0-9]/.test(ev.data)) {
    ev.preventDefault()
    fail('Usa solo dígitos del 0 al 9. No se admiten signos, exponentes ni decimales.')
  } else fail('')
}

function fail(message) {
  modalState.error = message
  const el = document.getElementById('error')
  if (el) el.textContent = message
}

async function submit(ev) {
  ev.preventDefault()
  if (!modalState.onSave || saving.value) return
  saving.value = true
  const save = document.getElementById('save')
  if (save) save.disabled = true
  try {
    let v = Object.fromEntries(new FormData(form.value))
    for (let el of form.value.elements)
      if (el.name && typeof v[el.name] === 'string') {
        if (el.type === 'password')
          continue
        let s = v[el.name].trim()
        if (!s && !el.required) continue
        if (!s || s.length < el.minLength) {
          el.focus()
          throw Error('Completa el campo con información válida, sin contar espacios exteriores.')
        }
        v[el.name] = ['total', 'met', 'impact', 'prob', 'pct'].includes(el.name) ? integer(v[el.name]) : s
      }
    await modalState.onSave(v)
  }
  catch (err) {
    fail(err.message)
    shake()
  }
  finally {
    saving.value = false
    if (save) save.disabled = false
  }
}

function cancel(ev) {
  if (saving.value || S.busy || S.playing)
    ev.preventDefault()
}

function closed() {
  if (modalState.open) closeModal()
}
</script>

<template>
  <dialog ref="dlg" @cancel="cancel" @close="closed">
    <form ref="form" @submit.prevent="submit" @beforeinput="beforeinput">
      <h2 v-if="modalState.title && !modalState.html.startsWith('<h2>')">{{ modalState.title }}</h2>
      <p v-if="modalState.note">{{ modalState.note }}</p>
      <div id="fields" v-safe="modalState.html"></div>
      <p id="error" role="alert">{{ modalState.error }}</p>
      <div class="row">
        <button type="button" @click="closeModal()">Cancelar</button>
        <button class="primary" id="save" v-if="modalState.showSave" type="submit">{{ modalState.label }}</button>
      </div>
    </form>
  </dialog>
</template>
