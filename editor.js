const blank='blank.svg',esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const mm=n=>Math.round(n),num=id=>Number($(id).value)
const defaultCeiling=2700
function roomCeiling(room){
 const height=vplan().names[room.id]?.height
 return Number.isFinite(height)&&height>0?height:defaultCeiling
}
function migrateWalls(v){
 for(const w of v.walls){
  delete w.h
  delete w.height
 }
}
const wall=(id,a,b,t=120)=>({id,a,b,t,flush:true,material:'Не задан',type:'Перегородка'})
function drawing(width=12000,height=9000,scaled=true){
 return {width,height,scaled,opacity:70,walls:[],holes:[],lines:[],names:{},next:1}
}
function sample(){
 const v=drawing(10800,8550)
 const coords=[[8,8,712,8],[712,8,712,562],[8,562,712,562],[8,8,8,562],[340,8,340,267],[8,267,340,267],[8,340,229,340],[229,340,229,562],[406,305,406,562],[406,305,712,305]]
 coords.forEach(([a,b,c,d],i)=>{
  const w=wall(v.next++,[a*15,b*15],[c*15,d*15],i<4?210:135)
  if(i<4)w.type='Наружная'
  v.walls.push(w)
 })
 for(const [wid,d,size,win] of [[1,158,120,1],[1,496,120,1],[2,132,120,1],[2,402,120,1],[3,335,66],[6,257,55],[7,170,55],[9,84,69],[10,183,65]]){
  v.holes.push({id:v.next++,wid,d:d*15,size:size*15,kind:win?'Окно':'Дверь',h:win?1400:2100,sill:win?850:0})
 }
 rooms(v.walls).forEach(r=>{
  const [x,y]=r.center
  v.names[r.id]={name:y<4100?(x<5100?'Спальня':'Гостиная'):x<3435?'Ванная':x>6090?'Кухня':'Прихожая',height:defaultCeiling}
 })
 return v
}
let tool='',origin=null,dimensions=false,roomList=[]
const vplan=()=>s.vector
const wallBy=id=>vplan().walls.find(w=>w.id===id)
const openingBy=id=>vplan().holes.find(o=>o.id===id)
const openings=w=>vplan().holes.filter(o=>o.wid===w.id).sort((a,b)=>a.d-b.d)
const units=n=>Number.isFinite(n)?n.toFixed(2).replace('.',','):'—'
const roomName=(r,i)=>vplan().names[r.id]?.name||'Помещение '+(i+1)
const pinPoint=a=>[a[1]*vplan().width/100,a[2]*vplan().height/100]
function locate(a){
 const parent=frameFor(a)
 if(parent)return locate(parent)
 const m=a[4],o=openingBy(m?.hole),w=wallBy(o?.wid||m?.wid)
 if(!w)return pinPoint(a)
 return at(w,(o?.d||0)+m.offset,m.side*w.t/2)
}
function problems(){
 const errors=[]
 if(roomList.some(r=>!Number.isFinite(r.area)))errors.push('Не удалось вычислить площадь. Проверьте соединения стен.')
 if(!vplan().scaled)errors.push('Масштаб не задан. Все размеры условные.')
 s.items.forEach((a,i)=>{
  const m=a[4],o=openingBy(m?.hole),w=wallBy(o?.wid||m?.wid)
  if(!w)return
  const d=(o?.d||0)+m.offset
  if(d<0||d>lengthOf(w)||m.height+frameHalf(a)[1]>(roomSurfaces[deviceFace(a)?.room]?.ceiling??Infinity)||(o&&Math.abs(m.offset)>o.size/2))errors.push('Устройство '+(i+1)+' за пределами крепления.')
  if(!o&&openings(w).some(h=>Math.abs(h.d-d)<h.size/2&&m.height>=h.sill&&m.height<h.sill+h.h))errors.push('Устройство '+(i+1)+' попадает в проём.')
 })
 for(const w of vplan().walls){
  let end=0
  for(const h of openings(w)){
   if(h.d-h.size/2<end||h.d+h.size/2>lengthOf(w)||h.h+h.sill>openingCeiling(w,h))errors.push('Проверьте проём №'+h.id+' на стене №'+w.id+'.')
   end=h.d+h.size/2
  }
 }
 return errors
}
const segment=(a,b,style)=>'<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" '+style+'/>'
const note=(p,t,color='#444b63',size=175)=>'<text x="'+p[0]+'" y="'+p[1]+'" font-size="'+size+'" fill="'+color+'" text-anchor="middle" stroke="white" stroke-width="55" paint-order="stroke">'+esc(t)+'</text>'
const rotation=w=>Math.atan2(w.b[1]-w.a[1],w.b[0]-w.a[0])*180/Math.PI
function measure(w,offset){
 const l=lengthOf(w),a=at(w,0,offset),b=at(w,l,offset)
 const style='stroke="#7253cf" stroke-width="14"'
 return '<g pointer-events="none">'+segment(a,b,style)+[0,l].map(d=>segment(at(w,d,offset-75),at(w,d,offset+75),style)).join('')+note(at(w,l/2,offset-55),lengthLabel(l),'#6345bc')+'</g>'
}
function wallDimensions(w){
 const angle=rotation(w),flip=angle>90||angle< -90
 const ink='#6849be',style='stroke="'+ink+'" stroke-width="13"'
 let html='<g data-runs="'+w.id+'" pointer-events="none" transform="translate('+w.a+') rotate('+angle+')">'
 for(const {side,spans} of wallRuns(w,vplan().walls,true)){
  const edge=side*w.t/2,y=edge+side*225
  for(const [a,b] of spans){
   const length=mm(b-a),center=(a+b)/2
   const short=b-a<650
   const labelY=short?y+side*180:y
   html+='<g data-start="'+a+'" data-end="'+b+'" data-length="'+length+'" data-side="'+side+'">'+segment([a,y],[b,y],style)
   for(const d of [a,b])html+=segment([d,edge],[d,y+side*64],style)
   html+='<g transform="translate('+center+' '+labelY+') rotate('+(flip?180:0)+')">'+note([0,54],lengthLabel(length),ink,170)+'</g></g>'
  }
 }
 return html+'</g>'
}
function wallShape(w,color,hit=false,walls=vplan().walls){
 const pieces=wallPieces(w,walls)
 const mid=(a,b)=>a.map((n,i)=>(n+b[i])/2)
 return pieces.map(([a,b,c,d])=>'<polygon points="'+[a,b,c,d].join(' ')+'" fill="'+color+'"/>'+
  (hit?segment(mid(a,d),mid(b,c),'stroke="transparent" stroke-width="18" vector-effect="non-scaling-stroke"'):'')).join('')
}
function drawVector(){
 const showSizes=page===1?rulerMode==="plan":dimensions
 const v=vplan(),svg=$('vectors')
 svg.setAttribute('viewBox','0 0 '+v.width+' '+v.height)
 $('plan').style.aspectRatio=v.width+'/'+v.height
 $('base').style.opacity=v.opacity/100
 roomList=usableRooms(v.walls)
 roomSurfaces=roomList.map((room,i)=>buildSurfaces(room,i))
 let html=roomList.map((r,i)=>'<g data-room="'+i+'"><polygon points="'+r.points.join(' ')+'" fill="#8873d5" opacity=".035"/>'+note(r.center,roomName(r,i))+note([r.center[0],r.center[1]+220],units(r.area)+' м²','#79798f',155)+'</g>').join('')
 for(const w of v.walls){
  const l=lengthOf(w)
  html+='<g data-wall="'+w.id+'">'+wallShape(w,'#485260',true)+'</g>'
  if(showSizes)html+=note(at(w,l*.25,48),'№'+w.id,'#394152',150)
  if(tool==='wall'||showSizes)for(const p of [w.a,w.b])html+='<circle pointer-events="none" cx="'+p[0]+'" cy="'+p[1]+'" r="75" fill="#704ee6"/>'
 }
 for(const w of v.walls)for(const h of openings(w))html+=openingShape(w,h)
 v.lines.forEach((w,i)=>{
  const cable=w.kind==='Кабель'
  html+='<g data-line="'+i+'">'+segment(w.a,w.b,'stroke="transparent" stroke-width="15" vector-effect="non-scaling-stroke"')+(cable?segment(w.a,w.b,'stroke="#dc6237" stroke-width="40" stroke-dasharray="100 40"')+note(at(w,lengthOf(w)/2,-80),w.name+' · '+lengthLabel(lengthOf(w)),'#b64822'):measure(w,0))+'</g>'
 })
 if(showSizes||tool==='wall')html+=v.walls.map(wallDimensions).join('')
 svg.innerHTML=html+'<g id="trace" pointer-events="none"></g>'
 markGroup()
 const alerts=problems()
 $('warnings').textContent=alerts.length?'⚠ '+alerts.length:''
 $('warnings').hidden=!alerts.length
 $('warnings').title=alerts.join('\n')
 $('roomCount').textContent=roomList.length?' · '+units(roomList.reduce((a,r)=>a+r.area,0))+' м²':''
 layout()
}
const instructions={wall:'Стена · укажите начало и конец',rect:'Комната · два противоположных угла',door:'Дверь · нажмите на стену',window:'Окно · нажмите на стену',cable:'Кабель · укажите начало и конец',dimension:'Размер · укажите две точки',calibrate:'Масштаб · отметьте отрезок известной длины'}
function choose(next=''){
 if(next&&page===1)return
 if(next){
  const key=({wall:'walls',door:'holes',window:'holes',dimension:'lines',calibrate:'base'})[next]
  if(lockedLayers.has(key)||hiddenLayers.has(key))return notifyPlan('Сначала покажите и разблокируйте слой.')
  closeDock()
 }
 guide='';typedLength='';aim=null
 origin=null;tool=next
 edgeChain=null;edgeControls()
 stage.classList.toggle('drawing',!!next)
 $('objectTip').hidden=true
 $('editObjects')?.classList.toggle('chosen',!next)
 for(const b of document.querySelectorAll('[data-use]'))b.classList.toggle('chosen',b.dataset.use===next)
 if($('trace'))$('trace').innerHTML=''
 $('hint').hidden=!next
 $('hintText').textContent=instructions[next]||''
 document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool))
 if(next){selected=null;stage.style.cursor='crosshair'}
 else stage.style.cursor=''
 if(s.vector)drawVector()
}
function coords(e,snap=true){
 const v=vplan(),r=$('plan').getBoundingClientRect(),k=v.width/r.width
 const p=[mm((e.clientX-r.left)*k),mm((e.clientY-r.top)*k)]
 guide=''
 if(!snap||e.altKey||tool==='calibrate')return p
 if(tool==='wall')return snapPlan(p,10*k,origin)
 const radius=10*k
 const points=v.walls.flatMap(w=>[w.a,w.b]).concat(v.lines.flatMap(w=>[w.a,w.b]))
 if(tool==='cable'||tool==='dimension')points.push(...s.items.map(locate))
 const near=points.sort((a,b)=>distance(p,a)-distance(p,b))[0]
 if(near&&distance(p,near)<radius)return near.slice()
 if(origin)for(let i=0;i<2;i++)if(Math.abs(p[i]-origin[i])<radius)p[i]=origin[i]
 const hit=nearest(p)
 if(hit&&hit.gap<Math.max(radius,tool==='wall'?hit.w.t/2:0)+.01)return hit.point
 return p
}
const nearest=p=>vplan().walls.map(w=>projection(w,p)).sort((a,b)=>a.gap-b.gap)[0]
function preview(p){
 aim=p
 if(!origin)return
 const draft=tool==='wall'&&!edgeChain&&returnDraft(origin,p)
 if(draft?.leg){
  $('trace').innerHTML=guide+wallShape(draft.leg,'#7455ec',false,draft.walls)+measure(draft.dimension,160)
  return
 }
 const w={a:origin,b:p}
 $('trace').innerHTML=guide+(tool==='rect'?'<rect x="'+Math.min(p[0],origin[0])+'" y="'+Math.min(p[1],origin[1])+'" width="'+Math.abs(p[0]-origin[0])+'" height="'+Math.abs(p[1]-origin[1])+'" fill="#7455ec22" stroke="#7455ec" stroke-width="40"/>':(tool==='wall'?wallShape(wall(vplan().next,origin,p,vplan().lastThickness),'#7455ec'):segment(origin,p,'stroke="#7455ec" stroke-width="45"'))+measure(w,160))+'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="72" fill="#7455ec"/>'
}
function addWall(a,b){
 const v=vplan()
 if(!v.walls.some(w=>[w.a,w.b].every(p=>distance(p,a)<1||distance(p,b)<1)))v.walls.push(wall(v.next++,a,b,v.lastThickness))
}
function placingOpening(){return tool==='door'||tool==='window'}
function pointClick(e,exact){
 const v=vplan(),p=exact||coords(e)
 if(!inside(p))return
 if(placingOpening()){
  const h=candidate(p)
  showOpening()
  if(!h)return
  // A narrower opening can still be configured when the default doesn't fit.
  if(!fitsOpening(wallBy(h.wid),h))return holeForm(h,true)
  commit(()=>{v.next++;v.holes.push(h)})
  // A modal inspector would block the next placement on small screens.
  if(innerWidth>820)selectPlan('hole',h.id)
  return
 }
 if(!origin){origin=p;$('hintText').textContent=tool==='calibrate'?'Укажите вторую точку':tool==='wall'?'Укажите направление и введите длину в '+lengthUnit():'Укажите следующую точку';preview(p);return}
 const a=origin,l=distance(a,p)
 if(l<1)return
 if(tool==='calibrate')return calibrate(l)
 if(tool==='wall'&&(edgeChain||!v.walls.some(w=>projection(w,a).gap<.01)))return drawEdge(a,p)
 if(tool==='wall'&&attachReturn(a,p,!!exact))return
 if(tool==='wall'||tool==='rect'){
  const corners=tool==='rect'?[a,[p[0],a[1]],p,[a[0],p[1]]]:[a,p]
  const count=tool==='rect'?4:1
  for(let i=0;i<count;i++){
   const segment={a:corners[i],b:corners[(i+1)%corners.length]}
   for(const old of v.walls){
    const endpoints=[old.a,old.b].map(pt=>projection(segment,pt))
    const reverse=[segment.a,segment.b].map(pt=>projection(old,pt))
    const shared=[...endpoints,...reverse].filter(t=>t.gap<.01).map(t=>t.point)
    if(shared.some(pt=>distance(pt,shared[0])>.01)&&!(reverse.every(t=>t.gap<.01)&&Math.abs(lengthOf(segment)-lengthOf(old))<.01)){
     popup('Стены накладываются','Продолжите стену от её конца или проведите перегородку между существующими стенами.')
     return
    }
   }
  }
 }
 if(tool==='rect'&&a.some((val,i)=>val===p[i]))return
 if(tool==='wall'){
  const candidate=wall(v.next,a,p,v.lastThickness)
  const error=wallError([...v.walls,candidate],[candidate])
  if(error)return notifyPlan(error)
  typedLength='';guide='';$('hintText').textContent='Укажите направление и введите длину в '+lengthUnit()
 }
 const end=tool==='wall'&&v.walls.some(w=>projection(w,p).gap<1)
 commit(()=>{
  if(tool==='wall')addWall(a,p)
  else if(tool==='rect'){
   const b=[p[0],a[1]],d=[a[0],p[1]]
   addWall(a,b);addWall(b,p);addWall(p,d);addWall(d,a)
  }else v.lines.push({a,b:p,kind:tool==='cable'?'Кабель':'Размер',name:'Линия 1'})
 })
 if((tool==='wall'&&!end)||tool==='cable'){origin=p;preview(p)}
 else mode(false)
}
const field=(id,label,value,min=0,max=1000000)=>'<label>'+label+'<input required id="'+id+'" type="number" min="'+min+'" max="'+max+'" value="'+mm(value)+'"></label>'
const word=(id,label,value)=>'<label>'+label+'<input maxlength="70" id="'+id+'" value="'+esc(value)+'"></label>'
const options=(id,label,values,current)=>'<label>'+label+'<select id="'+id+'">'+values.map(v=>'<option '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
const fields=html=>'<div class=fields>'+html+'</div>'
function valid(){
 for(const el of $('modal').querySelectorAll('input'))if(!el.validity.valid){
  const details=el.closest('details')
  if(details)details.open=true
  el.reportValidity()
  return false
 }
 return true
}
function form(title,content,apply,remove,side=!!remove,create=false){
 const auto=side&&!create
 popup(title,fields(content)+'<p id=errorText role=alert></p>',auto?null:create?'Добавить':'Сохранить',()=>{
  if(!valid())return false
  const action=apply()
  if(typeof action==='string'){$('errorText').textContent=action;return false}
  if(action)commit(action)
  if(!create)mode(false)
 },side)
 if(auto)bindProperties(apply)
 if(side){const heading=$('modal').querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true})}
 if(remove){
  const del=document.createElement('button');del.id='removeObject';del.textContent='Удалить';del.style.color='#b32e44'
  del.onclick=()=>{commit(remove);$('modal').close();mode(false)}
  $('cancel').after(del)
 }
}
function calibrate(l){
 form('Калибровка масштаба',lengthField('known','Расстояние между точками',l,1)+'<small>Изменятся масштаб, координаты и длины. Толщину стен, высоту и ширину проёмов проверьте отдельно.</small>',()=>{
  const k=readLength('known')/l,v=vplan()
  return ()=>{
   for(const w of [...v.walls,...v.lines])for(const key of ['a','b'])w[key]=w[key].map(n=>n*k)
   v.width*=k;v.height*=k;v.scaled=true
   for(const h of v.holes)h.d=mm(h.d*k)
   for(const a of s.items)if(a[4]){a[4].offset=mm(a[4].offset*k);if(a[4].faceKey)a[4].left=mm(a[4].left*k)}
   fitCanvas()
  }
 })
}
function detach(check){
 for(const a of s.items)if(a[4]&&check(a[4])){
  const p=locate(a)
  a[1]=100*p[0]/vplan().width;a[2]=100*p[1]/vplan().height
  a[4]={...a[4],wid:0,hole:0,kind:'Свободно'}
 }
}
// The drawing stays in mm, including imported values like a 135 mm partition.
const lengthUnit=()=>s.lengthUnit==='mm'?'мм':'см'
const unitScale=()=>s.lengthUnit==='mm'?1:10
const displayLength=value=>mm(value)/unitScale()
const lengthLabel=value=>String(displayLength(value)).replace('.',',')
const lengthText=value=>lengthLabel(value)+' '+lengthUnit()
const readLength=id=>mm(num(id)*unitScale())
function lengthField(id,label,value,min=1,max=1000000){
 const k=unitScale()
 return `<label>${label}, ${lengthUnit()}<input required type="number" step="${1/k}" id="${id}" min="${min/k}" max="${max/k}" value="${displayLength(value)}"></label>`
}
function doorButtons(toolbar=false){
 return [['mirror','Отразить','F'],['reverse','Развернуть','R']].map(([key,label,shortcut])=>{
  const attr=toolbar?'data-act':'id'
  const rotation=key==='reverse'?90:0
  return `<button ${attr}="${key}" title="${label} · ${shortcut}" aria-label="${label}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path transform="rotate(${rotation} 12 12)" d="M12 3v18M3 8v8l5-4ZM21 8v8l-5-4Z"/></svg></button>`
 }).join('')
}
function wallForm(w){
 const v=vplan()
 let runs=edgeFields(w)
 const main=lengthField('thick','Толщина',w.t,1,2000)+edgeAnchor(w,runs)+
  options('nature','Тип',['Перегородка','Наружная','Несущая'],w.type)+word('material','Материал',w.material)
 const lengths=runs.map(r=>lengthField(r.id,esc(r.label),r.b-r.a,10)).join('')
 const angle=field('angle','Угол, °',rotation(w),-360,360)
 form('Стена №'+w.id,objectField(w)+main+angle+lengths,()=>{
  const action=saveEdges(w,runs)
  if(typeof action==='string')return action
  return ()=>{action();w=wallBy(w.id)}
 },()=>{
  detach(m=>m.wid===w.id||openingBy(m.hole)?.wid===w.id)
  v.holes=v.holes.filter(o=>o.wid!==w.id);v.walls=v.walls.filter(o=>o!==w)
 })
 const panel=$('modal').querySelector('.fields')
 panel.onrefresh=()=>{
  const next=edgeFields(w)
  if(next.length!==runs.length||next.some((r,i)=>r.label!==runs[i].label)){
   wallForm(w)
   return
  }
  runs=next
  for(const run of runs){
   $(run.id).value=displayLength(run.b-run.a)
   highlightEdge(w,run)
  }
  $('angle').value=mm(rotation(w))
 }
 for(const run of runs)highlightEdge(w,run)
 if(lockedLayers.has('holes')&&openings(w).length)$('removeObject').disabled=true
 addRoomsBackButton()
}
function addRoomsBackButton(){
 const back=$('cancel'),heading=$('modal').querySelector('h2')
 back.title='К планировке'
 back.setAttribute('aria-label',back.title)
 back.classList.add('backNav')
 back.innerHTML=backChevron
 heading.classList.add('roomsBackHeading')
 heading.prepend(back)
}
function openingShape(w,h,ink){
 const u=h.size,t=w.t
 const door=h.kind==='Дверь'
 const leaf='<path class="leaf" transform="translate('+(h.mirror?u:0)+' 0) scale('+(h.mirror?-1:1)+' '+(h.reverse?-1:1)+')" d="M0 0V'+u+' A'+u+' '+u+' 0 0 0 '+u+' 0" fill="none" stroke="'+(ink||'#939bad')+'" stroke-width="20"/>'
 const glass='<rect class="glass" y="'+(-t*.38)+'" width="'+u+'" height="'+t*.76+'" fill="#cbeaff" stroke="'+(ink||'#598bab')+'" stroke-width="22"/>'
 return '<g data-hole="'+h.id+'" transform="translate('+at(w,h.d-u/2)+') rotate('+rotation(w)+')"><rect y="'+(-t/2-1)+'" width="'+u+'" height="'+(t+2)+'" fill="'+(ink?'#f2efff':'white')+'" stroke="'+(ink||'none')+'" stroke-width="28"/>'+(door?leaf:glass)+'<path d="M0 0H'+u+'" stroke="transparent" stroke-width="16" vector-effect="non-scaling-stroke"/></g>'
}
function fitsOpening(w,h){return allowedHole(w,h)}
function candidate(p){
 const near=nearest(p)
 if(!near||near.gap>vplan().width/$('plan').clientWidth*24)return
 const win=tool==='window',size=win?1400:900
 return {id:vplan().next,wid:near.w.id,kind:win?'Окно':'Дверь',d:Math.max(size/2,Math.min(Math.floor(lengthOf(near.w)-size/2),mm(near.d))),size,h:win?1400:2100,sill:win?850:0}
}
function showOpening(h){
 if(!h){$('trace').innerHTML='';return}
 const w=wallBy(h.wid),color=fitsOpening(w,h)?'#6744ef':'#ce3046'
 const k=vplan().width/$('plan').clientWidth
 const [left,right]=openingBounds(w,h)
 const gaps=[h.d-h.size/2-left,right-h.d-h.size/2].map(mm)
 $('trace').innerHTML='<g opacity=".42">'+wallShape(w,color)+'</g>'+openingShape(w,h,color)+note(at(w,h.d,(h.reverse?1:-1)*(w.t/2+14*k)),[gaps[0],h.size,gaps[1]].map(lengthLabel).join('  |  ')+' '+lengthUnit(),color,13*k)
}
function grabOpening(e,h){
 e.preventDefault()
 const w=wallBy(h.wid),start=projection(w,coords(e,false)).d
 let draft
 const el=document.querySelector('#vectors [data-hole="'+h.id+'"]')
 function clear(){
  $('selectionUI').hidden=false
  el.style.opacity=''
  showOpening()
  document.onpointermove=document.onpointerup=document.onpointercancel=null
  document.removeEventListener('keydown',cancel,true)
  window.removeEventListener('blur',clear)
 }
 function cancel(ev){if(ev.key==='Escape'){if(draft)ev.preventDefault();clear()}}
 document.addEventListener('keydown',cancel,true)
 window.addEventListener('blur',clear)
 document.onpointercancel=clear
 document.onpointermove=m=>{
  if(!draft&&Math.hypot(m.clientX-e.clientX,m.clientY-e.clientY)<4)return
  const d=mm(h.d+projection(w,coords(m,false)).d-start)
  draft={...h,d:Math.max(Math.ceil(h.size/2),Math.min(Math.floor(lengthOf(w)-h.size/2),d))}
  $('selectionUI').hidden=true
  el.style.opacity='.25'
  showOpening(draft)
 }
 document.onpointerup=()=>{
  clear()
  if(!draft)return page===0?selectPlan('hole',h.id):holeForm(h)
  if(fitsOpening(w,draft)&&draft.d!==h.d){
   const reselect=picked?.type==='hole'&&picked.id===h.id
   commit(()=>h.d=draft.d)
   if(reselect)selectPlan('hole',h.id)
  }
 }
}
function holeForm(h,newHole=false){
 const v=vplan(),w=wallBy(h.wid),draft={...h},door=h.kind==='Дверь'
 const controls=lengthField('wide','Ширина',h.size)+lengthField('high','Высота',h.h)+
  (door?doorButtons():'')+'<div class="adjust"><svg id="openingView" viewBox="0 0 360 124"></svg></div>'
 function update(){
  draft.size=readLength('wide')
  draft.h=readLength('high')

  const ok=fitsOpening(w,draft),color=ok?'#6947ec':'#ce3046'
  const width=Math.max(16,Math.min(72,draft.size*.06))
  const x=width/2+(360-width)*Math.max(0,Math.min(1,(draft.d-draft.size/2)/Math.max(1,lengthOf(w)-draft.size)))
  const y=door?(draft.reverse?92:32):62
  const line={a:[0,y],b:[360,y],t:12}
  $('openingView').innerHTML=segment(line.a,line.b,'stroke="#515c70" stroke-width="12"')+'<g transform="translate('+x+' '+y+') scale(.06)">'+openingShape({a:[-1000,0],b:[1000,0],t:200},{...draft,d:1000,size:width/.06},color)+'</g>'
  $('errorText').textContent=ok?'':'Проверьте границы стены и соседние проёмы.'
 }
 form(esc(h.kind),objectField(h)+controls,()=>{
  const name=editedName(h)
  if(h.name||name)draft.name=name
  update()
  const limit=openingCeiling(w,draft)
  if(draft.h+draft.sill>limit)return 'Верх проёма выше потолка. Допустимая высота от пола — '+lengthText(limit)+'.'
  if(!fitsOpening(w,draft))return 'Не хватает места. Проверьте границы стены и соседние проёмы.'
  if(!newHole&&Object.keys(draft).every(key=>draft[key]===h[key]))return null
  return ()=>{
   Object.assign(h,draft)
   if(newHole){v.next++;v.holes.push(h)}
  }
 },newHole?null:()=>{detach(m=>m.hole===h.id);v.holes=v.holes.filter(o=>o!==h)},true,newHole)
 for(const input of $('modal').querySelectorAll('input'))input.oninput=update
 addRoomsBackButton()

 const panel=$('wide').closest('.fields')
 panel.onreject=()=>{Object.assign(draft,h);update()}
 if(door)for(const key of ['mirror','reverse'])$(key).onclick=()=>{
  draft[key]=!draft[key]
  update()
  if(!newHole)panel.applyEdit($(key))
 }
 update()
}
function editVector(target){
 const el=target.closest('[data-wall],[data-hole],[data-room],[data-line]')
 if(!el)return
 const d=el.dataset,v=vplan()
 if(d.wall)return wallForm(wallBy(+d.wall))
 if(d.hole)return holeForm(openingBy(+d.hole))
 if(d.room!=null){
  const r=roomList[d.room],meta=v.names[r.id]
  form('Помещение · '+units(r.area)+' м²',word('roomName','Название',roomName(r,+d.room))+lengthField('ceiling','Высота потолка',roomCeiling(r),1),()=>()=>v.names[r.id]={...meta,name:editedName(r,+d.room),height:readLength('ceiling')},null,true)
  return addRoomsBackButton()
 }
 const line=v.lines[d.line]
 form(line.kind+' · '+lengthText(lengthOf(line)),word('circuit','Обозначение',line.name)+lengthField('ax','X₁',line.a[0],-99999999,99999999)+lengthField('ay','Y₁',line.a[1],-99999999,99999999)+lengthField('bx','X₂',line.b[0],-99999999,99999999)+lengthField('by','Y₂',line.b[1],-99999999,99999999),()=>()=>{
  line.a=[readLength('ax'),readLength('ay')];line.b=[readLength('bx'),readLength('by')];line.name=$('circuit').value
 },()=>v.lines.splice(+d.line,1))
}
const inside=p=>p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e8)
function grabWall(e,w){
 const start=coords(e,false),radius=vplan().width/$('plan').clientWidth*13
 const endpoint=distance(start,w.a)<radius?'a':distance(start,w.b)<radius?'b':null
 let moved=false,a=w.a,b=w.b
 function clear(){
  document.onpointermove=document.onpointerup=document.onpointercancel=null
  $('trace').innerHTML=''
  document.removeEventListener('keydown',cancel)
 }
 function cancel(ev){if(ev.key==='Escape')clear()}
 document.addEventListener('keydown',cancel)
 document.onpointercancel=clear
 document.onpointermove=m=>{
  if(Math.hypot(e.clientX-m.clientX,e.clientY-m.clientY)<4)return
  moved=true
  const p=coords(m,false),shift=delta(start,p)
  const snap=endpoint&&!m.altKey?snapPlan(p,radius,endpoint==='a'?w.b:w.a,w):null
  if(!endpoint&&!m.altKey){
   if(Math.abs(w.a[0]-w.b[0])<.01)shift[1]=0
   if(Math.abs(w.a[1]-w.b[1])<.01)shift[0]=0
  }
  a=endpoint?(endpoint==='a'?snap||p:w.a):w.a.map((n,i)=>n+shift[i])
  b=endpoint?(endpoint==='b'?snap||p:w.b):w.b.map((n,i)=>n+shift[i])
  $('trace').innerHTML=guide+wallShape({...w,a,b},wallChange(w,a,b).error?'#d52f54':'#7553e6')+measure({a,b},220)
 }
 document.onpointerup=()=>{
  clear()
  if(!moved)return page===0?selectPlan('wall',w.id):wallForm(w)
  const result=wallChange(w,a,b)
  if(result.error)return notifyPlan(result.error)
  commit(result.apply)
 }
}
function attachment(t,p,old){
 const candidate=nearest(p),kind=types[t][9]
 const m={kind:'Свободно',height:0,offset:0,side:1,orientation:0,comment:'',...old,wid:0,hole:0}
 delete m.faceKey;delete m.left
 if(!old){
  m.kind=kind==='light'?'Потолок':'Свободно'
  if(m.kind==='Потолок')m.height=defaultCeiling
 }
 if(candidate&&candidate.gap<22*vplan().width/$('plan').clientWidth&&(old?.wid||old?.hole||['frame','socket','wired','button','relay','curtain','door','camera','motion','heat'].includes(kind))){
  const {w,d,side}=candidate
  const o=openings(w).find(h=>Math.abs(h.d-d)<=h.size/2)
  m.wid=w.id;m.side=side;m.kind='Стена';m.offset=mm(d)
  if(o){m.kind='Проём';m.hole=o.id;m.offset=mm(d-o.d)}
  if(!old)m.height=kind==='socket'?300:kind==='curtain'?2400:900
 }else if(old?.wid||old?.hole)m.kind='Свободно'
 return m
}
function drawPins(numbered=false){
 const v=vplan()
 return s.items.map((a,j)=>{
  const t=a[0],p=locate(a),look=deviceLook(a)
  return '<button class=pin data-j="'+j+'" title="'+(j+1)+' · '+esc(deviceName(j))+'" style="'+pos(100*p[0]/v.width,100*p[1]/v.height)+'--c:'+look.color+';"'+(frameFor(a)?' hidden':'')+'>'+(numbered?j+1:icon(look.icon))+'</button>'
 }).join('')
}
function report(){
 const v=vplan()
 const table=(head,rows)=>'<table><thead><tr>'+head.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(t=>'<td>'+esc(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const extraDims=$('vectors').querySelector('[data-runs]')?'':v.walls.map(wallDimensions).join('')
 const plan=()=>'<svg viewBox="'+canvasBounds().join(' ')+'">'+$('vectors').innerHTML+extraDims+v.walls.map(w=>(dimensions?'':note(at(w,lengthOf(w)*.3,180),'№'+w.id,'#323654',160))+note(w.a,'•','#6537c7',220)).join('')+s.items.map((a,i)=>frameFor(a)?'':note(locate(a),i+1,'#623ed7',220)).join('')+'</svg>'
 let html='<div class=report><h2>Монтажное задание</h2><p>Эскиз. Размеры в '+lengthUnit()+'. Длины участков измерены между гранями примыкающих стен. Площади комнат — по внутренним граням. Координаты указаны относительно исходной точки холста. Ось Y направлена вниз. Проверьте замеры на месте. Электромонтаж согласуйте с электриком.</p>'
 html+=problems().map(t=>'<p style="color:#bb491d">'+esc(t)+'</p>').join('')
 html+='<h3>План оборудования и электрики</h3>'+plan()
 html+=table(['№','Модель','Монтаж','От пола','Поворот','Примечание'],s.items.map((a,i)=>{
  const m=a[4],p=locate(a).map(lengthLabel)
  return [i+1,types[a[0]][0],m?.wid?'Стена '+m.wid+(m.hole?', проём '+m.hole+' от центра': ' от начала')+' '+lengthText(m.offset)+', '+(m.side===1?'справа':'слева'):(m?.kind||'Свободно')+' X '+p[0]+' Y '+p[1],m?.height==null?'—':lengthLabel(m.height),(m?.orientation||0)+'°',[m?.method,m?.comment].filter(Boolean).join(' · ')]
 }))
 const lines=v.lines.filter(l=>l.kind==='Кабель')
 if(lines.length)html+='<h3>Кабельные трассы</h3>'+table(['Линия','Начало X, Y','Конец X, Y','Длина'],lines.map(l=>[l.name,l.a.map(lengthLabel).join('; '),l.b.map(lengthLabel).join('; '),lengthLabel(lengthOf(l))]))+'<p>По плану '+lengthText(lines.reduce((t,l)=>t+lengthOf(l),0))+' без подъёмов, спусков и запаса.</p>'
 html+='<h3>Помещения</h3>'+table(['Название','Чистая площадь, м²','Высота'],roomList.map((r,i)=>[roomName(r,i),units(r.area),lengthLabel(roomCeiling(r))]))
 html+='<h3>Стены и проёмы</h3>'+table(['№','Название','Начало → конец','Толщина','Тип и материал'],v.walls.map(w=>[w.id,objectName(w),w.a.map(lengthLabel).join('; ')+' → '+w.b.map(lengthLabel).join('; '),lengthLabel(w.t),w.type+' · '+w.material]))
 html+='<h3>Участки стен по граням</h3>'+table(['Стена','Сторона','Длины участков по порядку, '+lengthUnit()],v.walls.flatMap(w=>wallRuns(w,v.walls,true).map(({side,spans})=>[w.id,side===1?'Правая':'Левая',spans.map(([a,b])=>lengthLabel(b-a)).join(' · ')])))
 if(v.holes.length)html+=table(['Проём','Стена','До центра','Ширина × высота','От пола'],v.holes.map(o=>[objectName(o)+' · №'+o.id,o.wid,lengthLabel(o.d),lengthLabel(o.size)+' × '+lengthLabel(o.h),lengthLabel(o.sill)]))
 html+='<h3>Развёртки стен</h3>'
 if(!roomSurfaces.length)html+='<p>Замкните контур помещения для построения развёрток.</p>'
 const devicesByFace=new Map()
 s.items.forEach((a,i)=>{
  const face=deviceFace(a)
  if(!face)return
  if(!devicesByFace.has(face))devicesByFace.set(face,[])
  devicesByFace.get(face).push(i)
 })
 for(const room of roomSurfaces)for(const face of room.faces){
  const {w,width}=face,height=room.ceiling
  html+='<figure><b>'+esc(roomTitle(room.index))+' · '+esc(objectName(w))+' · '+lengthLabel(width)+' × '+lengthText(height)+'</b><svg viewBox="-220 -150 '+(width+440)+' '+(height+400)+'"><rect width="'+width+'" height="'+height+'" fill="#f1f2f8" stroke="#657184" stroke-width="18"/>'
  for(const h of faceOpenings(face))html+='<rect x="'+(h.x-h.size/2)+'" y="'+(height-h.sill-h.h)+'" width="'+h.size+'" height="'+h.h+'" stroke="#7895af" fill="#fff" stroke-width="18"/>'
  for(const i of devicesByFace.get(face)||[]){
   const m=s.items[i][4],d=faceX(face,(openingBy(m.hole)?.d||0)+m.offset),b=height-m.height
   html+=segment([d,height],[d,b],'stroke="#7d5fe0" stroke-width="12"')+note([d,b],String(i+1),'#6442cf',155)+note([d,height+170],lengthLabel(d),'#6442cf',120)
  }
  html+='</svg></figure>'
 }
 return html+'<small>Вид из помещения. Расстояния отсчитываются от левого края каждой плоскости.</small></div>'
}
function downloadProject(){
  const a=document.createElement('a');a.download=s.name+'.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function projectMenu(){
 popup('Проект','<button class=wide id=saveFile>Скачать проект .json</button><button class=wide id=loadFile>Открыть проект .json</button><button class=wide id=report>Монтажное задание</button><button class=wide id=restore>Демоплан</button><input hidden type=file id=importFile accept=".json">')
 $('report').onclick=()=>popup('Документация',report(),'Печать / PDF',()=>{$('modal').close();exportProjectPDF()})
 $('restore').onclick=()=>popup('Заменить чертёж демопланом?','Действие можно отменить.','Заменить',()=>commit(()=>{s=structuredClone(demo);mode(false)}))
 $('saveFile').onclick=downloadProject
 $('loadFile').onclick=()=>$('importFile').click()
 $('importFile').onchange=async e=>{
  try{
   const f=e.target.files[0]
   if(!f)return
   if(f.size>8000000)throw Error()
   const data=JSON.parse(await f.text())
   checkProject(data)
   popup('Открыть проект?',esc(data.name)+' заменит текущий чертёж. Действие можно отменить.','Открыть',()=>commit(()=>{mode(false);s=data;$('fit').click()}))
  }catch{popup('Не удалось открыть проект','Выберите файл JSON, сохранённый в SmartPlan, размером до 8 МБ.')}
 }
}
function checkProject(data){
 validateStudio(data)
 const v=data.vector
 function check(ok){if(!ok)throw Error('Формат проекта')}
 const n=a=>Number.isFinite(a)&&Math.abs(a)<1e8
 const pt=p=>Array.isArray(p)&&p.length===2&&p.every(n)
 check(typeof data.name==='string'&&typeof data.img==='string'&&([demo.img,blank].includes(data.img)||/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(data.img)))
 check(v.lastThickness===undefined||n(v.lastThickness)&&v.lastThickness>=1&&v.lastThickness<=2000)
 check(n(v.width)&&n(v.height)&&v.width>0&&v.height>0&&n(v.next)&&n(v.opacity)&&v.names&&Array.isArray(v.walls)&&v.walls.length<=500&&Array.isArray(v.lines)&&v.lines.length<=3000&&Array.isArray(v.holes)&&v.holes.length<=1000&&Array.isArray(data.items)&&data.items.length<=2000)
 for(const obj of [...v.walls,...v.holes,...Object.values(v.names)])check(obj?.name==null||typeof obj.name==='string')
 for(const w of [...v.walls,...v.lines])check(pt(w.a)&&pt(w.b))
 for(const w of v.walls)check(n(w.id)&&n(w.t)&&lengthOf(w)>0)
 migrateWalls(v)
 for(const h of v.holes)check([h.wid,h.id,h.h,h.d,h.size,h.sill].every(n)&&v.walls.some(w=>w.id===h.wid))
 for(const a of data.items)check(Array.isArray(a)&&Number.isInteger(a[0])&&types[a[0]]&&n(a[1])&&n(a[2])&&(!a[4]||[a[4].offset,a[4].height,a[4].side,a[4].orientation].every(n)))
 for(const p of Object.values(data.prices||{}))check(Number.isSafeInteger(p)&&p>=0)
}
function setupDrawing(){
 const tip=document.createElement('div')
 tip.id='objectTip';tip.hidden=true
 stage.append(tip)
 stage.addEventListener('pointerleave',()=>tip.hidden=true)
 stage.addEventListener('pointerdown',()=>tip.hidden=true)
 stage.addEventListener('pointermove',e=>{
  tip.hidden=true
  if(page!==0||tool||e.buttons||e.pointerType==='touch'||$('modal').matches(':modal'))return
  const d=e.target.closest('[data-hole],[data-wall],[data-room],[data-line]')?.dataset
  if(!d)return
  if(d.hole){
   const h=openingBy(+d.hole)
   tip.textContent=objectName(h)+' · '+lengthLabel(h.size)+' × '+lengthText(h.h)
  }else if(d.wall){
   const w=wallBy(+d.wall)
   tip.textContent=objectName(w)+' · толщина '+lengthText(w.t)
  }else if(d.room!=null){
   const r=roomList[d.room]
   tip.textContent=roomName(r,+d.room)+' · '+units(r.area)+' м²'
  }else tip.textContent=vplan().lines[d.line].kind
  const rect=stage.getBoundingClientRect()
  tip.hidden=false
  tip.style.left=Math.max(6,Math.min(e.clientX-rect.left+14,rect.width-tip.offsetWidth-6))+'px'
  const top=e.clientY-rect.top
  tip.style.top=(top<48?top+18:top-tip.offsetHeight-12)+'px'
 })

 $('stage').addEventListener('wheel',e=>{
  if(e.target.closest('.tools'))return
  e.preventDefault()
  const r=stage.getBoundingClientRect(),old=z
  z=Math.max(.4,Math.min(6,z*(e.deltaY>0?.9:1.1)))
  x+=(e.clientX-r.left-r.width/2-x)*(1-z/old)
  y+=(e.clientY-r.top-r.height/2-y)*(1-z/old)
  layout()
 },{passive:false})
 for(const b of document.querySelectorAll('[data-tool]')){
  b.setAttribute('aria-label',b.title)
  bindDrawingTool(b,b.dataset.tool)
 }
 $('finish').onclick=()=>mode(false)
 $('files').onclick=projectMenu
 $('warnings').onclick=()=>popup('Проверка плана',problems().map(t=>'<p>'+esc(t)+'</p>').join(''))
 $('rooms').onclick=()=>{
  popup('Помещения',roomList.map((r,i)=>'<button class=wide data-r="'+i+'">'+esc(roomName(r,i))+' · '+units(r.area)+' м²</button>').join('')+'<p>Площадь по внутренним граням стен. Замкните контур, чтобы добавить помещение.</p>')
  document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>editVector(document.querySelector('[data-room="'+b.dataset.r+'"]')))
 }
 $('sheet').onclick=underlayDialog
 $('dims').onclick=()=>{
 if(page===1){$('rulerMenu').hidden=!$('rulerMenu').hidden;return}
 dimensions=!dimensions;$('dims').setAttribute('aria-pressed',String(dimensions));$('dims').classList.toggle('active',dimensions);drawVector()
 const activePin=document.querySelector('.pin.pickedDevice')
 $('pins').innerHTML=drawPins(page===3||dimensions)
 if(activePin){
  const pin=$('pins').children[activePin.dataset.j]
  pin.classList.add('pickedDevice')
  pin.style.setProperty('--c',activePin.style.getPropertyValue('--c'))
  if(!dimensions)pin.innerHTML=$('iconPreview').innerHTML
 }
 drawLinks();selectionUI()}
 stage.addEventListener('pointermove',e=>{
  if(placingOpening()){
   if($('modal').matches(':modal')||e.target.closest('[data-tool],[data-use]'))return
   return showOpening(e.target.closest('#selectionUI,[data-hole],.bar,#hint')?null:candidate(coords(e)))
  }
  if(origin&&!$('modal').open)preview(coords(e))
 })
 stage.addEventListener('pointerleave',()=>{if(tool==='door'||tool==='window')showOpening()})
 setupShortcuts()
}

function setupShortcuts(){
 const tools={KeyW:'wall',KeyD:'door',KeyO:'window',KeyL:'dimension',KeyC:'calibrate'}
 const commands={Equal:'plus',NumpadAdd:'plus',Minus:'minus',NumpadSubtract:'minus',Digit0:'fit',Numpad0:'fit',Slash:'keys',F1:'keys'}
 const help=[
  ['Выделение',['Shift / Ctrl + клик','Добавить объект или снять выделение'],['Shift + перетаскивание','Выбрать рамкой со свободного места'],['Delete','Удалить выбранные объекты'],['Esc','Снять выделение']],
  ['На плане',['Число + Enter','Длина стены по направлению курсора'],['Ctrl + D','Дублировать'],['Ctrl + C / V','Копировать / вставить'],['Стрелки','Сдвинуть выбранный объект']],
  ['Планировка',['V','Редактирование'],['W','Стена'],['D','Дверь'],['O','Окно'],['L','Размерная линия'],['C','Калибровка'],['Alt','Удерживайте для отключения привязки'],['Esc','Выйти из инструмента']],
  ['В настройках объекта',['← ↑ ↓ →','Сдвинуть стену на шаг'],['← →','Сдвинуть проём вдоль стены на шаг'],['Shift + стрелка','Сдвиг на 10 шагов'],['R / F','Развернуть / отразить дверь'],['Delete','Удалить объект'],['Enter / Esc','Применить поле / закрыть']],
  ['Холст и проект',['+ / −','Масштаб'],['0','Вписать план'],['M','Показать или скрыть размеры'],['Ctrl + Z','Отменить'],['Ctrl + Shift + Z / Ctrl + Y','Повторить'],['Ctrl + S','Скачать проект JSON'],['? / F1','Быстрые клавиши']]
 ]
 $('keys').onclick=()=>popup('Быстрые клавиши','<small>Работают и в русской раскладке. На Mac вместо Ctrl можно использовать ⌘. Для сдвига выйдите из поля ввода.</small>'+help.map(([name,...rows])=>'<h3>'+name+'</h3>'+rows.map(([key,label])=>'<div class="keyRow"><span>'+label+'</span><kbd>'+key+'</kbd></div>').join('')).join(''))
 for(const [code,t] of Object.entries(tools)){
  const b=document.querySelector('[data-tool="'+t+'"]')
  b.title+=' · '+code.slice(-1)
 }
 for(const [id,key] of Object.entries({undo:'Ctrl+Z',redo:'Ctrl+Shift+Z',fit:'0',dims:'M',plus:'+',minus:'−'}))$(id).title+=' · '+key
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.altKey||document.body.classList.contains('lock'))return
  const editing=e.target.matches('input,select,textarea,[role=separator]')||e.target.isContentEditable
  const ctrl=e.ctrlKey||e.metaKey,code=e.code
  if(code==='KeyM'&&!editing&&!ctrl&&!$('modal').matches(':modal')){
   e.preventDefault()
   if(!e.repeat)$('dims').click()
   return
  }
  if(placingOpening()&&!editing&&!ctrl&&!e.shiftKey&&(tools[code]||code==='KeyV')){
   e.preventDefault()
   if(!e.repeat){closeDock();choose(tools[code]||'')}
   return
  }
  if($('modal').open){
   if($('deviceForm')&&ctrl&&!editing&&['KeyZ','KeyY'].includes(code)){e.preventDefault();$(code==='KeyY'||e.shiftKey?'redo':'undo').click();return}
   if(code==='Escape'&&$('dock').contains($('modal'))){closeDock();mode(false);return}
   if(!$('modal').contains(e.target)||!$('modal').querySelector('.fields'))return
   if($('ok')&&code==='Enter'&&(ctrl||!e.target.matches('button,select,textarea'))){
    e.preventDefault();if(!e.repeat)$('ok').click();return
   }
   if(editing||ctrl)return
   if((code==='KeyR'||code==='KeyF')&&$('reverse')){
    if(!e.repeat)$(code==='KeyR'?'reverse':'mirror').click()
   }else if(code==='Delete'&&$('removeObject')){
    if(!e.repeat)$('removeObject').click()
   }else return
   e.preventDefault();return
  }
  if(editing)return
  if(code==='Escape'){mode(false);return}
  if(document.onpointermove||document.onpointerup)return
  if(ctrl){
   if(!['KeyZ','KeyY','KeyS'].includes(code))return
   e.preventDefault()
   if(code==='KeyS'){if(!e.repeat)downloadProject();return}
   $(code==='KeyY'||e.shiftKey?'redo':'undo').click()
   return
  }
  if(code==='Enter'&&tool){e.preventDefault();mode(false);return}
  const action=e.key==='?'?'keys':commands[code]
  if(action){
   e.preventDefault()
   if(!e.repeat||action==='plus'||action==='minus')$(action).click()
  }else if(page===0&&!e.repeat&&!e.shiftKey&&(tools[code]||code==='KeyV')){
   e.preventDefault();mode(false)
   if(tools[code])choose(tools[code])
  }
 })
}

function underlayDialog(){
 let pending=s.img
 popup('Подложка',`
  <div id="underlayBox"><img id="underlayPreview" alt="Подложка плана"></div>
  <div class="row" id="underlayActions">
   <button id="bg">${icon('upload')}<span id="bgLabel"></span></button>
   <button id="removeBg">${icon('trash-2')}Удалить</button>
  </div>
  <input hidden type="file" id="bgFile" accept="image/png,image/jpeg">
  <div id="bgError" role="alert"></div>
  <div id="bgSettings">
   <label for="opacity">Прозрачность <output id="alpha"></output></label>
   <input id="opacity" type="range" min="0" max="100" value="${100-vplan().opacity}">
  </div>`, 'Сохранить',()=>{
    const opacity=100-num('opacity')
    if(pending!==s.img||opacity!==vplan().opacity)commit(()=>{
      s.img=pending
      vplan().opacity=opacity
    })
  })
 const file=$('bgFile'),preview=$('underlayPreview'),range=$('opacity')
 function refresh(){
  const empty=pending===blank
  $('underlayBox').hidden=$('removeBg').hidden=$('bgSettings').hidden=empty
  $('bgLabel').textContent=empty?'Загрузить подложку':'Заменить'
  if(!empty)preview.src=pending===demo.img?'furniture.svg':pending
  range.oninput()
 }
 range.oninput=()=>{
  $('alpha').textContent=range.value+' %'
  preview.style.opacity=(100-range.value)/100
 }
 $('removeBg').onclick=()=>{pending=blank;$('bgError').textContent='';refresh()}
 $('bg').onclick=()=>file.click()
 file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  file.value=''
  const buttons=[$('bg'),$('removeBg'),$('ok')]
  buttons.forEach(b=>b.disabled=true)
  try{
   const {image}=await readUnderlay(f)
   if(!file.isConnected)return
   pending=image
   if(range.value==='100')range.value=0
   $('bgError').textContent=''
   refresh()
  }catch{
   if(file.isConnected)$('bgError').textContent='Не удалось открыть изображение PNG или JPG.'
  }finally{buttons.forEach(b=>b.disabled=false)}
 }
 refresh()
}

function bindDrawingTool(b,name){
  let dragged=false
  if(['door','window'].includes(name)){
   b.style.touchAction='none'
   b.onpointerdown=e=>{
    if(e.button)return
    dragged=false
    b.setPointerCapture(e.pointerId)
    b.onpointermove=m=>{
     if(!dragged&&Math.hypot(m.clientX-e.clientX,m.clientY-e.clientY)<5)return
     if(!dragged)choose(name)
     dragged=true
     if(tool===name)showOpening(candidate(coords(m)))
    }
    b.onpointerup=b.onpointercancel=m=>{
     b.onpointermove=b.onpointerup=b.onpointercancel=null
     if(!dragged||tool!==name)return
     if(m.type==='pointerup'&&candidate(coords(m)))pointClick(m)
     else mode(false)
    }
   }
  }
  b.onclick=e=>{if(!dragged||!e.detail)tool===name?mode(false):choose(name)}
 }
