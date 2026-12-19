<script setup>
import { usePageSection } from '../../composables/usePage.js'
const html = usePageSection(9)
</script>

<template>
  <div v-safe="html"></div>
</template>
