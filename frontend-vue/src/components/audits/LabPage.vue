<script setup>
import { usePageSection } from '../../composables/usePage.js'
const html = usePageSection(3)
</script>

<template>
  <div v-html="html"></div>
</template>
