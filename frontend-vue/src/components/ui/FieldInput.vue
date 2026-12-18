<script setup>
import { computed } from 'vue'
const props = defineProps({
  name: { type: String, required: true },
  label: { type: String, required: true },
  modelValue: { type: [String, Number], default: '' },
  type: { type: [String, Array], default: 'text' },
  min: { type: Number, default: 3 },
  max: { type: Number, default: 140 },
  extra: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue'])
const isSelect = computed(() => Array.isArray(props.type))
const isArea = computed(() => props.type === 'area')
const value = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})
</script>

<template>
  <label :class="isArea || type === 'file' ? 'full' : ''">
    {{ label }}
    <select v-if="isSelect" :name="name" required v-model="value">
      <option value="">Seleccionar…</option>
      <option v-for="option in type" :key="String(option)" :value="String(option)">{{ option }}</option>
    </select>
    <textarea v-else-if="isArea" :name="name" required :minlength="min" :maxlength="max" v-model="value"></textarea>
    <input v-else :type="type" :name="name" required :minlength="type === 'text' ? min : undefined"
      :maxlength="type === 'text' ? max : undefined" v-bind="extra" v-model="value">
  </label>
</template>
