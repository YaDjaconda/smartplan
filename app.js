const $=id=>document.getElementById(id),icon=n=>icons[n],money=n=>n.toLocaleString('ru-RU')+' ₽'
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)))
const demo={name:'Моя квартира',img:'plan.svg',items:[[0,18,22],[2,37,15],[1,30,43],[5,26,6],[0,67,21],[5,78,6],[6,90,31],[4,57,41],[31,87,48,true],[4,44,61],[1,51,85],[3,9,86],[0,17,72],[3,92,78],[0,72,69],[6,62,91]]}
demo.rules=[{name:'Свет в гостиной',source:7,event:'Есть движение',condition:'После заката',actions:[{target:4,action:'Включить',delay:0},{target:4,action:'Выключить',delay:120}]}]
let s={name:'Моя квартира',img:blank,vector:drawing(),items:[]},back=[],forward=[],z=1,x=0,y=0,tab=false,selected=null
const badge=t=>'<i style="--c:'+types[t][2]+'">'+icon(types[t][1])+'</i>'
$('query').oninput=deviceList
$('catalog').onclick=e=>{
 const row=e.target.closest('[data-device]')
 if(row)inspectDevice(+row.dataset.device,true)
}
function remember(){
back.push(structuredClone(s));if(back.length>50)back.shift()
forward=[]
}
function commit(change){
remember();change();if(page===0)reanchorSurfaces(back.at(-1));render();saveDraft()
}
function historyStep(a,b){mode(false);if(a.length){b.push(s);s=a.pop();render();saveDraft()}}
$('undo').onclick=()=>historyStep(back,forward)
$('redo').onclick=()=>historyStep(forward,back)
function layout(){
$('plan').style.width=camera().width+'px'
panPreview()
$('scale').textContent=Math.round(z*100)+'%'
if(picked)requestAnimationFrame(selectionUI)
}
const stage=$('stage')
new ResizeObserver(layout).observe(stage);$('base').onload=layout
$('fit').onclick=fitCanvas
$('plus').onclick=()=>{z=Math.min(6,z+.2);layout()}
$('minus').onclick=()=>{z=Math.max(.4,z-.2);layout()}
function mode(){document.querySelector('.item.chosen')?.classList.remove('chosen');if(tool)choose();selected=null;stage.style.cursor=''}
const pos=(a,b)=>'left:'+a+'%;top:'+b+'%;'
function render(){
closeDock()
if(!s.vector){
 s.vector=s.img===demo.img?sample():drawing(12000,9000,s.img===blank)
 if(s.img!==demo.img&&s.img!==blank){
  const target=s.vector,img=new Image()
  img.onload=()=>{if(target===s.vector){target.height=target.width*img.naturalHeight/img.naturalWidth;fitCanvas();drawVector();$('pins').innerHTML=drawPins()}}
  img.src=s.img
 }
}
if(active) scheduleSave()
$('nameBox').textContent=s.name
$('undo').disabled=!back.length;$('redo').disabled=!forward.length
const source=s.img===demo.img?'furniture.svg':s.img
if($('base').getAttribute('src')!==source){$('base').src=source;fitCanvas()}
drawVector()
$('pins').innerHTML=drawPins(page===3||page!==1&&dimensions)
summary()
studio()
}
function popup(title,body,ok,fn,side=false){
if(side&&$('modal').matches(':modal'))$('modal').close()
closeDock()
$('modal').innerHTML='<h2>'+title+'</h2>'+body+'<hr><div class=row><button id=cancel>Закрыть</button><div class=space></div>'+(ok?'<button class=primary id=ok>'+ok+'</button>':'')+'</div>'
$('cancel').onclick=()=>$('modal').close()
if(ok)$('ok').onclick=()=>{if(fn()!==false)$('modal').close()}
if(side&&innerWidth>820){
 expandInspector()
 $('dock').append($('modal'))
 $('modal').show()
 $('inspector').scrollTop=0
}else $('modal').showModal()
}
$('edit').onclick=()=>{popup('Название проекта','<input maxlength=36 id=titleInput>','Сохранить',()=>commit(()=>s.name=$('titleInput').value.trim()||s.name));$('titleInput').value=s.name}
let exportProjectPDF
async function readUnderlay(f){
if(!['image/png','image/jpeg'].includes(f.type))throw Error()
const a=await createImageBitmap(f),c=document.createElement('canvas'),k=Math.min(1,2000/Math.max(a.width,a.height))
c.width=a.width*k;c.height=a.height*k;let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(a,0,0,c.width,c.height)
a.close()
return {image:c.toDataURL('image/jpeg',.85),ratio:c.height/c.width}
}
$('file').onchange=async e=>{
const f=e.target.files[0];if(!f)return;e.target.value=''
try{
const {image,ratio}=await readUnderlay(f)
popup('Заменить план?','Стены и расстановка будут очищены. Действие можно отменить.','Загрузить',()=>commit(()=>{go(0);s.img=image;s.items=[];s.rules=[];s.wires=[];s.logical=[];s.vector=drawing(12000,12000*ratio,false);choose('calibrate')}))
}catch{popup('Ошибка загрузки','Выберите изображение PNG или JPG.')}
}
document.onpointerdown=e=>{
const card=e.target.closest('.item'),pin=selected==null?e.target.closest('.pin'):null
if(e.target.closest("#mountLines"))return
if(e.button||(!card&&(!stage.contains(e.target)||e.target.closest('.bar,#hint,#statusPanel'))))return
if(surfaceView)return roomPointer(e,card)
if((card||pin||selected!=null)&&lockedLayers.has('pins'))return
if(pin&&$('modal').open&&$('pickLink')?.offsetWidth)return $('pickLink').choose(+pin.dataset.j)
if(page===2&&pin){focusDevice(+pin.dataset.j);return}
if(page===3&&pin)return
if(!card&&tool){
 e.preventDefault()
 if(placingOpening()){
  const existing=e.target.closest('#vectors [data-hole]')
  if(existing){
   mode(false)
   return grabOpening(e,openingBy(+existing.dataset.hole))
  }
  const active=tool
  showOpening(candidate(coords(e)))
  document.onpointerup=document.onpointercancel=m=>{
   document.onpointerup=document.onpointercancel=null
   if(tool!==active)return
   showOpening()
   if(m.type==='pointerup')pointClick(m)
  }
  return
 }
 pointClick(e);return
}
const hit=page===0&&e.target.closest('[data-wall],[data-hole],[data-room],[data-line]')
if(hit&&selected==null&&hit.dataset.hole)return grabOpening(e,openingBy(+hit.dataset.hole))
if(hit&&selected==null&&hit.dataset.wall)return grabWall(e,wallBy(+hit.dataset.wall))
const t=card?+card.dataset.t:pin?s.items[+pin.dataset.j][0]:selected
const moving=!card&&t==null
let ghost,drag=false
document.onpointermove=m=>{
let dx=m.clientX-e.clientX,dy=m.clientY-e.clientY
if(!drag&&Math.hypot(dx,dy)<4)return
drag=true
if(moving){panPreview(dx,dy);return}
if(page===1)previewMount(t,pin?+pin.dataset.j:null,m)
if(!ghost){ghost=document.createElement('div');ghost.style='position:fixed;pointer-events:none;z-index:10;transform:translate(-50%,-50%)';ghost.innerHTML=pin?deviceBadge(+pin.dataset.j):badge(t);document.body.append(ghost)}
ghost.style.left=m.clientX+'px';ghost.style.top=m.clientY+'px'
}
document.onpointercancel=()=>{dragMount=null;drawMounts();ghost?.remove();document.onpointermove=document.onpointerup=null;layout()}
document.onpointerup=m=>{
document.onpointermove=document.onpointerup=null;ghost?.remove();if(dragMount){dragMount=null;drawMounts()}
if(moving){if(!drag&&hit){if(page===0){const key=Object.keys(hit.dataset)[0];return selectPlan(key,+hit.dataset[key])}return editVector(hit)}if(!drag&&page===1){
 const target=surfaceHit(m)
 if(target)return openSurface(target.r,target.f)
}
if(!drag)closeDock();if(drag){x+=m.clientX-e.clientX;y+=m.clientY-e.clientY;layout()}return}
if(!drag&&card)return selectDeviceType(t)
if(!drag&&pin)return inspectDevice(+pin.dataset.j)
const r=$('plan').getBoundingClientRect(),a=100*(m.clientX-r.left)/r.width,b=100*(m.clientY-r.top)/r.height
const view=stage.getBoundingClientRect()
if(m.clientX>=view.left&&m.clientX<=view.right&&m.clientY>=view.top&&m.clientY<=view.bottom&&stage.contains(document.elementFromPoint(m.clientX,m.clientY)))placeDevice(t,a,b,pin?+pin.dataset.j:null)
}
}
$('spec').onclick=()=>{tab=false;summary()};$('scenes').onclick=()=>{tab=true;summary()}
function summary(){
const count=types.map((_,t)=>s.items.filter(a=>a[0]===t).length)
const has=kind=>types.some((v,i)=>count[i]&&v[9]===kind)
const lines=[]
count.forEach((n,t)=>{
 if(!n)return
 const own=s.items.filter(a=>a[0]===t&&a[3]).length
 lines.push({t,n,own,buy:n-own,name:types[t][0],url:types[t][8]})
})
const purchases=lines.filter(row=>row.buy)
const price=t=>s.prices?.[t]
const amount=cents=>money(cents/100)
function totals(){
 const missing=purchases.filter(r=>price(r.t)==null).length
 const total=purchases.reduce((sum,r)=>sum+(price(r.t)??0)*r.buy,0)
 const label=missing?'По указанным ценам':'Итого'
 const hasPrice=missing<purchases.length
 const note=missing?'Без цены · '+missing+' из '+purchases.length+' поз.':''
 const html=hasPrice?'<div class=budgetTotal><b>'+label+'</b><b class=total>'+amount(total)+'</b></div>':''
 return {total,label,note,hasPrice,html:html+(note?'<small>'+note+'</small>':'')}
}
function bill(printing=false){
 const rows=lines.map(({t,name,n,own,buy})=>{
  const p=price(t)
  const qty=own?'<br><small>Уже есть · '+own+(buy?' · Купить '+buy:'')+'</small>':''
  const main='<div class=line>'+badge(t)+'<span>'+name+qty+'</span><small>× '+n+'</small></div>'
  if(!buy||(!s.estimate&&!printing))return main
  if(printing)return main+(p!=null?'<p>'+buy+' × '+amount(p)+' = '+amount(buy*p)+'</p>':'')
  return main+'<div class=unit><label><input inputmode=decimal autocomplete=off aria-label="Цена за штуку — '+name+'" data-price="'+t+'" value="'+(p==null?'':String(p/100).replace('.',','))+'" placeholder="Цена"> ₽/шт.</label><b id="cost'+t+'">'+(p==null?'—':amount(buy*p))+'</b></div>'
 }).join('')
 if(printing)return rows+(totals().hasPrice?totals().html:'')
 if(!purchases.length)return rows
 return '<button class="wide budgetToggle" id=budgetToggle>'+icon('pencil')+(s.estimate?'Скрыть поля цен':totals().hasPrice?'Изменить цены':'Указать цены')+'</button>'+rows+'<div id=budget aria-live=polite>'+(s.estimate||totals().hasPrice?totals().html:'')+'</div>'
}
const tips=['Проверьте нагрузку и схему подключения с электриком.']
const protocols=[...new Set(s.items.map(a=>a[5]?.protocol).filter(p=>p&&p!=='Не указан'))]
const checks=protocols.length?'Протоколы проекта · '+esc(protocols.join(', ')):'Протоколы не указаны.'
if(protocols.includes('Zigbee')&&!s.items.some(a=>a[5]?.hub||types[a[0]][9]==='hub'))tips.unshift('Для Zigbee понадобится совместимый хаб.')
const scenarios='<p>Настройте действия и условия в разделе «Автоматизации».</p>'
$('spec').classList.toggle('active',!tab);$('scenes').classList.toggle('active',tab)
$('result').innerHTML=(tab?scenarios:'<small>Устройств на плане · '+s.items.length+'</small>' +bill()+'<button class=wide id=shop>'+icon('shopping-cart')+'Список покупок</button>')+'<div class=tip><b class=row>'+icon('sparkles')+'Рекомендации</b><p>'+tips[0]+'</p><button class=plain id=more>Подробнее '+icon('arrow-right')+'</button></div>'
$('more').onclick=()=>popup('Совместимость и рекомендации','<p>'+checks+'</p>'+tips.map(t=>'<p>'+t+'</p>').join('')+'<small>Проверяем наличие типов устройств. Совместимость конкретных моделей требует уточнения.</small>')
if($('budgetToggle'))$('budgetToggle').onclick=()=>{s.estimate=!s.estimate;summary()}
for(const input of $('result').querySelectorAll('[data-price]')){
 const t=Number(input.dataset.price)
 const {buy}=purchases.find(r=>r.t===t)
 let previous=input.value,edited=false
 input.onblur=()=>{edited=false;input.value=previous=price(t)==null?'':String(price(t)/100).replace('.',',')}
 input.oninput=()=>{
  const raw=input.value.replace(/\s/g,'').replace('.',',')
  if(!/^\d{0,9}(,\d{0,2})?$/.test(raw)){input.value=previous;return}
  previous=input.value=raw
  const [rub,kop='']=raw.split(',')
  const value=/\d/.test(raw)?Number(rub)*100+Number(kop.padEnd(2,'0')):undefined
  if(value===price(t))return
  if(!edited){remember();edited=true}
  s.prices={...s.prices}
  if(value===undefined)delete s.prices[t]
  else s.prices[t]=value
  $('cost'+t).textContent=value==null?'—':amount(value*buy)
  $('budget').innerHTML=totals().html
  $('undo').disabled=false;$('redo').disabled=true
  if(active)scheduleSave();else saveDraft()
 }
}
if(!tab)$('shop').onclick=()=>{
 const sum=totals()
 const list=purchases.map(({name,t,buy,url})=>[name,buy,price(t),url])
 const body=list.map(([name,n,p])=>'<p>'+name+'<br>'+n+(p==null?' шт.':' × '+amount(p)+' = '+amount(n*p))+'</p>').join('')
 popup('Список покупок',body?body+(sum.hasPrice?sum.html:''):'Покупок пока нет.','Скачать CSV',()=>{
  const decimal=p=>String(p/100).replace('.',',')
  const csv=[['Устройство','Количество','Цена за шт. ₽','Сумма ₽','Описание']]
  for(const [name,n,p,url] of list)csv.push([name,n,p==null?'':decimal(p),p==null?'':decimal(n*p),url])
  if(sum.hasPrice)csv.push([sum.label,'','',decimal(sum.total),sum.note])
  const a=document.createElement('a')
  a.download='SmartPlan.csv'
  a.href=URL.createObjectURL(new Blob(['\ufeff'+csv.map(r=>r.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 })
}
exportProjectPDF=()=>{
$('print').innerHTML='<h2></h2>'+printableCanvas(true)+'<h3>Спецификация</h3>' +bill(true)+'<h3>Рекомендации</h3>'+checks+' '+tips.join(' ')+documentation()
$('print').insertAdjacentHTML('beforeend',report()+printLayers())
$('print').firstChild.textContent='SmartPlan · '+s.name+' · Размеры в '+lengthUnit()
window.onafterprint=()=>document.getElementById('print').replaceChildren();window.print()
}
}

let active=null
function openDemo(){
 const draftStatus=restoreDraft()
 if(!s.items.length)page=0
 render()
 $('account').hidden=true
 document.body.classList.remove('lock')
 $('projects').textContent='Войти'
 $('projects').onclick=()=>{

  location.hash='login'
  location.reload()
 }
 $('saved').textContent=draftStatus
}
function loadScript(file){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=file+'.js?v=free1'
  script.onload=resolve
  script.onerror=reject
  document.head.append(script)
 })
}
async function openLogin(){
 $('account').innerHTML='<h2>Открываем вход…</h2><a href="./">Открыть холст</a>'
 try{
  await Promise.all(['config','supabase','backend','account'].map(loadScript))
  await startAccount()
 }catch(error){
  console.error(error)
  $('account').innerHTML='<h2>Вход временно недоступен</h2><p>Проверьте подключение и разрешения браузера на хранение данных.</p><a href="./">Открыть холст без входа</a>'
 }
}
deviceRuler()
setupDrawing()
setupRooms()
setupStudio()
setupPlanner()
if(location.hash==='#login')openLogin()
else openDemo()

function setupCatalogPanel(){
 const panel=$('sidebar'),main=panel.parentElement,handle=$('splitter'),button=$('fold')
 const key='smartplan.catalogPanel'
 let width,folded=false
 try{
  const prefs=JSON.parse(localStorage.getItem(key))
  if(Number.isFinite(prefs?.width))width=prefs.width
  folded=prefs?.folded===true
 }catch{}
 function save(){
  try{localStorage.setItem(key,JSON.stringify({width,folded}))}catch{}
 }
 const min=230
 const max=()=>Math.max(min,Math.min(540,main.clientWidth-main.lastElementChild.offsetWidth-320))
 const clamp=n=>Math.round(Math.min(max(),Math.max(min,n)))
 function resize(){
  if(width)main.style.setProperty('--panel',clamp(width)+'px')
  else main.style.removeProperty('--panel')
  handle.setAttribute('aria-valuemin',min)
  handle.setAttribute('aria-valuemax',max())
  handle.setAttribute('aria-valuenow',folded?min:panel.offsetWidth)
 }
 function update(){
  main.classList.toggle('folded',folded)
  $('catalogBody').hidden=folded
  button.title=folded?'Развернуть каталог':'Свернуть каталог'
  button.setAttribute('aria-label',button.title)
  button.setAttribute('aria-expanded',String(!folded))
  resize()
 }
 button.onclick=()=>{folded=!folded;update();save()}
 handle.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return
  e.preventDefault()
  handle.setPointerCapture(e.pointerId)
  handle.classList.add('dragging')
  const origin=e.clientX,start=panel.offsetWidth
  handle.onpointermove=m=>{
   if(m.pointerId!==e.pointerId)return
   width=clamp(start+m.clientX-origin)
   resize()
  }
 }
 handle.onlostpointercapture=()=>{
  handle.onpointermove=null
  handle.classList.remove('dragging')
  save()
 }
 handle.ondblclick=()=>{width=undefined;resize();save()}
 handle.onkeydown=e=>{
  const step=e.shiftKey?40:10
  const sizes={ArrowLeft:panel.offsetWidth-step,ArrowRight:panel.offsetWidth+step,Home:min,End:max()}
  if(!Object.hasOwn(sizes,e.key))return
  e.preventDefault()
  width=clamp(sizes[e.key]);resize();save()
 }
 update()
 new ResizeObserver(resize).observe(main)
}
setupCatalogPanel()
