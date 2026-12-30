// Finished polygons run clockwise in screen coordinates. Walking the boundary
// with the room on the right gives the observer's left-to-right direction.
let surfaceView=null,roomSurfaces=[],surfaceZoom=1,surfacePan=[0,0]
function buildSurfaces(room,index,walls=vplan().walls){
 const rings=finishedRoom(room,walls)||[room.points],faces=[]
 for(const [j,source] of rings.entries()){
  const ring=(polygonArea(source)>0)===(j===0)?source:[...source].reverse()
  ring.forEach((a,k)=>{
   const b=ring[(k+1)%ring.length],len=distance(a,b)
   if(len<1)return
   const u=delta(a,b).map(t=>t/len)
   const along=p=>delta(a,p).reduce((n,t,d)=>n+t*u[d],0)
   const matches=[]
   for(const w of walls){
    if([w.a,w.b].some(p=>Math.abs(cross(u,delta(a,p))+w.t/2)>.1))continue
    const x=along(w.a),y=along(w.b)
    if(Math.min(len,Math.max(x,y))-Math.max(0,Math.min(x,y))<.1)continue
    matches.push({w,x,y,side:y>x?1:-1,start:Math.min(x,y),end:Math.max(x,y)})
   }
   matches.sort((a,b)=>a.start-b.start)
   matches.forEach(({w,x,side,start,end},n)=>{
    const l=n?Math.max(0,start):0,r=n===matches.length-1?len:Math.min(len,end)
    if(r-l<1)return
    const face={w,side,room:index,a:at({a,b},l),b:at({a,b},r),start:(l-x)*side,width:r-l}
    face.key=w.id+':'+side+':'+faces.filter(f=>f.w===w&&f.side===side).length
    faces.push(face)
   })
  })
 }
 const xs=rings[0].map(p=>p[0]),ys=rings[0].map(p=>p[1])
 const x=Math.min(...xs),y=Math.min(...ys)
 return {index,id:room.id,rings,faces,x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y,get ceiling(){return roomCeiling(room)}}
}
// Only the faces intersected by the opening constrain its top edge.
function openingCeiling(w,h,surfaces=roomSurfaces){
 let limit=Infinity
 for(const r of surfaces)for(const f of r.faces){
  if(f.w.id!==w.id)continue
  const x=faceX(f,h.d)
  if(x+h.size/2>0&&x-h.size/2<f.width)limit=Math.min(limit,r.ceiling)
 }
 return limit
}
const faceX=(f,d)=>(d-f.start)*f.side
const faceD=(f,x)=>f.start+x*f.side
function faceOpenings(f){
 return openings(f.w).map(o=>({...o,x:faceX(f,o.d)})).filter(o=>o.x+o.size/2>0&&o.x-o.size/2<f.width)
}
function deviceFace(a){
 const m=a[4]
 if(!m?.wid)return null
 const d=m.offset+(openingBy(m.hole)?.d||0)
 for(const r of roomSurfaces){
  const face=r.faces.find(f=>f.w.id===m.wid&&f.side===m.side&&faceX(f,d)>=-1&&faceX(f,d)<=f.width+1)
  if(face)return face
 }
}
function surfaceHit(e){
 const p=coords(e,false),scale=$('plan').clientWidth/vplan().width
 let best,score=Infinity
 for(const r of roomSurfaces)for(const f of r.faces){
  const hit=projection(f,p)
  if(hit.gap>f.w.t/2+6/scale||hit.gap>=score)continue
  const side=projection(f.w,p)
  if(side.side!==f.side&&side.gap>f.w.t/2+1)continue
  best={r,f};score=hit.gap
 }
 if(best)return best
 const r=roomSurfaces.find(r=>roomContains(r.rings,p))
 return r?{r}:null
}
const ringPath=r=>r.rings.map(ring=>'M'+ring.join('L')+'Z').join('')
function faceArrow(f,size){
 const p=at(f,f.width/2,size*.22),q=at(f,f.width/2,size)
 const v=at(f,f.width/2-size*.18,size*.47),b=at(f,f.width/2+size*.18,size*.47)
 return '<path d="M'+q+'L'+p+'M'+v+'L'+p+'L'+b+'" fill="none" stroke="#6848ed" stroke-width="2" vector-effect="non-scaling-stroke"/>'
}
function faceLine(f,extra=''){
 return '<line x1="'+f.a[0]+'" y1="'+f.a[1]+'" x2="'+f.b[0]+'" y2="'+f.b[1]+'" vector-effect="non-scaling-stroke" '+extra+'/>'
}
function previewFace(e){
 const svg=$('facePreview')
 svg.replaceChildren()
 if(page!==1||surfaceView||e.buttons||selected!=null||e.target.closest('.pin,.bar,#mountLines,#statusPanel'))return
 const hit=surfaceHit(e)
 if(!hit)return
 const {r,f}=hit,v=vplan(),k=v.width/$('plan').clientWidth
 svg.setAttribute('viewBox','0 0 '+v.width+' '+v.height)
 svg.innerHTML='<path d="'+ringPath(r)+'" fill="#6848ed" fill-opacity=".09" fill-rule="evenodd"/>'+(f?faceLine(f,'stroke="#6848ed" stroke-width="4"')+faceArrow(f,25*k):'')
 const tip=$('objectTip'),rect=stage.getBoundingClientRect()
 tip.textContent=roomTitle(r.index)+(f?' · '+objectName(f.w)+' · '+lengthText(f.width):'')
 tip.hidden=false
 tip.style.left=Math.max(0,Math.min(e.clientX-rect.left+14,rect.width-tip.offsetWidth-5))+'px'
 tip.style.top=Math.max(5,e.clientY-rect.top-tip.offsetHeight-12)+'px'
}
function openSurface(r,f){
 closeDock();mode(false)
 surfaceView=r?{id:r.id,kind:f?'Стены':'Потолок',key:f?.key||r.faces[0]?.key}:null
 surfaceZoom=1;surfacePan=[0,0]
 studio()
}
function surfaceOf(i){
 const a=s.items[markerIndex(i)],f=deviceFace(a)
 const r=roomSurfaces[f?.room??roomOf(i)]
 return {r,f,kind:f?'Стены':(a[4]?.kind==='Потолок'||mountInfo(a)[0]==='ceiling')?'Потолок':null}
}
function currentRoom(){return roomSurfaces.find(r=>r.id===surfaceView?.id)}
function currentFace(){return surfaceView?.kind==='Стены'?currentRoom()?.faces.find(f=>f.key===surfaceView.key):null}
function rotateFace(step){
 const r=currentRoom(),n=r.faces.indexOf(currentFace())
 if(n>=0)openSurface(r,r.faces[(n+step+r.faces.length)%r.faces.length])
}
function miniPlan(r,f){
 const unit=Math.max(r.width,r.height)/120,pad=unit*21
 let html='<svg viewBox="'+[r.x-pad,r.y-pad,r.width+pad*2,r.height+pad*2].join(' ')+'"><path d="'+ringPath(r)+'" fill="#f0edff" fill-rule="evenodd"/>'
 for(const face of r.faces){
  html+=faceLine(face,'class="miniWall"')
  for(const o of faceOpenings(face))html+=faceLine({a:at(face,o.x-o.size/2),b:at(face,o.x+o.size/2)},'stroke="'+(o.kind==='Окно'?'#83cffa':'white')+'" stroke-width="4"')
 }
 if(f){
  html+=faceLine(f,'stroke="#6848ed" stroke-width="5"')+faceArrow(f,unit*22)
  for(const [d,label] of [[0,'Л'],[f.width,'П']]){
   const [x,y]=at(f,d,-unit*10)
   html+='<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" fill="#5534df" font-size="'+unit*11+'">'+label+'</text>'
  }
 }
 return html+r.faces.map((face,j)=>faceLine(face,'class="miniHit" data-face="'+j+'"')).join('')+'</svg>'
}
function surfaceDevices(){
 const r=currentRoom(),f=currentFace()
 return s.items.flatMap((a,i)=>{
  const loc=surfaceOf(i)
  return loc.r===r&&loc.kind===surfaceView.kind&&(!f||loc.f===f)?[i]:[]
 })
}
function surfaceSummary(){
 const r=currentRoom(),f=currentFace(),ids=surfaceDevices()
 const stat=(k,v)=>'<div><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>'
 $('context').innerHTML='<h2>'+esc(f?objectName(f.w):surfaceView.kind)+'</h2><div id="deviceSummary">'+stat('Помещение',roomTitle(r.index))+
  (f?stat('Длина',lengthText(f.width))+stat('Высота',lengthText(r.ceiling))+stat('Материал',f.w.material||'Не задан'):stat('Площадь',units(roomList[r.index].area)+' м²'))+
  '<hr><h3>Устройства · '+ids.length+'</h3>'+families.map((family,g)=>{
   const count=ids.filter(i=>deviceGroup(s.items[i])===g).length
   return count?stat(family[4],count):''
  }).join('')+'</div>'
}
function paintRoom(){
 const panel=$('roomView'),r=currentRoom(),f=currentFace()
 panel.hidden=!r
 stage.classList.toggle('inRoom',!!r)
 $('facePreview').replaceChildren()
 $('objectTip').hidden=true
 if(!r){panel.replaceChildren();$('scale').textContent=Math.round(z*100)+'%';return}
 const tabs=['Потолок','Стены']
 panel.innerHTML='<div class="roomHeader">'+backButton('exitRoom',roomTitle(r.index),'К плану квартиры')+
 '<div id="surfaceTabs">'+tabs.map(t=>'<button data-kind="'+t+'" aria-pressed="'+(surfaceView.kind===t)+'">'+t+'</button>').join('')+'</div></div>'+
 '<div id="surfaceArea"><svg id="elevation"></svg><div id="facePins"></div></div>'+
 (f?'<button id="prevFace" title="Предыдущая стена">‹</button><button id="nextFace" title="Следующая стена">›</button>':'')+
 '<div id="roomMini">'+miniPlan(r,f)+'</div><div id="surfaceNotice"></div>'
 $('exitRoom').onclick=()=>openSurface()
 for(const b of $('surfaceTabs').children)b.onclick=()=>{
  const key=surfaceView.key
  openSurface(r,b.dataset.kind==='Стены'?r.faces.find(v=>v.key===key):null)
  surfaceView.key=key
 }
 for(const line of $('roomMini').querySelectorAll('[data-face]'))line.onclick=()=>openSurface(r,r.faces[+line.dataset.face])
 if(f){$('prevFace').onclick=()=>rotateFace(-1);$('nextFace').onclick=()=>rotateFace(1)}
 paintSurface()
}
// Mount coordinates remain centres, including projects saved before scaled frames.
const sectionMM=80
function frameHalf(a,d=a[5]){
 if(deviceGroup(a)!==5)return [0,0]
 const half=sectionMM/2,n=d?.sections||1
 return d?.vertical?[half,n*half]:[n*half,half]
}
function frameFits(face,left,height,[rx,ry]){
 const ceiling=roomSurfaces[face.room].ceiling
 return left>=rx-.5&&left<=face.width-rx+.5&&height>=ry&&height<=ceiling-ry&&
  !faceOpenings(face).some(o=>Math.abs(left-o.x)<o.size/2+rx-.001&&height+ry>o.sill&&height-ry<o.sill+o.h)
}
function surfacePoint(i){
 const a=s.items[i],f=currentFace(),m=a[4]
 return f?[faceX(f,m.offset+(openingBy(m.hole)?.d||0)),currentRoom().ceiling-m.height]:locate(a)
}
function surfaceBounds(){
 const r=currentRoom(),f=currentFace()
 return f?[0,0,f.width,r.ceiling]:[r.x,r.y,r.width,r.height]
}
function paintSurface(){
 const svg=$('elevation'),r=currentRoom(),f=currentFace()
 if(!svg||!r)return
 const [x,y,w,h]=surfaceBounds()
 const pad=Math.max(w,h)*.075
 svg.setAttribute('viewBox',[x-pad,y-pad,w+pad*2,h+pad*2].join(' '))
 svg.style.transform='translate('+surfacePan[0]+'px,'+surfacePan[1]+'px) scale('+surfaceZoom+')'
 const outline='fill="white" stroke="#515b70" stroke-width="4" vector-effect="non-scaling-stroke"'
 let art=''
 if(f){
  art='<rect width="'+w+'" height="'+h+'" '+outline+'/>'
  for(const o of faceOpenings(f)){
   const win=o.kind==='Окно',left=o.x-o.size/2,top=h-o.sill-o.h
   art+='<g data-opening="'+o.id+'" transform="translate('+left+' '+top+')" stroke="#8695ae" stroke-width="12"><rect width="'+o.size+'" height="'+o.h+'" fill="'+(win?'#e2f3ff':'#f6f6fb')+'"/>'
   if(win)art+='<path d="M'+o.size/2+' 0V'+o.h+'M-35 '+o.h+'h'+(o.size+70)+'" stroke-width="24"/>'
   else art+='<path d="M0 '+o.h+'h'+o.size+'" stroke-width="25"/>'
   art+='</g>'
  }
 }else{
  art='<path d="'+ringPath(r)+'" fill-rule="evenodd" '+outline+'/>'
  art+=r.faces.map((face,j)=>faceLine(face,'class="miniHit" data-face="'+j+'"')).join('')
 }
 svg.innerHTML=art
 svg.querySelectorAll('[data-face]').forEach(line=>line.onclick=()=>{if(selected==null&&line.isConnected)openSurface(r,r.faces[+line.dataset.face])})
 const pins=$('facePins')
 pins.replaceChildren()
 const point=p=>{
  const t=new DOMPoint(...p).matrixTransform(svg.getScreenCTM()),box=svg.parentElement.getBoundingClientRect()
  return [t.x-box.left,t.y-box.top]
 }
 function add(tag,cl,p,html){
  const el=document.createElement(tag),[u,v]=point(p)
  el.className=cl;el.style.left=u+'px';el.style.top=v+'px';el.innerHTML=html
  pins.append(el)
  return el
 }
 if(f&&rulerMode!=='off'){
  add('span','faceSize',[w/2,-pad/2],lengthText(w))
  add('span','faceSize vertical',[-pad/2,h/2],lengthText(h))
 }
 const selectedPin=$('pins').querySelector('.pickedDevice')
 for(const i of surfaceDevices()){
  const a=s.items[i]
  if(frameFor(a))continue
  const p=surfacePoint(i),look=deviceLook(a),half=frameHalf(a)
  const active=+selectedPin?.dataset.j===i
  const b=add('button','facePin'+(active?' chosen':''),p,icon(look.icon))
  b.onpointerenter=()=>hoverMarker(i)
  b.onpointerleave=leaveMarker
  b.classList.toggle('dimmed',!!$('pins').children[i]?.classList.contains('dimmed'))
  b.dataset.index=i;b.title=deviceName(i);b.style.setProperty('--c',look.color)
  if(deviceGroup(a)===5){
   b.classList.add('faceFrame')
   const scale=svg.getScreenCTM().a
   b.style.width=2*half[0]*scale+'px'
   b.style.height=2*half[1]*scale+'px'
   b.style.setProperty('--section',sectionMM*scale+'px')
   b.title+=' · '+lengthText(half[0]*2)+' × '+lengthText(half[1]*2)
   if(a[5]?.vertical)b.classList.add('verticalFrame')
   b.innerHTML=Array.from({length:a[5]?.sections||1},(_,slot)=>{
    const child=s.items.find(j=>j[5]?.frame===i&&j[5].slot===slot)
    return '<span data-section="'+slot+'">'+icon(child?deviceLook(child).icon:'plus')+'</span>'
   }).join('')
  }
  if((active||rulerMode==='all')&&rulerMode!=='off'&&!a[4]?.hole){
   const limits=f?[0,w,0,h]:roomLimits(r.rings,p)
   if(f)for(const o of faceOpenings(f)){
    if(half[0]&&(h-p[1]+half[1]<=o.sill||h-p[1]-half[1]>=o.sill+o.h))continue
    if(o.x+o.size/2<=p[0])limits[0]=Math.max(limits[0],o.x+o.size/2)
    if(o.x-o.size/2>=p[0])limits[1]=Math.min(limits[1],o.x-o.size/2)
   }
   limits.forEach((edge,k)=>{
    if(!Number.isFinite(edge)||(!active&&(k===1||k===(f?2:3))))return
    const axis=k>>1,q=p.slice(),start=p.slice()
    start[axis]+=(k%2?1:-1)*half[axis]
    q[axis]=edge
    svg.insertAdjacentHTML('beforeend',faceLine({a:start,b:q},'stroke="#7151ec" stroke-dasharray="4 4" pointer-events="none"'))
    q[axis]=(edge+start[axis])/2
    const input=add('input','faceGap',q,'')
    const pixels=Math.abs(point(start)[axis]-point(q)[axis])
    const minGap=axis===0?47:32
    if(pixels<minGap)input.style[axis===0?'left':'top']=point(start)[axis]+(k%2?1:-1)*minGap+'px'
    input.defaultValue=lengthLabel(Math.abs(edge-p[axis])-half[axis])
    input.placeholder=lengthUnit()
    input.title=['Слева','Справа',f?'От потолка':'Сверху',f?'От пола':'Снизу'][k]+', '+lengthUnit()
    input.onfocus=()=>input.select()
    input.onkeydown=e=>{
     if(!['Enter','Escape'].includes(e.key))return
     e.preventDefault();e.stopPropagation()
     if(e.key==='Escape')input.value=input.defaultValue
     input.blur()
    }
    input.onchange=()=>{
     const n=Number(input.value.replace(',','.'))*unitScale()
     if(!input.value.trim()||!Number.isFinite(n)||n<0)return paintSurface()
     q[axis]=edge+(k%2?-1:1)*(n+half[axis])
     if(!saveSurfacePoint(a[0],i,q))paintSurface()
    }
   })
  }
 }
 $('scale').textContent=Math.round(surfaceZoom*100)+'%'
}
function saveSurfacePoint(t,i,p){
 const r=currentRoom(),f=currentFace(),v=vplan()
 const warn=text=>{$('surfaceNotice').textContent=text;return false}
 const half=frameHalf(i==null?[t]:s.items[i])
 if(f){
  if(half[0]&&!frameFits(f,mm(p[0]),mm(r.ceiling-p[1]),half))return warn('Рамка выходит за край стены или попадает в проём')
  if(p[0]<0||p[0]>f.width||p[1]<0||p[1]>r.ceiling)return warn('Выберите точку на стене')
  if(faceOpenings(f).some(o=>Math.abs(p[0]-o.x)<o.size/2&&r.ceiling-p[1]>=o.sill&&r.ceiling-p[1]<o.sill+o.h))return warn('Точка попадает в проём')
 }else if(!roomContains(r.rings,p)||half[0]&&roomLimits(r.rings,p).some((edge,k)=>Math.abs(edge-p[k>>1])<half[k>>1]))return warn('Выберите точку внутри помещения')
 const d=f?mm(faceD(f,p[0])):0
 const world=f?at(f.w,d,f.side*f.w.t/2):p
 const x=world[0]*100/v.width,y=world[1]*100/v.height
 mode(false)
 commit(()=>{
  if(i==null)i=s.items.push(makeDevice(t,x,y))-1
  const a=s.items[i]
  a[1]=x;a[2]=y
  a[4]={orientation:0,comment:a[4]?.comment||'',kind:f?'Стена':surfaceView.kind,wid:f?.w.id||0,side:f?.side||1,hole:0,offset:d,height:f?mm(r.ceiling-p[1]):r.ceiling}
  if(f)Object.assign(a[4],{faceKey:f.key,left:mm(p[0])})
  a[5]={label:deviceName(i),...a[5],room:r.id}
  if(deviceGroup(a)===5)syncFrame(i)
 })
 inspectDevice(i)
 return true
}
function roomPointer(e,card){
 const pin=e.target.closest('.facePin'),area=$('surfaceArea')
 if(lockedLayers.has('pins')&&(card||pin||selected!=null))return
 if(!card&&!area.contains(e.target)||e.target.closest('input'))return
 const i=pin&&selected==null?+pin.dataset.index:null
 const t=card?+card.dataset.t:i!=null?s.items[i][0]:selected
 const start=surfacePan.slice()
 const snapTargets=surfaceDevices().filter(j=>j!==i&&!frameFor(s.items[j])).map(surfacePoint)
 const [x,y,w,h]=surfaceBounds()
 snapTargets.push([x+w/2,y+h/2])
 const grab=i!=null&&deviceGroup(s.items[i])===5?new DOMPoint(e.clientX,e.clientY).matrixTransform($('elevation').getScreenCTM().inverse()):null
 const origin=grab?surfacePoint(i):null
 let moved=false,ghost
 function local(m){
  const pt=new DOMPoint(m.clientX,m.clientY).matrixTransform($('elevation').getScreenCTM().inverse())
  const p=grab?[pt.x-grab.x+origin[0],pt.y-grab.y+origin[1]]:[pt.x,pt.y],svg=$('elevation')
  svg.querySelectorAll('.alignGuide').forEach(line=>line.remove())
  if(!m.altKey)for(const axis of [0,1]){
   let gap=6/svg.getScreenCTM().a,best
   for(const target of snapTargets){
    const d=Math.abs(target[axis]-p[axis])
    if(d<gap){gap=d;best=target[axis]}
   }
   if(best===undefined)continue
   p[axis]=best
   const a=[x,y],b=[x+w,y+h]
   a[axis]=b[axis]=best
   svg.insertAdjacentHTML('beforeend',faceLine({a,b},'class="alignGuide" stroke="#e44f86" stroke-dasharray="4 3" pointer-events="none"'))
  }
  return p
 }
 document.onpointermove=m=>{
  const dx=m.clientX-e.clientX,dy=m.clientY-e.clientY
  if(!moved&&Math.hypot(dx,dy)<4)return
  moved=true
  if(t==null){surfacePan=[start[0]+dx,start[1]+dy];paintSurface();return}
  if(!ghost){
   ghost=document.createElement('div');ghost.className='roomGhost';ghost.innerHTML=badge(t)
   const half=frameHalf(i==null?[t]:s.items[i])
   if(half[0]){
    const scale=$('elevation').getScreenCTM().a
    ghost.replaceChildren()
    Object.assign(ghost.style,{width:2*half[0]*scale+'px',height:2*half[1]*scale+'px',padding:0,border:'1px solid #6848ed',borderRadius:'2px',background:'#e7e2ffbb'})
   }
   document.body.append(ghost)
  }
  const p=local(m)
  const pt=new DOMPoint(...p).matrixTransform($('elevation').getScreenCTM())
  ghost.style.left=pt.x+'px';ghost.style.top=pt.y+'px'
 }
 document.onpointercancel=()=>{area.querySelectorAll(".alignGuide").forEach(line=>line.remove());ghost?.remove();document.onpointerup=document.onpointermove=document.onpointercancel=null}
 document.onpointerup=m=>{
  document.onpointercancel()
  if(!moved&&card)return selectDeviceType(t)
  if(i!=null&&!moved){
   if($('pickLink')?.offsetWidth)return $('pickLink').choose(i)
   return inspectDevice(i)
  }
  if(t==null){if(!moved&&!e.target.closest('[data-face]'))closeDock();return}
  const target=document.elementFromPoint(m.clientX,m.clientY)
  if(!area.contains(target))return
  const slot=target.closest('[data-section]')
  if(slot&&familyOf(t)<2){
   const frame=+slot.closest('.facePin').dataset.index,n=+slot.dataset.section
   if(s.items.some(a=>a[5]?.frame===frame&&a[5].slot===n)){$('surfaceNotice').textContent='Секция уже занята';return}
   let id=i
   mode(false)
   commit(()=>{
    const parent=s.items[frame]
    if(id==null)id=s.items.push(makeDevice(t,parent[1],parent[2]))-1
    const a=s.items[id]
    a[5]={label:deviceName(id),...a[5],frame,slot:n}
    syncFrame(frame)
   })
   return inspectDevice(id)
  }
  const point=local(m)
  area.querySelectorAll('.alignGuide').forEach(line=>line.remove())
  saveSurfacePoint(t,i,point)
 }
}
function setupRooms(){
 $('plan').insertAdjacentHTML('beforeend','<svg id="facePreview"></svg>')
 stage.insertAdjacentHTML('beforeend','<div id="roomView" hidden></div>')
 stage.addEventListener('pointermove',previewFace)
 stage.addEventListener('pointerleave',()=>$('facePreview').replaceChildren())
 stage.addEventListener('dblclick',e=>{
  const pin=e.target.closest('.pin')
  if(page!==1||!pin||surfaceView)return
  const i=+pin.dataset.j,{r,f,kind}=surfaceOf(i)
  if(r&&kind){openSurface(r,f);inspectDevice(i)}
 })
 document.addEventListener('keydown',e=>{
  if(!surfaceView||e.target.matches('input,textarea,select')||$('modal').matches(':modal'))return
  if(e.key==='Escape'&&!$('modal').open&&selected==null){e.stopImmediatePropagation();openSurface()}
  if(currentFace()&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();rotateFace(e.key==='ArrowLeft'?-1:1)
  }
 },true)
 for(const id of ['plus','minus','fit']){
  const b=$(id),old=b.onclick
  b.onclick=e=>{
   if(!surfaceView)return old(e)
   if(id==='fit'){surfacePan=[0,0];surfaceZoom=1}
   else surfaceZoom=Math.min(5,Math.max(.5,surfaceZoom+(id==='plus'?.2:-.2)))
   paintSurface()
  }
 }
 stage.addEventListener('wheel',e=>{
  if(!surfaceView)return
  e.preventDefault();e.stopImmediatePropagation()
  $(e.deltaY<0?'plus':'minus').click()
 },{capture:true,passive:false})
 new ResizeObserver(()=>{if(surfaceView)paintSurface()}).observe(stage)
}

// Keep legacy axis offsets for exports. Rebuild them from the room-facing
// left edge after editing walls, including changes to adjacent wall thickness.
function reanchorSurfaces(previous){
 const v=vplan()
 if(!v||!previous?.vector||previous.vector.width!==v.width||!s.items.some(a=>a[4]?.faceKey))return
 if(JSON.stringify(previous.vector.walls)===JSON.stringify(v.walls))return
 const roomsNow=usableRooms(v.walls).map((room,i)=>buildSurfaces(room,i))
 for(const [i,a] of s.items.entries()){
  const m=a[4]
  if(!m?.faceKey||!m.wid||frameFor(a))continue
  const f=roomsNow.find(r=>r.id===a[5]?.room)?.faces.find(f=>f.key===m.faceKey)
  if(!f||m.left>f.width+.5)continue
  m.offset=mm(faceD(f,m.left))
  if(deviceGroup(a)===5)syncFrame(i)
 }
}
function faceProblems(){
 const issues=[]
 for(const [i,a] of s.items.entries()){
  const m=a[4]
  if(!m?.faceKey||frameFor(a))continue
  const f=deviceFace(a)
  if(!f||roomSurfaces[f.room].id!==a[5]?.room||f.key!==m.faceKey||m.left>f.width+.5||m.height>roomSurfaces[f.room].ceiling)
   issues.push(deviceName(i)+' — проверьте границы поверхности')
  else if(deviceGroup(a)===5&&!frameFits(f,faceX(f,m.offset),m.height,frameHalf(a)))issues.push(deviceName(i)+' — проверьте края рамки')
  else if(openings(f.w).some(o=>Math.abs(o.d-m.offset)<o.size/2&&m.height>=o.sill&&m.height<o.sill+o.h))
   issues.push(deviceName(i)+' — точка попала в проём')
 }
 return issues
}
function faceLocation(i){
 const a=s.items[i],m=a[4],f=deviceFace(a),r=roomSurfaces[f.room]
 return '<h3>'+esc(roomTitle(f.room))+' · '+esc(objectName(f.w))+'</h3>'+
  lengthField('fromLeft','От левого края',faceX(f,m.offset),0,mm(f.width))+
  lengthField('fromFloor','От чистового пола',m.height,0,r.ceiling)
}
function readFaceLocation(i){
 const a=s.items[i],f=deviceFace(a),r=roomSurfaces[f.room]
 return d=>{
  const left=readLength('fromLeft'),height=readLength('fromFloor')
  if(faceOpenings(f).some(o=>Math.abs(o.x-left)<o.size/2&&height>=o.sill&&height<o.sill+o.h))throw Error('Точка попадает в проём')
  const mount={...a[4],faceKey:f.key,left,height,offset:mm(faceD(f,left)),comment:$('comment').value.trim()}
  d.room=r.id
  return {mount,point:at(f.w,mount.offset,f.side*f.w.t/2)}
 }
}
