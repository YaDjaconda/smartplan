const backChevron='<svg class="backChevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
function backLabel(text){
 return backChevron+'<span>'+esc(text)+'</span>'
}
function backButton(id,text,title){
 return '<button type="button" class="backNav" id="'+id+'" title="'+esc(title)+'" aria-label="'+esc(title+' · '+text)+'">'+backLabel(text)+'</button>'
}
const deviceFilters=['Все устройства','Умные','Обычные','Участвуют в автоматизациях','Без связей','Без помещения','Требуют внимания']
let byType=false,deviceFilter=0
try{byType=localStorage.getItem('smartplan.group')==='type'}catch{}
const treeState=new Map()
function navMenu(anchor,items,event){
 document.querySelector('#navMenu')?.remove()
 const menu=document.createElement('div')
 menu.id='navMenu';menu.popover='auto'
 document.body.append(menu)
 for(const [text,run,active] of items){
  const button=document.createElement('button')
  button.textContent=text
  if(text==='Удалить')button.classList.add('danger')
  if(active)button.className='chosen'
  button.onclick=()=>{menu.hidePopover();run()}
  menu.append(button)
 }
 menu.ontoggle=()=>{if(!menu.matches(':popover-open'))menu.remove()}
 menu.showPopover()
 const r=anchor.getBoundingClientRect()
 menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-6,event?.clientX??r.right-menu.offsetWidth))+'px'
 menu.style.top=Math.max(6,Math.min(innerHeight-menu.offsetHeight-6,event?.clientY??r.bottom+3))+'px'
 menu.firstChild.focus()
}
function setupNavigation(){
 const search=$('query').parentElement
 $('query').type='search'
 search.insertAdjacentHTML('beforeend','<button id="filters" aria-label="Фильтр устройств"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 6h4m4 0h8M2 14h9m4 0h3"/><circle cx="8" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg></button>')
 search.insertAdjacentHTML('afterend','<div id="groupMode"><button>По помещениям</button><button>По типам</button></div>')
 $('filters').onclick=()=>navMenu($('filters'),deviceFilters.map((label,j)=>[label,()=>{deviceFilter=j;deviceList()},deviceFilter===j]))
 Array.from($('groupMode').children).forEach((b,j)=>b.onclick=()=>{
  byType=!!j
  try{localStorage.setItem('smartplan.group',j?'type':'room')}catch{}
  deviceList()
 })
 document.addEventListener('keydown',e=>{
  if(page!==1||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest('input,textarea,select,[contenteditable]')||$('modal').matches(':modal'))return
  if(/^Digit[1-6]$/.test(e.code)){e.preventDefault();selectDeviceType(63+Number(e.code.slice(-1)))}
 })
}
function showDevice(i,center=false){
 if($('pickLink')?.offsetWidth)return $('pickLink').choose(i)
 const loc=surfaceOf(i)
 if(surfaceView&&!surfaceDevices().includes(i))openSurface(loc.kind?loc.r:null,loc.f)
 inspectDevice(i,true)
 if(!center)return
 const pin=surfaceView?document.querySelector('#facePins [data-index="'+markerIndex(i)+'"]'):$('pins').children[markerIndex(i)]
 if(!pin)return
 const a=pin.getBoundingClientRect(),b=(surfaceView?$('elevation').parentElement:stage).getBoundingClientRect()
 const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2
 if(surfaceView){surfacePan[0]+=dx;surfacePan[1]+=dy;paintSurface()}
 else{x+=dx;y+=dy;layout()}
}
function renameDevice(row,i){
 const input=document.createElement('input')
 input.value=deviceName(i);input.maxLength=70;input.setAttribute('aria-label','Название устройства')
 row.hidden=true;row.after(input)
 function finish(save){
  input.onblur=null;input.remove();row.hidden=false
  const label=input.value.trim()
  if(save&&label&&label!==deviceName(i)){
   commit(()=>s.items[i][5]={...s.items[i][5],label})
   inspectDevice(i)
  }
 }
 input.onblur=()=>finish(true)
 input.onkeydown=e=>{
  e.stopPropagation()
  if(['Enter','Escape'].includes(e.key)){e.preventDefault();finish(e.key==='Enter')}
 }
 input.focus();input.select()
}
function deviceList(){
 if(page!==1)return
 if(!$('filters'))setupNavigation()
 const root=$('catalog'),room=currentRoom(),q=$('query').value.trim().toLowerCase()
 const active=$('deviceForm')?document.querySelector('#catalog .pickedDevice')?.dataset.device:null
 const used=new Set(rules().flatMap(participants)),linked=new Set([...wires(),...allLogical()].flat())
 const issues=faceProblems(),tree=!!room||!byType
 const ids=s.items.map((a,i)=>i),locations=ids.map(surfaceOf)
 const rooms=ids.map(i=>locations[i].r?.index??roomOf(markerIndex(i)))
 const warning=ids.map(i=>rooms[i]<0||issues.some(t=>t.startsWith(deviceName(i)+' — ')))
 const matches=new Set(ids.filter(i=>{
  const g=deviceGroup(s.items[i]),smart=isSmart(i)
  return [true,smart,!smart&&g!==5,used.has(i),!linked.has(i)&&g!==5,rooms[i]<0,warning[i]][deviceFilter]&&
   [deviceName(i),roomTitle(rooms[i]),families[g][0],families[g][4]].join(' ').toLowerCase().includes(q)
 }))
 const visible=new Set([...matches].map(markerIndex))
 for(const pin of $('pins').children)pin.classList.toggle('dimmed',!visible.has(+pin.dataset.j))
 for(const pin of document.querySelectorAll('#facePins .facePin'))pin.classList.toggle('dimmed',!visible.has(+pin.dataset.index))
 $('filters').title=deviceFilters[deviceFilter]
 $('filters').setAttribute('aria-pressed',!!deviceFilter)
 $('groupMode').hidden=!!room
 Array.from($('groupMode').children).forEach((b,j)=>b.setAttribute('aria-pressed',!!j===byType))
 const total=ids.filter(i=>!room||rooms[i]===room.index)
 const count=total.filter(i=>matches.has(i)).length
 $('placedTitle').innerHTML=(room?backButton('backRooms',roomTitle(room.index),'Все помещения'):'Объекты')+'<small>'+count+'</small>'
 if(room)$('backRooms').onclick=()=>openSurface()
 const fragment=document.createDocumentFragment(),searching=q||deviceFilter
 function branch(key,label,n,initial){
  const group=document.createElement('details')
  group.open=!!searching||(treeState.get(key)??initial)
  group.innerHTML='<summary>'+icon('chevron-down')+'<span>'+esc(label)+'</span><small>'+n+'</small></summary>'
  group.ontoggle=()=>{if(group.isConnected&&!searching)treeState.set(key,group.open)}
  return group
 }
 function deviceRow(i){
  const row=document.createElement('div'),b=document.createElement('button'),more=document.createElement('button')
  row.className='treeRow';b.dataset.device=i;b.title=deviceName(i)
  if(String(i)===active)b.classList.add('pickedDevice')
  const d=deviceData(i),n=deviceGroup(s.items[i])===1?d.channels.length:0
  b.innerHTML=deviceBadge(i)+'<span>'+esc(deviceName(i))+'</span>'+(warning[i]?'<em title="Требует внимания">⚠</em>':'')+(n>1?'<small title="Каналы">'+n+'</small>':'')+(isSmart(i)?'<i class="smartBadge" title="Умное устройство">'+icon('radio')+'</i>':'')
  b.onmouseenter=()=>hoverMarker(i);b.onmouseleave=leaveMarker
  b.onclick=e=>{if(e.detail<2)showDevice(i)}
  b.ondblclick=e=>e.target.closest('i')?showDevice(i,true):renameDevice(row,i)
  more.textContent='•••';more.title='Действия';more.className='treeMore'
  const loc=locations[i]
  function menu(e){
   e.preventDefault()
   navMenu(more,[
    ['Переименовать',()=>renameDevice(row,i)],
    ['Показать на схеме',()=>{if(surfaceView)openSurface();showDevice(i,true)}],
    ...(loc.r&&loc.kind?[['Открыть развёртку',()=>{openSurface(loc.r,loc.f);showDevice(i,true)}]]:[]),
    ['Переместить',()=>{showDevice(i);document.querySelector('#deviceForm [data-pane="1"]')?.click()}],
    ['Удалить',()=>commit(()=>removeDevice(i))]
   ],e.type==='contextmenu'?e:null)
  }
  more.onclick=menu;row.oncontextmenu=menu
  row.append(b,more)
  return row
 }
 function add(key,label,list,initial,r,face){
  const filtered=list.filter(i=>matches.has(i))
  if(searching&&!filtered.length)return
  const group=branch(key,label,filtered.length,initial),head=group.firstChild
  fragment.append(group)
  if(r){
   head.onmouseenter=()=>objectNode('room',r.index)?.classList.add('navHover')
   head.onmouseleave=()=>objectNode('room',r.index)?.classList.remove('navHover')
   const go=document.createElement('button')
   go.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 15 15 5M5 5h10v10"/></svg>';go.title='Открыть развёртку';go.onclick=e=>{e.preventDefault();openSurface(r,r.faces[0])}
   head.insertBefore(go,head.lastChild)
  }
  if(room&&face!==undefined){
   head.classList.toggle('currentFace',face===currentFace())
   head.onclick=e=>{
    if(face===currentFace()||e.target.closest('svg'))return
    e.preventDefault();treeState.set(key,true);openSurface(room,face)
   }
  }
  for(const i of list){
   if(tree&&frameFor(s.items[i]))continue
   const children=tree&&deviceGroup(s.items[i])===5?filtered.filter(j=>s.items[j][5]?.frame===i).sort((a,b)=>s.items[a][5].slot-s.items[b][5].slot):[]
   if(!children.length&&!matches.has(i))continue
   const row=deviceRow(i)
   group.append(row)
   if(children.length){
    const nested=document.createElement('div'),toggle=document.createElement('button')
    nested.className='slots';toggle.className='foldFrame';toggle.title='Секции рамки'
    toggle.innerHTML=icon('chevron-down')
    toggle.onclick=()=>{nested.hidden=!nested.hidden;toggle.setAttribute('aria-expanded',!nested.hidden)}
    toggle.setAttribute('aria-expanded','true')
    row.prepend(toggle);nested.append(...children.map(deviceRow));group.append(nested)
   }
  }
 }
 if(room){
  for(const f of room.faces)add('face'+room.id+f.key,objectName(f.w),total.filter(i=>locations[i].f===f),currentFace()===f,null,f)
  add('ceil'+room.id,'Потолок',total.filter(i=>locations[i].kind==='Потолок'),!currentFace(),null,null)
  const other=total.filter(i=>!locations[i].kind)
  if(other.length)add('free','Произвольное',other,false)
 }else if(byType){
  families.forEach((family,g)=>{
   const list=ids.filter(i=>deviceGroup(s.items[i])===g)
   if(list.length)add('type'+g,family[4],list,!fragment.childElementCount)
  })
 }else{
  roomSurfaces.forEach(r=>add('room'+r.id,roomTitle(r.index),ids.filter(i=>rooms[i]===r.index),!fragment.childElementCount,r))
  const outside=ids.filter(i=>rooms[i]<0)
  if(outside.length)add('outside','Без помещения',outside,true)
 }
 const scroll=root.scrollTop
 root.replaceChildren(fragment)
 markGroup()
 if(!root.children.length)root.innerHTML='<small>'+(searching?'Ничего не найдено':'Выберите тип и нажмите на план')+'</small>'
 const chosen=root.querySelector('.pickedDevice')
 if(chosen)chosen.closest('details').open=true
 root.scrollTop=scroll
}
