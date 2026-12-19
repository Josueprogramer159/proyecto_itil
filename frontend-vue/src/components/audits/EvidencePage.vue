<script setup>
import {ref,watch,nextTick} from 'vue'
import {S,canEdit} from '../../engine/state'
import {targets} from '../../domain'
import {hash,bytes,notice,imageFile} from '../../engine/model'
import {access,downloadProof,evidence,verify} from '../../engine/evidence'
const preview=ref(-1),canvas=ref(null)
let generation=0
watch(()=>S.a,()=>{generation++;preview.value=-1})
async function drop(event){
  if(!canEdit()||S.a.closed)return
  const files=event.dataTransfer.files
  if(files.length!==1)return notice('Arrastra un solo archivo.')
  evidence()
  await nextTick()
  await nextTick()
  document.querySelector('#fields input[type=file]').files=files
}
async function show(i){
  const file=S.a.files[i],seq=++generation
  preview.value=-1
  if(!await access('file',i)||seq!==generation)return
  const data=bytes(file)
  if(await hash(data)!==file.sum)return notice('Huella incorrecta.')
  if(seq!==generation)return
  preview.value=i
  await nextTick()
  const target=canvas.value
  let doc
  try{
    if(imageFile(file)){
      const bitmap=await createImageBitmap(new Blob([data]))
      const ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height))
      target.width=bitmap.width*ratio;target.height=bitmap.height*ratio
      target.getContext('2d').drawImage(bitmap,0,0,target.width,target.height)
      bitmap.close()
    }else{
      const pdf=await import('pdfjs-dist/build/pdf.mjs')
      pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
      doc=await pdf.getDocument({data,isEvalSupported:false,enableXfa:false,maxImageSize:16000000}).promise
      const page=await doc.getPage(1), size=page.getViewport({scale:1})
      const viewport=page.getViewport({scale:1200/Math.max(size.width,size.height)})
      target.width=viewport.width;target.height=viewport.height
      await page.render({canvas:target,viewport}).promise
    }
  }catch{if(seq===generation){preview.value=-1;notice('No se pudo visualizar el archivo. Comprueba su formato.')}}
  finally{await doc?.destroy()}
}
</script>
<template>
 <template v-if="S.a">
  <h1>Evidencias · {{S.a.files.length}}</h1>
  <button v-if="canEdit()&&!S.a.closed" class="drop-area" @dragover.prevent @drop.prevent="drop" @click="evidence()">＋ Evidencia · Selecciona o arrastra un archivo de hasta 5 MiB</button>
  <p v-if="!S.a.files.length">Sin archivos en este expediente.</p>
  <details v-for="(f,i) in S.a.files" :key="f.sum+f.target">
    <summary>E{{i+1}} · {{f.name}} · {{targets[f.target]}} {{f.correction!=null?'· Corrección H'+(f.correction+1):''}}</summary>
    <p>{{f.source}} · {{f.date}} · {{f.desc}}</p><code>SHA-256 {{f.sum}}</code>
    <div class="row">
      <button @click="verify(i)">Verificar</button><button @click="downloadProof(i)">Descargar</button>
      <button v-if="imageFile(f)||/\.pdf$/i.test(f.name)" @click="show(i)">Vista previa {{imageFile(f)?'':'· primera página'}}</button>
    </div>
    <canvas v-if="preview===i" :ref="el=>{if(el)canvas=el}" :aria-label="f.name" style="max-width:100%"></canvas>
  </details>
 </template>
</template>
