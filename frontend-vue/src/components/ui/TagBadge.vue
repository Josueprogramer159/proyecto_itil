<script setup>
defineProps({ value: { type: [String, Number], default: '' }, tone: { type: String, default: '' } })
</script>

<template>
  <span class="tag" :class="tone">{{ value }}</span>
</template>
