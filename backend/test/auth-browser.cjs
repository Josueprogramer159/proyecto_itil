const {isolated}=require('./isolated.cjs')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
async function run(){
const server=await isolated()
async function browserFlow(){
    const $=s=>document.querySelector(s)
    const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
    const shiftDay=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
    const api=async(op,body={})=>(await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:S.sessionKey},body:JSON.stringify(body)})).json()
    async function login(values){
        await wait(()=>$('form.auth-form'))
        for(const [name,value] of Object.entries(values)){
            const field=$('.auth-form [name='+name+']')
            field.value=value
            field.dispatchEvent(new Event('input'))
        }
        $('.auth-form').requestSubmit()
        await wait(()=>$('main')&&S.team.length)
    }
    const pause=()=>new Promise(r=>setTimeout(r,40))
    const wait=async predicate=>{
        for(let n=0;n<120;n++){
            if(predicate())return
            await pause()
        }
        throw Error('Tiempo agotado '+location.hash+' '+document.body.innerText.slice(-220))
    }
    const submit=async values=>{
        await wait(()=>$('dialog[open]'))
        for(const [k,v] of Object.entries(values)){if(!form.elements.namedItem(k))throw Error('Campo ausente '+k);form.elements.namedItem(k).value=v}
        for(const c of form.querySelectorAll('[type=checkbox]'))c.checked=true
        if(!form.checkValidity())throw Error('Campo inválido '+form.querySelector(':invalid').name)
        form.requestSubmit()
        await wait(()=>!$('#save').disabled)
        if(dlg.open)throw Error($('#error').textContent)
        await pause()
    }
    await wait(()=>window.S?.authMode==='setup')
    const password=crypto.randomUUID()
    await login({name:'Ana Pérez',login:'admin',password,confirm:password})
    await administration()
    editUser()
    await submit({name:'Laura Vera',login:'laura',role:'Revisor',password,confirm:password})
    await refresh()
    plan(true)
    await submit({org:'Empresa',service:'Mesa de ayuda',ref:'REF',scope:'Alcance completo <b id="marca-prueba">Texto literal</b>',method:'Muestreo total',mode:'Profesional'})
    for(const button of document.querySelectorAll('aside nav button')){
        button.click()
        await wait(()=>button.classList.contains('active'))
        if($('#marca-prueba')||$('section [onclick],section script'))throw Error('HTML no saneado')
        if(button.textContent.includes('Prácticas')){
          await wait(()=>document.querySelectorAll('section article').length===34)
          const search=$('section input[type=search]')
          search.value='GG02'
          search.dispatchEvent(new Event('input'))
          await wait(()=>document.querySelectorAll('section article').length===1)
        }
        if(button.textContent.includes('Informe')){
          const select=$('section select')
          for(let i=1;i<select.options.length;i++){
            select.selectedIndex=i
            select.dispatchEvent(new Event('change'))
            await wait(()=>$('section .insight')?.innerText.includes(select.value))
          }
        }
        if(!$('section h1')||!$('section').innerText.trim())throw Error('Vista vacía '+button.textContent)
    }
    await api('membership',{id:S.a.id,login:'laura',active:true,reason:'Revisión asignada'})
    const before=JSON.stringify(await api('list'))
    const practice=document.querySelector('nav a#practice')
    if(!practice||practice.target!=='_blank')throw Error('Falta el acceso a la simulación')
    const channel=new BroadcastChannel('traza-test')
    const result=new Promise(resolve=>channel.onmessage=e=>resolve(e.data))
    practice.click()
    const message=await result
    channel.close()
    if(message!=='OK')throw Error(message)
    if(before!==JSON.stringify(await api('list')))throw Error('La simulación afectó al expediente')
    await view(9)
    if(!document.querySelector('.gantt'))throw Error('Gantt')
    taskEdit()
    await submit({title:'Visita del auditor',owner:'admin',supervisor:'laura',pct:'25'})
    if(taskById('M1').pct!==25)throw Error('Manual')
    await inspectTask('M1')
    await wait(()=>dlg.open)
    closeModal()
    await pause()
    reschedule('M1')
    await submit({end:shiftDay(today(),5),reason:'Cambio de horario'})
    decide('M1',true)
    await submit({})
    if(taskById('M1').left!==5)throw Error('Reprogramación')
    taskEdit('M1')
    await submit({pct:'100'})
    for(const tab of ['Calendario','Lista','Gantt']){
        S.timelineTab=tab
        await view(9)
        if(!$('section').textContent.includes('Visita del auditor'))throw Error(tab)
    }
    const createObjectURL=URL.createObjectURL, click=HTMLAnchorElement.prototype.click
    let exportFile
    URL.createObjectURL=blob=>{ exportFile=blob;return createObjectURL(blob) }
    HTMLAnchorElement.prototype.click=function(){}
    try{
      for(const format of ['CSV','ICS','Excel']){
        exportFile=null
        await exportTasks(format)
        const content=await exportFile.text()
        if(!content.includes('Visita del auditor')||format==='Excel'&&!content.startsWith('PK')||format==='ICS'&&!content.includes('BEGIN:VEVENT'))throw Error('Exportación '+format)
      }
    }finally{URL.createObjectURL=createObjectURL;HTMLAnchorElement.prototype.click=click}
    await openAlerts()
    closeModal()
    await pause()
    const key=(await api('login',{login:'admin',password})).token
    const update=await fetch('/api/save',{method:'POST',headers:{'Content-Type':'application/json',Authorization:key},body:JSON.stringify({id:S.a.id,version:S.a.log.length,op:'report',value:{conclusion:'Cambio desde otra cuenta'}})})
    if(!update.ok)throw Error('Edición remota')
    await wait(()=>taskById('R').pct===100)
    test(0)
    await submit({sample:'INC-1',criterion:'Con registro',reason:'Falta control',result:'Sin control',state:'No cumple'})
    finding(-1,0)
    await submit({owner:'Soporte',condition:'Sin control',cause:'Falta de proceso',effect:'Riesgo operativo',rec:'Registrar tickets',impact:3,prob:4,due:today(),notes:'Control planeado'})
    async function upload(j){
        evidence(0,j)
        await wait(()=>dlg.open)
        const dt=new DataTransfer()
        dt.items.add(new File([j===null?'antes':'después'],'registro.txt'))
        form.elements.file.files=dt.files
        if(j===null)form.elements.source.value='Soporte'
        else if(!form.elements.source.readOnly||form.elements.source.value!=='Laura Vera')throw Error('Revisor incorrecto')
        await submit({desc:'Registro comprobado'})
    }
    await upload(null)
    location.hash='/madurez'
    await wait(()=>$('section form [name=practice]')?.options.length>1)
    const entry=$('section form')
    function choose(k,n){
      const field=entry.elements.namedItem(k)
      field.selectedIndex=n
      field.dispatchEvent(new Event('change'))
    }
    const practiceField=entry.elements.namedItem('practice')
    choose('practice',[...practiceField.options].findIndex(x=>x.textContent==='Gestión de incidentes'))
    await pause()
    choose('initial',1);choose('target',4);choose('reached',2);choose('evidence',1)
    for(const [k,value] of Object.entries({reason:'Evaluación sustentada',date:today()})){
      const field=entry.elements.namedItem(k)
      field.value=value;field.dispatchEvent(new Event('input'))
    }
    entry.requestSubmit()
    await wait(()=>S.a.records.some(r=>r.type==='maturity'))
    if(taskById('T1').pct!==100||taskById('H1').pct===100)throw Error('Avance de prueba')
    await view(4)
    const picture=document.createElement('canvas')
    picture.width=20;picture.height=10
    const png=await new Promise(resolve=>picture.toBlob(resolve))
    const pdfParts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 60 100] /Resources <<>> >>']
    let pdf='%PDF-1.4\n'
    const offsets=pdfParts.map((s,i)=>{const n=pdf.length;pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n';return String(n).padStart(10,'0')+' 00000 n \n'})
    pdf+='xref\n0 4\n0000000000 65535 f \n'+offsets.join('')+'trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n'+pdf.length+'\n%%EOF'
    for(const [name,body,mime] of [['imagen.png',png,'image/png'],['documento.pdf',pdf,'application/pdf']]){
      const dt=new DataTransfer()
      dt.items.add(new File([body],name,{type:mime}))
      $('.drop-area').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))
      await wait(()=>dlg.open&&form.elements.file.files.length)
      await submit({source:'Equipo de pruebas',target:'0',desc:'Evidencia de integración'})
      const row=Array.from(document.querySelectorAll('section details')).find(el=>el.textContent.includes(name))
      row.open=true
      row.querySelector('button:last-child').click()
      await wait(()=>row.querySelector('canvas')?.width>0&&row.querySelector('canvas').width!==300)
    }
    await view(5)
    if($('section').textContent.includes('Verificar corrección'))throw Error('Revisión propia')
    await api('logout')
    clearInterval(S.heartbeat)
    await signIn()
    await login({login:'laura',password})
    await view(5)
    if(!$('section').textContent.includes('Verificar corrección')||$('section').textContent.includes('Editar y dar seguimiento'))throw Error('Permisos de revisión')
    await upload(0)
    if(taskById('H1').pct!==100)throw Error('Avance de hallazgo')
    const sealed=await seal(S.a,password)
    const restored=await readBackup(sealed,password)
    const truncated=sealed.slice(0,sealed.size-1)
    if(await readBackup(truncated,password).then(()=>true,()=>false))throw Error('Respaldo incompleto aceptado')
    if(!restored.records.some(r=>r.type==='maturity'))throw Error('Copia de madurez')
    if(restored.schedule.items.M1.pct!==100)throw Error('Copia de actividades')
    if(!report().includes('Laura Vera (@laura)'))throw Error('Falta la cuenta en el informe')
    await view(7)
    if(!$('section').textContent.includes('Ana Pérez (@admin)'))throw Error('Falta autor')
}
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'traza-firefox-'))
fs.writeFileSync(path.join(profile,'user.js'),'user_pref("dom.disable_open_during_load", false);')
let firefox
server.prependListener('request',(req,res)=>{
    if(process.env.DEBUG_VUE)console.log(req.url)
    if(req.url==='/'){
        const end=res.end.bind(res)
        const set=res.setHeader.bind(res)
        res.setHeader=(k,v)=>set(k,k.toLowerCase()==='content-security-policy'?v.replace("script-src 'self'","script-src 'self' 'nonce-e2e'"):v)
        res.end=body=>end(body.toString().replace('</body>',`<script type="module" nonce="e2e">
          (${browserFlow.toString()})().then(()=>'OK',e=>String(e)+' '+e.stack).then(body=>fetch('/result',{method:'POST',body}))
        </script></body>`))
    }
    if(req.url==='/simulacion'){
        const end=res.end.bind(res)
        const set=res.setHeader.bind(res)
        res.setHeader=(k,v)=>set(k,k.toLowerCase()==='content-security-policy'?v.replace("script-src 'self'","script-src 'self' 'nonce-e2e'"):v)
        res.end=body=>end(body.toString().replace('</body>',`<script type="module" nonce="e2e">
          ;(async()=>{
            const channel=new BroadcastChannel('traza-test')
            try{
              const waitSim=n=>new Promise(r=>setTimeout(r,n))
              while(!window.S?.playing&&!document.querySelector('#msg')?.textContent)await waitSim(5)
              finishNow()
              while(S.playing)await waitSim(20)
              if(window.opener||S.sessionKey||!S.a?.sim||S.a.log.length!==49)throw Error('Simulación incompleta '+document.querySelector('#msg').textContent+' '+S.a?.log.length)
              const blocked=await fetch('/api/status').then(()=>false,()=>true)
              if(!blocked)throw Error('La política de aislamiento no se aplicó')
              channel.postMessage('OK');window.close()
            }catch(err){channel.postMessage(String(err))}
          })()
        </script></body>`))
    }
    if(req.url==='/result'){
        let result=''
        req.on('data',b=>result+=b)
        req.on('end',()=>{console.log(result);finish(result==='OK')})
    }
})
const timeout=setTimeout(()=>finish(false),120000)
function finish(ok){
    clearTimeout(timeout)
    process.exitCode=ok?0:1
    firefox.kill()
    server.close()
}
server.listen(0,'127.0.0.1',()=>{
    firefox=spawn('firefox',['--headless','--no-remote','--profile',profile,'http://127.0.0.1:'+server.address().port],{stdio:'ignore'})
    firefox.on('exit',()=>fs.rmSync(profile,{recursive:true,force:true}))
})

}
run().catch(err=>{console.error(err.code||err.message);process.exitCode=1})
