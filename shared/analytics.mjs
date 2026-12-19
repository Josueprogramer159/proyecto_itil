// Las asociaciones son orientativas. Cobertura y madurez tienen denominadores distintos.
export function analyze(doc,catalog,now){
  const records=(doc.records||[]).filter(r=>!r.imported)
  const history=records.filter(r=>r.type==='maturity')
  const active=catalog.filter(p=>p.activa||doc.tests[p.id])
  function group(list){
    const applicable=list.filter(p=>doc.tests[p.id]?.state!=='No aplica')
    const assessed=applicable.filter(p=>doc.tests[p.id])
    const measured=assessed.map(p=>history.findLast(r=>r.data.practice===p.id)?.data).filter(Boolean)
    const weight=measured.reduce((s,m)=>s+m.weight,0)
    const mean=k=>weight?Number((measured.reduce((s,m)=>s+m[k]*m.weight,0)/weight).toFixed(2)):null
    return {count:applicable.length,done:assessed.length,measured:measured.length,
      initial:mean('initial'),target:mean('target'),reached:mean('reached'),
      coverage:applicable.length?Math.round(100*assessed.length/applicable.length):null}
  }
  const by=(key,id)=>group(active.filter(p=>{
    const measure=history.findLast(r=>r.data.practice===p.id)
    const dimensions=measure?.data.dimensiones||p.criterionDimensions||p.dimensiones
    return (key==='dimensiones'?dimensions:p[key]).includes(id)
  }))
  const findings=doc.finds.map((h,i)=>({...h,n:i+1,risk:h.impact*h.prob}))
  const open=findings.filter(h=>h.state!=='Verificado')
  const days=doc.files.flatMap(f=>{
    if(f.correction==null)return []
    const entry=doc.log.find(x=>x.action.startsWith('Hallazgo H'+(f.correction+1)+' creado'))
    const verified=doc.log.find(x=>x.action.startsWith('Corrección H'+(f.correction+1)+' verificada'))
    return entry&&verified?[(Date.parse(verified.time)-Date.parse(entry.time))/86400000]:[]
  })
  const effectiveness=records.filter(x=>x.type==='efficacy')
  const tested=Object.keys(doc.tests).filter(k=>doc.tests[k].state!=='No aplica')
  const proof=tested.filter(k=>doc.files.some(f=>f.target===k&&f.correction===undefined))
  return {group,by,history,all:group(active),open:open.length,closed:findings.length-open.length,
    late:open.filter(h=>h.due<now).length,risks:findings.sort((a,b)=>b.risk-a.risk),
    days:days.length?(days.reduce((x,y)=>x+y,0)/days.length).toFixed(1):null,
    verified:effectiveness.length,effective:effectiveness.filter(r=>r.data.effective).length,
    proof:proof.length,tests:tested.length}
}
