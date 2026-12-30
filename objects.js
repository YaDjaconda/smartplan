const expandedGroups=new Set(['group-rooms'])
let objectQuery=''
function objectName(obj){
 if(obj.name)return obj.name
 const list=obj.kind?vplan().holes.filter(h=>h.kind===obj.kind):vplan().walls
 const index=list.findIndex(o=>o.id===obj.id)
 return (obj.kind||'Стена')+' '+(index<0?list.length+1:index+1)
}
function objectField(obj){
 return word('objectName','Название',objectName(obj))
}
function objectGroups(){
 const v=vplan()
 return [
  ['rooms','Помещения','room',roomList],
  ['walls','Стены','wall',v.walls],
  ['windows','Окна','hole',v.holes.filter(h=>h.kind==='Окно')],
  ['doors','Двери','hole',v.holes.filter(h=>h.kind==='Дверь')]
 ]
}
function objectNode(type,id){return document.querySelector('#vectors [data-'+type+'="'+id+'"]')}
function focusObject(type,id,zoom){
 const node=objectNode(type,id)
 if(!node)return
 const box=node.getBoundingClientRect(),view=stage.getBoundingClientRect()
 if(!zoom&&box.left>=view.left&&box.right<=view.right&&box.top>=view.top+60&&box.bottom<=view.bottom)return
 if(zoom){
  const factor=Math.min(view.width*.65/Math.max(1,box.width),view.height*.6/Math.max(1,box.height))
  z=Math.max(.4,Math.min(6,z*factor))
  layout()
 }
 const r=node.getBoundingClientRect()
 x+=view.left+view.width/2-r.left-r.width/2
 y+=view.top+view.height/2-r.top-r.height/2
 layout()
}
function markObject(type,id){
 document.querySelector('#objects .current')?.classList.remove('current')
 if(!type)return
 const row=document.querySelector('#objects [data-object="'+type+'-'+id+'"]')
 if(!row)return
 if(row.hidden){$('objectSearch').value='';filterObjects()}
 const group=row.closest('details')
 expandedGroups.add(group.id)
 group.open=true
 row.classList.add('current')
 const body=$('planTree'),view=body.getBoundingClientRect(),box=row.getBoundingClientRect()
 if(box.bottom>view.bottom)body.scrollTop+=box.bottom-view.bottom+4
 else if(box.top<view.top)body.scrollTop+=box.top-view.top-4
}
function filterObjects(){
 objectQuery=$('objectSearch').value
 const q=objectQuery.trim().toLowerCase()
 let matches=0
 for(const group of document.querySelectorAll('#objects details')){
  let count=0
  for(const row of group.querySelectorAll('[data-object]')){
   row.hidden=!row.title.toLowerCase().includes(q)
   if(!row.hidden)count++
  }
  matches+=count
  group.hidden=!!q&&!count
  group.open=q?!!count:expandedGroups.has(group.id)
 }
 $('noObjects').hidden=!q||!!matches
}
function renameObject(row,type,id,obj){
 const input=document.createElement('input')
 input.value=row.title;input.maxLength=70;input.setAttribute('aria-label','Название объекта')
 row.hidden=true;row.after(input)
 function finish(save){
  input.onblur=null
  input.remove();row.hidden=false
  const name=input.value.trim()
  if(save&&name&&name!==row.title){
   commit(()=>{
    if(type==='room')vplan().names[obj.id]={...vplan().names[obj.id],name}
    else obj.name=name
   })
   selectPlan(type,id)
  }else row.focus()
 }
 input.onblur=()=>finish(true)
 input.onkeydown=e=>{
  e.stopPropagation()
  if(['Escape','Enter'].includes(e.key)){e.preventDefault();finish(e.key==='Enter')}
 }
 input.focus();input.select()
}
function objectPanel(){
 $('vectors').onpointerover=e=>{
  if(page!==0)return
  const obj=e.target.closest('[data-room],[data-wall],[data-hole]')
  if(!obj)return
  const key=Object.keys(obj.dataset)[0]
  document.querySelector('#objects [data-object="'+key+'-'+obj.dataset[key]+'"]')?.classList.add('overObject')
 }
 $('vectors').onpointerout=()=>document.querySelector('#objects .overObject')?.classList.remove('overObject')
 $('sections').insertAdjacentHTML('beforeend','<div id="objects"><h3>Объекты</h3><div class="row search">'+icon('search')+'<input type="search" id="objectSearch" placeholder="Найти объект" aria-label="Найти объект"></div><p id="noObjects" hidden>Ничего не найдено</p></div>')
 const groups=objectGroups()
 $('objects').insertAdjacentHTML('beforeend','<div id="planTree"></div>')
 for(const [key,title,type,list] of groups){
  const group=document.createElement('details')
  group.id='group-'+key
  group.innerHTML='<summary>'+icon('chevron-down')+title+'<span>'+list.length+'</span></summary>'
  group.ontoggle=()=>{
   if(!group.isConnected||objectQuery.trim())return
   if(group.open)expandedGroups.add(group.id);else expandedGroups.delete(group.id)
  }
  list.forEach((obj,i)=>{
   const room=type==='room',id=room?i:obj.id
   const row=document.createElement('button')
   row.dataset.object=type+'-'+id
   if(room)row.dataset.space=i
   row.title=room?roomTitle(i):objectName(obj)
   row.innerHTML='<span>'+esc(row.title)+'</span>'+(room?'<small>'+units(obj.area)+' м²</small>':'')
   row.onmouseenter=()=>objectNode(type,id)?.classList.add('navHover')
   row.onmouseleave=()=>objectNode(type,id)?.classList.remove('navHover')
   row.onclick=e=>{
    if(e.detail>1)return
    mode(false);focusObject(type,id,false);selectPlan(type,id)
   }
   row.ondblclick=e=>{
    if(e.target.matches('span'))renameObject(row,type,id,obj)
    else focusObject(type,id,true)
   }
   const menu=e=>{
    e.preventDefault()
    navMenu(row,[
     ['Переименовать',()=>renameObject(row,type,id,obj)],
     ['Показать на схеме',()=>{selectPlan(type,id);focusObject(type,id,true)}],
     ['Параметры',()=>selectPlan(type,id,true)],
     ...(room?[]:[['Удалить',()=>{selectPlan(type,id);objectAction('delete')}]])
    ],e.type==='contextmenu'?e:null)
   }
   row.oncontextmenu=menu
   const more=document.createElement('b')
   more.className='treeMore';more.textContent='•••';more.title='Действия'
   more.onclick=e=>{e.stopPropagation();menu(e)}
   row.append(more)
   group.append(row)
  })
  if(!list.length)group.insertAdjacentHTML('beforeend','<small>Пока пусто</small>')
  $('planTree').append(group)
 }
 $('objectSearch').value=objectQuery
 $('objectSearch').oninput=filterObjects
 filterObjects()
 planOverview()
 if(tool==="wall")edgeControls()
}
function crossesInside(w,o){
 const a=delta(w.a,w.b),b=delta(o.a,o.b),c=delta(w.a,o.a)
 const den=cross(a,b)
 if(!den)return false
 const t=cross(c,b)/den,u=cross(c,a)/den
 return Math.min(t,1-t)*lengthOf(w)>.01&&Math.min(u,1-u)*lengthOf(o)>.01
}
function planOverview(){
 const v=vplan(),walls=v.walls
 const heights=roomList.map(roomCeiling)
 const low=Math.min(...heights),high=Math.max(...heights)
 const ceiling=!heights.length?'—':(low===high?'':lengthLabel(low)+'–')+lengthText(high)
 const selector='<fieldset id="lengthUnits"><legend>Единицы измерения</legend>'+
  ['mm','cm'].map((key,i)=>'<button data-unit="'+key+'" aria-pressed="'+(i===0?unitScale()===1:unitScale()===10)+'">'+(i?'см':'мм')+'</button>').join('')+'</fieldset>'
 const stat=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>'
 const open=walls.reduce((n,w)=>n+[w.a,w.b].filter(p=>!walls.some(o=>o!==w&&projection(o,p).gap<.01)).length,0)
 const overlap=walls.some((w,i)=>walls.slice(i+1).some(o=>parallelOverlap(w,o)||crossesInside(w,o)))
 const unnamed=roomList.filter(r=>!v.names[r.id]?.name?.trim()).length
 const check=(warn,text)=>'<p class="'+(warn?'warn':'pass')+'">'+(warn?'⚠':'✓')+' '+text+'</p>'
 $('context').innerHTML='<h2>Планировка</h2><div id="planSummary">'+
  stat('Общая площадь',units(roomList.reduce((n,r)=>n+r.area,0))+' м²')+stat('Высота потолков',ceiling)+selector+
  '<button class="wide toolCopy" data-use="calibrate">'+icon('scaling')+'Калибровка масштаба · C</button><hr><h3>Проверка планировки</h3>'+
  (!walls.length?'<p>Добавьте стены, чтобы проверить планировку.</p>':
   check(open||!roomList.length,open?'Свободных концов стен — '+open:roomList.length?'Контуры замкнуты':'Нет замкнутых помещений')+
   check(overlap,overlap?'Проверьте пересечения стен':'Нет пересечений стен')+
   (roomList.length?check(unnamed,unnamed?'Помещений без названия — '+unnamed:'Все помещения названы'):''))+'</div>'
 for(const button of $('lengthUnits').children){
  if(!button.dataset.unit)continue
  button.onclick=()=>{
   if(button.getAttribute('aria-pressed')==='true')return
   mode(false)
   commit(()=>s.lengthUnit=button.dataset.unit)
  }
 }
}
function editedName(obj,index){
 const room=index!==undefined
 const name=$(room?'roomName':'objectName').value.trim()
 const old=room?vplan().names[obj.id]?.name:obj.name
 return name===(room?roomName(obj,index):objectName(obj))?old:name
}
