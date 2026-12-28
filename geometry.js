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
