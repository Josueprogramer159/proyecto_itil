<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { names, paths } from '../../engine/model.js'
import { pagePaths, modules } from '../../router.js'

const props = defineProps({ simulation: { type: Boolean, default: false } })
const route = useRoute()
const router = useRouter()

const items = computed(() => {
  const list = []
  names.forEach((name, i) => {
    list.push({
      label: name,
      small: i === 0 ? 'Expediente' : i === 2 ? 'Trabajo de campo' : i === 6 ? 'Resultados' : '',
      path: pagePaths[i],
      icon: paths[i],
      extra: i === 1 ? [{ label: '▥  Cronograma', path: '/cronograma', icon: null }] : []
    })
  })
  return list
})

function active(path) { return route.path === path }
</script>

<template>
  <template v-for="item in items" :key="item.path">
    <small v-if="item.small">{{ item.small }}</small>
    <button :class="active(item.path) ? 'active' : ''" @click="router.push(item.path)">
      <svg v-if="item.icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path :d="item.icon"/></svg>
      {{ item.label }}
    </button>
    <template v-for="extra in item.extra" :key="extra.path">
      <button :class="active(extra.path) ? 'active' : ''" @click="router.push(extra.path)">{{ extra.label }}</button>
    </template>
  </template>
  <template v-if="!simulation">
    <small>Análisis ITIL 4</small>
    <button v-for="[path,title] in modules" :key="path" :class="{active:active(path)}" @click="router.push(path)">{{title}}</button>
  </template>
</template>
