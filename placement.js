// Intersect the horizontal and vertical through a point with the finished room contour.
function roomLimits(rings,p){
 const limits=[-Infinity,Infinity,-Infinity,Infinity]
 for(const ring of rings)ring.forEach((a,i)=>{
  const b=ring[(i+1)%ring.length]
  for(const axis of [0,1]){
   const k=1-axis
   if((a[k]>p[k])===(b[k]>p[k]))continue
   const t=a[axis]+(b[axis]-a[axis])*(p[k]-a[k])/(b[k]-a[k])
   if(t<p[axis])limits[2*axis]=Math.max(limits[2*axis],t)
   else limits[2*axis+1]=Math.min(limits[2*axis+1],t)
  }
 })
 return limits
}
function roomContains(rings,p){
 let inside=false
 for(const ring of rings)ring.forEach((a,i)=>{
  const b=ring[(i+1)%ring.length]
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))inside=!inside
 })
 return inside
}
function finishedRoom(room,walls=vplan().walls){
 if(!room)return null
 if(room.finished)return room.finished
 try{
  const parts=polygonClipping.difference([room.points],...walls.flatMap(w=>wallPieces(w,walls).map(r=>[r])))
  return parts.sort((a,b)=>Math.abs(polygonArea(b[0]))-Math.abs(polygonArea(a[0])))[0]
 }catch{return [room.points]}
}
function placementView(root,wall,ceiling,room){
 if(!root.querySelector('.mapBox')){
  root.innerHTML='<div class="mapBox"><div class="mapHead">Размеры в '+lengthUnit()+'<button title="Развернуть" aria-label="Развернуть">'+icon('maximize')+'</button></div><div class="mapArea"></div><small></small></div>'
  const wrap=root.firstChild,expand=wrap.querySelector('button')
  expand.onclick=()=>{
   if(wrap.parentElement===root){
    const dialog=document.createElement('dialog')
    dialog.className='largeMap'
    $('modal').append(dialog)
    dialog.append(wrap)
    expand.innerHTML='Готово'
    expand.setAttribute('aria-label','Готово')
    dialog.onclose=()=>{root.append(wrap);dialog.remove();expand.innerHTML=icon('maximize');expand.setAttribute('aria-label','Развернуть')}
    dialog.onkeydown=e=>e.stopPropagation()
    dialog.showModal()
   }else wrap.parentElement.close()
  }
  wrap.redraw=()=>drawPlacement(wrap,wall,ceiling,room)
 }
 root.firstChild.redraw()
}
function drawPlacement(wrap,w,ceiling,room){
 const box=wrap.querySelector('.mapArea'),note=wrap.querySelector('small')
 const height=ceiling()
 const p=w?[readLength('offset'),height-readLength('height')]:[readLength('deviceX'),readLength('deviceY')]
 const rings=w?[[[0,0],[lengthOf(w),0],[lengthOf(w),height],[0,height]]]:finishedRoom(room())
 note.textContent=''
 if(!rings){
  box.replaceChildren()
  note.textContent='Для развёртки выберите замкнутое помещение.'
  return
 }
 const xs=rings[0].map(a=>a[0]),ys=rings[0].map(a=>a[1])
 const x=Math.min(...xs),y=Math.min(...ys),width=Math.max(...xs)-x,h=Math.max(...ys)-y
 let limits=roomLimits(rings,p),shapes=''
 if(w){
  const face=wallRuns(w,vplan().walls).find(f=>f.side===num('side'))
  const [l,r]=face?.spans.find(([a,b])=>a<=p[0]&&p[0]<=b)||[0,width]
  limits=[l,r,0,height]
  for(const o of openings(w)){
   const a=o.d-o.size/2,b=o.d+o.size/2
   shapes+='<rect x="'+a+'" y="'+(height-o.sill-o.h)+'" width="'+o.size+'" height="'+o.h+'" fill="'+(o.kind==='Окно'?'#cceaff':'#e9eaf2')+'" stroke="#8993ac" vector-effect="non-scaling-stroke"/>'
   if(b<=p[0])limits[0]=Math.max(limits[0],b)
   else if(a>=p[0])limits[1]=Math.min(limits[1],a)
   else if(height-p[1]>=o.sill&&height-p[1]<=o.sill+o.h)note.textContent='Точка попадает в проём'
  }
 }
 const visible=!!w||roomContains(rings,p)
 if(!visible)note.textContent='Точка вне помещения. Нажмите внутри контура для переноса.'
 const path=rings.map(r=>'M'+r.join('L')+'Z').join('')
 const guides=visible?'<path d="M'+limits[0]+','+p[1]+'H'+limits[1]+'M'+p[0]+','+limits[2]+'V'+limits[3]+'" stroke="#7148ea" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>':''
 box.innerHTML='<svg viewBox="'+[x,y,width,h].join(' ')+'"><path d="'+path+'" fill="white" fill-rule="evenodd" stroke="#616b83" stroke-width="2" vector-effect="non-scaling-stroke"/>'+shapes+guides+'</svg>'
 const svg=box.firstChild
 function move([a,b]){
  if(!w&&!roomContains(rings,[a,b])){note.textContent='Точка выходит за контур';return}
  if(w){
   $('offset').value=displayLength(Math.max(0,Math.min(width,a)))
   $('height').value=displayLength(Math.max(0,Math.min(height,height-b)))
   $('height').oninput()
  }else{
   $('deviceX').value=displayLength(a);$('deviceY').value=displayLength(b)
  }
  wrap.redraw()
 }
 if(visible){
  const dot=document.createElement('span')
  dot.className='mapDot'
  box.append(dot)
  const placeDot=()=>{
   const matrix=svg.getScreenCTM()
   if(!matrix)return
   const pt=new DOMPoint(...p).matrixTransform(matrix),rect=box.getBoundingClientRect()
   dot.style.left=pt.x-rect.left+'px';dot.style.top=pt.y-rect.top+'px'
  }
  placeDot()
  wrap.observer?.disconnect()
  wrap.observer=new ResizeObserver(placeDot);wrap.observer.observe(svg)
  limits.forEach((edge,k)=>{
   const input=document.createElement('input'),axis=k>>1
   input.inputMode='decimal'
   input.className='gapField gap'+k
   input.value=lengthLabel(Math.abs(p[axis]-edge))
   input.setAttribute('aria-label',['Слева','Справа',w?'От потолка':'Сверху',w?'От пола':'Снизу'][k]+', '+lengthUnit())
   input.onfocus=()=>input.select()
   input.oninput=e=>e.stopPropagation()
   input.onchange=()=>{
    const n=Number(input.value.replace(/\s/g,'').replace(',','.'))*unitScale()
    if(!input.value.trim()||!Number.isFinite(n)||n<0||n>Math.ceil(limits[axis*2+1]-limits[axis*2])){wrap.redraw();return}
    const point=p.slice()
    point[axis]=edge+(k%2?-n:n)
    move(point)
   }
   input.onkeydown=e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape'){e.stopPropagation();e.preventDefault();wrap.redraw()}}
   box.append(input)
  })
 }
 box.onpointerdown=e=>{
  if(e.target.closest('input')||e.button)return
  e.preventDefault()
  box.setPointerCapture(e.pointerId)
  const drag=ev=>{
   const pt=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(box.firstChild.getScreenCTM().inverse())
   move([pt.x,pt.y])
  }
  box.onpointermove=drag
  box.onpointerup=box.onpointercancel=()=>box.onpointermove=null
  if(e.target!==box.lastElementChild&&e.target.classList.contains('mapDot'))return
  drag(e)
 }
}
