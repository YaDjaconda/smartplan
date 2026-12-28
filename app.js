const $=id=>document.getElementById(id),icon=n=>icons[n],money=n=>n.toLocaleString('ru-RU')+' ₽'
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)))
const types=[
['Освещение','lightbulb','#ee9c18',2490,'Лампа E27'],
['Выключатели','toggle-left','#8056eb',3200,'Выключатель'],
['Климат','thermometer','#ef6864',1900,'Датчик температуры'],
['Протечки','droplets','#308af2',2200,'Датчик протечки'],
['Движение','person-standing','#18ae88',2600,'Датчик движения'],
['Шторы','blinds','#536fda',9900,'Привод штор'],
['Розетки','plug','#e35e9d',2100,'Умная розетка'],
['Шлюзы','router','#577084',6000,'Координатор'],
['Реле','cpu','#249fb8',2990,'Одноканальное реле']]
const demo={name:'Моя квартира',eco:0,img:'plan.svg',items:[[0,18,22],[2,37,15],[1,30,43],[5,26,6],[0,67,21],[5,78,6],[6,90,31],[4,57,41],[7,87,48],[4,44,61],[1,51,85],[3,9,86],[0,17,72],[3,92,78],[0,72,69],[6,62,91]]}
let s=JSON.parse(localStorage.getItem('smartplan1')||'null')||structuredClone(demo),back=[],forward=[],z=1,x=0,y=0,pan=false,tab=false,selected=null
const badge=t=>'<i style="--c:'+types[t][2]+'">'+icon(types[t][1])+'</i>'
function catalog(){
$('catalog').innerHTML=types.map(([name,,,price,model],t)=>(name+' '+model).toLowerCase().includes($('query').value.toLowerCase())?'<div class=item data-t="'+t+'" title="'+model+' · '+money(price)+'">'+badge(t)+name+'<div class=space></div>'+icon('grip-vertical')+'</div>':'').join('')||'Ничего не найдено'
}
catalog();$('query').oninput=catalog
function commit(change){
back.push({...s,items:s.items.map(a=>a.slice())});if(back.length>50)back.shift()
forward=[];change();render()
}
function historyStep(a,b){if(a.length){b.push(s);s=a.pop();render()}}
$('undo').onclick=()=>historyStep(back,forward)
$('redo').onclick=()=>historyStep(forward,back)
function layout(){
const a=$('base'),r=a.naturalWidth/a.naturalHeight||720/570
$('plan').style.width=Math.min(stage.clientWidth*.89,(stage.clientHeight-168)*r)*z+'px'
$('plan').style.transform='translate('+x+'px,'+y+'px)'
$('scale').textContent=Math.round(z*100)+'%'
}
const stage=$('stage')
new ResizeObserver(layout).observe(stage);$('base').onload=layout
$('fit').onclick=()=>{z=1;x=y=0;layout()}
$('plus').onclick=()=>{z=Math.min(4,z+.2);layout()}
$('minus').onclick=()=>{z=Math.max(.4,z-.2);layout()}
function mode(v){pan=v;selected=null;stage.style.cursor=v?'grab':'';$('hand').classList.toggle('active',v);$('pointer').classList.toggle('active',!v)}
$('hand').onclick=()=>mode(true);$('pointer').onclick=()=>mode(false)
const labels=[['Спальня',22,35],['Гостиная',72,39],['Прихожая',44,72],['Ванная',17,81],['Кухня',74,82]]
const pos=(a,b)=>'left:'+a+'%;top:'+b+'%;'
function render(){
try{localStorage.setItem('smartplan1',JSON.stringify(s));$('saved').innerHTML=icon('cloud-check')+'Сохранено локально'}catch{$('saved').textContent='Не сохранено'}
$('nameBox').textContent=s.name;$('eco').selectedIndex=s.eco
$('undo').disabled=!back.length;$('redo').disabled=!forward.length
if($('base').getAttribute('src')!==s.img){$('base').src=s.img;$('fit').click()}
$('pins').innerHTML=(s.img===demo.img?labels.map(([n,a,b])=>'<div class=label style="'+pos(a,b)+'">'+n+'</div>').join(''):'')+s.items.map(([t,a,b],j)=>'<button class=pin data-j="'+j+'" title="'+types[t][4]+'" style="'+pos(a,b)+'--c:'+types[t][2]+'">'+icon(types[t][1])+'</button>').join('')
summary()
}
function popup(title,body,ok,fn){
$('modal').innerHTML='<h2>'+title+'</h2>'+body+'<hr><div class=row><button id=cancel>Закрыть</button><div class=space></div>'+(ok?'<button class=primary id=ok>'+ok+'</button>':'')+'</div>'
$('cancel').onclick=()=>$('modal').close()
if(ok)$('ok').onclick=()=>{if(fn()!==false)$('modal').close()}
$('modal').showModal()
}
$('edit').onclick=()=>{popup('Название проекта','<input maxlength=36 id=titleInput>','Сохранить',()=>commit(()=>s.name=$('titleInput').value.trim()||s.name));$('titleInput').value=s.name}
$('clearAll').onclick=()=>popup('Убрать все устройства?','Изображение плана останется.','Очистить',()=>commit(()=>s.items=[]))
$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{
const f=e.target.files[0];if(!f)return;e.target.value=''
try{
if(!['image/png','image/jpeg'].includes(f.type))throw Error()
const a=await createImageBitmap(f),c=document.createElement('canvas'),k=Math.min(1,2000/Math.max(a.width,a.height))
c.width=a.width*k;c.height=a.height*k;let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(a,0,0,c.width,c.height)
popup('Заменить план?','Расстановка будет очищена. Действие можно отменить.','Загрузить',()=>commit(()=>{s.img=c.toDataURL('image/jpeg',.85);s.items=[]}))
}catch{popup('Ошибка загрузки','Выберите изображение PNG или JPG.')}
}
$('eco').onchange=e=>commit(()=>s.eco=e.target.selectedIndex)
function info(t,j){
popup(types[t][4],'<p>Zigbee 3.0 · '+money(types[t][3])+'</p>'+(j==null?'Нажмите на нужную точку плана после выбора.':'Перетащите маркер, чтобы изменить расположение.'),j==null?'Выбрать':'Удалить',()=>{if(j==null){mode(false);selected=t;stage.style.cursor='crosshair';stage.scrollIntoView({block:'nearest'})}else commit(()=>s.items.splice(j,1))})
}
document.onpointerdown=e=>{
const card=e.target.closest('.item'),pin=e.target.closest('.pin')
if(e.button||(!card&&(!stage.contains(e.target)||e.target.closest('.bar'))))return
const t=card?+card.dataset.t:pin?s.items[+pin.dataset.j][0]:selected
const moving=!card&&(pan||t==null)
let ghost,drag=false
document.onpointermove=m=>{
let dx=m.clientX-e.clientX,dy=m.clientY-e.clientY
if(!drag&&Math.hypot(dx,dy)<4)return
drag=true
if(moving){$('plan').style.transform='translate('+(x+dx)+'px,'+(y+dy)+'px)';return}
if(!ghost){ghost=document.createElement('div');ghost.style='position:fixed;pointer-events:none;z-index:10;transform:translate(-50%,-50%)';ghost.innerHTML=badge(t);document.body.append(ghost)}
ghost.style.left=m.clientX+'px';ghost.style.top=m.clientY+'px'
}
document.onpointercancel=()=>{ghost?.remove();document.onpointermove=document.onpointerup=null;layout()}
document.onpointerup=m=>{
document.onpointermove=document.onpointerup=null;ghost?.remove()
if(moving){if(drag){x+=m.clientX-e.clientX;y+=m.clientY-e.clientY;layout()}return}
if(!drag&&card)return info(t)
if(!drag&&pin)return info(t,+pin.dataset.j)
const r=$('plan').getBoundingClientRect(),a=100*(m.clientX-r.left)/r.width,b=100*(m.clientY-r.top)/r.height
if(a>=0&&a<=100&&b>=0&&b<=100){commit(()=>s.items[pin?+pin.dataset.j:s.items.length]=[t,a,b]);mode(false)}
}
}
$('spec').onclick=()=>{tab=false;summary()};$('scenes').onclick=()=>{tab=true;summary()}
function summary(){
const count=types.map((_,t)=>s.items.filter(a=>a[0]===t).length),hub=['Шлюз Яндекса','Хаб Aqara','USB-координатор ZHA'][s.eco]
let total=0,rows='',list=[]
count.forEach((n,t)=>{
if(!n)return
let cost=types[t][3]*n;total+=cost
rows+='<div class=line>'+badge(t)+types[t][0]+'<div class=space></div><small>'+n+'</small><b>'+money(cost)+'</b></div>'
list.push([t===7?hub:types[t][4],n,types[t][3],cost])
})
let tips=[]
if(!count[7])tips.push('Добавьте '+hub+' для подключения устройств Zigbee.')
if(count[7]&&s.items.length===count[7])tips.push('Добавьте устройства для автоматизации.')
if(count[3]===1)tips.push('Проверьте точки возможных протечек у раковины и стиральной машины.')
if(!count[3])tips.push('Добавьте датчики протечки на кухне и в ванной.')
if(!count[4])tips.push('Добавьте датчик движения для автоматического освещения.')
if(!count[8]&&count[1])tips.push('Для управления обычным светильником с беспроводной кнопки добавьте реле.')
if(!tips.length)tips.push('Проверьте покрытие Zigbee в дальних комнатах.')
let checks=['Для новых устройств Zigbee нужен шлюз Яндекса или Станция со встроенным Zigbee. Сверьте модель со списком Алисы.','Для Aqara Home выбирайте поддерживаемые хабом модели Aqara одного региона.','Для ZHA нужен поддерживаемый координатор. Проверьте поддержку функций каждой модели.'][s.eco]
let scenarios=[['Свет по движению',[4,0],'При движении включить свет, через 3 минуты без движения выключить.'],['Защита от протечек',[3],'При обнаружении воды отправить уведомление на телефон.'],['Доброе утро',[5],'В будни в 07:30 открыть шторы.'],['Я ухожу',[1,6],'По нажатию кнопки отключить выбранные розетки.'],['Тёплый пол',[2,8],'При температуре ниже 20 °C включить реле, выше 22 °C выключить. Используйте отдельную защиту от перегрева.']].map(([n,req,d])=>{
let need=[7,...req].filter(t=>!count[t]).map(t=>types[t][4])
return '<p><b>'+n+'</b><br><small>'+(need.length?'Добавьте устройства — '+need.join(', '):d)+'</small></p>'
}).join('')
let bill=rows+'<hr><div class=row><b>Итого</b><div class=space></div><b class=total>'+money(total)+'</b></div>'
$('spec').classList.toggle('active',!tab);$('scenes').classList.toggle('active',tab)
$('result').innerHTML=(tab?scenarios:'<small>Устройств на плане · '+s.items.length+'</small>'+bill+'<button class=wide id=shop>'+icon('shopping-cart')+'Список покупок</button>')+'<div class=tip><b class=row>'+icon('sparkles')+'Рекомендации</b><p>'+tips[0]+'</p><button class=plain id=more>Подробнее '+icon('arrow-right')+'</button></div>'
$('more').onclick=()=>popup('Совместимость и рекомендации','<b>'+$('eco').value+'</b><p>'+checks+'</p>'+tips.map(t=>'<p>'+t+'</p>').join('')+'<small>Проверяем наличие типов устройств. Совместимость конкретных моделей требует уточнения.</small>')
if(!tab)$('shop').onclick=()=>popup('Список покупок','<small>'+$('eco').value+' · Zigbee 3.0 · ориентировочные цены</small>'+list.map(([n,q,p,c])=>'<p>'+n+'<br>'+q+' × '+money(p)+' = '+money(c)+'</p>').join('')+'<b>Итого '+money(total)+'</b>','Скачать CSV',()=>{
const a=document.createElement('a');a.download='SmartPlan.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+[['Устройство','Количество','Цена ₽','Сумма ₽','Экосистема'],...list.map(row=>[...row,$('eco').value]),['Итого','','',total]].map(r=>r.join(';')).join('\r\n')]));a.click()
})
$('pdf').onclick=()=>{
$('print').innerHTML='<h2></h2>'+$('plan').outerHTML+'<h3>Ориентировочная смета · '+$('eco').value+'</h3>'+bill+'<h3>Рекомендации</h3>'+checks+' '+tips.join(' ')+'<h3>Сценарии</h3>'+scenarios
$('print').firstChild.textContent='SmartPlan · '+s.name
window.onafterprint=()=>document.getElementById('print').replaceChildren();window.print()
}
}
render()
