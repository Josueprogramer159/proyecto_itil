import catalog from '../../shared/itil.json'
// Reglas de auditoría compartidas con el servidor. Copia ES de backend/src/domain.cjs.

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), uid = () => crypto.randomUUID();

const controls = [
    ['Incidentes', 'Contrastar interrupciones con tickets, prioridad, escalamiento y resolución.'],
    ['Problemas', 'Verificar que los incidentes recurrentes tengan análisis de causa raíz y seguimiento.'],
    ['Cambios', 'Cruzar despliegues con autorizaciones previas, pruebas, reversión e incidentes posteriores.'],
    ['Niveles de servicio', 'Comparar tiempos reales con el SLA acordado y sus exclusiones.'],
    ['Configuración', 'Contrastar activos y dependencias del servicio con el inventario vigente.'],
    ['Mejora continua', 'Verificar responsables, indicadores y eficacia de las acciones de mejora.']
];
const stations = ['Identificación del sistema', 'Cuentas y privilegios', 'Política de contraseñas', 'Actualizaciones', 'Registros del sistema', 'Integridad SHA-256'], os = ['Windows', 'Linux'], statuses = ['Cumple', 'Parcial', 'No cumple', 'No aplica'], targets = [...controls.map(c => c[0]), ...stations.flatMap(s => os.map(o => s +
    ' · ' + o))];


const laboratory=i=>i>=6&&i<18
for(const [id,,name] of catalog.practices)if(id>=18)targets[id]=name

function empty(plan, demo = false) {
    return {
        schema: 3, id: uid(), plan, demo, tests: {}, files: [], finds: [], report: {}, log: [], closed: false
    };
}



const image = f => /[.](png|jpe?g)$/i.test(f.name);

const risk = h => +h.impact * h.prob, sev = h => risk(h) >= 16 ? 'Crítico' : risk(h) >= 10 ? 'Alto' : risk(h) >= 5 ? 'Medio' : 'Bajo';

let levels = [1, 2, 3, 4, 5];


const modes = ['Académico', 'Profesional'];
const academic = d => d.plan.mode !== 'Profesional';
const tracking = ['Abierto', 'En proceso', 'Verificado', 'Verificación histórica'];
const maxBackup = 160 * 1024 * 1024;



function ensure(ok, message = 'Datos de expediente inválidos.') {
    if (!ok)
        throw Error(message);
}

function record(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
}

function shape(x, keys, label) {
    ensure(record(x) && Object.keys(x).every(k => k && keys.split(' ').includes(k)), label + ' · estructura inválida.');
}

const fieldLabels = {
    org: 'organización', service: 'servicio', auditor: 'auditor', ref: 'autorización',
    scope: 'alcance', method: 'muestreo', sample: 'muestra', criterion: 'criterio',
    result: 'resultado', reason: 'justificación', cmd: 'comando', source: 'fuente o revisor',
    desc: 'descripción', owner: 'responsable', condition: 'condición', cause: 'causa',
    effect: 'efecto', rec: 'recomendación', notes: 'plan de verificación',
    conclusion: 'conclusión', partner: 'segundo integrante', bridge: 'conexión profesional',
    diff1: 'comparación 1', diff2: 'comparación 2', diff3: 'comparación 3'
};

function fields(x, spec, label, extra = '') {
    shape(x, Object.keys(spec).join(' ') + ' ' + extra, label);
    for (let [key, [min, max = 140]] of Object.entries(spec)) {
        let v = x[key];
        ensure(typeof v === 'string' && v.trim().length >= min && v.length <= max && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\ufeff]/u.test(v) && /[\p{L}\p{N}]/u.test(v), label +
            ' · Revisa ' + (fieldLabels[key] || key) + '. Usa entre ' + min + ' y ' + max + ' caracteres con contenido válido.');
    }
}

function dateOK(v) {
    return typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && v.slice(0, 4) !== '0000' && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
}

function targetOK(v) {
    return typeof v === 'string' && String(+v) === v && Number.isInteger(+v) && !!targets[+v];
}

function validate(d) {
    ensure(d.schema === 3, 'Versión de expediente inválida.');
    if(d.records!==undefined){
        ensure(Array.isArray(d.records),'Historial ITIL inválido.')
        for(const r of d.records){
            shape(r,'type time user imported data','Registro ITIL')
            ensure(record(r.data)&&typeof r.type==='string'&&accountKey(r.user)&&r.user&&typeof r.time==='string'&&dateOK(r.time.slice(0,10))&&new Date(r.time).toISOString()===r.time)
        }
    }
    shape(d, 'records schedule schema id plan demo sim tests files finds report log closed history', 'Expediente');
    ensure(typeof d.id === 'string' && d.id.length > 0 && d.id.length <= 80 && typeof d.demo === 'boolean' && typeof d.closed === 'boolean' && (d.sim === undefined || typeof d.sim === 'boolean'));
    let p = d.plan;
    fields(p, {
        org: [2, 80], service: [3, 80], auditor: [4, 80], ref: [3], scope: [8, 400], method: [8, 400]
    }, 'Plan', 'start end mode');
    person(p.auditor);
    ensure(p.mode === undefined || modes.includes(p.mode), 'Modo inválido.');
    ensure(dateOK(p.start) && dateOK(p.end) && p.start <= p.end && p.end <= today(), 'Período de auditoría inválido.');
    ensure(record(d.tests) && Array.isArray(d.files) && Array.isArray(d.finds) && Array.isArray(d.log) && (!('history' in d) || Array.isArray(d.history)));
    for (let entry of [...(d.history || []), ...d.log]) {
        fields(entry, { action: [1, 500], user: [4, 80], time: [24, 24] }, 'Bitácora');
        ensure(Number.isFinite(Date.parse(entry.time)) && new Date(entry.time).toISOString() === entry.time, 'Fecha de bitácora inválida.');
    }
    for (let [key, t] of Object.entries(d.tests)) {
        ensure(targetOK(key), 'Prueba desconocida.');
        let spec = {
            sample: [3], criterion: [5, 180], result: [8, 400], reason: [8, 400]
        };
        if (+key >= 6)
            spec.cmd = [8, 500];
        fields(t, spec, targets[key], key === '3' ? 'state total met' : 'state');
        ensure(statuses.includes(t.state), 'Dictamen inválido.');
        if (key === '3') {
            let count = v => Number.isSafeInteger(v) && v >= 0 && v <= 1000000;
            ensure(count(t.total) && count(t.met) && +t.total > 0 && +t.met <= +t.total, 'Revisa los totales del SLA.');
        }
    }
    let seen = new Set();
    for (let f of d.files) {
        fields(f, {
            source: [3], desc: [3], name: [1, 255], sum: [64, 64]
        }, 'Evidencia', 'target date data correction');
        ensure(targetOK(f.target) && dateOK(f.date) && f.date <= today(), 'Fecha o prueba de evidencia inválida.');
        ensure(!/[\\/\x00-\x1f]/.test(f.name) && /\.(png|jpe?g|txt|csv|pdf)$/i.test(f.name) && /^[a-f0-9]{64}$/.test(f.sum), 'Archivo o huella inválida.');
        ensure(typeof f.data === 'string' && f.data.length > 0 && f.data.length <= 6990508 && /^[A-Za-z0-9+/]+={0,2}$/.test(f.data) && f.data.length % 4 === 0, 'Contenido de evidencia inválido.');
        let id = f.target + '-' + f.sum;
        ensure(!seen.has(id), 'Evidencia duplicada.');
        seen.add(id);
    }
    for (let h of d.finds) {
        fields(h, {
            owner: [3], condition: [8, 400], criterion: [8, 400], cause: [8, 400], effect: [8, 400], rec: [8, 400], notes: [8, 400]
        }, 'Hallazgo', 'target state due impact prob');
        ensure(targetOK(h.target) && d.tests[h.target] && d.tests[h.target].state !== 'No aplica', 'Revisa los hallazgos antes de excluir la prueba.');
        ensure(levels.includes(h.impact) && levels.includes(h.prob) && tracking.includes(h.state) && dateOK(h.due), 'Riesgo, estado o fecha inválidos.');
        ensure(/\p{L}/u.test(h.owner), 'Indica el responsable de la corrección.');
    }
    validateCorrections(d);
    let r = d.report;
    ensure(record(r));
    if (Object.keys(r).length) {
        let spec = { conclusion: [8, 400] };
        if (academic(d))
            Object.assign(spec, {
                partner: [4, 80], diff1: [8, 180], diff2: [8, 180], diff3: [8, 180], bridge: [8, 400]
            });
        fields(r, spec, 'Análisis final');
        if (academic(d)) {
            person(r.partner);
            ensure(normalize(r.partner) !== normalize(p.auditor), 'El segundo integrante debe ser otra persona.');
        }
        if (academic(d))
            ensure(new Set([r.diff1, r.diff2, r.diff3].map(normalize)).size === 3, 'Incluye tres comparaciones diferentes.');
    }
    if(d.schedule!==undefined)validateSchedule(d)
    if (d.closed)
        ensure(!auditGaps(d).length, 'Expediente cerrado con pendientes.');
}

function fieldWork(d) {
    let total = 0, complete = 0;
    let g = [];
    targets.forEach((s, i) => {
        let t = d.tests[i];
        if ((i>=18 || !academic(d) && laboratory(i)) && !t && !d.files.some(f => +f.target === i))
            return;
        total++;
        const before = g.length;
        if (!t?.reason)
            g.push('Completar prueba de ' + s);
        else if (t.state !== 'No aplica') {
            let attached = d.files.filter(f => f.correction === undefined && +f.target === i);
            if (!attached.length)
                g.push('Adjuntar evidencia de ' + s);
            else if (laboratory(i) && !attached.some(image))
                g.push('Falta captura de ' + s);
            if (['Parcial', 'No cumple'].includes(t.state) && !d.finds.some(h => +h.target === i))
                g.push('Documentar hallazgo de ' + s);
        }
        if (before === g.length)
            complete++;
    });
    return {
        g, total, complete, percent: Math.round(100 * complete / total)
    };
}

function auditGaps(d) {
    const { g } = fieldWork(d);
    if (academic(d) && d.finds.length < 2)
        g.push('La práctica pide dos hallazgos. Registra únicamente hechos comprobados.');
    let required = academic(d) ? ['partner', 'diff1', 'diff2', 'diff3', 'bridge', 'conclusion'] : ['conclusion'];
    if (required.some(k => !d.report[k]?.trim()))
        g.push(academic(d) ? 'Completar comparaciones, conexión profesional y conclusión.' : 'Redactar la conclusión.');
    if(d.schedule){
        if(d.schedule.requests.some(r=>r.state==='Pendiente'))g.push('Resolver las solicitudes de reprogramación.')
        for(const t of activities(d))if(manualKey(t.id)&&t.pct<100)g.push('Completar actividad manual '+t.id+' · '+t.title)
    }
    if (d.demo)
        g.push('El ejemplo no se puede cerrar. Crea una auditoría propia.');
    return g;
}

function integer(value) {
    ensure(typeof value === 'string' && /^[0-9]{1,7}$/.test(value), 'Ingresa solo dígitos enteros, sin signos, decimales ni exponentes.');
    return Number(value);
}
const normalize = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();

function person(value) {
    ensure(/^[\p{L}\p{M} .'’\-]+$/u.test(value) && /\p{L}.*\p{L}/u.test(value), 'Escribe un nombre con letras, sin números ni símbolos especiales.');
}

function validateCorrections(d) {
    const corrections = new Map();
    const originals = new Map();
    const used = new Set();
    for (const f of d.files) {
        if (f.correction === undefined) {
            if (!originals.has(f.target) || originals.get(f.target) > f.date)
                originals.set(f.target, f.date);
            used.add(f.sum);
        }
    }
    for (const f of d.files) {
        if (f.correction === undefined)
            continue;
        const j = f.correction;
        ensure(Number.isSafeInteger(j) && j >= 0 && d.finds[j]?.target === f.target && !corrections.has(j), 'La evidencia debe corresponder a un único hallazgo de la misma prueba.');
        ensure(originals.has(f.target) && f.date >= originals.get(f.target), 'Registra primero la evidencia original. La verificación debe ser igual o posterior a su fecha.');
        ensure(!used.has(f.sum), 'Adjunta un archivo de corrección nuevo y distinto de las evidencias anteriores.');
        person(f.source);
        ensure(f.desc.trim().length >= 8, 'Describe cómo se verificó la corrección.');
        used.add(f.sum);
        corrections.set(j, f);
    }
    d.finds.forEach((h, j) => {
        ensure((h.state === 'Verificado') === corrections.has(j), 'Revisa la evidencia de corrección de H' +
            (j + 1) + '.');
    });
}


// El avance automático se calcula a partir del expediente, nunca desde el formulario.
const dayMs=86400000
const days=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/dayMs)
const shiftDay=(date,count)=>new Date(Date.parse(date)+count*dayMs).toISOString().slice(0,10)
const priorities=['Baja','Media','Alta','Crítica']
const phases=['Planificación','Trabajo de campo','Seguimiento','Resultados']
const manualKey=id=>/^M[1-9]\d*$/.test(id)
const accountKey=v=>typeof v==='string'&&(!v||/^[a-z][a-z0-9._-]{2,23}$/.test(v))
const dateRange=(x,y)=>dateOK(x)&&dateOK(y)&&x<=y&&y<'9999-12-31'
function initialSchedule(d,owner='',start,end){
    const first=d.log[0]?.time||d.history?.[0]?.time
    start=start||(first?new Date(Date.parse(first)-18000000).toISOString().slice(0,10):today())
    return {start,end:end||shiftDay(start,27),owner,items:{},actual:{},requests:[]}
}
function activities(d,now=today()){
    const s=d.schedule||initialSchedule(d)
    const result=[],span=days(s.start,s.end)
    const date=f=>shiftDay(s.start,Math.floor(f*span))
    function add(id,title,phase,start,end,pct,link,priority='Media'){
        const config=s.items[id]||{}, record=s.actual[id]||{}
        const task={id,title,phase,start,end,pct,link,priority,owner:id.startsWith('H')?'':s.owner,
            supervisor:'',notes:'',after:'',baseStart:start,baseEnd:end,...config}
        task.began=record.began||''
        if(id.startsWith('H'))task.contact=d.finds[Number(id.slice(1))-1].owner
        task.finished=record.finished||''
        task.length=days(task.start,task.end)+1
        task.left=days(now,task.end)
        task.delay=Math.max(0,days(task.end,task.finished||(task.pct===100?task.end:now)))
        task.state=task.pct===100?'Completada':task.left<0?'Vencida':task.left<=3?'Por vencer':task.pct?'En proceso':'Pendiente'
        result.push(task)
    }
    add('P','Plan de auditoría',phases[0],s.start,date(.1),100,1)
    targets.forEach((title,i)=>{
        const t=d.tests[i],files=d.files.filter(f=>+f.target===i&&f.correction===undefined)
        if((i>=18||laboratory(i)&&!academic(d))&&!t&&!files.length)return
        const hasProof=!laboratory(i)?files.length:files.some(image)
        const missing=['Parcial','No cumple'].includes(t?.state)&&!d.finds.some(h=>+h.target===i)
        const pct=!t?.reason?(files.length?25:0):t.state==='No aplica'?100:!hasProof?50:missing?75:100
        add('T'+(i+1),title,phases[1],date(!laboratory(i) ? .1 : .3),date(!laboratory(i) ? .55 : .7),pct,laboratory(i)?3:2)
    })
    d.finds.forEach((h,i)=>{
        const id='H'+(i+1)
        const start=s.actual[id]?.began||now
        add(id,h.condition,phases[2],start<h.due?start:h.due,h.due,
            h.state==='Verificado'?100:h.state==='En proceso'?50:10,5,
            ['Baja','Media','Alta','Crítica'][['Bajo','Medio','Alto','Crítico'].indexOf(sev(h))])
    })
    for(const id of Object.keys(s.items))if(manualKey(id))add(id,'','',null,null,0,9)
    add('R','Informe y conclusiones',phases[3],date(.75),s.end,d.report.conclusion?100:0,6)
    add('C','Cierre del expediente',phases[3],s.end,s.end,d.closed?100:0,6)
    const byId=new Map(result.map(t=>[t.id,t]))
    for(const t of result){
        t.blocked=!!t.after&&byId.get(t.after)?.pct!==100
        t.pending=s.requests.find(r=>r.id===t.id&&r.state==='Pendiente')
    }
    return result
}
function stampSchedule(d,previous){
    const s=d.schedule
    for(const t of activities(d)){
        if(!t.pct){delete s.actual[t.id];continue}
        const before=previous?.get(t.id)
        if(!s.actual[t.id]&&before===t.pct)continue
        const entry=s.actual[t.id]??={began:today()}
        if(t.pct===100)entry.finished??=today()
        else delete entry.finished
    }
}
function scheduleStats(rows,now=today()){
    const mean=fn=>rows.length?Math.round(rows.reduce((sum,t)=>sum+fn(t),0)/rows.length):0
    const actual=mean(t=>t.pct)
    const planned=mean(t=>Math.min(100,Math.max(0,100*(days(t.start,now)+1)/t.length)))
    return {actual,planned,delta:actual-planned,done:rows.filter(t=>t.pct===100).length,
        late:rows.filter(t=>t.state==='Vencida').length,ongoing:rows.filter(t=>t.pct>0&&t.pct<100).length}
}
function validateSchedule(d){
    const s=d.schedule
    shape(s,'start end owner items actual requests','Cronograma')
    ensure(dateRange(s.start,s.end)&&accountKey(s.owner)&&record(s.items)&&record(s.actual)&&Array.isArray(s.requests),'Cronograma inválido.')
    for(const [id,v] of Object.entries(s.items)){
        const manual=manualKey(id)
        shape(v,'owner supervisor notes after start end baseStart baseEnd'+(manual?' title phase priority pct':''),'Actividad')
        ensure(accountKey(v.owner)&&accountKey(v.supervisor)&&typeof v.notes==='string'&&v.notes.length<=400&&typeof v.after==='string','Asignación inválida.')
        ensure(dateRange(v.start,v.end)&&dateRange(v.baseStart,v.baseEnd),'El fin debe ser igual o posterior al inicio.')
        if(manual)ensure(typeof v.title==='string'&&v.title.trim().length>=3&&v.title.length<=140&&/[\p{L}\p{N}]/u.test(v.title)&&
            phases.includes(v.phase)&&priorities.includes(v.priority)&&Number.isInteger(v.pct)&&v.pct>=0&&v.pct<=100,'Revisa el título, la fase y el avance de 0 a 100.')
    }
    const rows=activities(d),ids=new Set(rows.map(t=>t.id))
    for(const id of Object.keys(s.items))ensure(ids.has(id),'Actividad desconocida.')
    for(const [id,x] of Object.entries(s.actual)){
        shape(x,'began finished','Fechas reales')
        ensure(ids.has(id)&&dateOK(x.began)&&x.began<=today()&&(x.finished===undefined||dateRange(x.began,x.finished)&&x.finished<=today()),'Fecha real inválida.')
    }
    for(const t of rows){
        const seen=new Set([t.id])
        let k=t.after
        while(k){
            ensure(ids.has(k)&&k!=='C'&&!seen.has(k),'Dependencia inexistente o circular.')
            seen.add(k)
            k=s.items[k]?.after
        }
        if(manualKey(t.id)&&t.pct>0)ensure(!t.blocked,'Primero completa la actividad anterior.')
        if(!manualKey(t.id))ensure(!t.after,'Solo las actividades manuales admiten dependencias.')
        if(t.id.startsWith('H'))ensure(t.end===d.finds[Number(t.id.slice(1))-1].due,'El plazo debe coincidir con el hallazgo.')
    }
    const open=new Set()
    for(const r of s.requests){
        fields(r,{reason:[8,400],by:[3,24]},'Reprogramación','id start end oldStart oldEnd on state decided at')
        ensure(ids.has(r.id)&&dateRange(r.start,r.end)&&dateRange(r.oldStart,r.oldEnd)&&accountKey(r.by)&&dateOK(r.on)&&
            ['Pendiente','Aprobada','Rechazada'].includes(r.state),'Solicitud inválida.')
        if(r.state==='Pendiente'){
            ensure(!open.has(r.id)&&r.decided===undefined&&r.at===undefined,'Solicitud duplicada.')
            open.add(r.id)
        }else ensure(accountKey(r.decided)&&r.decided&&dateOK(r.at),'Decisión inválida.')
    }
}


function applyScheduleChange(policy,d,user,op,id,v){
  const s=d.schedule
  const rows=activities(d)
  const task=rows.find(t=>t.id===id)
  const config=t=>Object.fromEntries(['owner','supervisor','notes','after','start','end','baseStart','baseEnd'].map(k=>[k,t[k]]))
  if(op==='activity'){
    const manual=!id||/^M/.test(id)
    if(!id)id='M'+(1+rows.filter(t=>t.id.startsWith('M')).length)
    else ensure(task,'Actividad inexistente.')
    const {owner,supervisor,notes,after}=v
    for(const login of [owner,supervisor]){
      if(!login)continue
      const member=policy.member(login)
      ensure(member,'Selecciona una cuenta activa.')
      if(login===owner)ensure(['Auditor','Administrador'].includes(member.role),'El responsable debe poder editar el expediente.')
      if(login===supervisor)ensure(['Revisor','Administrador'].includes(member.role),'El supervisor debe ser revisor o administrador.')
    }
    ensure(!owner||owner!==supervisor,'Asigna otra persona para supervisar.')
    if(task?.id.startsWith('H')&&supervisor){
      const j=Number(id.slice(1))-1
      ensure(!policy.participated(supervisor,j),'El supervisor participó en el registro del hallazgo.')
    }
    const base=task?config(task):{start:v.start,end:v.end,baseStart:v.start,baseEnd:v.end}
    if(task)ensure(v.start===undefined&&v.end===undefined,'Solicita una reprogramación para modificar las fechas.')
    const extra=manual?{title:v.title,priority:v.priority,phase:v.phase,pct:v.pct}:{}
    if(manual)ensure(owner,'Asigna una cuenta responsable.')
    const next={...base,owner,supervisor,after,notes,...extra}
    s.items[id]=next
    const assignment=owner?'@'+owner:'Sin asignar'
    return (task?'Actualización ':'Alta ')+id+' · '+(manual?v.title:task.title).slice(0,140)+' · '+assignment+
      (supervisor?' · supervisa @'+supervisor:'')+(manual?' · '+v.pct+'%':'')
  }
  ensure(task,'Actividad inexistente.')
  if(op==='request'){
    ensure(!task.pending&&task.pct<100,'Actividad completa o con solicitud pendiente.')
    ensure(v.start!==task.start||v.end!==task.end,'Las fechas no han cambiado.')
    s.requests.push({id,oldStart:task.start,oldEnd:task.end,start:v.start,end:v.end,reason:v.reason,by:user.login,on:today(),state:'Pendiente'})
    return 'Solicitud de reprogramación '+id+' · '+v.start+' — '+v.end
  }
  const r=task.pending
  ensure(user.role==='Administrador'&&r&&typeof v.approve==='boolean','Solo administración resuelve solicitudes pendientes.')
  if(v.approve){
    ensure(task.pct<100,'La actividad ya se completó. Rechaza la solicitud.')
    const item=s.items[id]??=config(task)
    item.start=r.start
    item.end=r.end
    if(id.startsWith('H'))d.finds[Number(id.slice(1))-1].due=r.end
  }
  r.state=v.approve?'Aprobada':'Rechazada'
  r.decided=user.login
  r.at=today()
  return 'Reprogramación '+id+' · '+r.state+' · '+r.oldEnd+' → '+r.end
}


export {
  validate, ensure, today, uid, controls, stations, os, statuses, targets, empty, image,
  risk, sev, levels, modes, academic, tracking, maxBackup, record, shape, fields, fieldLabels,
  dateOK, targetOK, fieldWork, auditGaps, integer, normalize, person, validateCorrections,
  dayMs, days, shiftDay, priorities, phases, manualKey, accountKey, dateRange,
  initialSchedule, activities, stampSchedule, scheduleStats, validateSchedule, applyScheduleChange
}
