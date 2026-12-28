let db,user,active,timer,dirty=false,saving,conflict=false
function screen(title,content){
 document.body.classList.add('lock')
 $('account').hidden=false
 $('account').innerHTML='<div class=row><div class=logo>'+icon('house-wifi')+'</div><strong>SmartPlan</strong></div><h2>'+title+'</h2>'+content+'<p class=error role=alert id=feedback></p>'
}
function fail(message){$('feedback').textContent=message}
async function startAccount(){
 if(!smartplanConfig.url)return screen('Вход по почте','<p>Хранилище пока не подключено. Вход временно недоступен.</p>')
 db=connectBackend(smartplanConfig,sessionUser=>{
   if(user&&sessionUser?.id!==user.id)location.reload()

 })
 user=await db.currentUser()
 if(user)return library()
 login()
 if(location.hash!=='#login')$('preview').click()
}
function mailError(err){
 if(err.status===429)return 'Лимит отправки исчерпан. Попробуйте позже.'
 if(err.code==='email_address_not_authorized')return 'Почтовый сервис пока отправляет коды только участникам команды SmartPlan.'
 return 'Не удалось запросить код. Проверьте адрес и повторите позже.'
}
let cooldown
function login(email){
 clearInterval(cooldown)
 screen('Вход по почте','<form id=authForm>'+(email?'<p>Введите код из письма. Проверьте папку «Спам», если письмо не пришло.</p><input required id=field inputmode=numeric autocomplete=one-time-code placeholder="Код из письма" pattern="[0-9]{6,10}">':'<p>При первом входе мы создадим аккаунт. В нём можно хранить до 10 личных схем.</p><input id=field type=email required autocomplete=email placeholder="Электронная почта">')+'<button class="wide primary" id=submitAuth>'+(email?'Войти':'Получить код')+'</button></form>'+(email?'<button id=again>Запросить новый код</button>':''))
 if(email){
  $('authForm').querySelector('p').textContent='Введите код из письма для '+email+'. Проверьте папку «Спам».'
  $('again').insertAdjacentHTML('afterend','<button class=plain id=changeEmail>Изменить адрес</button>')
  $('changeEmail').onclick=()=>login()
  const until=Date.now()+60000
  function tick(){
   const seconds=Math.ceil((until-Date.now())/1000)
   $('again').disabled=seconds>0
   $('again').textContent=seconds>0?'Повторить через '+seconds+' с':'Отправить ещё раз'
   if(seconds<=0)clearInterval(cooldown)
  }
  cooldown=setInterval(tick,1000);tick()
  $('again').onclick=async()=>{
   $('again').disabled=$('submitAuth').disabled=$('changeEmail').disabled=true
   try{
    const {error}=await db.requestCode(email)
    if(error)throw error
    login(email)
    $('authForm').querySelector('p').prepend('Новый код запрошен. ')
   }catch(error){
    $('again').disabled=$('submitAuth').disabled=$('changeEmail').disabled=false
    fail(mailError(error))
   }
  }
 }
 if(!email){
  $('account').insertAdjacentHTML('beforeend','<button id=preview class=wide>Демоплан без сохранения</button>')
  $('preview').onclick=()=>{
   history.replaceState(null,'',location.pathname+location.search)
   $('account').hidden=true
   document.body.classList.remove('lock')
   $('projects').textContent='Войти'
   $('projects').onclick=()=>{if(back.length&&!confirm('Изменения в демоплане не сохранятся. Перейти ко входу?'))return;location.hash='login';location.reload()}
   statusText('Без сохранения')
   render()
  }
 }
 $('authForm').onsubmit=async e=>{
  e.preventDefault()
  const value=$('field').value.trim()
  if(email){$('changeEmail').disabled=true;$('again').inert=true}
  if($('preview'))$('preview').disabled=true
  $('submitAuth').disabled=true
  try{
   const {data,error}=email?await db.verifyCode(email,value):await db.requestCode(value)
   if(error)throw error
   if(!email)return login(value)
   clearInterval(cooldown);user=data.user;await library()
  }catch(err){
   if($('preview'))$('preview').disabled=false
   if($('submitAuth'))$('submitAuth').disabled=false
   if(email&&$('again')){$('changeEmail').disabled=false;$('again').inert=false}
   fail(email?'Код неверен, истёк или нет связи. Проверьте последнее письмо.':mailError(err))
  }
 }
}


async function library(){
 active=null;back=[];forward=[];mode(false);s=structuredClone(demo)
 $('base').removeAttribute('src');$('pins').replaceChildren();$('print').replaceChildren();$('result').replaceChildren()
 screen('Мои схемы','<p>Загрузка…</p>')
 const {data:rows,error}=await db.list()
 screen('Мои схемы'+(rows?' · '+rows.length+' из 10':''),'<p id=emailLabel></p><div id=entries></div><button class="primary wide" id=create></button><button id=logout>Выйти</button>')
 $('emailLabel').textContent=user.email
 $('logout').onclick=async()=>{
   await db.logout()
   location.reload()
 }
 if(error){fail('Не удалось загрузить схемы.');$('create').textContent='Повторить';$('create').onclick=library;return}
 for(const row of rows){
  const line=document.createElement('div')
  line.className='row'
  line.innerHTML='<button class=project></button><button title="Удалить схему">'+icon('trash-2')+'</button>'
  line.firstChild.textContent=row.name
  line.firstChild.onclick=()=>run(async()=>{
   const {data,error}=await db.load(row.id)
   if(error)throw error
   openProject(data)
  })
  line.lastChild.onclick=()=>popup('Удалить схему?','Восстановить её будет нельзя.','Удалить',()=>{run(async()=>{
   const {error}=await db.remove(row)
   if(error)throw error
   await library()
  })})
  $('entries').append(line)
 }
 const slot=Array.from({length:10},(_,i)=>i+1).find(i=>!rows.some(row=>row.slot===i))
 $('create').disabled=!slot
 $('create').textContent=slot?'+ Создать схему':'Лимит достигнут · 10 из 10'
 $('create').onclick=()=>{popup('Новая схема','<input maxlength=36 placeholder="Название" id=newName><select id=template><option>План без устройств</option><option>Демопроект с устройствами</option></select>','Создать',()=>{
  const name=$('newName').value.trim()||'Схема '+slot
  const data={img:demo.img,items:$('template').selectedIndex?demo.items:[]}
  run(async()=>{
   const response=await db.create({slot,name,data})
   if(response.error)throw response.error
   openProject(response.data)
  })
 })}
}
async function run(fn){
 $('account').inert=true
 try{await fn()}catch{await library();fail('Операция не выполнена. Проверьте список и попробуйте снова.')}
 finally{$('account').inert=false}
}
function openProject(row){
 s={...row.data,name:row.name}
 document.body.classList.remove('lock');$('account').hidden=true
 render();$('fit').click();active={id:row.id,revision:row.revision}
 dirty=conflict=false;statusText('Сохранено')
}
function statusText(msg){$('saved').textContent=msg}
function scheduleSave(){
 dirty=true
 if(conflict)return
 statusText('Сохранение…')
 clearTimeout(timer);timer=setTimeout(flush,450)
}
async function flush(){
 clearTimeout(timer)
 if(saving)return saving
 if(!dirty||conflict)return !dirty
 saving=(async()=>{
  while(dirty){
   const {name,...data}=structuredClone(s)
   dirty=false
   try{
    const res=await db.save(active,{name,data})
    if(res.error)throw res.error
    if(!res.data){dirty=conflict=true;statusText('Конфликт версий');return false}
    active.revision=res.data.revision
   }catch{dirty=true;statusText('Не сохранено');return false}
  }
  statusText('Сохранено');return true
 })()
 try{return await saving}finally{saving=null}
}
window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=''}})
window.addEventListener('online',()=>{if(dirty)flush()})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
document.addEventListener('DOMContentLoaded',()=>{
 if(!user&&$('preview')&&$('account').hidden)return
 $('projects').onclick=async()=>{
  document.querySelector('main').inert=true
  document.querySelector('header').inert=true
  const ok=await flush()
  document.querySelector('main').inert=document.querySelector('header').inert=false
  if(ok)return library()
  popup('Изменения не сохранены',conflict?'Схему изменили или удалили в другой вкладке. Можно сохранить PDF перед выходом.':'Проверьте сеть и повторите попытку.','Выйти без сохранения',()=>{dirty=false;library()})
 }
})
