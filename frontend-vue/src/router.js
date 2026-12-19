import StandardsPage from './components/audits/StandardsPage.vue'
import RecordsPage from './components/audits/RecordsPage.vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { S, isAdmin } from './engine/state.js'
import HomePage from './components/audits/HomePage.vue'
import PlanPage from './components/audits/PlanPage.vue'
import ControlsPage from './components/audits/ControlsPage.vue'
import LabPage from './components/audits/LabPage.vue'
import EvidencePage from './components/audits/EvidencePage.vue'
import FindingsPage from './components/audits/FindingsPage.vue'
import ReportPage from './components/audits/ReportPage.vue'
import LogPage from './components/audits/LogPage.vue'
import BackupsPage from './components/audits/BackupsPage.vue'
import TimelinePage from './components/audits/TimelinePage.vue'
import AdminPage from './components/admin/AdminPage.vue'

export const pagePaths = ['/resumen', '/plan', '/controles', '/laboratorio', '/evidencias', '/hallazgos', '/informe', '/bitacora', '/respaldos', '/cronograma']

export const modules=[
  ['/valor','Valor y flujos',['context','classify']],
  ['/madurez','Madurez',['maturity']],
  ['/mejora','Mejora continua · CIR',['cir','implement','efficacy','follow']],
  ['/operacion','Pruebas operativas',['change','event','incident','problem','configuration','continuity','agreement','security']],
  ['/normas','Referencias',[]],
  ['/gobierno','Gobernanza',['policy','approval','monitor']]
]
export function createAppRouter() {
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [
      { path: '/', redirect: '/resumen' },
      { path: '/resumen', component: HomePage },
      { path: '/plan', component: PlanPage },
      { path: '/controles', component: ControlsPage },
      { path: '/laboratorio', component: LabPage },
      { path: '/evidencias', component: EvidencePage },
      { path: '/hallazgos', component: FindingsPage },
      { path: '/informe', component: ReportPage },
      { path: '/bitacora', component: LogPage },
      { path: '/respaldos', component: BackupsPage },
      { path: '/cronograma', component: TimelinePage },
      ...modules.map(([path,title,types])=>({path,component:path==='/normas'?StandardsPage:RecordsPage,props:path==='/normas'?false:{title,types}})),
      { path: '/usuarios', component: AdminPage },
      { path: '/:pathMatch(.*)*', redirect: '/resumen' }
    ]
  })
  router.beforeEach(to => {
    if(S.simulation&&modules.some(([path])=>path===to.path))return '/resumen'
    if (to.path === '/usuarios' && (S.simulation || !isAdmin())) return '/resumen'
  })
  router.afterEach((to, from, failure) => {
    if (failure) return
    S.managing = to.path === '/usuarios'
    if (!S.managing) S.page = pagePaths.indexOf(to.path)
  })
  return router
}

export function routeFor(n) {
  return n === 'admin' ? '/usuarios' : pagePaths[n] || '/resumen'
}
