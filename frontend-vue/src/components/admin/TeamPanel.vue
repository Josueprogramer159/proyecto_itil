<script setup>
import {ref, watch} from 'vue'
import {S} from '../../engine/state'
import {api} from '../../api'
const team=ref(null), reason=ref(''), message=ref('')
async function update(login,active){
  const id=S.a?.id
  if(!id)return
  try{
    const result=await api('membership',{id,login,active,reason:reason.value})
    if(id!==S.a?.id)return
    team.value=result
    reason.value=''
    message.value=login?'Equipo actualizado':''
  }catch(err){message.value=err.message}
}
watch(()=>S.a?.id,()=>{team.value=null;update()},{immediate:true})
</script>
<template>
  <article class="card" v-if="S.a">
    <h2>Equipo de {{ S.a.plan.service }}</h2>
    <p>El creador y los administradores conservan acceso. Selecciona el expediente en la cabecera.</p>
    <label>Motivo del cambio<input v-model.trim="reason" maxlength="240" placeholder="Al menos ocho caracteres"></label>
    <template v-if="team">
      <div class="row line" v-for="u of S.directory.filter(u=>u.role!=='Administrador'&&u.login!==team.creator)" :key="u.login">
        <span>{{u.name}} (@{{u.login}}) · {{u.role}}</span>
        <button :disabled="reason.length<8" @click="update(u.login,!team.members.includes(u.login))">{{team.members.includes(u.login)?'Retirar acceso':'Dar acceso'}}</button>
      </div>
    </template>
    <p role="status">{{message}}</p>
  </article>
</template>
