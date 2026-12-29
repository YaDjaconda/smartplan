const palette=['#7851df','#4267cf','#0395bb','#079682','#559032','#df8800','#ec603b','#db4986','#a54bb8','#536077']
const symbols=['plug','toggle-left','lightbulb','scan-eye','cpu','rectangle-horizontal','lamp','thermometer','droplets','person-standing','sun','heater','router','radio','speaker','tv','video','blinds','door-open','house-wifi']
const protocols=['Не указан','Zigbee','Matter','Wi-Fi','Bluetooth','Thread','Z-Wave','KNX','Другой']
const readings=['Температура','Влажность','CO₂','Движение','Присутствие (микроволновый датчик)']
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
  '<hr><h3>Связи</h3>'+row('Физические',wires().length)+row('Логические',logicalLinks().length)+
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
 return [[0,1],[2],[3],[4]][sensors.indexOf(subtype)-1]?.map(i=>readings[i])||[]
}
function deviceData(i){
 const a=s.items[i],k=kind(i),d=a[5]||{}
 const sensor=d.sensor||(k==='motion'?sensors[3]:k==='temp'?sensors[1]:sensors[0])
 return {smart:a[0]<56,protocol:protocols[0],hub:k==='hub',lamp:k==='strip'?lamps[0]:'E27',voltage:'24 В',sensor,metrics:sensorMetrics(sensor),sections:1,channels:[{}],...d,...deviceLook(a)}
}
function eventsFor(i){
 const d=deviceData(i),g=deviceGroup(s.items[i])
 if(g===3&&d.metrics.length)return d.metrics.flatMap(m=>m===readings[3]?['Есть движение','Нет движения']:m===readings[4]?['Есть присутствие','Нет присутствия']:[m+' выше порога',m+' ниже порога'])
 if(g===1)return d.channels.map((c,j)=>'Нажатие · '+(c.label||'Клавиша '+(j+1))).concat(legacyEvents(i))
 if(g===4&&kind(i)==='device')return ['Включено','Выключено']
 return legacyEvents(i)
}
function actionsFor(i){
 const d=deviceData(i),g=deviceGroup(s.items[i])
 if(g===1)return d.channels.flatMap((c,j)=>{
  const name=d.channels.length>1?' · '+(c.label||'Клавиша '+(j+1)):''
  return ['Включить','Выключить',...(c.dim?['Яркость 20%']:[])].map(v=>v+name)
 })
 if(g===2)return ['Включить','Выключить',...(d.dim||s.items[i][0]<56?['Яркость 20%']:[]),...(d.rgb?['Изменить цвет']:[])]
 if([0,4].includes(g)&&!legacyActions(i).length)return ['Включить','Выключить']
 return legacyActions(i)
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
function typeFields(g,d,i){
 let html=''
 if(g===0)html+=flag('usb','USB',d.usb)
 if(g===1)html+=numberSelect('channelCount','Количество клавиш / каналов',6,d.channels.length)+'<div id="channels"></div>'
 if(g===2)html+='<details id=lampMenu><summary></summary>'+choices('lampType',lamps,d.lamp,v=>lampSketch(v)+v,'Тип лампы')+'</details><div id="stripPower">'+options('voltage','Питание',['24 В','12 В'],d.voltage)+'</div>'
 if(g===3)html+=options('sensor','Подтип',sensors,d.sensor)+'<h4>Показатели</h4><div id="metrics"></div>'
 if(g===4)html+=flag('hub','Хаб',d.hub)
 if(g===5)return numberSelect('sectionCount','Количество секций',4,d.sections)+'<div id="sectionsFrame"></div>'
 if(g!==3)html+=flag('smart',['Умная розетка','Умный выключатель','Умная лампа','','Умное устройство'][g],d.smart)
 return html+'<div id="network">'+options('protocol','Протокол связи',protocols,d.protocol)+(g===2?flag('rgb','RGB',d.rgb)+flag('dim','Регулировка яркости',d.dim):'')+'</div>'
}
function setupType(g,d,i){
 if(g===5){
  const slots=Array.from({length:4},(_,slot)=>s.items.findIndex(a=>a[5]?.frame===i&&a[5].slot===slot))
  function frameGraphic(){
   $('frameGraphic').innerHTML=slots.slice(0,num('sectionCount')).map((j,n)=>{
    const symbol=j<0?({'-1':'plus','-2':'plug','-3':'toggle-left'})[j]:deviceLook(s.items[j]).icon
    return '<button title="Секция '+(n+1)+'">'+icon(symbol)+(n+1)+'</button>'
   }).join('')
   Array.from($('frameGraphic').children).forEach((b,n)=>b.onclick=()=>{
    const select=$('slot'+n)
    select.focus()
    select.showPicker?.()
   })
  }
  function frameRows(){
   $('sectionsFrame').innerHTML=Array.from({length:num('sectionCount')},(_,slot)=>selectBox('slot'+slot,'Секция '+(slot+1),[[-1,'Пусто'],[-2,'＋ Новая розетка'],[-3,'＋ Новый выключатель'],...s.items.flatMap((a,j)=>deviceGroup(a)<2&&(!frameFor(a)||a[5].frame===i)?[[j,caption(j)]]:[])],slots[slot])).join('')
   $('sectionsFrame').insertAdjacentHTML('afterbegin','<div id="frameGraphic"></div>')
   frameGraphic()
  }
  $('sectionsFrame').onchange=e=>{slots[+e.target.id.slice(4)]=+e.target.value;frameGraphic()}
  $('sectionCount').onchange=frameRows
  frameRows()
  return
 }
 if(g!==3){
  $('smart').onchange=()=>$('network').hidden=!$('smart').checked
  $('smart').onchange()
 }
 if(g===1){
  $('channels').innerHTML=Array.from({length:6},(_,j)=>'<div>'+word('keyName'+j,'Клавиша '+(j+1),d.channels[j]?.label||'')+flag('keyDim'+j,'Диммер',d.channels[j]?.dim)+'</div>').join('')
  $('channelCount').onchange=()=>[...$('channels').children].forEach((row,j)=>{
   row.hidden=j>=num('channelCount');row.firstChild.hidden=num('channelCount')===1
  })
  $('channelCount').onchange()
 }
 if(g===2){
  const update=v=>{d.lamp=v;$('lampMenu').open=false;$('lampMenu').firstChild.innerHTML=lampSketch(v)+v;$('stripPower').hidden=v!==lamps[0]}
  setupChoices('lampType',lamps,update);update(d.lamp)
 }
 if(g===3){
  function show(metrics){
   $('metrics').innerHTML=readings.map((name,j)=>flag('metric'+j,name,metrics.includes(name))).join('')
  }
  $('sensor').onchange=()=>show(sensorMetrics($('sensor').value))
  show(d.metrics)
 }
}
function readType(g,d){
 if(g===5){
  d.sections=num('sectionCount')
  const slots=Array.from({length:d.sections},(_,j)=>num('slot'+j))
  const assigned=slots.filter(n=>n>=0)
  if(new Set(assigned).size!==assigned.length)throw Error('Выберите разные устройства для секций.')
  return slots
 }
 d.smart=g===3||$('smart').checked
 d.protocol=d.smart?$('protocol').value:protocols[0]
 if(g===0)d.usb=$('usb').checked
 if(g===1)d.channels=Array.from({length:num('channelCount')},(_,j)=>({label:$('keyName'+j).value.trim(),dim:$('keyDim'+j).checked}))
 if(g===2){
  d.voltage=$('voltage').value
  d.rgb=d.smart&&$('rgb').checked;d.dim=d.smart&&$('dim').checked
 }
 if(g===3){d.sensor=$('sensor').value;d.metrics=readings.filter((_,j)=>$('metric'+j).checked)}
 if(g===4)d.hub=$('hub').checked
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
function locationFields(i){
 if(surfaceView&&currentFace()&&deviceFace(s.items[i])&&!frameFor(s.items[i])&&!s.items[i][4].hole)return faceLocation(i)
 const a=s.items[i],m=a[4],o=openingBy(m?.hole),f=frameFor(a)
 const current=f?'Рамка':o?o.kind:wallBy(m?.wid)?'Стена':['Пол','Потолок'].includes(m?.kind)?m.kind:mountInfo(a)[0]==='ceiling'?'Потолок':'Произвольное'
 const mounts=['Произвольное','Пол','Потолок','Стена',...(deviceGroup(a)<2?['Рамка']:[]),'Дверь','Окно']
 const assigned=roomList.findIndex(r=>r.id===a[5]?.room)
 return '<div class=deviceGrid>'+options('mount','Расположение',mounts,current)+selectBox('assigned','Помещение',[[-1,'Авто · '+roomTitle(roomOf(i))],...roomList.map((r,j)=>[j,roomTitle(j)])],assigned)+'</div><div id="mountControls"></div>'
}
function setupLocation(i){
 if($('fromLeft'))return readFaceLocation(i)
 const a=s.items[i],m=a[4]||{},v=vplan(),p=locate(a),area=$('mountControls')
 const ceiling=()=>v.names[roomList[num('assigned')<0?roomOf(i):num('assigned')]?.id]?.height||2700
 const onWall=()=>['Стена','Дверь','Окно'].includes($('mount').value)
 function refreshDistances(){
  if(!$('distances'))return
  placementView($('distances'),onWall()?wallBy(num('surface')):null,ceiling,()=>roomList[num('assigned')<0?roomOf(i):num('assigned')])
 }
 function surface(){
  const wall=$('mount').value==='Стена'
  const o=wall?null:openingBy(num('surface')),w=wallBy(o?.wid||num('surface'))
  const hit=projection(w,p),offset=(o?m.hole===o.id:m.wid===w.id&&!m.hole)?m.offset:o?0:hit.d
  const h=Math.min(m.height||0,ceiling())
  $('positionFields').innerHTML=selectBox('side','Сторона стены',[[1,'Справа'],[-1,'Слева']],m.wid===w.id?m.side:hit.side)+
   lengthField('offset',wall?'От начала стены':'От центра проёма',offset,wall?0:-Math.floor(o.size/2),wall?mm(lengthOf(w)):Math.floor(o.size/2))+
   (wall?'<div id="distances"></div>':'')+'<div class="deviceGrid">'+lengthField('height','От чистового пола',h,0,ceiling())+lengthField('toCeiling','От потолка',ceiling()-h,0,ceiling())+'</div>'
  $('height').oninput=()=>$('toCeiling').value=displayLength(ceiling()-readLength('height'))
  $('toCeiling').oninput=()=>$('height').value=displayLength(ceiling()-readLength('toCeiling'))
  if(wall){
   $('surface').parentElement.parentElement.querySelector('label:nth-child(2)')?.remove()
   $('surface').parentElement.after($('side').parentElement)
   $('positionFields').prepend($('distances'))
   $('positionFields').insertAdjacentHTML('beforeend','<details><summary>Координаты</summary></details>')
   $('positionFields').lastChild.append($('offset').parentElement,$('height').closest('.deviceGrid'))
  }
  refreshDistances()
 }
 function renderMount(){
  const k=$('mount').value
  $('assigned').disabled=k==='Рамка'
  if(k==='Рамка'){
   const rows=frameChoices(i)
   area.innerHTML=rows.length?selectBox('frameSlot','Рамка и секция',rows,a[5]?.frame+':'+a[5]?.slot):'<p>Добавьте рамку со свободной секцией.</p>'
   if(rows.length){
    area.insertAdjacentHTML('beforeend','<div id="frameSlots"></div>')
    const slots=$('frameSlot')
    slots.onchange=()=>{
     const frame=+slots.value.split(':')[0]
     $('frameSlots').innerHTML=Array.from({length:s.items[frame][5].sections},(_,n)=>{
      const key=frame+':'+n,child=s.items.find((b,j)=>j!==i&&b[5]?.frame===frame&&b[5].slot===n)
      return '<button data-slot="'+key+'" aria-pressed="'+(slots.value===key)+'" '+(child?'disabled':'')+'>'+icon(child?deviceLook(child).icon:slots.value===key?deviceLook(a).icon:'plus')+ (n+1)+'</button>'
     }).join('')
     for(const b of $('frameSlots').children)b.onclick=()=>{slots.value=b.dataset.slot;slots.onchange()}
    }
    slots.onchange()
   }
  }else if(onWall()){
   const list=k==='Стена'?v.walls:v.holes.filter(h=>h.kind===k)
   const rows=list.map(obj=>[obj.id,objectName(obj)+' · №'+obj.id])
   const current=k==='Стена'?m.wid||nearest(p)?.w.id:m.hole
   area.innerHTML=rows.length?'<div class="deviceGrid">'+selectBox('surface',k,rows,current)+'</div><div id="positionFields"></div>':'<p>Сначала добавьте объект в «Планировке».</p>'
   if(rows.length){if(k!=='Стена')area.firstChild.className='';$('surface').onchange=surface;surface()}
  }else{
   area.innerHTML='<div class="deviceGrid">'+lengthField('deviceX','X',p[0],-99999999,99999999)+lengthField('deviceY','Y',p[1],-99999999,99999999)+'</div>'+
    (k==='Произвольное'?lengthField('height','От пола',m.height||0,0):'<h4>До ближайших стен</h4><div id="distances"></div>')
   if(k!=='Произвольное'){
    area.insertAdjacentHTML('beforeend','<details><summary>Координаты</summary></details>')
    area.lastChild.append(area.firstChild)
    area.querySelector('h4').remove()
   }
   refreshDistances()
  }
 }
 $('assigned').onchange=()=>{if($('toCeiling')){for(const id of ['height','toCeiling'])$(id).max=displayLength(ceiling());$('height').oninput()}refreshDistances()}
 $('mount').onchange=renderMount
 area.oninput=refreshDistances
 renderMount()
 return d=>{
  const k=$('mount').value
  const mount={kind:k==='Произвольное'?'Свободно':k,orientation:0,height:0,side:1,offset:0,...m,comment:$('comment').value.trim(),wid:0,hole:0}
  delete mount.faceKey;delete mount.left
  d.room=roomList[num('assigned')]?.id
  delete d.frame;delete d.slot
  let point=p
  if(k==='Рамка'){
   if(!$('frameSlot'))throw Error('Нет свободных секций.')
   const [frame,slot]=$('frameSlot').value.split(':').map(Number)
   Object.assign(d,{frame,slot,room:s.items[frame][5]?.room})
   return {mount:{...s.items[frame][4],comment:mount.comment},point:locate(s.items[frame])}
  }
  if(onWall()){
   if(!$('surface'))throw Error('Выберите доступный объект для привязки.')
   const o=k==='Стена'?null:openingBy(num('surface'))
   Object.assign(mount,{kind:o?'Проём':'Стена',hole:o?.id||0,wid:o?.wid||num('surface'),offset:readLength('offset'),side:num('side'),height:readLength('height')})
   const face=!o&&deviceFace([0,0,0,false,mount])
   if(face&&(!d.room||d.room===roomSurfaces[face.room].id)){
    mount.faceKey=face.key;mount.left=mm(faceX(face,mount.offset))
    d.room=roomSurfaces[face.room].id
   }
  }else{
   mount.kind=k==='Произвольное'?'Свободно':k
   mount.height=k==='Пол'?0:k==='Потолок'?ceiling():readLength('height')
   point=['deviceX','deviceY'].map((id,j)=>readLength(id)===mm(p[j])?p[j]:readLength(id))
   if(!inside(point))throw Error('Проверьте координаты.')
  }
  return {mount,point}
 }
}
function linkFields(i){
 const targets=s.items.flatMap((a,j)=>j===i?[]:[j])
 const kind=j=>wires().some(p=>p.includes(i)&&p.includes(j))?1:logicalLinks().some(p=>p.includes(i)&&p.includes(j))?2:0
 return '<div class="row"><h3>Связи</h3><div class="space"></div><button id="addLink">＋ Добавить</button></div>'+
  '<div id="pickLink" hidden><input type="search" placeholder="Найти или выбрать на плане" aria-label="Поиск устройства"><div></div></div>'+
  '<div id="deviceLinks">'+targets.map(j=>'<div '+(kind(j)?'':'hidden')+'>'+selectBox('link'+j,caption(j),[[0,'Нет'],[1,'Физическая'],[2,'Логическая']],kind(j))+'<button aria-label="Удалить связь">×</button></div>').join('')+'</div>'
}
function setupLinks(i){
 const picker=$('pickLink'),input=picker.firstChild
 function list(){
  picker.lastChild.replaceChildren()
  s.items.forEach((a,j)=>{
   if(i===j||num('link'+j)||!caption(j).toLowerCase().includes(input.value.trim().toLowerCase()))return
   const b=document.createElement('button')
   b.textContent=caption(j)
   b.className='wide'
   b.onclick=()=>picker.choose(j)
   picker.lastChild.append(b)
  })
  if(!picker.lastChild.children.length)picker.lastChild.textContent='Нет доступных устройств'
 }
 picker.choose=j=>{
  if(i===j)return
  const select=$('link'+j)
  if(!num(select.id))select.value='1'
  select.parentElement.parentElement.hidden=false
  picker.hidden=true
  select.focus()
 }
 $('addLink').onclick=()=>{picker.hidden=!picker.hidden;input.value='';list();input.focus()}
 input.oninput=list
 for(const row of $('deviceLinks').children){
  const select=row.querySelector('select')
  select.onchange=()=>{row.hidden=!num(select.id);list()}
  row.lastChild.onclick=()=>{select.value='0';select.onchange()}
 }
}
function saveLinks(i){
 s.wires=wires().filter(pair=>!pair.includes(i))
 s.logical=logicalLinks().filter(pair=>!pair.includes(i))
 s.items.forEach((_,j)=>{
  if(i===j||!$('link'+j))return
  const k=num('link'+j)
  if(k)(k===1?s.wires:s.logical).push([i,j])
 })
}
function inspectDevice(i,center=false){
 if(page!==1)return
 mode(false)
 const a=s.items[i],g=deviceGroup(a),d=deviceData(i)
 const related=rules().filter(r=>participants(r).includes(i))
 const body='<div id="deviceForm"><div class="row"><button id="appearance" aria-label="Цвет и иконка" title="Цвет и иконка"><i id="iconPreview">'+icon(d.icon)+'</i>⌄</button><input aria-label="Название" id="nickname" maxlength="70" value="'+esc(deviceName(i))+'"></div>'+
  '<div hidden id="appearanceMenu">'+choices('colors',palette,d.color,c=>'<span style="background:'+c+'"></span>','Цвет')+choices('symbols',symbols,d.icon,icon,'Иконка')+'</div>'+
  '<div class="deviceTabs">'+['Основное','Размещение','Связи'].map((v,j)=>'<button data-pane="'+j+'">'+v+'</button>').join('')+'</div>'+
  '<div class="devicePane">'+typeFields(g,d,i)+flag('owned','Уже есть',a[3])+
  '<details '+(a[4]?.comment?'open':'')+'><summary>Комментарий</summary><textarea aria-label="Комментарий" id="comment" maxlength="500" rows="2">'+esc(a[4]?.comment)+'</textarea></details></div>'+
  '<div class="devicePane" hidden>'+locationFields(i)+'</div>'+
  '<div class="devicePane" hidden>'+linkFields(i)+'<hr><h3>Автоматизации</h3>'+related.map(r=>'<button class="wide" data-scenario="'+rules().indexOf(r)+'">'+esc(r.name)+' ›</button>').join('')+
  (related.length?'':'<small>Нет автоматизаций</small>')+'</div><p id="errorText" role="alert"></p></div>'
 popup(types[a[0]][0],body,'Сохранить',()=>{
  const bad=$('deviceForm').querySelector('input:invalid')
  if(bad)showPane(bad.closest(".devicePane"))
  if(!valid())return false
  try{
   d.label=$('nickname').value.trim()||types[a[0]][0]
   const slots=readType(g,d)
   const {mount,point}=readLocation(d),owned=$('owned').checked
   commit(()=>{
    saveLinks(i)
    a[1]=point[0]*100/vplan().width;a[2]=point[1]*100/vplan().height
    a[3]=owned;a[4]=mount;a[5]=d
    if(slots){assignSlots(i,slots);syncFrame(i)}
   })
  }catch(error){$('errorText').textContent=error.message;return false}
 },true)
 addRoomsBackButton()
 $('iconPreview').style.color=d.color
 $('cancel').title='К устройствам';$('cancel').setAttribute('aria-label','К устройствам')
 $('ok').parentElement.insertAdjacentHTML('afterbegin','<button id="removeObject">Удалить</button>')
 $('removeObject').onclick=()=>{commit(()=>removeDevice(i));$('modal').close()}
 setupType(g,d,i)
 const readLocation=setupLocation(i)
 const panes=[...$('deviceForm').querySelectorAll('.devicePane')]
 const tabs=[...$('deviceForm').querySelectorAll('[data-pane]')]
 function showPane(current){
  $('appearanceMenu').hidden=true
  panes.forEach((pane,j)=>{pane.hidden=pane!==current;tabs[j].setAttribute('aria-pressed',String(!pane.hidden))})
  if(current===panes[1])$('mountControls')?.oninput()
 }
 tabs.forEach((b,j)=>b.onclick=()=>showPane(panes[j]))
 showPane(panes[0])
 setupLinks(i)
 for(const b of $('deviceForm').querySelectorAll('[data-scenario]'))b.onclick=()=>{
  $('ok').click()
  if(!$('modal').open){ruleIndex=+b.dataset.scenario;go(2)}
 }
 $('appearance').onclick=()=>$('appearanceMenu').hidden=!$('appearanceMenu').hidden
 $('deviceForm').addEventListener('click',e=>{if(!e.target.closest('#appearanceMenu,#appearance'))$('appearanceMenu').hidden=true})
 if($('smart')){
  const ending=['ая','ый','ая','','ое'][g]
  const smart=$('smart'),label=smart.parentElement
  label.hidden=true
  label.insertAdjacentHTML('beforebegin','<div id="smartMode"><button>Обычн'+ending+'</button><button>Умн'+ending+'</button></div>')
  function updateSmart(value){
   smart.checked=value;smart.onchange()
   Array.from($('smartMode').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(!!j===value)))
  }
  Array.from($('smartMode').children).forEach((b,j)=>b.onclick=()=>updateSmart(!!j))
  updateSmart(smart.checked)
 }
 highlightDevice(i,center)
 const preview=()=>{
  const pin=$('pins').children[i]
  pin.style.setProperty('--c',d.color)
  if(page===1||!dimensions)pin.innerHTML=icon(d.icon)
  $('iconPreview').style.color=d.color
  $('iconPreview').innerHTML=icon(d.icon)
 }
 setupChoices('colors',palette,v=>{d.color=v;preview()})
 setupChoices('symbols',symbols,v=>{d.icon=v;preview();$('appearanceMenu').hidden=true})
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
