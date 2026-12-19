import { safe } from './safe.js'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './assets/styles.css'
import App from './App.vue'
import { createAppRouter, routeFor } from './router.js'
import { setNavigate } from './engine/state.js'
import { bootstrapMain } from './engine/bootstrap.js'

const router = createAppRouter()
setNavigate(n => router.push(routeFor(n)))

const app = createApp(App)
app.directive('safe',safe)
app.use(createPinia())
app.use(router)
app.mount('#app')

bootstrapMain()
