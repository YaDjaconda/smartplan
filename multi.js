// A selection lives only as long as its inspector. IDs are scoped to the active tab.
let groupSelection=[]
function clearGroup(){
 if(!groupSelection.length)return
 groupSelection=[]
 document.querySelectorAll('.groupPicked').forEach(el=>el.classList.remove('groupPicked'))
}
function groupTarget(node){
 if(page===1){
  const el=node.closest('[data-device],.pin[data-j],.facePin[data-index]')
  if(el)return {type:'device',id:Number(el.dataset.device??el.dataset.j??el.dataset.index)}
 }else if(page===0){
  const row=node.closest('#objects [data-object]')
  if(row){
   const [type,id]=row.dataset.object.split('-')
   return {type,id:+id}
  }
  const el=node.closest('#vectors [data-hole],#vectors [data-wall],#vectors [data-room],#vectors [data-line]')
  if(el)for(const type of ['hole','wall','room','line'])if(type in el.dataset)return {type,id:+el.dataset[type]}
 }
}
function currentGroup(){
 if(groupSelection.length)return groupSelection.slice()
 if(page===0&&picked)return [picked]
 const id=$('modal').open?$('deviceForm')?.dataset.deviceId:undefined
 return page===1&&id!=null?[{type:'device',id:+id}]:[]
}
function groupLocked({type}){
 return lockedLayers.has(type==='device'?'pins':type+'s')
}
function markGroup(){
 for(const {type,id} of groupSelection){
  const nodes=type==='device'?[document.querySelector('[data-device="'+id+'"]'),$('pins').children[markerIndex(id)],document.querySelector('.facePin[data-index="'+markerIndex(id)+'"]')]:
   [objectNode(type,id),document.querySelector('#objects [data-object="'+type+'-'+id+'"]')]
  for(const node of nodes)node?.classList.add('groupPicked')
 }
}
function groupFields(rows){
 const all=type=>rows.every(r=>r.type===type)
 const fields=[]
 const add=(key,title,choices)=>fields.push({key,title,choices})
 if(all('hole')){
  add('size','Ширина');add('h','Высота')
  if(rows.every(r=>r.data.kind==='Дверь')){
   add('mirror','Отражение',[false,true]);add('reverse','Разворот',[false,true])
  }
 }
 if(all('wall')){
  add('t','Толщина');add('type','Тип',['Перегородка','Наружная','Несущая']);add('material','Материал','text')
 }
 if(all('room'))add('height','Высота потолка')
 if(all('device')){
  add('color','Цвет',palette)
  add('icon','Иконка',symbols)
  const family=g=>rows.every(r=>deviceGroup(s.items[r.id])===g)
  const smart=rows.every(r=>isSmart(r.id))
  if(family(1))add('subtype','Тип',switchKinds)
  if(rows.every(r=>![3,5].includes(deviceGroup(s.items[r.id]))&&r.data.subtype!==switchKinds[2]))add('smart','Умное устройство',[false,true])
  if(family(0))add('usb','USB',[false,true])
  if(family(2)){
   add('lamp','Тип лампы',lamps)
   if(rows.every(r=>r.data.lamp===lamps[0]))add('voltage','Питание',['24 В','12 В'])
  }
  if(family(3))add('sensor','Тип датчика',sensors)
  if(smart)add('protocol','Протокол',protocols)
  if(family(2)&&smart){add('dim','Регулировка яркости',[false,true]);add('rgb','Цветное освещение',[false,true])}
  if(family(4)&&smart)add('hub','Хаб',[false,true])
  add('comment','Комментарий','text')
 }
 return fields
}
function groupField({key,title,choices},rows){
 const values=rows.map(r=>choices?.[0]===false?!!r.data[key]:r.data[key]??'')
 const mixed=values.some(v=>v!==values[0]),value=mixed?'':values[0]
 const hint=mixed?'Разные':''
 const attrs=' data-property="'+key+'"'
 if(key==='smart'){
  const g=deviceGroup(s.items[rows[0].id])
  const same=rows.every(r=>deviceGroup(s.items[r.id])===g&&(g!==1||r.data.subtype===switchKinds[0]))
  return '<div class="segments" id="smartMode">'+smartLabels(same?g:4).map((label,i)=>
   '<button '+attrs+' data-choice="'+i+'" aria-pressed="'+(!mixed&&i===+value)+'">'+label+'</button>').join('')+
   (mixed?'<small>Разные</small>':'')+'</div>'
 }
 if(key==='color'||key==='icon'){
  return '<h4>'+title+(mixed?' · Разные':'')+'</h4><div class="groupChoices">'+
   choices.map((v,i)=>'<button '+attrs+' data-choice="'+i+'" aria-label="'+esc(v)+'" aria-pressed="'+(value===v)+'">'+(key==='color'?'<i style="background:'+v+'"></i>':icon(v))+'</button>').join('')+'</div>'
 }
 let input
 if(!choices)input='<input type="number" min="'+1/unitScale()+'" max="'+(key==='t'?2000:1000000)/unitScale()+'" step="'+1/unitScale()+'" value="'+(mixed?'':displayLength(value))+'"'
 else if(choices==='text')input='<input type="text" maxlength="500" value="'+esc(value)+'"'
 else return '<label>'+title+'<select'+attrs+'>'+(mixed?'<option value="">Разные</option>':'')+choices.map((v,i)=>'<option value="'+i+'" '+(v===value?'selected':'')+'>'+esc(v===false?'Нет':v===true?'Да':v)+'</option>').join('')+'</select></label>'
 return '<label>'+title+(choices?'':', '+lengthUnit())+input+attrs+' placeholder="'+hint+'"></label>'
}
function groupData({type,id}){
 if(type==='wall')return wallBy(id)
 if(type==='hole')return openingBy(id)
 if(type==='room')return {height:roomCeiling(roomList[id])}
 if(type==='device')return {...deviceData(id),comment:s.items[id][4]?.comment||''}
 return vplan().lines[id]
}
function groupChange(rows,patch){
 const v=vplan(),type=rows[0].type
 if(type==='device'){
  const {comment,...props}=patch
  if(props.subtype===switchKinds[2])props.smart=true
  if(props.smart===false)props.protocol=protocols[0]
  if(props.sensor)props.metrics=sensorMetrics(props.sensor)
  for(const {id} of rows){
   const error=configConflict(id,{...deviceData(id),...props})
   if(error)return error
  }
  return ()=>{for(const {id} of rows){
   const a=s.items[id]
   a[5]={...a[5],...structuredClone(props)}
   if(comment!==undefined){a[4]??=attachment(a[0],pinPoint(a));a[4].comment=comment}
  }}
 }
 if(type==='room')return ()=>{for(const {id} of rows){
  const key=roomList[id].id
  v.names[key]={...v.names[key],...patch}
 }}
 // Validate the complete candidate, including interactions between selected neighbours.
 const before=v.walls
 try{
  if(type==='wall'){
   for(const {id} of rows){
    const w=wallBy(id),side=w.fixedSide??edgeFields(w)[0]?.side??1
    const offset=patch.t?side*(w.t-patch.t)/2:0
    const change=wallChange(w,at(w,0,offset),at(w,lengthOf(w),offset),patch)
    if(change.error)return change.error
    v.walls=change.walls
   }
   const walls=v.walls
   return ()=>{v.walls=walls;if(patch.t)v.lastThickness=patch.t}
  }
  const ids=new Set(rows.map(r=>r.id))
  const holes=v.holes.map(h=>ids.has(h.id)?{...h,...patch}:h)
  for(const h of holes)if(ids.has(h.id)&&!allowedHole(wallBy(h.wid),h,v.walls,roomSurfaces,holes))
   return objectName(openingBy(h.id))+' — проверьте границы стены, высоту потолка и соседние проёмы.'
  return ()=>{v.holes=holes}
 }finally{v.walls=before}
}
function deleteGroup(rows){
 const v=vplan(),ids=type=>new Set(rows.filter(r=>r.type===type).map(r=>r.id))
 const walls=ids('wall'),holes=ids('hole'),lines=ids('line')
 for(const h of v.holes)if(walls.has(h.wid))holes.add(h.id)
 if(holes.size&&lockedLayers.has('holes'))return notifyPlan('Сначала разблокируйте слой проёмов.')
 commit(()=>{
  if(page===1){
   for(const i of [...ids('device')].sort((a,b)=>b-a))removeDevice(i)
   return
  }
  detach(m=>walls.has(m.wid)||holes.has(m.hole))
  v.holes=v.holes.filter(h=>!holes.has(h.id))
  v.walls=v.walls.filter(w=>!walls.has(w.id))
  v.lines=v.lines.filter((_,i)=>!lines.has(i))
 })
}
function groupLayout(rows,schema,summary){
 const render=f=>groupField(f,rows)
 if(rows[0].type!=='device'){
  return fields('<label class="groupSummary">Состав выбора<span title="'+summary+'">'+summary+'</span></label>'+schema.map(render).join(''))
 }
 const part=(...keys)=>schema.filter(f=>keys.includes(f.key)).map(render).join('')
 const look=rows[0].data
 const color=rows.every(r=>r.data.color===look.color)?look.color:'#697589'
 const symbol=rows.every(r=>r.data.icon===look.icon)?look.icon:'layers'
 const appearance='<details class="groupLook"><summary title="Цвет и иконка" style="background:'+color+'">'+icon(symbol)+'</summary><div id="quickMenu">'+part('color','icon')+'</div></details>'
 const smart=part('protocol','dim','rgb','hub')
 return '<div class="identity">'+appearance+'<strong title="'+summary+'">'+summary+'</strong></div>'+
  '<div class="deviceTabs"><span>Общие свойства</span></div><div class="devicePane">'+
  groupBox(part('subtype'))+part('smart')+groupBox(part('usb','lamp','sensor'))+
  (smart?'<h3>Умный дом</h3>'+groupBox(smart):'')+groupBox(part('voltage'))+groupBox(part('comment'))+'</div>'
}
function showGroup(selection){
 if(!selection.length)return closeDock()
 if(selection.length===1){
  const {type,id}=selection[0]
  return type==='device'?inspectDevice(id):selectPlan(type,id)
 }
 const rows=selection.map(r=>({...r,data:groupData(r)}))
 const schema=groupFields(rows),patch={}
 const counts=new Map()
 for(const {type,id,data} of rows){
  const name=type==='device'?types[s.items[id][0]][0]:type==='hole'?data.kind:({wall:'Стена',room:'Помещение',line:'Линия'})[type]
  counts.set(name,(counts.get(name)||0)+1)
 }
 const summary=[...counts].map(([k,n])=>esc(k)+' × '+n).join(' · ')
 const canDelete=!rows.some(r=>r.type==='room')
 const body='<div id="groupForm" class="'+(page===1?'groupDevices':'')+'">'+groupLayout(rows,schema,summary)+
  (!schema.length?'<p>Нет общих параметров</p>':'')+(!canDelete?'<p>Помещения определяются стенами. Снимите выделение с помещений для удаления.</p>':'')+
  '<p role="alert" id="errorText"></p></div>'
 popup('Выбрано · '+rows.length,body,schema.length?'Сохранить':null,()=>{
  if(!valid())return false
  const change=groupChange(rows,patch)
  if(typeof change==='string'){$('errorText').textContent=change;return false}
  commit(change)
  showGroup(selection)
  return false
 },true)
 groupSelection=selection
 addRoomsBackButton()
 $('cancel').title='Снять выделение'
 $('cancel').setAttribute('aria-label','Снять выделение')
 if(canDelete){
  const del=document.createElement('button')
  del.id='removeObject';del.textContent='Удалить · '+rows.length
  del.onclick=()=>deleteGroup(rows)
  $('modal').lastElementChild.prepend(del)
 }
 if(schema.length)$('ok').disabled=true
 $('groupForm').onpointerdown=e=>{
  const look=$('groupForm').querySelector('.groupLook')
  if(look&&!look.contains(e.target))look.open=false
 }
 for(const el of $('groupForm').querySelectorAll('[data-property]')){
  const key=el.dataset.property,{choices}=schema.find(f=>f.key===key)
  const edit=()=>{
   if(el.tagName==='BUTTON'){
    for(const b of el.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',b===el)
    patch[key]=choices[el.dataset.choice]
    const look=el.closest('details')
    if(look){
     const trigger=look.querySelector('summary')
     if(key==='color')trigger.style.background=patch[key]
     else trigger.innerHTML=icon(patch[key])
     el.parentElement.previousElementSibling.textContent=schema.find(f=>f.key===key).title
    }else el.parentElement.querySelector('small')?.remove()
   }else if(choices==='text')patch[key]=el.value.trim()
   else if(el.value==='')delete patch[key]
   else patch[key]=choices?choices[el.value]:mm(el.valueAsNumber*unitScale())
   $('ok').disabled=!Object.keys(patch).length
   $('errorText').textContent=''
  }
  if(el.tagName==='BUTTON')el.onclick=edit
  else el.oninput=edit
 }
 markGroup()
 $('modal').querySelector('h2').tabIndex=-1
 $('modal').querySelector('h2').focus({preventScroll:true})
}
function groupModifier(e){return e.shiftKey||e.ctrlKey||e.metaKey}
function groupEnabled(){return page<2&&!tool&&selected==null&&!$('modal').matches(':modal')&&!$('pickLink')?.offsetWidth}
function toggleGroup(row){
 if(groupLocked(row))return
 const list=currentGroup(),index=list.findIndex(r=>r.type===row.type&&r.id===row.id)
 if(index<0)list.push(row)
 else list.splice(index,1)
 showGroup(list)
}
document.addEventListener('pointerdown',e=>{
 if(e.button||!groupModifier(e)||!groupEnabled()||e.target.closest('.treeMore,.bar,#modal,#selectionUI,#hint'))return
 const row=groupTarget(e.target)
 if(row&&row.type!=='room'){
  e.preventDefault();e.stopImmediatePropagation();toggleGroup(row);return
 }
 if(!e.shiftKey||!stage.contains(e.target)||e.target.closest('button,input,select')){
  if(row){e.preventDefault();e.stopImmediatePropagation();toggleGroup(row)}
  return
 }
 e.preventDefault();e.stopImmediatePropagation()
 const rect=document.createElement('div')
 rect.id='groupBox'
 document.body.append(rect)
 const move=m=>{
  Object.assign(rect.style,{left:Math.min(e.clientX,m.clientX)+'px',top:Math.min(e.clientY,m.clientY)+'px',width:Math.abs(m.clientX-e.clientX)+'px',height:Math.abs(m.clientY-e.clientY)+'px'})
 }
 const stop=m=>{
  move(m)
  const box=rect.getBoundingClientRect()
  rect.remove()
  document.removeEventListener('pointermove',move)
  document.removeEventListener('pointerup',stop)
  document.removeEventListener('pointercancel',stop)
  if(m.type==='pointercancel')return
  if(Math.max(box.width,box.height)<5)return row&&toggleGroup(row)
  const list=currentGroup()
  const selector=page===0?'#vectors [data-wall],#vectors [data-hole],#vectors [data-line]':surfaceView?'.facePin':'#pins .pin'
  for(const el of stage.querySelectorAll(selector)){
   const b=el.getBoundingClientRect(),r=groupTarget(el)
   if(!r||r.type==='device'&&frameFor(s.items[r.id])||groupLocked(r)||!b.width&&!b.height||getComputedStyle(el).visibility==='hidden')continue
   if(b.left>=box.left&&b.right<=box.right&&b.top>=box.top&&b.bottom<=box.bottom&&!list.some(q=>q.type===r.type&&q.id===r.id))list.push(r)
  }
  showGroup(list)
 }
 document.addEventListener('pointermove',move)
 document.addEventListener('pointerup',stop)
 document.addEventListener('pointercancel',stop)
},true)
document.addEventListener('click',e=>{
 if(groupModifier(e)&&groupEnabled()&&groupTarget(e.target)&&!e.target.closest('.treeMore')){
  e.preventDefault();e.stopImmediatePropagation()
 }
},true)
document.addEventListener('keydown',e=>{
 if(!groupSelection.length||e.target.matches('input,textarea,select')||e.isComposing)return
 const key=e.key.toLowerCase()
 if((e.ctrlKey||e.metaKey)&&['z','y'].includes(key)){
  e.preventDefault();$(key==='y'||e.shiftKey?'redo':'undo').click()
 }else if(['delete','backspace'].includes(key)){
  e.preventDefault();if(!e.repeat)$('removeObject')?.click()
 }
},true)
