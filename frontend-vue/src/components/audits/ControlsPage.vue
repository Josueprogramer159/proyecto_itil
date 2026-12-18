<script setup>
import { usePageSection } from '../../composables/usePage.js'
const html = usePageSection(2)
</script>

<template>
  <div v-html="html"></div>
</template>
