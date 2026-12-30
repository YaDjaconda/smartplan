// The saved coordinates remain centre lines. Only measurements use finished edges.
let edgeMode='inner',edgeChain=null
function edgeFields(w){
 const runs=wallRuns(w,vplan().walls,true).flatMap(({side,spans})=>spans.map(([a,b],index)=>{
  const face=roomSurfaces.flatMap(r=>r.faces).find(f=>f.w.id===w.id&&f.side===side&&Math.abs((a+b)/2-f.start-f.width*side/2)<=f.width/2+.1)
  return {side,a,b,index,room:face?.room}
 }))
 const rooms=runs.filter(r=>r.room!=null)
 const total=s=>runs.filter(r=>r.side===s).reduce((n,r)=>n+r.b-r.a,0)
 const inner=rooms[0]?.side??(total(1)<=total(-1)?1:-1)
 if(!rooms.length&&runs.length===2&&Math.abs(runs[0].a-runs[1].a)<.01&&Math.abs(runs[0].b-runs[1].b)<.01)runs.pop()
 return runs.sort((a,b)=>(b.side-a.side)*inner).map((r,i)=>{
  const label=runs.length===1?'Длина':r.room!=null&&rooms.length>1?roomTitle(r.room):
   runs.filter(o=>o.side===r.side).length>1?'Участок '+(r.index+1):r.side===inner?'Длина внутри':'Длина снаружи'
  return {...r,label,id:i?'len'+i:'len'}
 })
}
function edgeAnchor(w,runs){
 const sides=runs.filter((r,i)=>runs.findIndex(o=>o.side===r.side)===i)
 if(sides.length<2)return ''
 const fixed=w.fixedSide??sides[0].side
 return '<label>Фиксировать<select id="fixedSide">'+sides.map(r=>
  '<option value="'+r.side+'" '+(r.side===fixed?'selected':'')+'>'+esc(r.label==='Длина внутри'?'Внутренний край':r.label==='Длина снаружи'?'Внешний край':r.label)+'</option>').join('')+'</select></label>'
}
function highlightEdge(w,r){
 const el=$(r.id),label=el.closest('label')
 const show=()=>{$('trace').innerHTML=segment(at(w,r.a,r.side*w.t/2),at(w,r.b,r.side*w.t/2),'stroke="#ef9141" stroke-width="4" vector-effect="non-scaling-stroke" pointer-events="none"')}
 const hide=()=>{$('trace').innerHTML=''}
 label.onmouseenter=el.onfocus=show
 label.onmouseleave=el.onblur=hide
}
function spanAt(w,walls,r){
 return wallRuns(w,walls,true).find(o=>o.side===r.side)?.spans[r.index]
}
function resizeEdge(w,r,n){
 const index=wallRuns(w,vplan().walls,true).find(o=>o.side===r.side)?.spans.findIndex(([a])=>Math.abs(a-r.a)<.01)
 let diff=n-(r.b-r.a)
 for(let i=0;i<8;i++){
  const result=moveEdge(w,r,diff)
  if(result.error)return result
  const next=result.walls.find(o=>o.id===w.id)
  const span=spanAt(next,result.walls,{...r,index})
  if(!span)break
  const error=n-(span[1]-span[0])
  if(Math.abs(error)<.1)return result
  diff+=error
 }
 return {error:'Не удалось изменить длину, сохранив соединения стен.'}
}
function saveEdges(w,runs){
 const v=vplan(),original=v.walls,t=readLength('thick')
 const fixedSide=Number($('fixedSide')?.value||w.fixedSide||1)
 const angle=num('angle')===mm(rotation(w))?rotation(w):num('angle')
 const offset=runs.length>1?fixedSide*(w.t-t)/2:0
 const a=at(w,0,offset),rad=angle*Math.PI/180
 const b=angle===rotation(w)?at(w,lengthOf(w),offset):[a[0]+Math.cos(rad)*lengthOf(w),a[1]+Math.sin(rad)*lengthOf(w)]
 const props={name:editedName(w),t,material:$('material').value,type:$('nature').value,fixedSide}
 const edits=runs.map(r=>({...r,n:readLength(r.id)})).filter(r=>r.n!==mm(r.b-r.a))
 try{
  const base=wallChange(w,a,b,props)
  if(base.error)return base.error
  v.walls=base.walls
  for(const r of edits){
   const current=wallBy(w.id),span=spanAt(current,v.walls,r)
   if(!span)return 'Участок изменился. Проверьте размеры.'
   const result=resizeEdge(current,{...r,a:span[0],b:span[1]},r.n)
   if(result.error)return result.error
   v.walls=result.walls
  }
  for(const r of edits){
   const span=spanAt(wallBy(w.id),v.walls,r)
   if(!span||Math.abs(span[1]-span[0]-r.n)>.5)return 'Размеры противоречат друг другу. Измените одну грань.'
  }
  const walls=v.walls
  return ()=>{v.walls=walls;v.lastThickness=t}
 }finally{v.walls=original}
}

function edgeControls(){
 $('edgeMode')?.remove()
 if(tool!=='wall')return
 const panel=document.createElement('div')
 panel.id='edgeMode'
 for(const [mode,label] of [['inner','По внутреннему краю'],['outer','По внешнему краю']]){
  const b=document.createElement('button')
  b.textContent=label
  b.setAttribute('aria-pressed',edgeMode===mode)
  b.disabled=!!edgeChain
  if(edgeChain)b.title='Завершите контур для смены края'
  b.onclick=()=>{edgeMode=mode;edgeControls()}
  panel.append(b)
 }
 panel.insertAdjacentHTML('beforeend',lengthField('drawThickness','Толщина',vplan().lastThickness||120,1,2000))
 const desktop=innerWidth>820&&$('planSummary')&&!document.querySelector('main.compact')
 if(desktop)$('planSummary').before(panel)
 else $('hint').prepend(panel)
 $('drawThickness').onchange=()=> {
  if($('drawThickness').checkValidity())vplan().lastThickness=readLength('drawThickness')
  else $('drawThickness').value=displayLength(vplan().lastThickness||120)
 }
}
// Offset the user's polyline and intersect neighbouring supports at each turn.
function offsetPath(points,parts,closed){
 const turns=parts.slice(1).map((w,i)=>cross(delta(parts[i].a,parts[i].b),delta(w.a,w.b)))
 const sign=Math.sign(closed?polygonArea(points):turns.find(n=>Math.abs(n)>.01)||0)*(edgeMode==='inner'?-1:1)
 const walls=parts.map(w=>({...w,a:at(w,0,sign*w.t/2),b:at(w,lengthOf(w),sign*w.t/2),fixedSide:-sign||1}))
 for(let i=closed?0:1;i<walls.length;i++){
  const prev=walls.at(i-1),next=walls[i],u=delta(prev.a,prev.b),v=delta(next.a,next.b)
  const den=cross(u,v)
  if(Math.abs(den)<.001)continue
  const d=cross(delta(prev.a,next.a),v)/den
  prev.b=next.a=prev.a.map((n,k)=>n+u[k]*d)
 }
 return walls
}
function drawEdge(a,p){
 const v=vplan(),{points,ids}=edgeChain||{points:[a],ids:[]}
 const closed=points.length>=3&&distance(points[0],p)<1
 const path=[...points,closed?points[0]:p]
 const base=v.walls.filter(w=>!ids.includes(w.id))
 const parts=[...ids,v.next].map((id,i)=>wall(id,path[i],path[i+1],wallBy(id)?.t??v.lastThickness))
 const walls=offsetPath(path,parts,closed)
 const host=base.find(w=>projection(w,p).gap<.01)
 if(host)walls.at(-1).b=projection(host,walls.at(-1).b).point
 const after=base.concat(walls)
 if(walls.some((w,i)=>delta(w.a,w.b).reduce((sum,n,k)=>sum+n*delta(parts[i].a,parts[i].b)[k],0)<=0))
  return notifyPlan('Слишком короткая стена для выбранной толщины.')
 const error=wallError(after,walls)
 if(error)return notifyPlan(error)
 edgeChain={points:path,ids:parts.map(w=>w.id)}
 commit(()=>{v.walls=after;v.next++})
 if(closed||host)return mode(false)
 origin=p;typedLength='';guide=''
 $('hintText').textContent='Укажите следующую точку'
 edgeControls();preview(p)
}

// When resuming at a free, square end, reserve the return's thickness
// on the chosen side of the original measurement.
function returnCorner(a,p){
 if(distance(a,p)<1)return false
 const v=vplan(),hosts=v.walls.filter(w=>projection(w,a).gap<.01)
 if(hosts.length!==1)return false
 const host=hosts[0],start=distance(a,host.a)<.01
 if(!host.flush||(!start&&distance(a,host.b)>.01))return false
 const dir=delta(a,p),axis=delta(host.a,host.b),len=lengthOf(host)
 const turn=cross(axis,dir)/(len*distance(a,p))
 if(Math.abs(turn)<.999999)return false
 const sign=edgeMode==='inner'?1:-1,t=v.lastThickness||120
 if(len+sign*t/2<10)return {error:'Для угла недостаточно места.'}
 const corner=at(host,start?-sign*t/2:len+sign*t/2)
 const side=Math.sign(turn)*sign
 if(v.walls.some(o=>o!==host&&[o.a,o.b].some(q=>projection(host,q).gap<.01&&distance(a,q)<=t/2)))return false
 const next={...host,[start?'a':'b']:corner,fixedSide:side}
 return {host,next,corner,side:(start?-1:1)*side,offset:sign*host.t/2}
}
function returnDraft(a,p,typed=false){
 const joint=returnCorner(a,p)
 if(!joint||joint.error)return joint
 const {host,next,corner,side,offset}=joint,v=vplan()
 const endHost=v.walls.find(w=>w!==host&&projection(w,p).gap<.01)
 const opposite=endHost&&returnCorner(p,a)
 if(opposite?.error)return opposite
 // The pointer already supplies the end coordinate along the guide.
 // Only a numeric length needs converting from the face to the axis.
 const length=distance(a,p)+(typed?offset:0)
 if(length<10)return {error:'Для угла недостаточно места.'}
 const target=at({a,b:p},length).map((x,i)=>x+corner[i]-a[i])
 const end=opposite?opposite.corner:endHost?projection(endHost,target).point:target
 const leg={...wall(v.next,corner,end,v.lastThickness),fixedSide:side}
 const changed=[next,leg]
 if(opposite)changed.push(opposite.next)
 const walls=v.walls.map(w=>w===host?next:w===opposite?.host?opposite.next:w).concat(leg)
 const dimension={a:at(leg,offset,side*leg.t/2),b:at(leg,lengthOf(leg)-(opposite?.offset||0),side*leg.t/2)}
 return {leg,walls,changed,endHost,end,dimension}
}
function attachReturn(a,p,typed){
 const draft=returnDraft(a,p,typed)
 if(!draft)return false
 if(draft.error){notifyPlan(draft.error);return true}
 const {walls,changed,endHost,end}=draft,v=vplan()
 const error=wallError(walls,changed)
 if(error){notifyPlan(error);return true}
 commit(()=>{v.walls=walls;v.next++})
 if(endHost)mode(false)
 else{origin=end;typedLength='';guide='';preview(end)}
 return true
}

// A perpendicular partition starts at the visible face of its host.
// When the typed distance reaches the opposite face, join its support.
function typedEdgeEnd(a,b,length){
 const line={a,b},target=at(line,length)
 if(edgeChain)return target
 const hosts=vplan().walls.filter(w=>projection(w,a).gap<.01)
 if(hosts.length!==1)return target
 const host=hosts[0]
 if([host.a,host.b].some(q=>distance(q,a)<.01))return target
 const square=w=>Math.abs(cross(delta(w.a,w.b),delta(a,b)))>.999999*lengthOf(w)*lengthOf(line)
 if(!square(host))return target
 const end=at(line,length+host.t/2)
 for(const w of vplan().walls){
  if(w===host||!square(w))continue
  const hit=projection(w,at(line,length+(host.t+w.t)/2))
  if(hit.gap<.51)return hit.point
 }
 return end
}
