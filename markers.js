let rulerMode='one',hoverDevice=null,dragMount=null,hoverTimer
const rulerNames={off:'Скрыть размеры',one:'Размеры выбранного устройства',all:'Размеры всех устройств',plan:'Размеры планировки'}
function deviceRuler(){
 const control=$('dims')
 control.insertAdjacentHTML('afterend','<div id="rulerMenu" hidden>'+Object.entries(rulerNames).map(([key,text])=>'<button data-ruler="'+key+'">'+text+'</button>').join('')+'</div>')
 $('rulerMenu').onclick=e=>{
  const choice=e.target.closest('button')
  if(!choice)return
  rulerMode=choice.dataset.ruler
  $('rulerMenu').hidden=true
  updateRuler()
  if(surfaceView){paintSurface();return}
  drawVector()
  drawMounts()
 }
 document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#dims,#rulerMenu'))$('rulerMenu').hidden=true
 })
 $('plan').insertAdjacentHTML('beforeend','<div id="mountLines"></div>')
 new ResizeObserver(()=>drawMounts()).observe($('plan'))
}
function updateRuler(){
 const active=page===1?rulerMode!=='off':dimensions
 $('dims').classList.toggle('active',active)
 $('dims').setAttribute('aria-pressed',String(active))
 $('dims').title=(page===1?rulerNames[rulerMode]:'Показать размеры')+' · M'
 for(const b of $('rulerMenu').children)b.setAttribute('aria-pressed',String(b.dataset.ruler===rulerMode))
}
function mountInfo(a){
 const m=a[4]||{},w=wallBy(m.wid)
 if(deviceGroup(a)===5)return ['frame','Рамка']
 if(frameFor(a))return ['slot','В рамке']
 if(openingBy(m.hole))return ['hole',openingBy(m.hole).kind]
 if(w)return ['wall','Стена']
 if(m.kind==='Потолок'||(!a[4]&&deviceGroup(a)===2))return ['ceiling','Потолок']
 return ['free','Произвольное']
}
function markDevices(){
 clearTimeout(hoverTimer)
 hoverDevice=null;dragMount=null
 $('rulerMenu').hidden=true
 updateRuler()
 for(const pin of $('pins').children){
  const i=+pin.dataset.j,a=s.items[i],m=a[4],w=wallBy(m?.wid)
  const [shape,label]=mountInfo(a)
  pin.dataset.shape=shape
  if(shape==='frame'){
   const [rx,ry]=frameHalf(a)
   pin.style.setProperty('--fw',rx*2)
   pin.style.setProperty('--fh',w?sectionMM:ry*2)
   pin.style.setProperty('--split',!w&&a[5]?.vertical?'to bottom':'to right')
  }
  pin.dataset.hint=deviceName(i)+' · '+label
  pin.setAttribute('aria-label',pin.dataset.hint)
  if(page===1)pin.removeAttribute('title')
  if(w)pin.style.setProperty('--angle',(Math.atan2(w.b[1]-w.a[1],w.b[0]-w.a[0])+(m.side===-1?Math.PI:0))+'rad')

  pin.onpointerenter=pin.onfocus=()=>hoverMarker(i)
  pin.onpointerleave=pin.onblur=leaveMarker
 }
 drawMounts()
}
function hoverMarker(i){
 if(page!==1||dragMount||selected!=null||!$("pins").children[markerIndex(i)])return
 if(surfaceView)$('facePins').querySelector('[data-index="'+markerIndex(i)+'"]')?.classList.add('overPin')
 clearTimeout(hoverTimer)
 hoverDevice=i
 const index=markerIndex(i)
 const pin=$("pins").children[index],rect=pin.getBoundingClientRect(),bounds=stage.getBoundingClientRect()
 pin.classList.toggle("nearRight",rect.right>bounds.right-200)
 pin.classList.toggle("nearTop",rect.top<bounds.top+130)
 for(const p of $('pins').children)p.classList.toggle('overPin',+p.dataset.j===index)
 for(const b of $('catalog').querySelectorAll('[data-device]'))b.classList.toggle('overPin',+b.dataset.device===i)
 drawMounts()
}
function leaveMarker(){
 clearTimeout(hoverTimer)
 hoverTimer=setTimeout(()=>{
  hoverDevice=null
  document.querySelectorAll('.overPin').forEach(p=>p.classList.remove('overPin'))
  drawMounts()
 },200)
}
const roomCache=new WeakMap()
function mountMeasurements(a,full){
 const p=locate(a),m=a[4],w=wallBy(m?.wid),half=frameHalf(a)
 if(w){
  const d=m.offset+(openingBy(m.hole)?.d||0)
  const face=wallRuns(w,vplan().walls).find(f=>f.side===m.side)
  let [l,r]=face?.spans.find(([x,y])=>x<=d&&d<=y)||[0,lengthOf(w)]
  for(const h of openings(w)){
   if(half[0]&&(m.height+half[1]<=h.sill||m.height-half[1]>=h.sill+h.h))continue
   const left=h.d-h.size/2,right=h.d+h.size/2
   if(right<=d)l=Math.max(l,right)
   if(left>=d)r=Math.min(r,left)
  }
  const end=n=>at(w,n,m.side*w.t/2)
  const surface=deviceFace(a)
  const move=offset=>{
   if(offset<l+half[0]||offset>r-half[0])return null
   const room=roomSurfaces[surface.room]
   return ()=>saveSurfacePoint(a[0],s.items.indexOf(a),[faceX(surface,offset),room.ceiling-m.height],room,surface)
  }
  const editable=surface&&!m.hole
  const gaps=[
   {end:end(l),value:d-l-half[0],inset:half[0],change:editable&&(n=>move(l+n+half[0]))},
   {end:end(r),value:r-d-half[0],inset:half[0],change:editable&&(n=>move(r-n-half[0]))}
  ]
  return full?gaps:[gaps[0].value<=gaps[1].value?gaps[0]:gaps[1]]
 }
 if(mountInfo(a)[0]!=='ceiling'&&!(half[0]&&m?.kind==='Потолок'))return []
 const room=roomList.find(r=>roomContains([r.points],p))
 if(!room)return []
 if(!roomCache.has(room))roomCache.set(room,finishedRoom(room))
 const rings=roomCache.get(room)
 if(!rings||!roomContains(rings,p))return []
 const limits=roomLimits(rings,p)
 return limits.flatMap((edge,k)=>{
  const axis=k>>1,value=Math.abs(edge-p[axis])-half[axis],end=p.slice()
  if(!Number.isFinite(value))return []
  if(!full){
   const start=axis*2
   const nearest=p[axis]-limits[start]<=limits[start+1]-p[axis]?start:start+1
   if(k!==nearest)return []
  }
  end[axis]=edge
  return [{end,value,inset:half[axis],change:n=>{
   const q=p.slice()
   q[axis]=edge+(k%2?-1:1)*(n+half[axis])
   if(!roomContains(rings,q)||roomLimits(rings,q).some((edge,k)=>Math.abs(edge-q[k>>1])<half[k>>1]))return null
   return ()=>{
    const i=s.items.indexOf(a),v=vplan()
    commit(()=>{a[1]=100*q[0]/v.width;a[2]=100*q[1]/v.height;if(deviceGroup(a)===5)syncFrame(i)})
    inspectDevice(i,false,1)
   }
  }}]
 })
}
function drawMounts(){
 const root=$('mountLines')
 if(!root||$('inlineSize'))return
 root.replaceChildren()
 if(page!==1)return
 const active=hoverDevice??Number($('pins').querySelector('.pickedDevice')?.dataset.j)
 const v=vplan(),scale=$('plan').getBoundingClientRect().width/v.width
 if(!scale)return
 $('pins').style.setProperty('--mm',scale+'px')
 if(!['one','all'].includes(rulerMode))return
 const placed=[]
 function draw(a,focused){
  if(frameFor(a))return
  const [x,y]=locate(a).map(t=>t*scale)
  for(const {end,value,change,inset=0} of mountMeasurements(a,rulerMode==='one')){
   let left=x,top=y
   const dx=end[0]*scale-x,dy=end[1]*scale-y
   const line=document.createElement('div')
   line.className='mountGuide'
   const len=Math.hypot(dx,dy),cut=Math.min(inset*scale,len),ratio=len?cut/len:0
   line.style.cssText='left:'+(x+dx*ratio)+'px;top:'+(y+dy*ratio)+'px;width:'+(len-cut)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)'
   root.append(line)
   left+=dx*(1+ratio)/2;top+=dy*(1+ratio)/2
   if(Math.abs(dx)>Math.abs(dy)){top-=13;if(Math.abs(dx)<86)left=x+Math.sign(dx||1)*42}
   else if(Math.abs(dy)<64)top=y+Math.sign(dy||1)*31
   const edit=change&&focused&&!dragMount
   const label=document.createElement(edit?'button':'span')
   label.className='mountValue'
   label.textContent=lengthText(value)
   for(let n=0;n<5&&placed.some(([a,b])=>Math.abs(left-a)<58&&Math.abs(top-b)<21);n++)top+=22
   placed.push([left,top])
   label.style.left=left+'px';label.style.top=top+'px'
   if(edit){
    const title='Отступ'
    label.title=title+' · '+lengthText(value)
    label.onpointerenter=()=>clearTimeout(hoverTimer)
    label.onpointerleave=leaveMarker
    label.onclick=()=>editMeasure(label,title,value,n=>{
     const apply=change(n)
     if(!apply)return notifyPlan('Проверьте границы помещения и соседние проёмы.')
     apply()
    })
   }
   root.append(label)
  }
 }
 const focused=s.items[active]&&(frameFor(s.items[active])||s.items[active])
 if(dragMount)draw(dragMount,true)
 else if(focused)draw(focused,true)
 if(rulerMode==='all'&&!dragMount)s.items.forEach(a=>{if(a!==focused)draw(a,false)})
}
function previewMount(t,i,e){
 const rect=$('plan').getBoundingClientRect(),x=100*(e.clientX-rect.left)/rect.width,y=100*(e.clientY-rect.top)/rect.height
 const old=i==null?null:frameFor(s.items[i])||s.items[i]
 const a=[old?.[0]??t,x,y,false]
 a[4]=attachment(a[0],pinPoint(a),old?.[4])
 dragMount=a;drawMounts()
}
