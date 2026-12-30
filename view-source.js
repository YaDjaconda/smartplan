import {Scene,Mesh,BoxGeometry,MeshLambertMaterial,AmbientLight,DirectionalLight,OrthographicCamera,SphereGeometry} from 'three'
import {SVGRenderer} from 'three/examples/jsm/renderers/SVGRenderer.js'
export function show(v,pins,el,surfaces=roomSurfaces){
 el.innerHTML='<div id=viewport></div><label>Поворот<input type=range min=-180 max=180 value=32 id=az></label><label>Наклон<input type=range min=10 max=89 value=50 id=tilt></label><label><input type=checkbox id=low checked> Разрез на высоте 1,2 м</label>'
 const render=new SVGRenderer(),scene=new Scene(),span=Math.hypot(v.width,v.height)*.52
 render.setSize(840,540)
 const cam=new OrthographicCamera(-span*1.55,span*1.55,span,-span,1,span*20+100000)
 const get=id=>el.querySelector('#'+id)
 get('viewport').append(render.domElement)
 function box(x,y,z,a,b,c,angle,color,round=false){
  const mesh=new Mesh(round?new SphereGeometry(a,8,6):new BoxGeometry(a,b,c),new MeshLambertMaterial({color}))
  mesh.position.set(x-v.width/2,z,y-v.height/2);mesh.rotation.y=-angle
  scene.add(mesh)
 }
 function build(){
  scene.clear()
  scene.add(new AmbientLight(0xffffff,0.58))
  const sun=new DirectionalLight(0xffffff,0.65);sun.position.set(2,5,3);scene.add(sun)
  box(v.width/2,v.height/2,-50,v.width,100,v.height,0,0xece7df)
  for(const room of surfaces)for(const face of room.faces){
   const w=face
   const angle=Math.atan2(w.b[1]-w.a[1],w.b[0]-w.a[0])
   const length=face.width,height=get('low').checked?Math.min(1200,room.ceiling):room.ceiling
   // Extrude from this room's finished face towards the wall axis.
   const depth=face.w.t/2
   function piece(a,b,lo,hi,color=0x8693aa){
    hi=Math.min(hi,height)
    if(hi<=lo||b<=a)return
    // Short segments give the SVG painter a more accurate depth order.
    const n=Math.min(40,Math.ceil((b-a)/700))
    for(let k=0;k<n;k++){
     const d=a+(k+.5)*(b-a)/n
     box(w.a[0]+d*Math.cos(angle)+depth/2*Math.sin(angle),w.a[1]+d*Math.sin(angle)-depth/2*Math.cos(angle),(lo+hi)/2,(b-a)/n,hi-lo,depth,angle,color)
    }
   }
   let end=0
   for(const o of v.holes.filter(h=>h.wid===face.w.id).map(h=>({...h,d:(h.d-face.start)*face.side})).filter(h=>h.d>=0&&h.d<=length).sort((a,b)=>a.d-b.d)){
    const left=o.d-o.size/2,right=left+o.size
    piece(end,left,0,height);piece(left,right,0,o.sill);piece(left,right,o.sill+o.h,height)
    if(o.kind==='Окно')piece(left,right,o.sill,o.sill+o.h,0x62b6e5)
    end=right
   }
   piece(end,length,0,height)
  }
  for(const [x,y,h,color] of pins)box(x,y,Math.max(h,140),160,0,0,0,color,true)
  draw()
 }
 function draw(){
  const a=get('az').value*Math.PI/180,t=get('tilt').value*Math.PI/180,d=span*4
  cam.position.set(d*Math.sin(a)*Math.cos(t),d*Math.sin(t),d*Math.cos(a)*Math.cos(t))
  cam.lookAt(0,500,0);render.render(scene,cam)
 }
 get('az').oninput=get('tilt').oninput=draw;get('low').onchange=build;build()
}
