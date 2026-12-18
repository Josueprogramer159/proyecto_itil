<script setup>
defineProps({ left: { type: String, default: '' }, right: { type: String, default: '' } })
</script>

<template>
  <div class="row line"><div v-html="left"></div><div v-html="right"></div></div>
</template>
