<script setup>
import { S } from './engine/state.js'
import { togglePause, nextScene, finishNow } from './engine/sim.js'
import AppLayout from './components/layout/AppLayout.vue'
</script>

<template>
  <AppLayout :simulation="true" />
  <div id="player" :hidden="!S.playing">
    <div class="row">
      <small id="counter"></small>
      <div>
        <button id="pause" @click="togglePause()">Pausar</button>
        <button @click="nextScene()">Siguiente escena</button>
        <button @click="finishNow()">Completar ahora</button>
      </div>
    </div>
    <progress id="simProgress" max="100" value="0"></progress>
    <div id="caption" aria-live="polite"></div>
  </div>
</template>
