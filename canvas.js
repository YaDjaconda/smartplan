// The original image rectangle remains a coordinate reference for old projects.
// It never clips geometry or defines room boundaries.
function canvasBounds(){
 const v=vplan()
 const points=[...v.walls,...v.lines].flatMap(w=>[w.a,w.b])
 points.push(...s.items.map(locate))
 if(!points.length||s.img!==blank&&s.img!==demo.img)points.push([0,0],[v.width,v.height])
 const pad=Math.max(550,...v.walls.map(w=>w.t/2+475))
 for(const h of v.holes){
  if(h.kind!=='Дверь')continue
  const w=wallBy(h.wid)
  points.push(at(w,h.d+(h.mirror?1:-1)*h.size/2,(h.reverse?-1:1)*h.size))
 }
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const left=Math.min(...xs)-pad,top=Math.min(...ys)-pad
 return [left,top,Math.max(...xs)+pad-left,Math.max(...ys)+pad-top]
}
let frame=null
function fitCanvas(){
 const v=vplan()
 if(!v)return
 frame=v.walls.length||v.lines.length||s.items.length?canvasBounds():[0,0,v.width,v.height]
 x=y=0;z=1;layout()
}
function camera(){
 const v=vplan()
 if(!v||!frame)return {width:1,x:0,y:0}
 const [left,top,w,h]=frame
 const k=Math.min(Math.max(160,stage.clientWidth-64)/w,Math.max(120,stage.clientHeight-158)/h)*z
 return {width:v.width*k,x:x+(v.width/2-left-w/2)*k,y:y+(v.height/2-top-h/2)*k}
}
function panPreview(dx=0,dy=0){
 const c=camera()
 $('plan').style.transform='translate('+(c.x+dx)+'px,'+(c.y+dy)+'px)'
}
function printableCanvas(numbered=false){
 const clone=$('plan').cloneNode(true),v=vplan()
 const box=canvasBounds(),[left,top,width,height]=box
 clone.style.aspectRatio=width+'/'+height
 clone.querySelector('#trace')?.replaceChildren()
 for(const svg of clone.querySelectorAll('#vectors,#links'))svg.setAttribute('viewBox',box.join(' '))
 const base=clone.querySelector('#base')
 Object.assign(base.style,{left:-100*left/width+'%',top:-100*top/height+'%',width:100*v.width/width+'%',height:100*v.height/height+'%'})
 if(numbered){
  clone.querySelector('#links').remove()
  clone.querySelector('#pins').innerHTML=drawPins(true)
 }
 for(const pin of clone.querySelectorAll('.pin')){
  const p=locate(s.items[+pin.dataset.j])
  pin.style.left=100*(p[0]-left)/width+'%'
  pin.style.top=100*(p[1]-top)/height+'%'
 }
 return clone.outerHTML
}
