;(()=>{
const box=$('#account'),status=$('#cloudStatus'),profiles=$('#profiles')
const client=tempoYandex(),preset=window.tempoYandexClientID
delete data.yandexClient
let flow,exchange
const currentPrefs=changed=>({changed,theme:data.theme,day:data.day,motion:data.motion,volume:data.volume,minutes:[...minutes],sound})
function applyDeferred(){
 if(!active()||locked()||dialog.open)return
 if(applied!==JSON.stringify({...data.preferences,changed:0}))applyPrefs()
}
dialog.addEventListener('close',applyDeferred)
$('#restart').addEventListener('click',()=>setTimeout(applyDeferred))
$('#doReset').addEventListener('click',()=>setTimeout(applyDeferred))
function applyPrefs(){
 const p=data.preferences
 if(!p||locked())return
 const durationChanged=minutes[0]!==p.minutes[0]
 if(!dialog.open||box.open||inputs.every((v,i)=>+v.value===minutes[i])){
  minutes=[...p.minutes]
  if(durationChanged)left=minutes[0]*60000
  inputs.forEach((v,i)=>v.value=minutes[i]);syncPreset()
 }
 data.theme=p.theme;data.day=p.day;data.motion=p.motion;data.volume=p.volume;sound=p.sound
 $('#day').value=data.day;$('#motion').checked=data.motion
 volume();render();refresh(true)
}
const say=text=>status.textContent=text
const active=()=>data.profile.startsWith('yandex:')
const locked=()=>end||count||mode||left!==minutes[0]*60000||$('#review').open
const available=()=>{
 if(!locked())return true
 say('Чтобы сменить профиль, завершите или сбросьте текущий цикл.')
 return false
}
data.profile??='local:default'
data.names??={'local:default':'Мой профиль'}
data.profiles??={}
data.removed??={}
data.yandexDevice??=tempoId()
data.preferences??=currentPrefs(0)
let applied=JSON.stringify(currentPrefs(0))
for(const t of data.tasks){t.id??=tempoId();t.changed??=0}
let user=null,working=false,syncing=false,timeout,epoch=0
let baseline='',expired=false
function redraw(){
 const name=active()?user?.name||'Аккаунт':data.names[data.profile]
 $('#accountName').textContent=name
 $('#identityName').textContent=name
 $('#avatar').textContent=Array.from(name)[0].toUpperCase()
 $('#identityType').textContent=active()?'Яндекс ID · Яндекс Диск':'Локальный профиль'
 $('#totals').textContent='Сессий: '+data.log.length+'  ·  Фокус: '+data.log.reduce((n,r)=>n+r[1],0)+' мин  ·  Серия: '+daysText(streaks(data.log,new Date()).current)
 profiles.replaceChildren()
 for(const [id,title] of Object.entries(data.names))profiles.add(new Option(title,id))
 profiles.value=data.profile
 $('#localProfiles').hidden=active()
 $('#loginForm').hidden=active()
 $('#connected').hidden=!active()
 $('#cloudNote').textContent=active()?'Задачи, история, темы и настройки таймера синхронизируются с папкой Tempo на Яндекс Диске.':'Вход откроется в браузере. Tempo получит доступ только к своей папке на Яндекс Диске. Оформление и настройки таймера синхронизируются автоматически.'
}
function selectProfile(id,copy=false){
 const previous=tempoSnapshot(data)
 data.profiles[data.profile]=previous
 if(!active())data.lastLocal=data.profile
 data.profile=id
 const next=data.profiles[id]||{log:[],tasks:[],removed:{},preferences:currentPrefs(0)}
 delete data.profiles[id]
 Object.assign(data,copy?tempoMerge(next,{...previous,preferences:undefined}):next)
 data.preferences??=currentPrefs(0)
 epoch++;clearTimeout(timeout)
 baseline=JSON.stringify(tempoSnapshot(data))
 $('#add input').value=''
 applyPrefs();save();tasks();updateStreak();redraw()
 if(panel.open&&!$('#stats').hidden)stats()
}
let waiting=false
function loginView(mode){
 waiting=mode==='waiting'
 const manual=mode==='manual'
 $('#otpStep').hidden=$('#otp').disabled=!manual
 $('#otp').required=manual
 $('#otp').value=''
 $('#sendCode').hidden=waiting
 $('#sendCode span').textContent=manual?'Подтвердить вход':'Войти с Яндекс ID'
 $('#restartLogin').hidden=!waiting&&!manual
 $('#manualLogin').hidden=!waiting
 $('#restartLogin').disabled=$('#manualLogin').disabled=false
 if(manual)$('#otp').focus()
 if(!waiting&&!manual)flow=null
}
function resetLogin(){loginView('idle')}
function busy(value){
 working=value
 for(const el of box.querySelectorAll('button:not(.close),select,#copyProgress'))el.disabled=value
}
async function sync(){
 if(!active()||!user||!exchange||syncing||$('#review').open||expired)return
 const token=epoch
 syncing=true;$('#signOut').disabled=$('#syncNow').disabled=true
 say('Синхронизация…')
 try{
  const snapshot=JSON.parse(JSON.stringify(tempoSnapshot(data)))
  const remote=await exchange(data.yandexDevice,snapshot)
  if(token!==epoch||$('#review').open)return
  const merged=tempoMerge(tempoSnapshot(data),remote)
  if(JSON.stringify(snapshot)!==JSON.stringify(tempoSnapshot(data)))schedule()
  baseline=JSON.stringify(merged)
  if(baseline!==JSON.stringify(tempoSnapshot(data))){
   Object.assign(data,merged)
   if(!locked()&&(!dialog.open||box.open))applyPrefs()
   save();tasks();updateStreak()
   if(panel.open&&!$('#stats').hidden)stats()
  }
  applyDeferred();redraw();say('Синхронизировано в '+new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'}))
 }catch(err){
  if(token!==epoch)return
  if(err.status===401&&err.message==='api')expired=true
  const stage=err.stage||'объединение данных'
  const details=err.status?' (HTTP '+err.status+')':err.message==='timeout'?' (время ожидания истекло)':''
  say(expired?'Яндекс отозвал доступ или срок входа истёк. Выйдите и войдите снова.':
   err.message==='link'?'Диск вернул неподдерживаемую ссылку. Данные сохранены на устройстве.':
   err.status===429?'Яндекс Диск ограничил частоту запросов. Tempo повторит попытку позже.':
   err.status===403&&err.message==='api'?'Яндекс не разрешил доступ. Проверьте разрешение на папку приложения.':
   err.status===507?'Недостаточно места на Яндекс Диске.':
   err.message==='format'||err.message==='size'?'Проверьте файлы Tempo на Диске. Недопустимый формат или размер больше 4 МБ.':
   'Синхронизация не завершена. Этап — '+stage+details+'. Данные сохранены на устройстве.')
 }finally{
  syncing=false
  if(!working)$('#signOut').disabled=$('#syncNow').disabled=false
  if(token!==epoch&&active())schedule()
 }
}
function schedule(){
 clearTimeout(timeout)
 timeout=setTimeout(sync,900)
}
onProgress=()=>{
 const settings=JSON.stringify(currentPrefs(0))
 if(applied!==settings){
  applied=settings
  if(settings!==JSON.stringify({...data.preferences,changed:0}))data.preferences=currentPrefs(Math.max(Date.now(),data.preferences.changed+1))
 }
 if(!active())return
 const now=JSON.stringify(tempoSnapshot(data))
 if(now!==baseline){baseline=now;schedule()}
}
$('#accountOpen').onclick=()=>{redraw();box.showModal();box.scrollTop=0}
$('#account .close').onclick=()=>box.close()
profiles.onchange=()=>{
 if(active()||working||!available()){profiles.value=data.profile;return}
 if(profiles.value!==data.profile&&Object.hasOwn(data.names,profiles.value)){
  selectProfile(profiles.value);resetLogin();$('#copyProgress').checked=false;say('')
 }
}
$('#newProfile').onsubmit=e=>{
 e.preventDefault()
 if(active()||working||!available())return
 const field=$('#newProfile input'),name=field.value.trim()
 if(!name||Object.values(data.names).some(n=>n.toLowerCase()===name.toLowerCase()))return say('Укажите уникальное имя профиля.')
 const id='local:'+tempoId()
 data.names[id]=name
 selectProfile(id);field.value='';resetLogin();$('#copyProgress').checked=false;say('Создан локальный профиль.')
}
async function cancelLogin(manual=false){
 if(!flow)return
 const current=flow
 if(waiting){
  current.abort=manual?'manual':'cancel'
  $('#restartLogin').disabled=$('#manualLogin').disabled=true
  await client.cancel().catch(()=>{})
 }else if(!working){resetLogin();say('Вход отменён.')}
}
$('#restartLogin').onclick=()=>cancelLogin()
$('#manualLogin').onclick=()=>cancelLogin(true)
box.addEventListener('close',()=>{if(flow)cancelLogin()})
$('#loginForm').onsubmit=async e=>{
 e.preventDefault()
 if(active()||working||!available())return
 busy(true)
 try{
  let code
  if(!flow){
   say('Открываем Яндекс ID…')
   flow=await client.begin(preset)
   if(!box.open){await client.cancel();resetLogin();return}
   loginView('waiting')
   say('Подтвердите доступ в браузере. Tempo откроется автоматически.')
   try{
    code=await client.receive(flow)
   }finally{
    waiting=false
    $('#restartLogin').hidden=$('#manualLogin').hidden=true
   }
   if(flow.abort||!box.open)throw Error('cancel')
  }else code=$('#otp').value
  const current=flow
  resetLogin()
  say('Завершаем вход…')
  const account=await client.login(current,code)
  if(!available())return
  await client.store(account)
  if(!available()){await client.forget();return}
  user=account;exchange=client.drive(user)
  selectProfile('yandex:'+user.id,$('#copyProgress').checked)
  $('#copyProgress').checked=false
  await sync()
 }catch(err){
  if(flow?.abort==='manual'){
   loginView('manual');say('Вставьте код из браузера и подтвердите вход.');return
  }
  const cancelled=flow?.abort==='cancel'||err.message==='cancel'||err.message==='denied'||err.status===499
  resetLogin()
  say(cancelled?'Вход отменён.':
      err.status===408||err.message==='timeout'?'Время ожидания истекло. Начните вход заново.':
      err.message==='listen'?'Порт 48638 занят. Закройте другую копию Tempo и повторите вход.':
      err.message==='store'?'Не удалось сохранить вход. Проверьте доступ к системному хранилищу учётных данных.':
      err.message==='token'||err.message==='code'?'Яндекс не принял код. Повторите вход.':
      err.message==='state'?'Ответ Яндекса не соответствует текущему входу. Повторите попытку.':
      'Не удалось войти. Проверьте подключение и настройки приложения в Яндекс OAuth.')
 }finally{busy(false)}
}
$('#syncNow').onclick=sync
function local(){
 user=null;exchange=null;expired=false
 selectProfile(data.lastLocal||'local:default')
 resetLogin()
}
$('#signOut').onclick=async()=>{
 if(!available()||working||syncing)return
 busy(true)
 try{
  await client.forget()
  local()
  say('Вход на этом устройстве завершён. Файлы остаются на вашем Диске.')
 }catch{say('Не удалось удалить токен из системного хранилища. Повторите попытку.')}
 finally{busy(false)}
}
async function start(){
 if(data.profile.startsWith('cloud:')){
  const id='local:'+tempoId()
  data.names[id]='Сохранённый прогресс'
  data.profile=id
 }
 if(active()){
  busy(true)
  try{
   const saved=await client.read()
   if(saved?.token&&saved.client===preset&&'yandex:'+saved.id===data.profile){
    user=saved;exchange=client.drive(user)
   }
  }catch{}
  if(!user){local();say('Войдите ещё раз для доступа к аккаунту.')}
  busy(false)
 }
 redraw();save()
 window.addEventListener('online',schedule)
 setInterval(()=>{if(!document.hidden)sync()},60000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()})
 await sync()
}
start()
})()
