<script setup>
defineProps({ left: { type: String, default: '' }, right: { type: String, default: '' } })
</script>

<template>
  <div class="row line"><div v-safe="left"></div><div v-safe="right"></div></div>
</template>
