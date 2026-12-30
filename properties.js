// A native input commits once per edit. Keep the existing controls mounted so
// tabbing and clicking into the next field do not reset focus or scroll.
function bindProperties(apply,root=$('modal').querySelector('.fields')){
 const controls=[...root.querySelectorAll('input,select')]
 const baseline=new Map()
 const snapshot=()=>controls.forEach(el=>baseline.set(el,el.value))
 snapshot()
 function save(el,defer=false){
  if(!root.isConnected||!$('modal').open)return
  if(baseline.has(el)&&baseline.get(el)===el.value&&!el.validity.badInput)return
  const action=el.validity&&!el.validity.valid?el.validationMessage:apply(el)
  if(typeof action==='string'){
   if(baseline.has(el))el.value=baseline.get(el)
   root.onreject?.(el)
   $('errorText').textContent=action
   if(defer)notifyPlan(action)
   return
  }
  $('errorText').textContent=''
  if(!action)return
  snapshot()
  const refresh=()=>{
   render(true)
   if(picked){markObject(picked.type,picked.id);selectionUI()}
   markGroup()
   if(root.isConnected&&$('modal').open){
    root.onrefresh?.(el)
    snapshot()
   }
  }
  commit(action,()=>{
   if(!defer)return refresh()
   // A full redraw replaces the object tree and canvas. Let the original
   // pointer gesture reach its target before replacing those nodes.
   function finish(){
    window.removeEventListener('pointerup',finish,true)
    window.removeEventListener('pointercancel',finish,true)
    setTimeout(refresh,0)
   }
   window.addEventListener('pointerup',finish,true)
   window.addEventListener('pointercancel',finish,true)
  })
 }
 root.applyEdit=save
 for(const el of controls){
  el.addEventListener('input',()=>{$('errorText').textContent=''})
  if(el.tagName==='SELECT'){
   el.onchange=()=>save(el)
   el.onkeydown=e=>{
    if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){
     e.preventDefault()
     $(e.code==='KeyY'||e.shiftKey?'redo':'undo').click()
    }
   }
  }
  else{
   el.addEventListener('blur',()=>save(el))
   el.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'&&el.value!==baseline.get(el)){
     e.preventDefault();el.value=baseline.get(el);el.oninput?.();$('errorText').textContent=''
    }else if(e.key==='Enter'){
     e.preventDefault();el.blur()
    }
   }
  }
 }
}
// The canvas handles pointerdown before the browser dispatches blur.
window.addEventListener('pointerdown',e=>{
 const el=document.activeElement
 if(!el?.matches('#modal input'))return
 const root=el.closest('#groupForm')||el.closest('.fields')
 if(root?.applyEdit&&!$('modal').contains(e.target))root.applyEdit(el,true)
},true)
window.addEventListener('pagehide',()=>document.activeElement?.closest('#modal input')?.blur())
