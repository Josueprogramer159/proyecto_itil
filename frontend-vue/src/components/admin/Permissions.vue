<script setup>
import {ref,onMounted} from 'vue'
import {api} from '../../api'
const list=ref([]), reason=ref(''), message=ref('')
async function load(row){
  try{
    list.value=await api('permissions',row?{...row,enabled:!row.enabled,reason:reason.value}:{})
    message.value=row?'Permisos actualizados.':''
    reason.value=''
  }catch(e){message.value=e.message}
}
onMounted(()=>load())
const names={create:'Abrir auditoría',close:'Cerrar auditoría',activity:'Editar actividades',request:'Solicitar reprogramación',finding:'Gestionar hallazgos',verify:'Verificar hallazgos',report:'Redactar informe',record:'Registros ITIL según el rol',plan:'Editar plan',test:'Evaluar pruebas',file:'Adjuntar evidencia'}
</script>
<template>
 <details><summary>Permisos por rol</summary>
 <p>Se pueden restringir o restablecer operaciones del rol. Se mantiene la separación entre evaluación y verificación.</p>
 <label>Justificación<input v-model.trim="reason" maxlength="240" placeholder="Al menos ocho caracteres"></label>
 <div class="line row" v-for="row in list" :key="row.rol+row.permiso">
   <span>{{row.rol}} · {{names[row.permiso]||row.permiso}}</span>
   <button :disabled="reason.length<8" @click="load(row)">{{row.enabled?'Suspender':'Restablecer'}}</button>
 </div>
 <p role="status">{{message}}</p>
 </details>
</template>
