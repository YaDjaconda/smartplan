// Plan editing state is transient. Only geometry and the last wall thickness
// are part of the project. Guest drafts are never written for signed-in users.
let guestDraft=false,picked=null,clipboardPlan=null,guide='',aim=null,typedLength='',noticeTimer
const draftKey='smartplan.guest.v1'
function restoreDraft(){
 guestDraft=true
 try{
  const raw=localStorage.getItem(draftKey)
  if(!raw)return 'Локальный черновик'
  const data=JSON.parse(raw)
  checkProject(data)
  s=data
  return 'Черновик восстановлен'
 }catch{return 'Черновик недоступен'}
}
function saveDraft(){
 if(!guestDraft||active)return
 try{
  localStorage.setItem(draftKey,JSON.stringify(s))
  $('saved').textContent='Сохранено в браузере'
 }catch{
  $('saved').textContent='Черновик не сохранён'
  notifyPlan('Не удалось сохранить черновик. Скачайте проект через Ctrl + S.')
 }
}
function notifyPlan(message){
 clearTimeout(noticeTimer)
 $('planNotice').textContent=message
 $('planNotice').hidden=false
 noticeTimer=setTimeout(()=>$('planNotice').hidden=true,3400)
}
function allowedHole(w,h,walls=vplan().walls){
 return h.size>0&&h.sill+h.h<=w.h&&freeRuns(w,walls,vplan().holes,h.id).some(([a,b])=>h.d-h.size/2>=a-.01&&h.d+h.size/2<=b+.01)
}
function wallError(walls,changed){
 const v=vplan()
 for(const w of changed){
  if(!inside(w.a)||!inside(w.b))return 'Стена выходит за границы плана.'
  if(lengthOf(w)<10)return 'Минимальная длина стены — 1 см.'
  for(const other of walls){
   if(other===w)continue
   if(parallelOverlap(w,other))return 'Стены накладываются друг на друга.'
   for(const p of [w.a,w.b,other.a,other.b]){
    const target=p===w.a||p===w.b?other:w
    const hit=projection(target,p)
    if(hit.gap<.01&&Math.min(hit.d,lengthOf(target)-hit.d)>.01&&Math.min(hit.d,lengthOf(target)-hit.d)<10)return 'Слишком близко к углу. Привяжите стену к его вершине.'
   }
  }
 }
 for(const h of v.holes){
  const w=walls.find(w=>w.id===h.wid)
  if(!allowedHole(w,h,walls)&&allowedHole(wallBy(h.wid),h))return 'Недостаточно места для проёма №'+h.id+'.'
 }
 for(const item of s.items){
  const m=item[4]
  if(!wallBy(m?.wid))continue
  if(m?.wid&&!m.hole&&m.offset>lengthOf(wallBy(m.wid))+.01)continue
  if(m?.wid&&!m.hole&&changed.some(w=>w.id===m.wid&&lengthOf(w)+.01<m.offset))return 'Устройство выйдет за конец стены.'
 }
 return ''
}
function wallChange(w,a,b,props={}){
 const before=vplan().walls,after=structuredClone(before),changed=[]
 const old=[w.a,w.b],next=[a,b]
 // A partition end slides along its host when the partition is translated.
 const translation=distance(delta(w.a,a),delta(w.b,b))<.01
 for(let i=0;i<2;i++){
  const host=before.find(o=>o!==w&&projection(o,old[i]).gap<.01&&distance(o.a,old[i])>.01&&distance(o.b,old[i])>.01)
  if(!host)continue
  const hit=projection(host,next[i])
  if(translation||hit.gap<host.t/2)next[i]=hit.point
  else if(hit.gap>.01)return {error:'Конец перегородки должен оставаться на примыкающей стене.'}
 }
 const updated={...w,...props,a:next[0],b:next[1]}
 if(lockedLayers.has('walls'))return {error:'Слой стен заблокирован.'}
 for(const other of after){
  let dirty=false
  if(other.id===w.id){Object.assign(other,updated);dirty=true}
  else for(const key of ['a','b']){
   const p=other[key],idx=old.findIndex(q=>distance(q,p)<.01)
   if(idx>=0){other[key]=next[idx].slice();dirty=true;continue}
   const hit=projection(w,p)
   if(hit.gap<.01){
    if(hit.d>lengthOf(updated)+.01)return {error:'Укорочение разорвёт соединение стен.'}
    other[key]=at(updated,hit.d);dirty=true
   }
  }
  if(dirty){
   const initial=wallBy(other.id)
   if(lockedLayers.has('holes')&&openings(initial).length&&(distance(initial.a,other.a)>.01||distance(initial.b,other.b)>.01))return {error:'Сначала разблокируйте слой проёмов.'}
   changed.push(other)
  }
 }
 const error=wallError(after,changed)
 return {error,apply:()=>{vplan().walls=after;if(props.t)vplan().lastThickness=props.t}}
}
function snapPlan(p,radius,base,exclude){
 guide=''
 const walls=vplan().walls.filter(w=>w!==exclude)
 const points=walls.flatMap(w=>[w.a,w.b,at(w,lengthOf(w)/2)])
 const near=points.filter(q=>!base||distance(q,base)>1).sort((a,b)=>distance(a,p)-distance(b,p))[0]
 const mark=q=>'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="'+radius*.56+'" fill="white" stroke="#6744ed" stroke-width="2" vector-effect="non-scaling-stroke"/>'
 if(near&&distance(p,near)<radius){guide=mark(near);return near.slice()}
 const style='stroke="#7956ec" stroke-width="1" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"'
 // Extend arbitrary wall axes beyond their endpoints.
 for(const w of walls){
  const u=delta(w.a,w.b).map(n=>n/lengthOf(w))
  const d=delta(w.a,p).reduce((sum,n,i)=>sum+n*u[i],0)
  if(d>=0&&d<=lengthOf(w))continue
  const projected=at(w,d)
  if(distance(p,projected)<radius){
   p=projected;guide+=segment(d<0?w.a:w.b,p,style);break
  }
 }
 if(base)points.unshift(base)
 for(const i of [0,1]){
  const q=points.filter(q=>Math.abs(p[i]-q[i])<radius).sort((a,b)=>Math.abs(p[i]-a[i])-Math.abs(p[i]-b[i]))[0]
  if(q){p[i]=q[i];guide+=segment(q,p,style)}
 }
 if(base&&distance(base,p)>radius){
  const [dx,dy]=delta(base,p)
  if(Math.abs(Math.abs(dx)-Math.abs(dy))<radius){
   p[1]=base[1]+Math.sign(dy)*Math.abs(dx);guide+=segment(base,p,style)
  }
 }
 const edge=walls.map(w=>projection(w,p)).sort((a,b)=>a.gap-b.gap)[0]
 if(edge&&edge.gap<=Math.max(radius,edge.w.t/2)){
  guide+=mark(edge.point);return edge.point
 }
 return p
}
function lengthKey(e){
 if(tool!=='wall'||!origin||e.ctrlKey||e.metaKey||e.altKey)return false
 if(/^[0-9.,]$/.test(e.key)){
  const value=typedLength+e.key.replace(',','.')
  if(/^\d{0,6}(\.\d?)?$/.test(value))typedLength=value
 }else if(e.key==='Backspace')typedLength=typedLength.slice(0,-1)
 else if(e.key==='Enter'&&typedLength){
  if(!aim||distance(origin,aim)<1||Number(typedLength)<1||!Number.isFinite(+typedLength)){notifyPlan('Укажите направление мышью и длину от 1 см.');return true}
  const target=at({a:origin,b:aim},Number(typedLength)*10)
  if(!inside(target)){notifyPlan('Длина выходит за границы плана.');return true}
  typedLength=''
  pointClick(null,target)
  return true
 }else return false
 $('hintText').textContent=typedLength?'Длина · '+typedLength+' см · Enter':'Укажите следующую точку'
 return true
}

const layerList=[
 ['walls','Стены','[data-wall]'],['holes','Двери и окна','[data-hole]'],
 ['rooms','Помещения','[data-room]'],['names','Названия','[data-room] text:first-of-type'],
 ['areas','Площади','[data-room] text:last-of-type'],['lines','Размерные линии','[data-line]'],
 ['base','Подложка','#base'],['pins','Устройства','#pins'],['links','Связи','#links']
]
const hiddenLayers=new Set(),lockedLayers=new Set()
let showPlanPins=false
function layerPanel(){
 $('sections').insertAdjacentHTML('beforeend','<details id="layers"><summary>Слои'+icon('chevron-down')+'</summary>'+layerList.map(([key,title])=>
  '<div class="layerRow"><label><input type="checkbox" data-show="'+key+'" '+((key==='pins'?showPlanPins:key==='links'?layer!=='none':!hiddenLayers.has(key))?'checked':'')+'>'+title+'</label>'+
  (['walls','holes','rooms','lines','pins','base'].includes(key)?'<button data-lock="'+key+'" aria-pressed="'+lockedLayers.has(key)+'">'+(lockedLayers.has(key)?'Заблокирован':'Блокировать')+'</button>':'')+'</div>').join('')+'</details>')
 $('layers').querySelector('summary').insertAdjacentHTML('afterend','<div class="layerRow"><label><input type=checkbox id=wallSizes>Размеры стен · M</label></div>')
 $('wallSizes').checked=dimensions
 $('wallSizes').onchange=e=>{e.target.blur();$('dims').click()}
 $('layers').open=layersOpen
 $('layers').ontoggle=e=>{if(e.target.isConnected)layersOpen=e.target.open}
 for(const el of $('layers').querySelectorAll('[data-show]'))el.onchange=()=>{
  const key=el.dataset.show
  if(key==='pins')showPlanPins=el.checked
  else if(key==='links'){layer=el.checked?'both':'none';$('layer').value=layer;drawLinks()}
  else if(el.checked)hiddenLayers.delete(key);else hiddenLayers.add(key)

  closeDock();mode(false);applyLayers()
 }
 for(const b of $('layers').querySelectorAll('[data-lock]'))b.onclick=()=>{
  const k=b.dataset.lock
  if(lockedLayers.has(k))lockedLayers.delete(k);else lockedLayers.add(k)
  b.setAttribute('aria-pressed',String(lockedLayers.has(k)))
  b.textContent=lockedLayers.has(k)?'Заблокирован':'Блокировать'
  mode(false);closeDock();applyLayers()
 }
}
let layersOpen=false
function applyLayers(){
 document.body.classList.toggle('showPlanPins',showPlanPins)
 $('planLayers').textContent=layerList.map(([key,,selectors])=>{
  const css=selectors.split(',').map(sel=>'#stage '+sel).join(',')
  return hiddenLayers.has(key)?css+'{display:none!important}':lockedLayers.has(key)?css+'{pointer-events:none!important}':''
 }).join('\n')
 $('sheet').disabled=lockedLayers.has('base')
 if($('loadBase'))$('loadBase').disabled=$('sheet').disabled
 if($('layers'))$('layers').querySelector('[data-show=links]').checked=layer!=='none'
 for(const b of document.querySelectorAll('[data-use],[data-tool]')){
  const k=b.dataset.use||b.dataset.tool
  b.disabled=lockedLayers.has(({wall:'walls',door:'holes',window:'holes',dimension:'lines',calibrate:'base'})[k])
 }
}
function clearPick(){
 picked=null
 $('selectionUI')?.replaceChildren()
 document.querySelectorAll('#vectors .picked').forEach(el=>el.classList.remove('picked'))
}
function pickedObject(){
 if(!picked)return
 return picked.type==='wall'?wallBy(picked.id):picked.type==='hole'?openingBy(picked.id):picked.type==='line'?vplan().lines[picked.id]:roomList[picked.id]
}
function selectPlan(type,id,focus=false){
 if(lockedLayers.has(type+'s')||hiddenLayers.has(type+'s'))return
 const el=document.querySelector('#vectors [data-'+type+'="'+id+'"]')
 if(!el)return
 if(type==='wall')wallForm(wallBy(id))
 else if(type==='hole')holeForm(openingBy(id))
 else editVector(el)
 if(!$('dock').contains($('modal')))return
 picked={type,id}
 selectionUI()
 if(focus)$('modal').querySelector('input:not([type=hidden])')?.select()
}
function placeUI(node,pt,offset){
 const box=stage.getBoundingClientRect(),plan=$('plan').getBoundingClientRect()
 const x=plan.left-box.left+pt[0]*plan.width/vplan().width
 const y=plan.top-box.top+pt[1]*plan.height/vplan().height+offset
 node.style.left=Math.max(5,Math.min(box.width-node.offsetWidth-5,x-node.offsetWidth/2))+'px'
 node.style.top=Math.max(6,Math.min(box.height-node.offsetHeight-6,y-node.offsetHeight/2))+'px'
}
function selectionUI(){
 const ui=$('selectionUI'),obj=pickedObject()
 if(!ui||!obj)return
 const {type,id}=picked
 const el=document.querySelector('#vectors [data-'+type+'="'+id+'"]')
 if(!el)return
 el.classList.add('picked')
 const hole=type==='hole',room=type==='room',door=hole&&obj.kind==='Дверь'
 const w=hole?wallBy(obj.wid):obj
 const mid=room?obj.center:at(w,hole?obj.d:lengthOf(w)/2)
 ui.innerHTML='<div id="quickBar"><button data-act="edit" title="Свойства">'+icon('pencil')+'</button>'+
  (door?'<button data-act="reverse" title="Развернуть">↕</button><button data-act="mirror" title="Отразить">↔</button>':'')+
  (room?'':'<button data-act="duplicate" title="Дублировать · Ctrl+D">⧉</button><button data-act="delete" title="Удалить">'+icon('trash-2')+'</button>')+'</div>'
 const bar=$('quickBar')
 placeUI(bar,mid,-65)
 if(parseFloat(bar.style.top)<68)placeUI(bar,mid,75)
 for(const b of bar.children)b.onclick=()=>objectAction(b.dataset.act)
 if(room||type==='line'||hiddenLayers.has('lines'))return
 const k=vplan().width/$('plan').clientWidth
 const atButton=(d,side,label,action)=>{
  const b=document.createElement('button')
  b.className='measureEdit';b.textContent=label;b.onclick=action
  ui.append(b);placeUI(b,at(w,d,side*(w.t/2+k*25)),0)
  const overlaps=node=>{
   const a=node.getBoundingClientRect(),r=b.getBoundingClientRect()
   return a.left<r.right+2&&r.left<a.right+2&&a.top<r.bottom+2&&r.top<a.bottom+2
  }
  for(const node of ui.children){
   if(node===b||!overlaps(node))continue
   const bottom=node.offsetTop+node.offsetHeight+4
   b.style.top=(bottom+b.offsetHeight<stage.clientHeight?bottom:node.offsetTop-b.offsetHeight-4)+'px'
  }
 }
 if(hole){
  const [a,b]=openingBounds(w,obj),l=obj.d-obj.size/2,r=obj.d+obj.size/2
  const side=obj.reverse?1:-1
  for(const [key,value,pos] of [['left',l-a,(a+l)/2],['width',obj.size,obj.d],['right',b-r,(b+r)/2]]){
   atButton(pos,side,cmText(value),e=>editOpeningSize(e.currentTarget,w,obj,key,value,a,b))
  }
 }else{
  atButton(lengthOf(w)/2,-1,'Ось · '+cmText(lengthOf(w)),()=>editAxis(w))
 }
}
function editOpeningSize(button,w,obj,key,value,a,b){
 const title={left:'Отступ от начала',right:'Отступ от конца',width:'Ширина проёма'}[key]
 const box=document.createElement('label')
 box.id='inlineSize'
 box.innerHTML='<input inputmode="decimal" aria-label="'+title+', см"><span>см</span>'
 const input=box.firstChild
 input.value=String(mm(value)/10).replace('.',',')
 button.after(box)
 box.style.left=Math.max(4,Math.min(stage.clientWidth-box.offsetWidth-4,button.offsetLeft+(button.offsetWidth-box.offsetWidth)/2))+'px'
 box.style.top=Math.max(4,button.offsetTop+(button.offsetHeight-box.offsetHeight)/2)+'px'
 function finish(save){
  if(!box.isConnected)return
  input.onblur=null
  box.remove()
  if(!save)return
  const n=Math.round(Number(input.value.replace(',','.'))*10)
  if(n===mm(value))return
  const h={...obj}
  if(key==='width')h.size=n
  else h.d=key==='left'?a+n+obj.size/2:b-n-obj.size/2
  if(!/^\d+(?:[.,]\d)?$/.test(input.value.trim())||h.d-h.size/2<a-.01||h.d+h.size/2>b+.01||!allowedHole(w,h)){
   notifyPlan('Проверьте размер и свободное место на стене.')
   return
  }
  commit(()=>Object.assign(obj,h))
  selectPlan('hole',h.id)
 }
 input.onblur=()=>finish(true)
 input.onkeydown=e=>{
  e.stopPropagation()
  if(e.key==='Enter'||e.key==='Escape'){
   e.preventDefault()
   finish(e.key==='Enter')
  }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault()
   const n=Number(input.value.replace(',','.'))
   if(Number.isFinite(n))input.value=String(Math.round((n+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1))*10)/10).replace('.',',')
  }
 }
 input.focus({preventScroll:true})
 input.select()
}
function openingBounds(w,h){
 return freeRuns(w,vplan().walls,vplan().holes,h.id).find(([a,b])=>h.d>=a&&h.d<=b)||[0,lengthOf(w)]
}
function editMeasure(title,value,change,min=1){
 popup(title,cmField('measureValue','Размер',value,1000000,min)+'<p id="measureError"></p>','Применить',()=>{
  if(!valid())return false
  const result=change(readCm('measureValue'))
  if(result.error){$('measureError').textContent=result.error;return false}
  commit(result.apply)
 })
 $('measureValue').select()
 $('measureValue').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('ok').click()}}
}
function editAxis(w){
 editMeasure('Длина стены по оси',lengthOf(w),n=>wallChange(w,w.a,at(w,n)),10)
}
function editRun(el){
 const w=wallBy(+el.closest('[data-runs]').dataset.runs)
 if(!w||lockedLayers.has('walls'))return
 const {start,end,side}=el.dataset
 const a=+start,b=+end
 // Prefer sliding the divider at the end of the run. For the last run,
 // move its starting divider in the opposite direction.
 const ends=[...vplan().walls.filter(o=>o!==w)].map(o=>{
  const u=delta(w.a,w.b).map(n=>n/lengthOf(w)),v=delta(o.a,o.b).map(n=>n/lengthOf(o))
  const sin=cross(u,v),d=cross(delta(w.a,o.a),v)/sin
  const along=cross(delta(w.a,o.a),u)/sin
  const center=d+Number(side)*w.t/2*(u[0]*v[0]+u[1]*v[1])/sin
  const half=o.t/2/Math.abs(sin)
  return {o,d,left:center-half,right:center+half,along}
 }).filter(t=>t.along>=-.01&&t.along<=lengthOf(t.o)+.01&&t.d>.01&&t.d<lengthOf(w)-.01)
 const right=ends.find(t=>Math.abs(t.left-b)<.01),left=ends.find(t=>Math.abs(t.right-a)<.01)
 editMeasure('Участок стены',b-a,n=>{
  const diff=n-(b-a),divider=right||left
  if(!divider)return wallChange(w,w.a,at(w,lengthOf(w)+diff))
  const deltaD=right?diff:-diff
  if(divider.d+deltaD<1||divider.d+deltaD>lengthOf(w)-1)return {error:'Перегородка выйдет за границы стены.'}
  const shift=delta(w.a,at(w,deltaD)),move=p=>p.map((x,i)=>x+shift[i])
  return wallChange(divider.o,move(divider.o.a),move(divider.o.b))
 },10)
}
function objectAction(action){
 const obj=pickedObject()
 if(!obj||picked.type==='room'&&action!=='edit')return
 const {type,id}=picked
 if(action==='edit')return $('modal').querySelector('input')?.select()
 if(action==='delete')return $('removeObject')?.click()
 if(action==='copy'||action==='duplicate'){
  clipboardPlan={type,obj:structuredClone(obj),project:vplan()}
  if(action==='copy')return notifyPlan('Скопировано · Ctrl+V для вставки')
  return pastePlan()
 }
 if(type==='hole'&&obj.kind==='Дверь'){
  commit(()=>obj[action]=!obj[action]);selectPlan(type,id)
 }
}
function pastePlan(){
 if(!clipboardPlan||clipboardPlan.project!==vplan())return notifyPlan('Сначала скопируйте объект.')
 const {type}=clipboardPlan,obj=structuredClone(clipboardPlan.obj),v=vplan()
 if(lockedLayers.has(type+'s'))return notifyPlan('Слой заблокирован.')
 let id=v.next
 if(type==='hole'){
  const w=wallBy(obj.wid)
  const choices=freeRuns(w,v.walls,v.holes).filter(([a,b])=>b-a>=obj.size).map(([a,b])=>{
   const pad=Math.min(100,(b-a-obj.size)/2)
   return Math.min(b-pad-obj.size/2,Math.max(a+pad+obj.size/2,obj.d))
  }).sort((a,b)=>Math.abs(a-obj.d)-Math.abs(b-obj.d))
  if(!choices.length)return notifyPlan('На стене нет места для копии.')
  obj.id=id;obj.d=choices[0]
  commit(()=>{v.next++;v.holes.push(obj)})
 }else if(type==='wall'){
  const step=Math.max(obj.t+100,500)
  let copy
  for(let i=1;i<=20&&!copy;i++)for(const d of [step*i,-step*i]){
   const candidate={...obj,id,a:at(obj,0,d),b:at(obj,lengthOf(obj),d)}
   if(!wallError([...v.walls,candidate],[candidate])){copy=candidate;break}
  }
  if(!copy)return notifyPlan('Нет свободного места для стены.')
  commit(()=>{v.next++;v.walls.push(copy)})
 }else{
  id=v.lines.length
  for(const key of ['a','b'])obj[key]=obj[key].map(n=>n+150)
  if(!inside(obj.a)||!inside(obj.b))return notifyPlan('Копия выйдет за границы плана.')
  commit(()=>v.lines.push(obj))
 }
 selectPlan(type,id)
}
function planKeys(e){
 if(e.defaultPrevented||e.isComposing||e.altKey||document.body.classList.contains('lock')||$('modal').matches(':modal'))return
 if(e.target.matches('input,select,textarea,[role=separator]')||e.target.isContentEditable)return
 if(lengthKey(e)){e.preventDefault();return}
 if(page!==0)return
 const ctrl=e.ctrlKey||e.metaKey
 if(ctrl&&e.code==='KeyV'&&clipboardPlan){e.preventDefault();pastePlan();return}
 if(!picked)return
 if(ctrl){
  if(['KeyZ','KeyY','KeyS'].includes(e.code)){closeDock();return}
  if(!['KeyD','KeyC'].includes(e.code))return
  e.preventDefault();if(!e.repeat)objectAction(e.code==='KeyD'?'duplicate':'copy')
  return
 }
 const obj=pickedObject(),{type,id}=picked
 if(!obj||type==='room')return
 const dir=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].indexOf(e.code)
 if(dir>=0){
  e.preventDefault()
  const step=($('shiftSize')?num('shiftSize'):10)*(e.shiftKey?10:1)*(dir<2?-1:1)
  let change
  if(type==='hole'){
   const h={...obj,d:obj.d+step}
   if(!allowedHole(wallBy(h.wid),h))return notifyPlan('Недостаточно места для сдвига.')
   change={apply:()=>obj.d=h.d}
  }else{
   const move=p=>p.map((n,i)=>n+(i===(dir===0||dir===3?0:1)?step:0))
   const a=move(obj.a),b=move(obj.b)
   if(!inside(a)||!inside(b))return
   change=type==='wall'?wallChange(obj,a,b):{apply:()=>Object.assign(obj,{a,b})}
  }
  if(change.error)return notifyPlan(change.error)
  const size=$('shiftSize')?.value
  commit(change.apply);selectPlan(type,id)
  if(size&&$('shiftSize')){$('shiftSize').value=size;$('shiftSize').onchange()}
 }else if(e.code==='Delete'||type==='hole'&&['KeyR','KeyF'].includes(e.code)){
  e.preventDefault()
  if(!e.repeat)objectAction(({Delete:'delete',KeyR:'reverse',KeyF:'mirror'})[e.code])
 }
}
function setupPlanner(){
 stage.insertAdjacentHTML('beforeend','<div id="selectionUI"></div><div hidden id="planNotice" role="status"></div>')
 document.addEventListener('keydown',planKeys,true)
 stage.addEventListener('pointerdown',e=>{
  if(e.target.closest('#selectionUI')){e.stopPropagation();return}
  const run=e.target.closest('[data-length]')
  if(page===0&&run&&!tool){e.stopPropagation();editRun(run)}
 })
 stage.addEventListener('dblclick',e=>{
  const hit=e.target.closest('[data-wall],[data-hole],[data-room],[data-line]')
  if(hit&&picked&&!tool)objectAction('edit')
 })
 stage.addEventListener('contextmenu',e=>{
  const hit=e.target.closest('[data-wall],[data-hole],[data-room],[data-line]')
  if(page!==0||!hit||tool)return
  e.preventDefault()
  const type=Object.keys(hit.dataset)[0]
  selectPlan(type,+hit.dataset[type])
  const bar=$('quickBar')
  if(!bar)return
  bar.classList.add('contextActions')
  for(const b of bar.children)b.textContent=b.title
  placeUI(bar,coords(e,false),0)
 })
 new ResizeObserver(()=>selectionUI()).observe($('plan'))
}
