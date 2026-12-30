// Device indices are shared with mounting numbers. Deletion remaps references atomically.
let page=1,ruleIndex=0,layer='none',simulation,documentIndex=0
const rules=()=>s.rules||[],wires=()=>s.wires||[]
const deviceName=i=>s.items[i]?.[5]?.label||types[s.items[i][0]][0]
const caption=i=>'№'+(i+1)+' · '+deviceName(i)
const kind=i=>types[s.items[i][0]][9]
const participants=r=>[r.source,...(r.guard!=null?[r.guard]:[]),...r.actions.map(a=>a.target)]
function validateStudio(data){
 validateDevices(data)
 const id=n=>Number.isInteger(n)&&n>=0&&n<data.items.length
 const str=n=>typeof n==='string'&&n.length<=500
 for(const a of data.items)if(a[5]&&!str(a[5].label))throw Error()
 if(!Array.isArray(data.rules??[])||!Array.isArray(data.wires??[]))throw Error()
 for(const w of data.wires||[])if(!Array.isArray(w)||w.length!==2||!w.every(id))throw Error()
 for(const r of data.rules||[])if(!id(r.source)||(r.guard!=null&&!id(r.guard))||![r.name,r.event,r.condition].every(str)||!Array.isArray(r.actions)||!r.actions.length||!r.actions.every(a=>id(a.target)&&str(a.action)&&Number.isInteger(a.delay)&&a.delay>=0))throw Error()
}
function removeDevice(i){
 const shift=j=>j>i?j-1:j
 s.wires=wires().filter(w=>!w.includes(i)).map(w=>w.map(shift))
 s.rules=rules().filter(r=>r.source!==i).map(r=>({...r,source:shift(r.source),guard:r.guard==null||r.guard===i?null:shift(r.guard),actions:r.actions.filter(a=>a.target!==i).map(a=>({...a,target:shift(a.target)}))})).filter(r=>r.actions.length)
 detachDeviceReferences(i,shift)
 s.items.splice(i,1)
}
function roomOf(i){
 const a=s.items[i], [x,y]=locate(a)
 const fixed=roomList.findIndex(r=>r.id===a[5]?.room)
 if(fixed>=0)return fixed
 return roomList.findIndex(({points})=>{
  let inside=false,b=points.at(-1)
  for(const p of points){
   if((p[1]>y)!==(b[1]>y)&&x<(b[0]-p[0])*(y-p[1])/(b[1]-p[1])+p[0])inside=!inside
   b=p
  }
  return inside
 })
}
const roomTitle=i=>roomList[i]?roomName(roomList[i],i):'Вне комнат'
function selectBox(id,title,rows,current){
 return '<label>'+esc(title)+'<select id="'+id+'">'+rows.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===current?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
}
function closeDock(){
 clearGroup()
 clearDeviceSelection()
 if(surfaceView&&s.vector)paintSurface()
 clearPick()
 if($('dock').contains($('modal'))){$('modal').close();document.body.append($('modal'))}
}
function setInspectorOpen(open){
 document.querySelector('main').classList.toggle('compact',!open)
 const button=$('collapse')
 button.title=open?'Свернуть свойства':'Развернуть свойства'
 button.setAttribute('aria-label',button.title)
 button.setAttribute('aria-expanded',String(open))
}
function expandInspector(){setInspectorOpen(true)}
function setupStudio(){
 const main=document.querySelector('main')
 for(const b of $('steps').children)b.onclick=()=>go(+b.dataset.page)
 $('collapse').replaceChildren($('fold').querySelector('svg').cloneNode(true))
 $('collapse').onclick=()=>{
  setInspectorOpen(main.classList.contains('compact'))
  layout()
 }
 $('grip').onpointerdown=e=>{
  const handle=e.currentTarget
  handle.setPointerCapture(e.pointerId)
  handle.onpointermove=m=>{
   const max=innerWidth-$('sidebar').offsetWidth-340
   main.style.setProperty('--right',Math.max(288,Math.min(max,520,innerWidth-m.clientX))+'px')
   layout()
  }
  handle.onlostpointercapture=()=>handle.onpointermove=null
 }
 $('modal').addEventListener('close',()=>{if(!$('modal').open)closeDock()})
 $('steps').insertAdjacentHTML('beforeend',selectBox('layer','Связи',[['none','Скрыты'],['physical','Физические'],['logical','Логические'],['both','Все']],layer))
 $('layer').onchange=()=>{layer=$('layer').value;drawLinks();applyLayers()}
 new ResizeObserver(()=>layout()).observe(stage)
}
function go(next){
 surfaceView=null
 mode(false);closeDock();expandInspector()
 $('inspector').scrollTop=0
 if(page===3&&documentIndex===1&&dimensions)$('dims').click()
 if(next===3)documentIndex=0
 page=next;layer=page===2?'logical':page===3?'both':'none'
 drawVector();$('pins').innerHTML=drawPins(page===3||page!==1&&dimensions)
 studio();layout()
}
function studio(){
 clearInterval(simulation)
 document.body.dataset.page=page
 applyLayers()
 for(const b of document.querySelectorAll('#steps button'))b.setAttribute('aria-pressed',String(+b.dataset.page===page))
 $('layer').closest('label').hidden=page<2
 $('layer').value=layer
 $('products').hidden=page!==1
 $('overview').hidden=true
 $('context').hidden=false
 document.querySelector('.catalogHead h2').textContent=['Планировка','Устройства','Сценарии','Документы'][page]
 $('context').innerHTML=''
 if(page!==1)$('sections').innerHTML=''
 if(page===1){
  if(!currentRoom()||surfaceView.kind==='Стены'&&!currentFace())surfaceView=null
  devicePanel()
 }
 paintRoom()
 markDevices()
 $('stats').textContent=units(roomList.reduce((sum,r)=>sum+r.area,0))+' м²   ·   Помещений '+roomList.length+'   ·   Устройств '+s.items.length+'   ·   Связей '+(wires().length+allLogical().length)+'   ·   Сценариев '+rules().length
 if(page===0){
  $('sections').innerHTML='<button class="wide chosen" id=editObjects>'+icon('pencil')+'Редактирование</button>'+['wall','door','window'].map(t=>{
   const b=document.querySelector('[data-tool="'+t+'"]')
   return '<button class="wide toolCopy '+(tool===t?'chosen':'')+'" title="'+b.title+'" data-use="'+t+'">'+b.innerHTML+'<span>'+b.title.split(' ·')[0]+'</span></button>'
  }).join('')
  objectPanel()
  $('editObjects').classList.toggle('chosen',!tool)
  $('editObjects').onclick=()=>mode(false)
  for(const btn of document.querySelectorAll('[data-use]'))bindDrawingTool(btn,btn.dataset.use)
 }
 if(page===2)automation()
 if(page===3)documentsPanel()
 applyLayers();drawLinks()
}
function drawLinks(){
 const v=vplan(),pins=[...$('pins').children],r=page===2?rules()[ruleIndex]:null
 const svg=$('links')
 svg.setAttribute('viewBox','0 0 '+v.width+' '+v.height)
 svg.innerHTML='<defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#7148ea"/></marker></defs>'
 function line(i,j,physical){
  const w={a:locate(s.items[i]),b:locate(s.items[j])},length=lengthOf(w)
  if(length<1)return
  const gap=Math.min(length*.25,20*v.width/Math.max(1,$('plan').clientWidth))
  svg.insertAdjacentHTML('beforeend',segment(w.a,at(w,length-gap),physical?'stroke="#138790" stroke-width="32"':'stroke="#7148ea" stroke-width="30" stroke-dasharray="85 58" marker-end="url(#arrow)"'))
 }
 if(['physical','both'].includes(layer))for(const [i,j] of wires())line(i,j,true)
 if(['logical','both'].includes(layer))for(const [i,j] of uniqueLinks([...logicalLinks(),...implicitLinks(r?[r]:rules())]))line(i,j,false)
 const visible=page===3?new Set(s.items.flatMap((_,i)=>inDocument(i)?[markerIndex(i)]:[])):null
 const involved=r?participants(r).map(markerIndex):[]
 const source=r?markerIndex(r.source):null
 const guard=r?.guard!=null?markerIndex(r.guard):null
 pins.forEach((p,i)=>{
  p.classList.toggle('dim',!!r&&!involved.includes(i))
  p.classList.toggle('source',source===i)
  p.classList.toggle('guard',guard===i)
  p.classList.toggle('target',!!r&&source!==i&&involved.includes(i))
  p.classList.remove('pulse')
  p.hidden=markerIndex(i)!==i||!!visible&&!visible.has(i)
 })
}
const legacyEvents=i=>({motion:['Есть движение','Нет движения'],leak:['Обнаружена протечка'],door:['Открыто','Закрыто'],button:['Нажатие','Двойное нажатие'],temp:['Температура выше порога','Температура ниже порога'],wired:['Включено','Выключено'],relay:['Включено','Выключено'],socket:['Включено','Выключено'],speaker:['Голосовая команда'],hub:s.items[i][0]!==7?['Голосовая команда']:[],camera:['Есть движение']})[kind(i)]||[]
const legacyActions=i=>({light:['Включить','Выключить','Яркость 20%'],strip:['Включить','Выключить','Яркость 20%'],curtain:['Открыть','Закрыть'],heat:['Включить','Выключить'],wired:['Включить','Выключить'],relay:['Включить','Выключить'],socket:['Включить','Выключить'],speaker:['Озвучить сообщение'],tv:['Включить','Выключить'],ir:['Отправить команду'],controller:['Перекрыть воду']})[kind(i)]||[]
const deviceRows=fn=>s.items.flatMap((a,i)=>fn(i).length?[[i,caption(i)+' · '+roomTitle(roomOf(i))]]:[])
const actionText=a=>(a.delay?'Через '+a.delay+' с · ':'')+caption(a.target)+' — '+a.action
function focusDevice(i){
 const matches=rules().flatMap((r,j)=>participants(r).includes(i)?[j]:[])
 if(matches.length){ruleIndex=matches[0];studio()}
 $('usage').innerHTML='<b>'+esc(caption(i))+'</b><p>'+esc(roomTitle(roomOf(i)))+'</p>'+matches.map(j=>'<button class=wide data-match="'+j+'">'+esc(rules()[j].name)+'</button>').join('')+(matches.length?'':'В сценариях не используется')
 for(const b of $('usage').querySelectorAll('button'))b.onclick=()=>{ruleIndex=+b.dataset.match;studio()}
}
function analysisRows(){
 const notes=problems()
 const used=new Set(rules().flatMap(participants))
 const unused=s.items.flatMap((a,i)=>!used.has(i)&&(eventsFor(i).length||actionsFor(i).length)?[caption(i)]:[])
 if(unused.length)notes.push('Без сценариев · '+unused.join(', '))
 for(const [index,room] of roomList.entries()){
  const label=roomTitle(index)+' '+(vplan().names[room.id]?.purpose||'')
  if(/ванн|санузел|кухн/i.test(label)&&!s.items.some((a,i)=>roomOf(i)===index&&['kit','leak'].includes(kind(i))))notes.push(roomTitle(index)+' · рассмотрите датчик протечки')
 }
 for(const [i,a] of s.items.entries()){
  if(roomOf(i)<0)notes.push(caption(i)+' вне помещений')
  if(kind(i)==='lamp'&&!wires().some(w=>w.includes(i)))notes.push(caption(i)+' без физической связи')
 }
 for(const [j,r] of rules().entries())for(const other of rules().slice(j+1)){
  if(r.source===other.source&&r.event===other.event&&r.condition===other.condition&&r.actions.some(a=>other.actions.some(b=>a.target===b.target&&a.action!==b.action)))notes.push('Возможный конфликт «'+r.name+'» и «'+other.name+'»')
 }
 return notes
}
let ruleSeed=null
function automation(){
 const seed=ruleSeed
 ruleSeed=null
 function available(rows,v){
  return v==null||rows.some(([k])=>k===v)?rows:[[v,(typeof v==='number'?caption(v):v)+' (недоступно)'],...rows]
 }
 const triggers=deviceRows(eventsFor),targets=deviceRows(actionsFor)
 ruleIndex=Math.min(ruleIndex,rules().length)
 const r=rules()[ruleIndex]
 $('sections').innerHTML='<button class="primary wide" id=createRule>＋ Новый сценарий</button>'+rules().map((a,i)=>'<button data-rule="'+i+'" class="wide '+(i===ruleIndex?'chosen':'')+'">'+esc(a.name)+'</button>').join('')+'<div id=usage>Выберите устройство на плане, чтобы увидеть его сценарии.</div><details><summary>Проверка проекта</summary>'+analysisRows().map(n=>'<p>'+esc(n)+'</p>').join('')+'<button id=compat>Совместимость</button></details>'
 $('compat').onclick=()=>$('more').click()
 $('createRule').onclick=()=>{ruleIndex=rules().length;expandInspector();studio();$('ruleName')?.focus()}
 for(const b of document.querySelectorAll('[data-rule]'))b.onclick=()=>{ruleIndex=+b.dataset.rule;expandInspector();$('inspector').scrollTop=0;studio()}
 const panel=$('context')
 if(r)$('usage').insertAdjacentHTML('beforebegin','<div class="legend"><span>Событие</span><span>Условие</span><span>Действие</span></div><button id=playQuick class=wide>▶ Симулировать</button><div id=now></div>')
 if(!r&&(!triggers.length||!targets.length)){
  panel.innerHTML='<h2>Автоматизация</h2><p>Добавьте на план источник события и управляемое устройство. Например, датчик движения и умную лампочку.</p>'+backButton('addDevices','К устройствам','Назад')
  $('addDevices').onclick=()=>go(1)
  return
 }
 const targetSeed=targets.some(([j])=>j===seed)&&(deviceGroup(s.items[seed])!==1||deviceData(seed).subtype===switchKinds[1])
 const source=r?.source??(triggers.find(([j])=>targetSeed?j!==seed:j===seed)||triggers[0])[0]
 panel.innerHTML='<h2>'+(r?'Сценарий':'Новый сценарий')+'</h2>'+word('ruleName','Название',r?.name||'')+'<h3>Если</h3>'+selectBox('trigger','Устройство',available(triggers,source),source)+'<div id=eventBox></div><h3>При условии</h3>'+selectBox('guard','Источник условия',[[-1,'Без привязки'],...available(triggers,r?.guard)],r?.guard??-1)+word('condition','Необязательно',r?.condition||'')+'<h3>Тогда</h3><div id=actions></div><button class=wide id=addAction>＋ Действие</button><button class="wide primary" id=saveRule>Сохранить</button><p id=ruleError></p>'+(r?'<button class=wide id=simulate>▶ Симулировать</button><p id=playback></p><button class=plain id=dropRule>Удалить сценарий</button>':'')
 $('condition').placeholder='Например, с 23:00 до 07:00'
 function eventList(value){$('eventBox').innerHTML=selectBox('eventName','Событие',available(eventsFor(num('trigger')).map(t=>[t,t]),value),value)}
 eventList(r?.event);$('trigger').onchange=()=>eventList()
 let serial=0
 function addAction(a){
  const n=serial++,box=document.createElement('div')
  box.className='action'
  box.innerHTML=selectBox('target'+n,'Устройство',available(targets,a?.target),a?.target)+'<div></div>'+field('wait'+n,'Задержка, с',a?.delay||0,0,86400)+'<button class=plain>Убрать</button>'
  $('actions').append(box)
  const target=$('target'+n)
  function refresh(value){box.querySelector('div').innerHTML=selectBox('act'+n,'Действие',available(target.value?actionsFor(+target.value).map(t=>[t,t]):[],value),value)}
  target.onchange=()=>refresh();refresh(a?.action)
  box.querySelector('button').onclick=()=>box.remove()
  box.read=()=>({target:+target.value,action:$('act'+n).value,delay:num('wait'+n)})
 }
 if(r)r.actions.forEach(addAction);else addAction(targetSeed?{target:seed}:undefined)
 $('addAction').onclick=()=>addAction()
 $('saveRule').onclick=()=>{
  const actions=[...$('actions').children].map(el=>el.read()),name=$('ruleName').value.trim()
  if(!name||!actions.length){$('ruleError').textContent='Укажите название и хотя бы одно действие.';return}
  for(const el of panel.querySelectorAll('input'))if(!el.reportValidity())return
  const draft={name,actions,guard:num('guard')<0?null:num('guard'),source:num('trigger'),event:$('eventName').value,condition:$('condition').value.trim()}
  if(!eventsFor(draft.source).includes(draft.event)||draft.guard!=null&&!eventsFor(draft.guard).length||
   actions.some(a=>!actionsFor(a.target).includes(a.action))){
   $('ruleError').textContent='Замените недоступные устройства и действия.'
   return
  }
  commit(()=>{s.rules=rules();s.rules[ruleIndex]=draft})
 }
 if(!r)return
 $('dropRule').onclick=()=>commit(()=>s.rules.splice(ruleIndex,1))
 $('playQuick').onclick=$('simulate').onclick=()=>{
  if(!eventsFor(r.source).includes(r.event)||r.actions.some(a=>!actionsFor(a.target).includes(a.action))||r.guard!=null&&!eventsFor(r.guard).length){$('ruleError').textContent='Проверьте доступность устройств и действий.';return}
  clearInterval(simulation)
  const steps=[[r.source,caption(r.source)+' · '+r.event],...(r.condition?[[r.guard??r.source,r.condition]]:[]),...r.actions.map(a=>[a.target,actionText(a)])]
  let i=0
  function tick(){
   for(const p of $('pins').children)p.classList.remove('pulse')
   if(i===steps.length){clearInterval(simulation);$('now').textContent=$('playback').textContent='Готово · условие принято выполненным, задержки ускорены';return}
   const [id,text]=steps[i++]
   $('pins').children[markerIndex(id)].classList.add('pulse')
   $('now').textContent=$('playback').textContent=text
  }
  tick();simulation=setInterval(tick,1500)
 }
}
const sheets=['Все устройства','Обмерный план','Розетки','Освещение','Выключатели','Автоматизация']
function inDocument(i,n=documentIndex){
 const k=kind(i)
 return [true,false,['socket','outlet'].includes(k),['light','strip','lamp'].includes(k),['wired','switch','button','relay'].includes(k),logicalLinks().some(w=>w.includes(i))||rules().some(r=>participants(r).includes(i))][n]
}
function tables(){
 const counts=new Map()
 for(const a of s.items)counts.set(a[0],(counts.get(a[0])||0)+1)
 return [
 ['Помещения',['Название','Назначение','Чистая площадь, м²','Потолок, '+lengthUnit()],roomList.map((r,i)=>[roomTitle(i),vplan().names[r.id]?.purpose||'',Number.isFinite(r.area)?+r.area.toFixed(2):'—',displayLength(roomCeiling(r))])],
 ['Оборудование',['№','Название','Тип','Помещение','Высота, '+lengthUnit(),'Комментарий'],s.items.map((a,i)=>[i+1,deviceName(i),types[a[0]][0],roomTitle(roomOf(i)),a[4]?.height==null?'—':displayLength(a[4].height),a[4]?.comment||''])],
 ['Логические связи',['Объект','Соединён с'],allLogical().map(w=>w.map(caption))],
 ['Физические связи',['Объект','Соединён с'],wires().map(([i,j])=>[wiredCaption(i,j),wiredCaption(j,i)])],
 ['Сценарии',['Название','Если','Условие','Тогда'],rules().map(r=>[r.name,caption(r.source)+' · '+r.event,(r.guard!=null?caption(r.guard)+' · ':'')+r.condition,r.actions.map(actionText).join(' → ')])],
 ['Покупки',['Модель','Количество','Цена, ₽','Сумма, ₽'],[...counts].map(([t,n])=>[types[t][0],n,s.prices?.[t]!=null?s.prices[t]/100:'',s.prices?.[t]!=null?s.prices[t]*n/100:''])]
 ]
}
function documentation(){
 return '<div class=report>'+tables().filter(t=>t[2].length).map(([name,head,rows])=>'<h3>'+name+'</h3><table>'+[head,...rows].map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</table>').join('')+'</div>'
}
function documentsPanel(){
 $('sections').innerHTML='<button class=wide id=upload>'+icon('upload')+'Загрузить план</button><hr>'+sheets.map((v,i)=>'<button class="wide '+(documentIndex===i?'chosen':'')+'" data-doc="'+i+'">'+v+'</button>').join('')+'<hr><button class=wide id=mountReport>Монтажное задание</button><button class=wide id=shopping>Список покупок</button>'
 for(const b of document.querySelectorAll('[data-doc]'))b.onclick=()=>{
  documentIndex=+b.dataset.doc
  if(dimensions!==(documentIndex===1))$('dims').click()
  layer=documentIndex===5?'logical':'none';studio()
 }
 $('mountReport').onclick=()=>popup('Монтажное задание',report()+documentation())
 $('shopping').onclick=()=>{tab=false;summary();$('shop').click()}
 $('context').innerHTML='<h2>Выгрузка</h2><p>'+sheets[documentIndex]+'</p><button class="primary wide" id=printSheet>План в PDF</button><button class=wide id=fullPDF>Весь проект в PDF</button><button class=wide id=excel>Таблицы Excel</button><button class=wide id=estimate>Спецификация и цены</button><p class=muted>Связи показывают принцип подключения. Трассы и расчёты электрики проверяет специалист.</p>'
 $('estimate').onclick=()=>{tab=false;summary()
  $('context').hidden=true
  $('overview').hidden=false
  $('inspector').scrollTop=0
  $('backToDocs').onclick=()=>{
   $('overview').hidden=true
   $('context').hidden=false
   $('estimate').focus()
  }
 }
 $('upload').onclick=()=>$('file').click()
 $('fullPDF').onclick=()=>exportProjectPDF()
 $('excel').onclick=()=>workbook(tables())
 $('printSheet').onclick=()=>{
  $('print').innerHTML='<h2>'+esc(s.name)+' · '+sheets[documentIndex]+' · Размеры в '+lengthUnit()+'</h2>'+printableCanvas()
  window.onafterprint=()=>$('print').replaceChildren()
  window.print()
 }
}

function printLayers(){
 const v=vplan()
 const pages=[]
 for(const n of [2,3,4,5,6]){
  const ids=s.items.map((a,i)=>i).filter(i=>n===6?wires().some(w=>w.includes(i)):inDocument(i,n))
  if(!ids.length)continue
  const lines=n===6?wires():n===5?allLogical():[]
  const geometry=$('vectors').cloneNode(true)
  geometry.querySelectorAll('#trace,[data-runs]').forEach(el=>el.remove())
  const connections=lines.map(([i,j])=>segment(locate(s.items[i]),locate(s.items[j]),n===6?'stroke="#138790" stroke-width="24"':'stroke="#7148ea" stroke-width="24" stroke-dasharray="75 50"')).join('')
  const marks=[...new Set(ids.map(markerIndex))].map(i=>note(locate(s.items[i]),i+1,'#5632d8',235)).join('')
  pages.push('<div class="report layerPage"><h2>'+esc(s.name)+' · '+(sheets[n]||'Физические связи')+'</h2><svg viewBox="'+canvasBounds().join(' ')+'">'+geometry.innerHTML+connections+marks+'</svg><table>'+ids.map(i=>'<tr><td>'+esc(caption(i))+(markerIndex(i)===i?'':' · рамка №'+(markerIndex(i)+1))+'</td><td>'+esc(roomTitle(roomOf(i)))+'</td><td>'+esc(types[s.items[i][0]][0])+'</td></tr>').join('')+'</table></div>')
 }
 return pages.join('')
}
