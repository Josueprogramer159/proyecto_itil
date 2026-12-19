<script setup>
import Analytics from './Analytics.vue'
import { S } from '../../engine/state'
import { usePageSection } from '../../composables/usePage.js'
const html = usePageSection(0)
</script>

<template>
  <div v-safe="html"></div>
  <Analytics v-if="!S.simulation" />
</template>
