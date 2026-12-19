import DOMPurify from 'dompurify'

// El motor heredado solo puede invocar estas acciones, con argumentos literales.
const actions = new Set(('plan test conclusion closeAudit editUser evidence downloadProof printReport verify manifest finding backup importDialog openSource inspectTask taskEdit reschedule decide setTab setZoom toggleMine jumpFocus moveFocus goAuditTask exportTasks view closeModal').split(' '))
const fields=new Set('active auditor bridge cause cmd conclusion condition confirm criterion current date desc diff1 diff2 diff3 due effect end execEnd execStart file impact login met method mode name notes org owner partner password pct phase priority prob reason rec ref result role sample scope service source start state target title total supervisor after assignee'.split(' '))
const options = {
  RETURN_DOM_FRAGMENT: true, ALLOW_DATA_ATTR: false,
  ALLOWED_TAGS: 'div span section article h1 h2 h3 h4 p b strong em small i br hr label input textarea select option button details summary table thead tbody tr th td ul ol li progress img code pre time footer header'.split(' '),
  ALLOWED_ATTR: 'class type name value required checked selected readonly disabled min max step minlength maxlength pattern placeholder autocomplete inputmode accept title src alt colspan rowspan style data-field data-task data-call data-change'.split(' ')
}
function invoke(text) {
  for(const call of text.split(';')){
    const m=/^([a-zA-Z]+)\((.*)\)$/.exec(call)
    if(!m || !actions.has(m[1]))return
    const args=m[2]?m[2].split(','):[]
    if(!args.every(x=>/^(?:-?\d+|true|false|'[\p{L}\d .-]+')$/u.test(x)))return
    window[m[1]](...args.map(x=>x.startsWith("'")?x.slice(1,-1):JSON.parse(x)))
  }
}
function render(el,{value,oldValue}) {
  if(value===oldValue)return
  const fragment=DOMPurify.sanitize((value||'').replace(/ name="([a-zA-Z0-9]+)"/g,' data-field="$1"'),options)
  for(const field of fragment.querySelectorAll('input[data-field], textarea[data-field], select[data-field]')){
    if(fields.has(field.dataset.field))field.name=field.dataset.field
  }
  for(const img of fragment.querySelectorAll('[src]')){
    if(img.tagName!=='IMG'||!/^data:image\/(png|jpe?g);base64,[a-z0-9+/]+=*$/i.test(img.getAttribute('src')))img.removeAttribute('src')
  }
  for(const node of fragment.querySelectorAll('[style]')){
    if(/url|@|\\|expression/i.test(node.getAttribute('style')))node.removeAttribute('style')
  }
  for(const button of fragment.querySelectorAll('button[data-call]')){
    button.type='button'
    button.addEventListener('click',()=>invoke(button.dataset.call))
  }
  for(const input of fragment.querySelectorAll('input[data-change]')){
    input.addEventListener('change',()=>input.dataset.change==='agenda'?window.toggleAgenda(input.checked):window.setFocusDate(input))
  }
  el.replaceChildren(fragment)
}
export const safe={mounted:render,updated:render}
