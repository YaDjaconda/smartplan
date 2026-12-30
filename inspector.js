const groupBox=body=>body?'<div class="settingGroup">'+body+'</div>':''
const settingButton=(id,label,value='')=>'<button class="settingRow" id="'+id+'"><span>'+esc(label)+'</span><b>'+esc(value)+'</b>›</button>'
function segments(id,values,selected){
 return '<div class="segments" id="'+id+'">'+values.map((v,j)=>'<button data-seg="'+j+'" aria-pressed="'+(j===selected)+'">'+esc(v)+'</button>').join('')+'</div>'
}
function smartLabels(g){
 const suffix=g===0||g===2?'ая':g===1?'ый':'ое'
 return ['Обычн'+suffix,'Умн'+suffix]
}
function locationName(i){
 const a=s.items[i],f=deviceFace(a)
 return frameFor(a)?deviceName(a[5].frame):openingBy(a[4]?.hole)?objectName(openingBy(a[4].hole)):f?objectName(f.w):mountInfo(a)[1]
}
function inspectDevice(i,center=false,pane=0,sub='',scroll=0){
 if(page!==1||!s.items[i])return
 mode(false)
 const a=s.items[i],g=deviceGroup(a),d=deviceData(i),smart=isSmart(i,d)
 const explicit=[...wires(),...logicalLinks()].filter(p=>p.includes(i))
 const related=rules().filter(r=>participants(r).includes(i))
 const count=uniqueLinks([...explicit,...implicitLinks().filter(p=>p.includes(i))]).length
 const tabs=['Свойства','Размещение',...(g===5?[]:['Связи'+(count?' · '+count:'')])]
 const body='<div id="deviceForm"><div class="identity"><button id="appearance" aria-label="Цвет и иконка" style="--c:'+d.color+'"><i id="iconPreview">'+icon(d.icon)+'</i></button><div><input id="nickname" aria-label="Название" maxlength="70" value="'+esc(d.label)+'"><small>'+esc(roomTitle(roomOf(i))+' · '+locationName(i))+'</small></div><button id="rename" aria-label="Изменить название">'+icon('pencil')+'</button></div>'+
  '<div class="deviceTabs">'+tabs.map((v,j)=>'<button data-pane="'+j+'" aria-pressed="'+(pane===j)+'">'+v+'</button>').join('')+'</div>'+
  '<div class="devicePane"></div><p id="errorText" role="alert"></p></div>'
 const title=esc(types[a[0]][0])
 popup('<span class="deviceTitle" title="'+title+'">'+title+'</span>',body,null,null,true)
 addRoomsBackButton()
 const modal=$('modal'),root=$('deviceForm'),box=root.querySelector('.devicePane')
 root.dataset.deviceId=i
 modal.lastElementChild.remove()
 $('cancel').title='К устройствам';$('cancel').setAttribute('aria-label','К устройствам')
 modal.querySelector('h2').insertAdjacentHTML('beforeend','<button id="deviceMore" aria-label="Действия">•••</button>')
 const error=message=>$('errorText').textContent=message
 function refresh(next=sub){inspectDevice(i,false,pane,next,box.scrollTop)}
 function update(action,next=sub){
  const pos=box.scrollTop
  commit(action)
  if(surfaceView&&!surfaceDevices().includes(i))openSurface()
  inspectDevice(i,false,pane,next,pos)
 }
 function prop(patch,next=sub){
  const value={...d,...patch}
  const msg=configConflict(i,value)
  if(msg){refresh();$('errorText').textContent=msg;return}
  update(()=>{a[5]=value},next)
 }
 function on(id,fn){if($(id))$(id).onclick=fn}
 function change(id,fn){if($(id))$(id).onchange=e=>fn(e.target.value)}
 function bindText(id,apply){
  const input=$(id)
  let editing=false
  input.onfocus=()=>editing=false
  input.oninput=()=>{
   if(!editing){remember();editing=true}
   apply(input.value)
   $('undo').disabled=false;$('redo').disabled=true
   if(active)scheduleSave();else saveDraft()
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&input.tagName==='INPUT')input.blur()}
 }
 bindText('nickname',value=>{
  d.label=value.trim()||types[a[0]][0];a[5]={...d}
  deviceList();highlightDevice(i,false)
  $('pins').children[i].dataset.hint=d.label+' · '+mountInfo(a)[1]
 })
 $('nickname').onblur=()=>$('nickname').value=d.label
 on('rename',()=>{$('nickname').focus();$('nickname').select()})
 function pop(html){
  const old=$('quickMenu')
  if(old){old.remove();return}
  root.insertAdjacentHTML('beforeend','<div id="quickMenu">'+html+'</div>')
 }
 root.addEventListener('click',e=>{if(!e.target.closest('#quickMenu,#appearance,#lampMenu'))$('quickMenu')?.remove()},true)
 on('deviceMore',()=>{
  pop('<button id="removeObject">'+icon('trash-2')+'Удалить устройство</button>')
  on('removeObject',()=>{commit(()=>removeDevice(i));modal.close()})
 })
 on('appearance',()=>{
  pop('<h4>Цвет</h4>'+choices('colors',palette,d.color,c=>'<span style="background:'+c+'"></span>','Цвет')+'<h4>Иконка</h4>'+choices('symbols',symbols,d.icon,icon,'Иконка'))
  if(!$('colors'))return
  setupChoices('colors',palette,v=>{prop({color:v});$('appearance').click()})
  setupChoices('symbols',symbols,v=>prop({icon:v}))
 })
 for(const b of root.querySelectorAll('[data-pane]'))b.onclick=()=>inspectDevice(i,false,+b.dataset.pane)
 function segment(id,fn){
  if($(id))for(const b of $(id).children)b.onclick=()=>fn(+b.dataset.seg)
 }
 function properties(){
  const wireless=g===1&&d.subtype===switchKinds[2]
  let html=g===1?groupBox(options('subtype','Тип',switchKinds,d.subtype)):''
  if(g!==3&&g!==5&&!wireless){
   html+=segments('smartMode',smartLabels(g===1&&d.subtype!==switchKinds[0]?4:g),+smart)
  }
  if(g===0)html+=groupBox(flag('usb','USB',d.usb))
  if(g===2)html+=groupBox('<button id="lampMenu" class="settingRow"><span>Тип лампы</span>'+lampSketch(d.lamp)+'<b>'+esc(d.lamp)+'</b>›</button>')
  if(g===3)html+=groupBox(options('sensor','Тип датчика',sensors,d.sensor))
  if(smart)html+='<h3>Умный дом</h3>'+groupBox(options('protocol','Протокол',protocols,d.protocol)+(g===2?flag('dim','Регулировка яркости',d.dim)+flag('rgb','Цветное освещение',d.rgb):'')+(g===4?flag('hub','Выполняет роль хаба',d.hub):''))
  if(g===2&&d.lamp===lamps[0])html+=groupBox(options('voltage','Питание',['24 В','12 В'],d.voltage))
  if(g===1){
   html+='<h3>'+(d.subtype===switchKinds[1]?'Каналы':'Клавиши')+'</h3>'+segments('channelCount',[1,2,3,4,5,6],d.channels.length-1)
   const j=Number(sub.slice(3))
   if(sub.startsWith('key')&&d.channels[j]){
    const c=d.channels[j]
    html+=backButton('allKeys',channelWord(d)+' '+(j+1),'К списку')+groupBox(word('channelTitle','Название',c.label||'')+(!wireless?flag('channelDim','Диммер',c.dim):''))
   }else html+=groupBox(d.channels.map((c,j)=>settingButton('key'+j,channelName(d,j),c.dim&&!wireless?'Диммер':'')).join(''))
  }
  if(g===3||g===4&&smart){
   const list=g===3?readings:abilities,field=g===3?'metrics':'abilities'
   html+='<h3>'+(g===3?'Показатели':'Возможности')+'</h3>'+groupBox(list.map((v,j)=>d[field].includes(v)||sub==='more'?flag('feature'+j,v,d[field].includes(v)):'').join(''))
   if(d[field].length<list.length||sub==='more')html+='<button id="moreFeatures">'+(sub==='more'?'Готово':g===3?'＋ Добавить показатель':'＋ Добавить возможность')+'</button>'
  }
  if(g===5){
   const slots=Array.from({length:d.sections},(_,j)=>s.items.findIndex(b=>b[5]?.frame===i&&b[5].slot===j))
   html+='<h3>Ориентация</h3>'+segments('direction',['Горизонтальная','Вертикальная'],d.vertical?1:0)+'<h3>Количество секций</h3>'+segments('sectionCount',[1,2,3,4],slots.length-1)+
    '<div id="frameGraphic" class="'+(d.vertical?'verticalFrame':'')+'">'+slots.map((n,j)=>'<button data-slot="'+j+'">'+icon(n<0?'plus':deviceLook(s.items[n]).icon)+'</button>').join('')+'</div>'+
    groupBox(slots.map((n,j)=>selectBox('slot'+j,'Секция '+(j+1),[[-1,'Свободна'],[-2,'＋ Новая розетка'],[-3,'＋ Новый выключатель'],...s.items.flatMap((b,k)=>deviceGroup(b)<2&&(!frameFor(b)||n===k)?[[k,deviceName(k)]]:[])],n)).join(''))
   box.innerHTML=html
   function fits(patch){
    const face=deviceFace(a),m=a[4]
    if(!face&&m?.kind==='Потолок'){
     const room=roomSurfaces[roomOf(i)],p=locate(a),half=frameHalf(a,{...d,...patch})
     if(room&&roomLimits(room.rings,p).some((edge,k)=>Math.abs(edge-p[k>>1])<half[k>>1])){
      error('Рамка выходит за границу потолка.')
      return false
     }
    }
    if(!face||m.hole||frameFits(face,faceX(face,m.offset),m.height,frameHalf(a,{...d,...patch})))return true
    error('Рамка не помещается. Сдвиньте её от края стены или проёма.')
    return false
   }
   segment('direction',n=>fits({vertical:!!n})&&prop({vertical:!!n}))
   segment('sectionCount',n=>fits({sections:n+1})&&update(()=>{a[5]={...d,sections:n+1};assignSlots(i,slots.slice(0,n+1));syncFrame(i)}))
   slots.forEach((v,j)=>change('slot'+j,value=>update(()=>{slots[j]=+value;assignSlots(i,slots);syncFrame(i)})))
   for(const b of $('frameGraphic').children)b.onclick=()=>{const el=$('slot'+b.dataset.slot);el.focus();el.showPicker?.()}
  }else box.innerHTML=html
  box.insertAdjacentHTML('beforeend','<button id="addComment" '+(a[4]?.comment?'hidden':'')+'>＋ Добавить комментарий</button><textarea id="comment" maxlength="500" rows="2" placeholder="Комментарий" '+(a[4]?.comment?'':'hidden')+'>'+esc(a[4]?.comment)+'</textarea>')
  on('addComment',()=>{$('addComment').hidden=true;$('comment').hidden=false;$('comment').focus()})
  bindText('comment',value=>{a[4]??=attachment(a[0],pinPoint(a));a[4].comment=value})
  segment('smartMode',n=>prop({smart:!!n,protocol:n?d.protocol:protocols[0]}))
  for(const key of ['usb','hub','dim','rgb'])change(key,()=>prop({[key]:$(key).checked}))
  for(const key of ['protocol','voltage'])change(key,v=>prop({[key]:v}))
  change('subtype',v=>prop({subtype:v,smart:v===switchKinds[2]||d.smart},''))
  change('sensor',v=>prop({sensor:v,metrics:sensorMetrics(v)},''))
  on('lampMenu',()=>{
   pop(choices('lampType',lamps,d.lamp,v=>lampSketch(v)+v,'Тип лампы'))
   if($('lampType'))setupChoices('lampType',lamps,v=>prop({lamp:v}))
  })
  on('moreFeatures',()=>refresh(sub==='more'?'':'more'))
  const field=g===3?'metrics':'abilities'
  ;(g===3?readings:abilities).forEach((v,j)=>change('feature'+j,()=>prop({[field]:$('feature'+j).checked?[...d[field],v]:d[field].filter(t=>t!==v)})))
  segment('channelCount',n=>prop({channels:Array.from({length:n+1},(_,j)=>d.channels[j]||{})},''))
  d.channels.forEach((c,j)=>on('key'+j,()=>refresh('key'+j)))
  on('allKeys',()=>refresh(''))
  function changeKey(patch){
   const j=+sub.slice(3)
   prop({channels:d.channels.map((c,k)=>k===j?{...c,...patch}:c)})
  }
  if($('channelTitle'))bindText('channelTitle',v=>{
   const channel=d.channels[+sub.slice(3)]
   const events=eventsFor(i,d),actions=actionsFor(i,d)
   channel.label=v.trim()
   a[5]=d
   // A label change preserves the channel and command order.
   for(const r of rules()){
    if(r.source===i&&events.includes(r.event))r.event=eventsFor(i,d)[events.indexOf(r.event)]
    for(const a of r.actions)if(a.target===i&&actions.includes(a.action))a.action=actionsFor(i,d)[actions.indexOf(a.action)]
   }
  })
  change('channelDim',()=>changeKey({dim:$('channelDim').checked}))
 }
 if(pane===0)properties()
 if(pane===1)mountPanel(i,box,update,error)
 if(pane===2)connectionPanel(i,box,update,refresh,sub,error)
 highlightDevice(i,center)
 box.scrollTop=scroll
}
function mountPanel(i,box,update,error){
 const a=s.items[i],m=a[4]||{},d=deviceData(i),g=deviceGroup(a),f=deviceFace(a)
 const parent=frameFor(a),o=openingBy(m.hole)
 const [rx,ry]=frameHalf(a)
 const type=parent?'Рамка':o?.kind||(m.wid?'Стена':(a[4]?.kind==='Потолок'||mountInfo(a)[0]==='ceiling')?'Потолок':'Произвольное')
 const room=roomSurfaces[roomOf(i)],v=vplan()
 const types=['Произвольное','Потолок','Стена',...(g<2?['Рамка']:[]),'Дверь','Окно']
 const rooms=roomSurfaces.map(r=>[r.index,roomTitle(r.index)])
 const p=locate(a)
 let html='<h3>Место установки</h3>'+groupBox((parent?'':selectBox('assigned','Помещение',[[-1,'По плану'],...rooms],room?.index??-1))+options('mount','Поверхность',types,type))
 function place(mount,r=room,pt=p){
  update(()=>{
   a[4]={orientation:0,side:1,offset:0,height:0,wid:0,hole:0,comment:m.comment||'',...mount}
   delete d.frame;delete d.slot;d.room=r?.id;a[5]=d
   a[1]=100*pt[0]/v.width;a[2]=100*pt[1]/v.height
   if(g===5)syncFrame(i)
  })
 }
 function attach(key){
  const [frame,slot]=key.split(':').map(Number)
  update(()=>{a[5]={...d,frame,slot};syncFrame(frame)})
 }
 function wallMount(face,hole,left,height){
  const r=roomSurfaces[face.room],h=height??Math.min(r.ceiling,m.height||900)
  if(left==null){
   const spans=faceOpenings(face).filter(o=>h>=o.sill&&h<o.sill+o.h).sort((a,b)=>a.x-b.x)
   let from=0,best=0
   for(const o of [...spans,{x:face.width,size:0}]){
    const gap=o.x-o.size/2-from
    if(gap>best){best=gap;left=mm(from+gap/2)}
    from=o.x+o.size/2
   }
  }
  if(rx&&!hole&&!frameFits(face,left,h,[rx,ry]))return error('Рамка выходит за край стены или попадает в проём.')
  if(!hole&&(left==null||faceOpenings(face).some(o=>Math.abs(left-o.x)<o.size/2&&h>=o.sill&&h<o.sill+o.h)))return error('Точка попадает в проём.')
  const offset=hole?0:mm(faceD(face,left))
  place({kind:hole?'Проём':'Стена',wid:face.w.id,side:face.side,hole:hole?.id||0,height:hole?hole.sill+mm(hole.h/2):h,offset,...(hole?{}:{left,faceKey:face.key})},r,at(face.w,hole?.d??offset,face.side*face.w.t/2))
 }
 function surfaces(r,k){
  return (r?[r]:roomSurfaces).flatMap(room=>room.faces.flatMap(face=>k==='Стена'?[{face}]:faceOpenings(face).filter(o=>o.kind===k).map(hole=>({face,hole}))))
 }
 function setType(k,r=room){
  if(k==='Рамка'){
   const choice=frameChoices(i)[0]
   if(choice)return attach(choice[0])
   $('mount').value=type;return error('Сначала добавьте рамку со свободной секцией.')
  }
  if(k==='Произвольное'||k==='Потолок'){
   let pt=p
   if(r&&!roomContains(r.rings,p)){
    pt=roomList[r.index].center
    if(!roomContains(r.rings,pt)){
     const face=r.faces[0]
     if(face)pt=at(face,face.width/2,50)
    }
   }
   return place({kind:k==='Потолок'?k:'Свободно',height:k==='Потолок'?r?.ceiling||defaultCeiling:m.height||0},r,pt)
  }
  const choices=surfaces(r,k).sort((a,b)=>projection(a.face,p).gap-projection(b.face,p).gap)
  if(choices.length)return wallMount(choices[0].face,choices[0].hole)
  $('mount').value=type;$('assigned')&&($('assigned').value=room?.index??-1)
  error('В помещении нет подходящей поверхности.')
 }
 let choices=[]
 if(parent){
  html+=groupBox(selectBox('frameSlot','Рамка и секция',frameChoices(i),d.frame+':'+d.slot))
 }else if(m.wid){
  choices=surfaces(room,type)
  const rows=choices.map(({face,hole},j)=>[j,hole?objectName(hole):objectName(face.w)+' · '+lengthText(face.width)])
  const current=choices.findIndex(t=>t.face===f&&t.hole?.id===o?.id)
  html+=groupBox(selectBox('surface',type,[...(current<0?[[-1,'Выберите поверхность']]:[]),...rows],current))
 }
 if(!parent&&(f||type==='Потолок'&&room)){
  const [x,y,w,h]=f?[0,0,f.width,roomSurfaces[f.room].ceiling]:[room.x,room.y,room.width,room.height]
  const pt=f?[faceX(f,m.offset+(o?.d||0)),h-m.height]:p
  const pad=Math.max(w,h)/14
  const shape=f?'<rect width="'+w+'" height="'+h+'"/>'+faceOpenings(f).map(o=>'<rect x="'+(o.x-o.size/2)+'" y="'+(h-o.h-o.sill)+'" width="'+o.size+'" height="'+o.h+'" fill="#dbeeff"/>').join(''):'<path fill-rule="evenodd" d="'+ringPath(room)+'"/>'
  const marker=rx?'<rect x="'+(pt[0]-rx)+'" y="'+(pt[1]-ry)+'" width="'+2*rx+'" height="'+2*ry+'" fill="'+d.color+'"/>':'<circle cx="'+pt[0]+'" cy="'+pt[1]+'" r="'+pad*.43+'" fill="'+d.color+'"/>'
  html+='<button id="openElevation"><svg viewBox="'+[x-pad,y-pad,w+pad*2,h+pad*2].join(' ')+'"><g fill="white" stroke="#64758a" stroke-width="'+pad/8+'">'+shape+'</g>'+marker+'</svg>'+(surfaceView?'<span class="backNav">'+backLabel('К плану квартиры')+'</span>':'Открыть развёртку ↗')+'</button>'
 }
 if(!parent&&f&&!o)html+='<h3>Положение</h3>'+groupBox(lengthField('fromLeft','От левого края',faceX(f,m.offset)-rx,0,mm(f.width)-2*rx)+lengthField('fromFloor','От пола',m.height-ry,0,roomSurfaces[f.room].ceiling-2*ry))
 else if(!parent&&type!=='Потолок')html+=groupBox((o?lengthField('holeOffset','От центра',m.offset,-o.size/2,o.size/2):'')+lengthField('fromFloor','От пола',m.height||0,0,room?.ceiling||defaultCeiling))
 box.innerHTML=html
 $('mount').onchange=e=>setType(e.target.value)
 if($('assigned'))$('assigned').onchange=()=>num('assigned')<0?update(()=>{delete d.room;a[5]=d}):setType(type,roomSurfaces[num('assigned')])
 if($('frameSlot'))$('frameSlot').onchange=e=>attach(e.target.value)
 if($('surface'))$('surface').onchange=()=>{const t=choices[num('surface')];if(t)wallMount(t.face,t.hole)}
 if($('openElevation'))$('openElevation').onclick=()=>{openSurface(surfaceView?null:room,f);inspectDevice(i,false,1)}
 for(const field of box.querySelectorAll('input'))field.onchange=()=>{
  if(!field.reportValidity())return
  const h=readLength('fromFloor')
  if(f&&!o)return wallMount(f,null,readLength('fromLeft')+rx,h+ry)
  place({...m,kind:m.kind||'Свободно',height:h,offset:o?readLength('holeOffset'):0})
 }
}
function connectionPanel(i,box,update,refresh,sub,error){
 const g=deviceGroup(s.items[i]),smart=isSmart(i),related=rules().filter(r=>participants(r).includes(i))
 const pairs=[...wires(),...logicalLinks()].filter(p=>p.includes(i))
 const targets=s.items.flatMap((a,j)=>allowedLinks(i,j).length?[j]:[])
 function partner(p){return p.find(n=>n!==i)}
 function ports(k,j){
  if(deviceGroup(s.items[k])!==1)return ''
  const d=deviceData(k)
  return selectBox('port'+k,deviceName(k),d.channels.map((_,n)=>[n,channelName(d,n)]),d.ports?.[j]||0)
 }
 function save(j,type){
  const members=[i,j].filter(n=>deviceGroup(s.items[n])===1)
  const selections=members.map(n=>$('port'+n)?num('port'+n):0)
  update(()=>{
   const keep=p=>!p.includes(i)||!p.includes(j)
   s.wires=wires().filter(keep);s.logical=logicalLinks().filter(keep)
   if(type)(type===1?s.wires:s.logical).push([i,j])
   members.forEach((n,k)=>{
    const d=deviceData(n),other=n===i?j:i
    d.ports={...d.ports}
    if(type)d.ports[other]=selections[k];else delete d.ports[other]
    s.items[n][5]=d
   })
  },'')
 }
 let html='<h3>'+(g===2&&!smart?'Управляется через':'Подключения')+'</h3>'
 for(const pair of pairs){
  const j=partner(pair)
  if(j==null)continue
  const physical=wires().includes(pair)
  const details=[i,j].flatMap(k=>deviceGroup(s.items[k])===1?[channelName(deviceData(k),deviceData(k).ports?.[k===i?j:i]||0)]:[])
  html+='<div class="connected"><button data-peer="'+j+'">'+deviceBadge(j)+'<span>'+esc(deviceName(j))+'<small>'+[physical?'Физическая':'Логическая',...details.map(esc)].join(' · ')+'</small></span></button><button data-unlink="'+j+'" title="Удалить связь">×</button></div>'
 }
 const implicit=uniqueLinks(implicitLinks()).filter(p=>p.includes(i)&&!pairs.some(q=>pairKey(p)===pairKey(q)))
 if(smart)for(const p of implicit){
  const j=partner(p)
  if(j!=null)html+='<div class="connected"><button data-peer="'+j+'">'+deviceBadge(j)+'<span>'+esc(deviceName(j))+'<small>Через сценарий</small></span></button></div>'
 }
 html+='<button id="addLink">＋ Добавить подключение</button><div id="pickLink" hidden><input type="search" placeholder="Поиск или выбор на плане"><div></div></div><div id="linkConfig"></div>'
 if(smart){
  html+='<h3>Автоматизации</h3>'+groupBox(related.map(r=>settingButton('scenario'+rules().indexOf(r),r.name,'')).join(''))
  if(eventsFor(i).length||actionsFor(i).length)html+='<button id="newScenario">＋ Создать автоматизацию</button>'
 }
 box.innerHTML=html
 const picker=$('pickLink')
 picker.choose=j=>{
  if(!targets.includes(j))return error('Для этих устройств нет подходящего подключения.')
  picker.hidden=true
  const allowed=allowedLinks(i,j),linked=pairs.find(p=>p.includes(j))
  const inferred=allowed.length===1?allowed[0]:wires().includes(linked)?1:linked?2:deviceGroup(s.items[j])===3||g===3?2:1
  $('linkConfig').innerHTML='<h3>'+esc(deviceName(j))+'</h3>'+groupBox((allowed.length===1?'<p>'+(inferred===1?'Физическая связь':'Логическая связь')+'</p>':selectBox('linkKind','Связь',[[1,'Физическая'],[2,'Логическая']],inferred))+ports(i,j)+ports(j,i))+'<button id="linkApply" class="primary">'+(linked?'Обновить':'Подключить')+'</button>'
  $('linkApply').onclick=()=>save(j,$('linkKind')?num('linkKind'):inferred)
  $('linkApply').scrollIntoView({block:'nearest'})
 }
 function search(){
  const q=picker.firstChild.value.toLowerCase()
  picker.lastChild.replaceChildren()
  for(const j of targets){
   const text=caption(j)+' · '+roomTitle(roomOf(j))
   if(!text.toLowerCase().includes(q))continue
   const b=document.createElement('button')
   b.textContent=text;b.onclick=()=>picker.choose(j)
   picker.lastChild.append(b)
  }
  if(!picker.lastChild.children.length)picker.lastChild.textContent='Нет подходящих устройств'
 }
 $('addLink').onclick=()=>{picker.hidden=!picker.hidden;$('linkConfig').replaceChildren();search();picker.firstChild.focus()}
 picker.firstChild.oninput=search
 for(const b of box.querySelectorAll('[data-peer]'))b.onclick=()=>picker.choose(+b.dataset.peer)
 for(const b of box.querySelectorAll('[data-unlink]'))b.onclick=()=>save(+b.dataset.unlink,0)
 for(const r of related){
  const j=rules().indexOf(r)
  if($('scenario'+j))$('scenario'+j).onclick=()=>{ruleIndex=j;go(2)}
 }
 if($('newScenario'))$('newScenario').onclick=()=>{ruleSeed=i;ruleIndex=rules().length;go(2)}
}
