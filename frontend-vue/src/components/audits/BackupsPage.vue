<script setup>
import { watch, onMounted, ref, nextTick } from 'vue'
import { usePageSection } from '../../composables/usePage.js'
import { S } from '../../engine/state.js'
import { storageNote } from '../../engine/views.js'

const html = usePageSection(8)
const holder = ref(null)

async function attach() {
  await nextTick()
  if (S.simulation && holder.value && globalThis.navigator?.storage?.estimate)
    storageNote(holder.value)
}

onMounted(attach)
watch(html, attach)
</script>

<template>
  <div ref="holder" v-safe="html"></div>
</template>
