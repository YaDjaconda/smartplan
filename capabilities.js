const switchKinds=['Выключатель','Реле','Беспроводная кнопка']
const abilities=['Включение и выключение','Температура','Режим','Скорость','Яркость','Цвет','Шторы']
const commands=[['Включить','Выключить'],['Установить температуру'],['Изменить режим'],['Изменить скорость'],['Регулировать яркость'],['Изменить цвет'],['Открыть','Закрыть']]
function deviceData(i){
 const a=s.items[i],g=deviceGroup(a),k=kind(i),d=a[5]||{}
 const sensor=d.sensor||(k==='motion'?sensors[3]:k==='temp'?sensors[1]:sensors[0])
 const subtype=d.subtype||(k==='relay'?switchKinds[1]:k==='button'?switchKinds[2]:switchKinds[0])
 return {label:deviceName(i),smart:a[0]<56,protocol:protocols[0],hub:k==='hub',lamp:k==='strip'?lamps[0]:'E27',voltage:'24 В',sensor,metrics:sensorMetrics(sensor),sections:1,channels:[{}],dim:g===2&&a[0]<56,abilities:[abilities[k==='curtain'?6:0]],...d,subtype,...deviceLook(a)}
}
const isSmart=(i,d=deviceData(i))=>{
 const g=deviceGroup(s.items[i])
 return g!==5&&(g===3||g===1&&d.subtype===switchKinds[2]||!!d.smart)
}
const channelWord=d=>d.subtype===switchKinds[1]?'Канал':'Клавиша'
const channelName=(d,j)=>channelWord(d)+' '+(j+1)+(d.channels[j]?.label?' · '+d.channels[j].label:'')
function eventsFor(i,d=deviceData(i)){
 if(!isSmart(i,d))return []
 const g=deviceGroup(s.items[i])
 if(g===3)return d.metrics.length?d.metrics.flatMap(m=>m===readings[3]?['Есть движение','Нет движения']:m===readings[4]?['Есть присутствие','Нет присутствия']:[m+' выше порога',m+' ниже порога']):legacyEvents(i)
 if(g===1)return d.channels.flatMap((_,j)=> (d.subtype===switchKinds[1]?['Включено','Выключено']:['Нажатие','Двойное нажатие']).map(t=>t+' · '+channelName(d,j)))
 if(g===4&&kind(i)!=='device'&&legacyEvents(i).length)return legacyEvents(i)
 return g===4&&!d.abilities.includes(abilities[0])?[]:['Включено','Выключено']
}
function actionsFor(i,d=deviceData(i)){
 if(!isSmart(i,d))return []
 const g=deviceGroup(s.items[i])
 if(g===1)return d.subtype===switchKinds[2]?[]:d.channels.flatMap((c,j)=>['Включить','Выключить',...(c.dim?['Регулировать яркость']:[])].map(t=>t+' · '+channelName(d,j)))
 if(g===2)return ['Включить','Выключить',...(d.dim?['Яркость 20%']:[]),...(d.rgb?['Изменить цвет']:[])]
 if(g===3)return []
 if(g===4)return [...new Set([...d.abilities.flatMap(v=>commands[abilities.indexOf(v)]||[]),...(s.items[i][0]<64?legacyActions(i):[])])]
 return ['Включить','Выключить']
}
function implicitLinks(list=rules()){
 return list.flatMap(r=>[...(r.guard!=null?[[r.guard,r.source]]:[]),...r.actions.map(a=>[r.source,a.target])])
}
const pairKey=([i,j])=>Math.min(i,j)+'-'+Math.max(i,j)
function uniqueLinks(pairs){
 return [...new Map(pairs.map(p=>[pairKey(p),p])).values()]
}
const allLogical=()=>uniqueLinks([...logicalLinks(),...implicitLinks()])
function allowedLinks(i,j,di=deviceData(i),dj=deviceData(j)){
 const g=deviceGroup(s.items[i]),h=deviceGroup(s.items[j])
 if(i===j||g===5||h===5)return []
 const wireless=(g===1&&di.subtype===switchKinds[2])||(h===1&&dj.subtype===switchKinds[2])
 const smart=isSmart(i,di)&&isSmart(j,dj)
 return [...(!wireless?[1]:[]),...(smart?[2]:[])]
}
function configConflict(i,d){
 const before=deviceData(i)
 for(const r of rules()){
  if(!participants(r).includes(i))continue
  const lost=(old,now,v)=>old.includes(v)&&!now.includes(v)
  if(isSmart(i,before)&&!isSmart(i,d)||(r.source===i&&lost(eventsFor(i),eventsFor(i,d),r.event))||
   (r.guard===i&&eventsFor(i).length&&!eventsFor(i,d).length)||r.actions.some(a=>a.target===i&&lost(actionsFor(i),actionsFor(i,d),a.action)))
   return 'Сначала измените сценарий «'+r.name+'».'
 }
 for(const [type,pairs] of [[1,wires()],[2,logicalLinks()]]){
  for(const p of pairs)if(p.includes(i)){
   const j=p.find(n=>n!==i)
   if(j==null)continue
   if(allowedLinks(i,j,before).includes(type)&&!allowedLinks(i,j,d).includes(type)||
    (d.ports?.[j]??0)>=d.channels.length)return 'Сначала измените связь с «'+deviceName(j)+'».'
  }
 }
 return ''
}
function wiredCaption(i,j){
 const d=deviceData(i)
 return caption(i)+(deviceGroup(s.items[i])===1?' · '+channelName(d,d.ports?.[j]||0):'')
}
