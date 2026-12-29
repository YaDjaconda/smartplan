const palette=['#7851df','#4267cf','#0395bb','#079682','#559032','#df8800','#ec603b','#db4986','#a54bb8','#536077']
const symbols=['plug','toggle-left','lightbulb','scan-eye','cpu','rectangle-horizontal','lamp','thermometer','droplets','person-standing','sun','heater','router','radio','speaker','tv','video','blinds','door-open','house-wifi']
const protocols=['Не указан','Zigbee','Matter','Wi-Fi','Bluetooth','Thread','Z-Wave','KNX','Другой']
const readings=['Температура','Влажность','CO₂','Движение','Присутствие (микроволновый датчик)','Освещённость']
const sensors=['Не указан','Температура и влажность','Качество воздуха','Движение','Присутствие']
const lamps=['LED-лента','E14','E27','E40','G4','GU5.3','GU10','GX53','G13']
const logicalLinks=()=>s.logical||[]
const deviceGroup=a=>familyOf(a[0])
function deviceLook(a){
 const d=a[5]||{},t=types[a[0]]
 return {icon:symbols.includes(d.icon)?d.icon:t[1],color:palette.includes(d.color)?d.color:t[2]}
}
function deviceBadge(i){
 const look=deviceLook(s.items[i])
 return '<i style="--c:'+look.color+'">'+icon(look.icon)+'</i>'
}
function frameFor(a){
 const i=a[5]?.frame
 if(deviceGroup(a)>1||!Number.isInteger(i))return null
 const parent=s.items[i]
 return parent&&deviceGroup(parent)===5?parent:null
}
// Keep device indices stable for links and lists, but share the frame's marker.
function markerIndex(i){
 const a=s.items[i]
 return frameFor(a)?a[5].frame:i
}
function validateDevices(data){
 if(!Array.isArray(data.logical??[]))throw Error()
 const validIndex=n=>Number.isInteger(n)&&!!data.items[n]
 for(const pair of data.logical||[])if(!Array.isArray(pair)||pair.length!==2||!pair.every(validIndex))throw Error()
 for(const a of data.items){
  const d=a[5]
  if(!d)continue
  if(d.abilities&&(!Array.isArray(d.abilities)||d.abilities.some(v=>!abilities.includes(v))))throw Error()
  if(d.subtype&&!switchKinds.includes(d.subtype))throw Error()
  if(d.ports&&Object.entries(d.ports).some(([j,n])=>!validIndex(+j)||!Number.isInteger(n)||n<0||n>=6))throw Error()
  if(d.frame!=null&&(!validIndex(d.frame)||deviceGroup(data.items[d.frame])!==5||deviceGroup(a)>1||!Number.isInteger(d.slot)||d.slot<0||d.slot>3))throw Error()
  if(d.channels&&(!Array.isArray(d.channels)||!d.channels.length||d.channels.length>6||d.channels.some(c=>!c||typeof c!=="object"||(c.label!=null&&typeof c.label!=="string"))))throw Error()
  if(d.metrics&&(!Array.isArray(d.metrics)||!d.metrics.every(k=>readings.includes(k))))throw Error()
  if(d.sections!=null&&![1,2,3,4].includes(d.sections))throw Error()
 }
}
function releaseSlot(a){
 const p=locate(a)
 a[1]=100*p[0]/vplan().width;a[2]=100*p[1]/vplan().height
 a[4]={...a[4],kind:'Свободно',wid:0,hole:0}
 delete a[5].frame;delete a[5].slot
}
function detachDeviceReferences(i,shift){
 s.logical=logicalLinks().filter(pair=>!pair.includes(i)).map(pair=>pair.map(shift))
 for(const a of s.items){
  if(a[5]?.ports)a[5].ports=Object.fromEntries(Object.entries(a[5].ports).filter(([j])=>+j!==i).map(([j,n])=>[shift(+j),n]))
  if(a[5]?.frame===i)releaseSlot(a)
  else if(frameFor(a))a[5].frame=shift(a[5].frame)
 }
}
function makeDevice(t,x,y){
 const name=types[t][0],used=new Set(s.items.map((_,i)=>deviceName(i)))
 let n=1
 while(used.has(name+' '+n))n++
 const a=[t,x,y,false,null,{label:name+' '+n}]
 a[4]=attachment(t,pinPoint(a))
 return a
}
function selectDeviceType(t){
 if(page!==1)return
 const cancel=selected===t
 mode(false);closeDock()
 if(cancel)return
 selected=t
 document.querySelector('.item[data-t="'+t+'"]').classList.add('chosen')
 stage.style.cursor='crosshair'
 stage.scrollIntoView({block:'nearest'})
}
function placeDevice(t,x,y,i){
 if(page!==1)return
 mode(false)
 if(i!=null&&frameFor(s.items[i]))i=s.items[i][5].frame
 commit(()=>{
  if(i==null){i=s.items.length;s.items.push(makeDevice(t,x,y))}
  else{
   const a=s.items[i]
   a[1]=x;a[2]=y
   a[4]=attachment(a[0],pinPoint(a),a[4])
   if(a[5])delete a[5].room
   if(deviceGroup(a)===5)syncFrame(i)
  }
 })
 inspectDevice(i)
}
const deviceExpanded=new Set()
function deviceSummary(){
 const counts=roomList.map(()=>0)
 const outside=[]
 s.items.forEach((_,i)=>{
  const room=roomOf(i)
  if(room<0)outside.push(i)
  else counts[room]++
 })
 const used=new Set(rules().flatMap(participants))
 const row=(label,value)=>'<div><span>'+esc(label)+'</span><b>'+value+'</b></div>'
 $('context').innerHTML='<h2>Устройства</h2><div id="deviceSummary">'+
  row('Всего на плане',s.items.length)+row('Участвуют в автоматизациях',used.size)+
  '<hr><h3>Связи</h3>'+row('Физические',wires().length)+row('Логические',allLogical().length)+
  '<hr><h3>По помещениям</h3>'+counts.map((n,i)=>row(roomTitle(i),n)).join('')+
  faceProblems().map(t=>'<p class="warn">'+esc(t)+'</p>').join('')+
  (!s.items.length?'<p class="muted">На плане пока нет устройств.</p>':
   outside.length?'<details><summary class="warn">Без помещения · '+outside.length+'</summary>'+
    outside.map(i=>'<button class="wide" data-unassigned="'+i+'">'+esc(caption(i))+'</button>').join('')+'</details>':
    '<p class="pass">✓ Все устройства привязаны к помещениям</p>')+'</div>'
 for(const b of $('deviceSummary').querySelectorAll('[data-unassigned]'))b.onclick=()=>inspectDevice(+b.dataset.unassigned,true)
}
function devicePanel(){
 if(surfaceView)surfaceSummary();else deviceSummary()
 if($('sections').querySelector('.item[data-t]')){deviceList();return}
 $('sections').innerHTML=families.map(([name],i)=>'<button class="wide item" data-t="'+(64+i)+'">'+badge(64+i)+'<span>'+name+'</span>'+icon('plus')+'</button>').join('')
 for(const b of $('sections').querySelectorAll('.item'))b.onclick=e=>{if(!e.detail)selectDeviceType(+b.dataset.t)}
 deviceList()
}
function deviceList(){
 const q=$('query').value.trim().toLowerCase()
 const visible=surfaceView?new Set(surfaceDevices()):null
 $('placedTitle').textContent=visible?'На поверхности · '+visible.size:'На плане · '+s.items.length
 const root=$('catalog')
 root.replaceChildren()
 for(const [g,[name,,,kind,plural]] of families.entries()){
  const ids=s.items.flatMap((a,i)=>(!visible||visible.has(i))&&deviceGroup(a)===g&&[name,deviceName(i),roomTitle(roomOf(i))].join(' ').toLowerCase().includes(q)?[i]:[])
  if(!ids.length)continue
  const group=document.createElement('details')
  group.open=!!q||deviceExpanded.has(g)||s.items.length<=6
  group.innerHTML='<summary>'+badge(64+g)+plural+'<div class=space></div><small>'+ids.length+'</small>'+icon('chevron-down')+'</summary>'
  group.ontoggle=()=>{if(!q&&group.isConnected)group.open?deviceExpanded.add(g):deviceExpanded.delete(g)}
  for(const i of ids){
   const b=document.createElement('button')
   b.dataset.device=i
   b.innerHTML=deviceBadge(i)+'<span>'+esc(deviceName(i))+'<small>'+esc(roomTitle(roomOf(i)))+'</small></span>'
   b.onmouseenter=()=>hoverMarker(i)
   b.onmouseleave=leaveMarker
   group.append(b)
  }
  root.append(group)
 }
 if(!root.children.length)root.innerHTML='<small>'+(q?'Ничего не найдено':'Выберите тип и нажмите на план')+'</small>'
}
function clearDeviceSelection(){
 const pin=document.querySelector('.pin.pickedDevice')
 if(pin&&s.items[pin.dataset.j]){
  const look=deviceLook(s.items[pin.dataset.j])
  pin.style.setProperty('--c',look.color)
  if(page===1||!dimensions)pin.innerHTML=icon(look.icon)
 }
 document.querySelectorAll('.pickedDevice').forEach(el=>el.classList.remove('pickedDevice'))
 drawMounts()
}
function highlightDevice(i,center){
 let row=document.querySelector('[data-device="'+i+'"]')
 if(!row){$('query').value='';deviceList();row=document.querySelector('[data-device="'+i+'"]')}
 if(!row)return
 row.parentElement.open=true
 row.classList.add('pickedDevice')
 if(innerWidth>820)row.scrollIntoView({block:'nearest'})
 const pin=$('pins').children[markerIndex(i)]
 pin.classList.add('pickedDevice')
 drawMounts()
 if(surfaceView){paintSurface();return}
 if(center){
  const box=pin.getBoundingClientRect(),r=stage.getBoundingClientRect()
  if(box.left<r.left||box.right>r.right||box.top<r.top+65||box.bottom>r.bottom){
   x+=r.left+r.width/2-box.left-box.width/2;y+=r.top+r.height/2-box.top-box.height/2;layout()
  }
 }
}
function sensorMetrics(subtype){
 return [[0,1],[2],[3,5],[4]][sensors.indexOf(subtype)-1]?.map(i=>readings[i])||[]
}
const flag=(id,label,on)=>'<label class="deviceFlag"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+esc(label)+'</label>'
const numberSelect=(id,title,max,value)=>selectBox(id,title,Array.from({length:max},(_,i)=>[i+1,i+1]),value)
function lampSketch(name){
 const idx=lamps.indexOf(name)
 const bulb='M7 14C7 11 4 11 4 7a6 6 0 0 1 12 0c0 4-3 4-3 7Z'
 const path=idx===0?'M1 8h18v6H1zM4 11h1m4 0h2m4 0h1':idx===7?'M1 9h18v6H1zM5 9V6h10v3':idx===8?'M1 7h18v6H1zM3 7v6m14-6v6M5 13v5m10-5v5':idx>3?(idx===4?'M7 14V5a3 3 0 0 1 6 0v9Z':'M1 4h18L14 14H6Z')+'M7 14v5m6-5v5'+(idx===6?'M6 19h2m4 0h2':''):bulb+'M'+(8-idx)+' 16h'+(4+2*idx)+'m0 2h-'+(4+2*idx)
 return '<svg viewBox="0 0 20 20" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'
}
function choices(id,list,current,render,title){
 return '<div class="choices" id="'+id+'" role="group" aria-label="'+title+'">'+list.map((v,j)=>'<button type="button" data-choice="'+j+'" aria-label="'+esc(title+' '+(j+1))+'" aria-pressed="'+(current===v)+'">'+render(v)+'</button>').join('')+'</div>'
}
function setupChoices(id,list,update){
 const group=$(id)
 group.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  for(const node of group.children)node.setAttribute('aria-pressed',node===b)
  update(list[+b.dataset.choice])
 }
}
function assignSlots(i,slots){
 const frame=s.items[i]
 for(const a of s.items)if(a[5]?.frame===i)releaseSlot(a)
 slots.forEach((id,slot)=>{
  if(id===-1)return
  if(id<0){id=s.items.push(makeDevice(id===-2?64:65,frame[1],frame[2]))-1}
  const a=s.items[id]
  a[5]={label:deviceName(id),...a[5],frame:i,slot,room:frame[5].room}
  a[4]={...frame[4],comment:a[4]?.comment||''}
 })
}
function frameChoices(i){
 return s.items.flatMap((a,j)=>deviceGroup(a)!==5?[]:Array.from({length:a[5]?.sections||1},(_,k)=>[j,k]).filter(([j,k])=>!s.items.some((b,n)=>n!==i&&b[5]?.frame===j&&b[5]?.slot===k)).map(([j,k])=>[j+':'+k,caption(j)+' · секция '+(k+1)]))
}
function syncFrame(i){
 const frame=s.items[i]
 for(const a of s.items)if(a[5]?.frame===i){
  a[4]={...frame[4],comment:a[4]?.comment||''}
  a[5].room=frame[5]?.room
  a[1]=frame[1];a[2]=frame[2]
 }
}
function setupDeviceDivider(){
 const body=$('catalogBody'),bar=$('deviceDivider'),key='smartplan.deviceTypesHeight'
 let preferred=0
 try{preferred=Number(localStorage.getItem(key))||0}catch{}
 function resize(value){
  if(!bar.offsetHeight)return
  const h=body.clientHeight
  const min=Math.min(66,Math.floor(h*.24)),max=Math.max(min,h-bar.offsetHeight-Math.min(175,Math.ceil(h*.58)))
  const height=Math.round(Math.max(min,Math.min(max,value??(preferred||Math.min(316,h*.55)))))
  body.style.setProperty('--typesHeight',height+'px')
  bar.setAttribute('aria-valuemin',min)
  bar.setAttribute('aria-valuemax',max)
  bar.setAttribute('aria-valuenow',height)
  if(value!=null){
   preferred=height
   try{localStorage.setItem(key,String(height))}catch{}
  }
 }
 bar.onpointerdown=e=>{
  if(e.button||!e.isPrimary)return
  e.preventDefault()
  bar.setPointerCapture(e.pointerId)
  bar.classList.add('resizing')
  const start=$('sections').offsetHeight-e.clientY
  bar.onpointermove=m=>resize(start+m.clientY)
 }
 bar.onlostpointercapture=()=>{bar.onpointermove=null;bar.classList.remove('resizing')}
 bar.onkeydown=e=>{
  const h=$('sections').offsetHeight
  const next={ArrowUp:h-16,ArrowDown:h+16,Home:0,End:body.clientHeight}[e.key]
  if(next==null)return
  e.preventDefault();e.stopPropagation();resize(next)
 }
 const observer=new ResizeObserver(()=>resize())
 observer.observe(body);observer.observe(bar)
}
document.addEventListener('DOMContentLoaded',setupDeviceDivider)
