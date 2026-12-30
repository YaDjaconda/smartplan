const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const delta=(a,b)=>[b[0]-a[0],b[1]-a[1]]
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const lengthOf=w=>distance(w.a,w.b)
function at(w,d,side=0){
 const [dx,dy]=delta(w.a,w.b),l=lengthOf(w)||1
 return [w.a[0]+(dx*d-dy*side)/l,w.a[1]+(dy*d+dx*side)/l]
}
function projection(w,p){
 const [dx,dy]=delta(w.a,w.b),v=delta(w.a,p),l=lengthOf(w)||1
 const d=Math.max(0,Math.min(l,(dx*v[0]+dy*v[1])/l)),point=at(w,d)
 return {d,point,gap:distance(point,p),side:cross([dx,dy],v)<0?-1:1,w}
}
function polygonArea(points){
 return points.reduce((a,p,i)=>a+cross(p,points[(i+1)%points.length]),0)/2
}
// Split edges at intersections, then walk the bounded faces of the planar graph.
function rooms(walls){
 const nodes=new Map(),cuts=walls.map(w=>[w.a,w.b])
 function node(p){
  const point=p.map(n=>Math.round(n*100)/100),key=point.join()
  if(!nodes.has(key))nodes.set(key,{point,edges:[]})
  return nodes.get(key)
 }
 walls.forEach((w,i)=>{
  for(let j=i+1;j<walls.length;j++){
   const v=walls[j],a=delta(w.a,w.b),b=delta(v.a,v.b),c=delta(w.a,v.a),den=cross(a,b)
   if(!den)continue
   const t=cross(c,b)/den,u=cross(c,a)/den
   if(t<0||t>1||u<0||u>1)continue
   const p=at(w,t*lengthOf(w))
   cuts[i].push(p);cuts[j].push(p)
  }
 })
 cuts.forEach((points,i)=>{
  const w=walls[i]
  const chain=[...new Set(points.sort((a,b)=>distance(w.a,a)-distance(w.a,b)).map(node))]
  for(let k=1;k<chain.length;k++){
   const a=chain[k-1],b=chain[k]
   if(a.edges.some(e=>e.to===b))continue
   const e={from:a,to:b,w},r={from:b,to:a,w}
   e.rev=r;r.rev=e;a.edges.push(e);b.edges.push(r)
  }
 })
 const angle=e=>Math.atan2(e.to.point[1]-e.from.point[1],e.to.point[0]-e.from.point[0])
 for(const n of nodes.values())n.edges.sort((a,b)=>angle(a)-angle(b))
 const out=[]
 for(const n of nodes.values())for(const start of n.edges){
  if(start.seen)continue
  let e=start,points=[],ids=[]
  while(!e.seen){
   e.seen=true;points.push(e.from.point);ids.push(e.w.id)
   const list=e.to.edges
   e=list[(list.indexOf(e.rev)+list.length-1)%list.length]
  }
  const area=polygonArea(points)
  if(area<=1)continue
  const center=[0,1].map(k=>points.reduce((sum,p,i)=>{
   const q=points[(i+1)%points.length];return sum+(p[k]+q[k])*cross(p,q)
  },0)/(6*area))
  out.push({points,area:area/1e6,center,id:[...new Set(ids)].sort((a,b)=>a-b).join('-')})
 }
 return out
}

// Intersect each face of the measured wall with the two faces of its neighbours.
// Distances are measured in the direction from w.a to w.b, in millimetres.
function wallRuns(w,walls,edges=false){
 const len=lengthOf(w)
 if(!len)return []
 const direction=delta(w.a,w.b).map(n=>n/len)
 const pieces=edges?wallPieces(w,walls):null
 if(edges&&!pieces.length)return []
 const alongWall=p=>delta(w.a,p).reduce((sum,x,i)=>sum+x*direction[i],0)
 const cuts=[[],[]]
 for(const other of walls){
  if(other===w)continue
  const size=lengthOf(other)
  if(!size)continue
  const v=delta(other.a,other.b).map(n=>n/size)
  const sin=cross(direction,v)
  if(Math.abs(sin)<1e-8)continue
  const rel=delta(w.a,other.a)
  const along=cross(rel,v)/sin,away=cross(rel,direction)/sin
  if(along<-.01||along>len+.01||away<-.01||away>size+.01)continue
  if(edges&&(along<.01||along>len-.01))continue
  const cos=direction[0]*v[0]+direction[1]*v[1]
  for(const side of [-1,1]){
   const reach=sin*side>0?size-away:away
   if(reach<.01)continue
   const center=along+side*w.t/2*cos/sin
   const half=other.t/2/Math.abs(sin)
   cuts[side===1?1:0].push([Math.max(0,center-half),Math.min(len,center+half)])
  }
 }
 const result=[]
 for(const [i,intervals] of cuts.entries()){
  if(!edges&&!intervals.length)continue
  let start=edges?alongWall(pieces[0][i?3:0]):0
  const finish=edges?alongWall(pieces.at(-1)[i?2:1]):len
  const spans=[]
  for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){
   if(b<=a)continue
   if(Math.min(a,finish)-start>=.5)spans.push([start,Math.min(a,finish)])
   start=Math.max(start,b)
  }
  if(finish-start>=.5)spans.push([start,finish])
  if(spans.length)result.push({side:i?1:-1,spans})
 }
 if(!edges&&!cuts[0].length&&!cuts[1].length)return [{side:1,spans:[[0,len]]}]
 return result
}

// Keep the axes connected for room detection and anchors. Each pair holds
// distances along the negative and positive faces of the visible wall.
function wallPieces(w,walls){
 const len=lengthOf(w),r=w.t/2
 if(!len)return []
 const u=delta(w.a,w.b).map(n=>n/len)
 const cap=w.flush?0:r
 let start=[-cap,-cap],end=[len+cap,len+cap]
 const cuts=[]
 for(const other of walls){
  if(w.id===other.id)continue
  const size=lengthOf(other)
  if(!size)continue
  const v=delta(other.a,other.b).map(n=>n/size)
  const rel=delta(w.a,other.a),sin=cross(u,v)
  if(Math.abs(sin)<1e-8){
   if(distance(w.a,other.a)<.01||distance(w.a,other.b)<.01)start=[0,0]
   if(distance(w.b,other.a)<.01||distance(w.b,other.b)<.01)end=[len,len]
   continue
  }
  const x=cross(rel,v)/sin,y=cross(rel,u)/sin
  if(x<-.01||x>len+.01||y<-.01||y>size+.01)continue
  const from=x<.01,to=x>len-.01,corner=y<.01||y>size-.01
  const slope=r*(u[0]*v[0]+u[1]*v[1])/sin
  const half=other.t/2/Math.abs(sin)
  if(corner){
   // A through wall stays intact. At a corner both walls use the same mitre.
   if(!from&&!to)continue
   const sign=Math.sign(sin)*(y<.01?1:-1)*(from?1:-1)
   const m=slope+sign*half
   const limit=Math.min(len/2,4*Math.max(r,other.t/2))
   const offset=Math.max(-limit,Math.min(limit,m))
   if(from)start=[-offset,offset]
   else end=[len-offset,len+offset]
   continue
  }
  // At an X junction reserve the crossing for the thicker wall, then older id.
  if(!from&&!to&&(w.t>other.t||w.t===other.t&&w.id<other.id))continue
  const left=[x-slope-half,x+slope-half],right=[x-slope+half,x+slope+half]
  if(from)start=right
  else if(to)end=left
  else cuts.push({x,left,right})
 }
 const pieces=[]
 function append(a,b){
  if(a[0]+a[1]>=b[0]+b[1])return
  pieces.push([at(w,a[0],-r),at(w,b[0],-r),at(w,b[1],r),at(w,a[1],r)])
 }
 for(const cut of cuts.sort((a,b)=>a.x-b.x)){
  append(start,cut.left)
  start=start.map((n,i)=>Math.max(n,cut.right[i]))
 }
 append(start,end)
 return pieces
}

// Subtract the actual wall footprints, including T junctions and blind partitions.
// Keep the original axis polygon for anchors and the stable room identifier.
function usableRooms(walls){
 const list=rooms(walls)
 if(!list.length)return list
 const solids=walls.flatMap(w=>wallPieces(w,walls).map(points=>[points]))
 for(const room of list){
  try{
   const floor=polygonClipping.difference([room.points],...solids)
   room.finished=floor.sort((a,b)=>Math.abs(polygonArea(b[0]))-Math.abs(polygonArea(a[0])))[0]
   room.area=floor.reduce((a,poly)=>a+poly.reduce((b,ring,i)=>b+(i?-1:1)*Math.abs(polygonArea(ring)),0),0)/1e6
  }catch{
   room.area=NaN
  }
 }
 return list
}

// Return the portions of the axis that can contain an opening on both faces.
function clearRuns(w,walls){
 let spans=[[0,lengthOf(w)]]
 for(const face of wallRuns(w,walls)){
  spans=spans.flatMap(([l,r])=>face.spans.map(([a,b])=>[Math.max(a,l),Math.min(b,r)]).filter(([a,b])=>b>a))
 }
 return spans
}
function freeRuns(w,walls,holes,except){
 let spans=clearRuns(w,walls)
 for(const h of holes){
  if(h.wid!==w.id||h.id===except)continue
  spans=spans.flatMap(([a,b])=>[[a,Math.min(b,h.d-h.size/2)],[Math.max(a,h.d+h.size/2),b]].filter(([l,r])=>r>l))
 }
 return spans
}
function parallelOverlap(w,o){
 const u=delta(w.a,w.b).map(n=>n/lengthOf(w))
 if(Math.abs(cross(u,delta(o.a,o.b)))>.01||Math.abs(cross(u,delta(w.a,o.a)))>=(w.t+o.t)/2-.01)return false
 const [a,b]=[o.a,o.b].map(p=>delta(w.a,p).reduce((sum,n,i)=>sum+n*u[i],0)).sort((x,y)=>x-y)
 return Math.min(lengthOf(w),b)-Math.max(0,a)>.01
}
