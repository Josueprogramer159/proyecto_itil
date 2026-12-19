import {defineStore} from 'pinia'
import {ref} from 'vue'
import {api} from '../api'
import {S} from '../engine/state'
import {notice} from '../engine/model'

export const useCatalog=defineStore('catalog',()=>{
  const list=ref([])
  async function refresh(){
    if(S.simulation)return
    try{list.value=await api('catalog')}catch(e){notice(e.message)}
  }
  async function configure(p){
    list.value=await api('configure',{...p,practice:p.id})
  }
  return {list,refresh,configure}
})
