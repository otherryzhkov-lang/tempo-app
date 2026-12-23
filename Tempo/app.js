
const $=s=>document.querySelector(s), tabs=[...document.querySelectorAll('nav button')], inputs=[...document.querySelectorAll('input[type=number]')], dialog=$('dialog')
const win=window.chrome?.webview
const native=window.webkit?.messageHandlers?.pomodoro
let prefs={}
try{prefs=JSON.parse(localStorage.pomodoro||'{}')}catch{}
prefs=window.savedPrefs||prefs
const data=Object.assign({tasks:[],log:[],theme:0,day:'auto',motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,volume:32,mini:true},prefs)
let goal=4
let minutes=prefs.minutes||[25,5,15],sound=prefs.sound??true,mode=0,count=0,end=0,left=minutes[0]*60000,audio
let onProgress=()=>{}
function save(){
 onProgress()
 Object.assign(data,{minutes,sound})
 if(native)native.postMessage({save:JSON.stringify(data)})
 else localStorage.pomodoro=JSON.stringify(data)
}
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
function render(){
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',mode===i))
 $('#toggle').innerHTML=end?icon('M5 4h5v16H5zM14 4h5v16h-5z')+'Пауза':icon('M6 3L21 12L6 21Z')+(left===minutes[mode]*60000?'Старт':'Продолжить')
 $('#sound').innerHTML=icon('M3 9h4l5-4v14l-5-4H3z '+(sound?'M16 9q3 3 0 6M19 6q6 6 0 12':'M16 10l5 5m0-5l-5 5'))
 $('#sound').title=sound?'Выключить сигнал таймера':'Включить сигнал таймера'
 $('#dots').innerHTML=Array.from({length:goal},(_,i)=>'<i class="'+(i<count?'done':i===count&&!mode?'now':'')+'"></i>').join('')
 $('#round').textContent=mode||count===goal?'Завершено '+count+' из '+goal:(goal===3?'Доп. сессия ':'Сессия ')+(count+1)+' из '+goal
 display();syncBlock()
}
let pulse
function display(){
 if(!native&&!win){
  clearTimeout(pulse)
  if(end)pulse=setTimeout(tick,(left%1000||1000)+2)
 }
 const n=Math.ceil(left/1000), t=[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
 if($('#time').textContent!==t)$('#time').textContent=t
 win?.postMessage(end?t+(data.mini?'+':'-'):'')
 document.title=end?t+' · '+tabs[mode].textContent:'Tempo'
 native?.postMessage(end?document.title:'')
}
function select(i,run=false){
 if(!i&&count===goal){count=0;goal=4}
 mode=i;left=minutes[i]*60000;end=run?Date.now()+left:0;render()
}
function ring(){
 if(!sound)return
 if(native)return native.postMessage('bell')
 if(audio)for(const [i,f] of [660,880].entries()){
 let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.24
 o.frequency.value=f;g.gain.setValueAtTime(.15,t);g.gain.exponentialRampToValueAtTime(.001,t+1.4)
 o.connect(g).connect(audio.destination);o.start(t);o.stop(t+1.5)
 }
}
function tick(){
 if(!end)return
 left=Math.max(0,end-Date.now())
 if(left)return display()
 if(!mode){
 count++
 data.log.push([Date.now(),minutes[0]])
 save();updateStreak();if(panel.open&&!$('#stats').hidden)stats()
 }
 if(!mode&&count===goal){
  const pending=data.tasks.filter(t=>t.date===today()&&!t.done)
  if(pending.length){
   end=0;render();ring()
   for(const d of all('dialog[open]'))d.close()
   $('#remaining').textContent='Осталось задач: '+pending.length+'. Три дополнительные сессии по '+minutes[0]+' мин можно начать сразу.'
   $('#review').showModal()
   $('#complete').onclick=()=>{pending.forEach(t=>{t.done=true;t.changed=Math.max(Date.now(),t.changed+1)});save();tasks();$('#review').close();celebrate()}
   native?.postMessage({attention:'review'});win?.postMessage('review')
   return
  }
  if(goal===3){resetCycle();ring();return}
 }
 select(mode?0:count===goal?2:1,true);ring()
}
function toggle(){
 if(window.AudioContext&&!native){audio??=new AudioContext();audio.resume()}
 if(end){tick();end=0}else end=Date.now()+left
 render()
}
tabs.forEach((b,i)=>b.onclick=()=>{if(mode!==i)select(i)})
$('#reset').onclick=()=>select(mode)
$('#skip').onclick=()=>select(mode?0:1,!!end)
$('#toggle').onclick=toggle
$('#sound').onclick=()=>{sound=!sound;save();render()}
function settingsPage(id){
 for(const button of document.querySelectorAll('#settingsTabs button')){
  const name=button.getAttribute('aria-controls')
  button.setAttribute('aria-pressed',name===id)
  $('#'+name).hidden=name!==id
 }
 if(id==='account')$('#account').dispatchEvent(new Event('showprofile'))
 dialog.scrollTop=0
}
for(const button of document.querySelectorAll('#settingsTabs button')){
 button.onclick=()=>settingsPage(button.getAttribute('aria-controls'))
}
$('#settings').onclick=()=>{
 inputs.forEach((el,i)=>el.value=minutes[i]);syncPreset()
 if(!download.hidden)$('#updates').open=true
 settingsPage('account')
 dialog.showModal()
 dialog.scrollTop=0
}
$('#close').onclick=()=>dialog.close()
$('#config').onsubmit=e=>{e.preventDefault();let old=minutes[mode];minutes=inputs.map(el=>+el.value);save();dialog.close();if(old!==minutes[mode])select(mode)}
onkeydown=e=>{if(e.code==='Space'&&!$('dialog[open]')&&!e.target.matches('input,select,summary')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}}

const panel=$('#panel'), all=s=>[...document.querySelectorAll(s)]
function openPanel(id){
 all('article').forEach(el=>el.hidden=el.id!==id)
 if(id==='stats')stats()
 if(id==='tasks'){$('#add input').focus();return}
 panel.showModal()

}
all('footer button').forEach(b=>b.onclick=()=>openPanel(b.dataset.view))
$('#panel .close').onclick=()=>panel.close()
for(const d of [dialog,panel])d.onclick=e=>{
 const b=d.getBoundingClientRect()
 if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))d.close()
}
$('#miniRow').hidden=!win
$('#mini').checked=data.mini
$('#mini').onchange=e=>{data.mini=e.target.checked;save();display()}
function node(tag,parent,text){
 const el=document.createElement(tag);parent.append(el)
 if(text!==undefined)el.textContent=text
 return el
}
const dateKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
const today=()=>dateKey(new Date())
function tasks(){
 const items=$('#items');items.replaceChildren()
 const list=data.tasks.filter(t=>t.date===today())
 const completed=list.filter(t=>t.done).length
 $('#ratio').textContent=completed+' / '+list.length
 $('progress').value=list.length?completed/list.length:0
 $('#summary').textContent=list.length?'':'Добавьте первую задачу на сегодня.'
 for(const t of list){
  const row=node('div',items);row.className='task'
  const check=node('input',row);check.type='checkbox';check.checked=t.done;check.ariaLabel='Выполнено'
  check.onchange=()=>{t.done=check.checked;t.changed=Math.max(Date.now(),t.changed+1);save();tasks()
   if(t.done&&list.every(item=>item.done))celebrate()}
  const title=node('button',row,t.text);title.className='name'
  title.onclick=()=>check.click()
  const del=node('button',row,'×');del.title='Удалить задачу'
  del.onclick=()=>{data.removed[t.id]=true;data.tasks=data.tasks.filter(item=>item!==t);save();tasks()}
 }
}
$('#about').onclick=()=>$('#history').showModal()
$('#history .close').onclick=()=>$('#history').close()
$('#party button').onclick=()=>$('#party').close()
function celebrate(){
 resetCycle()
 const box=$('#party');box.showModal()
 if(!data.motion||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 $('.seal').animate([{transform:'scale(.3) rotate(-35deg)'},{transform:'scale(1.13)'},{transform:'scale(1)'}],{duration:540})
 for(let i=0;i<70;i++){
  const el=node('em',box),x=(Math.random()-.5)*675,y=-90-Math.random()*245
  el.style.background=['#ffc14b','#f37567','#4adaac','#78abff','#cca1ff'][i%5]
  el.animate([{transform:'translate(0,0)',opacity:0},{transform:'translate('+x*.6+'px,'+y+'px) rotate(200deg)',opacity:1,offset:.36},{transform:'translate('+x+'px,350px) rotate(660deg)',opacity:0}],{duration:1500+Math.random()*800,easing:'ease-out'}).onfinish=()=>el.remove()
 }
}
$('#add').onsubmit=e=>{
 e.preventDefault()
 const input=$('#add input'),text=input.value.trim()
 if(!text)return
 data.tasks.push({id:tempoId(),changed:Date.now(),text,date:today(),done:false})
 input.value='';save();tasks();input.focus()
}
const presets=[[25,5,15],[50,10,20],[90,15,30]]
function syncPreset(){
 all('#presets button').forEach((b,i)=>b.classList.toggle('chosen',inputs.every((v,j)=>+v.value===presets[i][j])))
}
presets.forEach((v,i)=>{
 const b=node('button',$('#presets'));b.type='button'
 node('strong',b,['Классика','Глубокий','Марафон'][i]);node('span',b,v.join(' / '))
 b.onclick=()=>{inputs.forEach((el,j)=>el.value=v[j]);syncPreset()}
})
all('.duration').forEach((row,i)=>{
 const el=inputs[i];el.oninput=syncPreset
 row.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{
  el.value=Math.min(99,Math.max(1,Math.round(+el.value)+(j?1:-1)));syncPreset()
 })
})
function dayNumber(d){return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000}
function streaks(log,now){
 const days=new Set(log.map(([t])=>dayNumber(new Date(t))))
 const today=dayNumber(now)
 let best=0,current=0
 for(const day of days){
  if(days.has(day-1))continue
  let next=day+1
  while(days.has(next))next++
  best=Math.max(best,next-day)
  if(next>=today)current=next-day
 }
 return {current,best,done:days.has(today)}
}
function daysText(n){
 return n+' '+(n%100>=11&&n%100<=14?'дней':n%10===1?'день':n%10>=2&&n%10<=4?'дня':'дней')
}
function updateStreak(){
 const {current,best,done}=streaks(data.log,new Date())
 $('#streak b').textContent=daysText(current)
 $('#streak').classList.toggle('lit',done)
 const box=$('#runs');box.replaceChildren()
 node('strong',box,'Серия · '+daysText(current))
 node('span',box,'Рекорд · '+daysText(best))
 node('small',box,done?'Сегодня цель выполнена. Продолжайте завтра!':current?'Завершите сессию сегодня, чтобы сохранить серию.':'Завершайте хотя бы одну сессию фокуса каждый день.')
}
$('#streak').onclick=()=>openPanel('stats')
let period=7
all('#period button').forEach((b,i)=>b.onclick=()=>{period=[1,7,30][i];stats()})
function stats(){
 all('#period button').forEach((b,i)=>b.classList.toggle('chosen',[1,7,30][i]===period))
 const dates=Array.from({length:period},(_,i)=>{let d=new Date();d.setDate(d.getDate()-period+1+i);return dateKey(d)})
 const values=Array(period===1?24:period).fill(0)
 let n=0
 for(const [stamp,min] of data.log){
  const d=new Date(stamp),i=dates.indexOf(dateKey(d))
  if(i>=0){values[period===1?d.getHours():i]+=min;n++}
 }
 const total=values.reduce((a,b)=>a+b,0)
 const box=$('.metrics');box.replaceChildren()
 node('strong',node('div',box,'В фокусе'),(total>=60?Math.floor(total/60)+' ч ':'')+total%60+' мин')
 node('strong',node('div',box,'Сессий завершено'),n)
 const chart=$('#chart'),axis=$('#axis');chart.replaceChildren();axis.replaceChildren()
 values.forEach((v,i)=>{
  const bar=node('b',chart)
  bar.style.height=v*100/Math.max(1,...values)+'%'
  if(!v)bar.style.opacity=.2
  bar.title=(period===1?i+':00':dates[i].slice(5).split('-').reverse().join('.'))+' · '+v+' мин'
  if(period===7||period===1&&i%6===0||period===30&&i%7===0||period!==7&&i===values.length-1)node('span',axis,bar.title.split(' ·')[0])
 })
 $('#caption').textContent=n?'Минуты фокуса по '+(period===1?'часам':'дням')+'. Наведите на столбец, чтобы увидеть время.':'Здесь появятся результаты завершённых сессий фокуса.'
}
let track=-1,source,gain
const buffers=new Map()
function ambient(index){
 if(source){gain.gain.setTargetAtTime(0,audio.currentTime,.04);source.stop(audio.currentTime+.25);source=null}
 track=index===track?-1:index
 all('#tracks button').forEach((b,i)=>b.classList.toggle('chosen',i===track))
 $('[data-view=sounds]').classList.toggle('playing',track>=0)
 if(track<0)return
 audio??=new AudioContext();audio.resume()
 const rate=24000,buffer=buffers.get(track)||audio.createBuffer(2,rate*16,rate)
 if(!buffers.has(track)){
 for(let channel=0;channel<2;channel++){
  const out=buffer.getChannelData(channel)
  let low=0,mid=0,pop=0,drop=0,f=0
  for(let i=0;i<out.length;i++){
   const x=Math.random()*2-1,t=i/rate
   low=.983*low+.017*x;mid=.75*mid+.25*x
   if(Math.random()<.00033)pop=Math.random()
   if(Math.random()<.001){drop=.065;f=400+Math.random()*1800}
   pop*=.993;drop*=.996
   const tide=.5+.3*Math.sin(t*Math.PI/4)+.14*Math.sin(t*Math.PI*5/8)
   out[i]=track===0?mid*.35+x*.045+drop*Math.sin(t*f*6.28):track===1?tide*(low*1.7+mid*.28):track===2?low*.9+x*pop*.55:low*1.8
   out[i]*=Math.min(1,i/96,(out.length-i-1)/96)
  }
 }
 buffers.set(track,buffer)
 if(buffers.size>2)buffers.delete(buffers.keys().next().value)
 }
 source=audio.createBufferSource();source.buffer=buffer;source.loop=true
 gain=audio.createGain();gain.gain.value=0;source.connect(gain).connect(audio.destination)
 const playing=source,level=gain
 playing.onended=()=>{playing.disconnect();level.disconnect()}
 source.start();volume()
}

function volume(){
 $('#volume').value=data.volume;$('output').textContent=data.volume+'%'
 if(source)gain.gain.setTargetAtTime(data.volume/100,audio.currentTime,.06)
}
$('#volume').oninput=e=>{data.volume=+e.target.value;volume()}
$('#volume').onchange=save
;['Дождь','Прибой','Костёр','Бурый шум'].forEach((name,i)=>{
 const b=node('button',$('#tracks'))
 b.innerHTML=icon(['M5 5l-2 5m9-7-3 8m10-6-2 5M6 15l-2 5m10-7-3 8m10-6-2 5','M2 8q5-4 10 0t10 0M2 15q5-4 10 0t10 0','M12 22Q1 20 7 9q0 3 3 3Q15 7 12 2Q28 19 12 22Z','M3 9v6m6-11v16m6-13v10m6-8v6'][i])+name
 b.onclick=()=>ambient(i)
})
volume()
;['Озеро','Сакура','Ледники','Минимализм','Магма','Карбон','Неон','Шторм','Чёрная','Белая'].forEach((name,i)=>{
 const b=node('button',$('#themes'))
 const swatch=node('div',b);swatch.className='preview'
 swatch.style.background=['linear-gradient(160deg,#b7dfdd,#ffe5b9 61%,#64958e 62%,#185952)','linear-gradient(155deg,#ffc4d8,#fff2dd 58%,#d4839f 59%,#904360)','linear-gradient(165deg,#88c6f4,#edfaff 55%,#90b8d7 56%,#235986)','linear-gradient(110deg,#cfc5ef,#ffe5d4)','linear-gradient(165deg,#100d12,#9e2d16 58%,#ff6826 59%,#120c0d 62%)','repeating-linear-gradient(135deg,#151716 0 5px,#222520 5px 10px,#bdfe35 10px 11px)','linear-gradient(#130b26,#833486 55%,#ff4cbd 58%,#19092a 60%)','linear-gradient(150deg,#071524,#295678 55%,#66dfff 56%,#0a1f33 58%)','#000','#fff'][i]
 node('span',b,name);b.onclick=()=>{data.theme=i;refresh(true)}
})
$('#day').value=data.day;$('#motion').checked=data.motion
$('#day').onchange=e=>{data.day=e.target.value;refresh(true)}
$('#motion').onchange=e=>{data.motion=e.target.checked;refresh(true)}
let last=''
function refresh(changed=false){
 const h=new Date().getHours()
 const light=data.day==='auto'?(h<6||h>=21?'night':h<8||h>=18?'sunset':'day'):data.day
 const key=today()+light
 if(key===last&&!changed)return
 if(last.slice(0,10)!==key.slice(0,10)){tasks();updateStreak();if(panel.open&&!$('#stats').hidden)stats()}
 last=key
 all('#themes button').forEach((b,i)=>b.classList.toggle('chosen',data.theme===i))
 $('#day').disabled=data.theme>=8
 paint(data.theme,light,data.motion)
 if(changed)save()
}
let resizeFrame
onresize=()=>{clearTimeout(resizeFrame);resizeFrame=setTimeout(()=>paint(data.theme,last.slice(10),data.motion),110)}
setInterval(refresh,30000)

document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('sleep',document.hidden);if(!document.hidden){tick();refresh()}})

const version='3.5.0'
const site='https://tempo-focus.github.io/'
function releaseInfo(release,mac){
 const tag=release.tag_name
 const match=/^v?(\d+\.\d+(?:\.\d+)?)$/.exec(tag)||/^Tempo\s+v?(\d+\.\d+(?:\.\d+)?)$/i.exec(release.name)
 if(!match)throw Error('format')
 const parts=match[1].split('.').map(Number)
 const here=version.split('.').map(Number)
 if((here.map((n,i)=>(parts[i]||0)-n).find(Boolean)||0)<=0)return null
 const next=match[1]
 const name=mac?'Tempo-'+next+'-macOS-arm64.zip':'Tempo-Setup-'+next+'-x64.exe'
 const base=site+'downloads/'
 const signed=tag==='v'+next&&[name,name+'.sig'].every(file=>release.assets?.some(a=>a.name===file&&a.browser_download_url===base+file))
 return {next,signed}
}
const autoField=$('#auto'),result=$('#result'),download=$('#download'),check=$('#check'),later=$('#later')
delete data.repo
autoField.checked=data.auto!==false
$('#background').checked=data.background!==false
for(const field of [autoField,$('#background')])field.onchange=()=>{
 data.auto=autoField.checked;data.background=$('#background').checked;save()
}
function updater(command){
 if(native)native.postMessage({update:command})
 else win?.postMessage('update:'+command)
}
function updateStatus(state){
 check.disabled=state==='loading'||state==='installing'||state==='ready'
 download.hidden=state!=='ready'
 later.hidden=download.hidden
 result.textContent={
  loading:'Скачиваем и проверяем обновление…',
  ready:'Tempo '+targetVersion+' готова к установке.',
  installing:'Устанавливаем обновление…',
  failed:'Не удалось скачать или проверить обновление. Попробуйте ещё раз.',
  installError:'Не удалось установить обновление. Проверьте права на папку Tempo или установите вручную.'
 }[state]
 if(state==='installError'||state==='failed'){
  download.hidden=false;download.textContent='Открыть сайт Tempo';download.onclick=()=>updater('release')
 }
}
let targetVersion
async function checkUpdates(){
 if(check.disabled)return
 check.disabled=true;download.hidden=true;later.hidden=true
 $('#settings').classList.remove('available')
 result.textContent='Проверяем сайт Tempo…'
 try{
  const response=await fetch(site+'latest.json',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error(String(response.status))
  const update=releaseInfo(await response.json(),!!native)
  check.disabled=false
  if(!update){result.textContent='Установлена актуальная версия Tempo '+version;return}
  targetVersion=update.next
  result.textContent='Доступна Tempo '+targetVersion
  $('#settings').classList.add('available');download.hidden=false
  if(!update.signed||(!native&&!win)){
   result.textContent+='. Для этого выпуска доступна ручная установка.'
   download.textContent='Открыть сайт Tempo'
   download.onclick=()=>native||win?updater('release'):window.open(site,'_blank','noopener')
   return
  }
  function prepare(){
   updateStatus('loading')
   download.textContent='Установить и перезапустить'
   download.onclick=()=>{
    if(end){result.textContent='Таймер запущен. Выберите установку при выходе или приостановите таймер.';return}
    save();updateStatus('installing');updater('install')
   }
   later.textContent='Установить при выходе'
   let queued=false
   later.onclick=()=>{
    queued=!queued;updater(queued?'queue':'cancel')
    later.textContent=queued?'Отменить установку при выходе':'Установить при выходе'
    result.textContent=queued?'Tempo обновится при выходе из приложения.':'Обновление готово к установке.'
   }
   updater('fetch:'+targetVersion)
  }
  download.textContent='Скачать обновление';download.onclick=prepare
  if($('#background').checked)prepare()
 }catch(e){
  check.disabled=false
  result.textContent=({'404':'Публичный выпуск пока недоступен.','403':'Сайт Tempo ограничил запросы. Повторите позже.','429':'Слишком много запросов. Повторите позже.',format:'Не удалось определить версию выпуска.'})[e.message]||'Сайт Tempo недоступен. Проверьте подключение к интернету.'
 }
}
check.onclick=checkUpdates
if(autoField.checked)checkUpdates()
function resetCycle(){goal=4;count=0;select(0)}
$('#restart').onclick=()=>$('#confirmReset').showModal()
$('#cancelReset').onclick=()=>$('#confirmReset').close()
$('#doReset').onclick=()=>{$('#confirmReset').close();resetCycle()}
$('#review').oncancel=e=>e.preventDefault()
$('#stop').onclick=()=>{$('#review').close();resetCycle()}
$('#more').onclick=()=>{$('#review').close();goal=3;count=0;select(0,true)}
$('#shield').onclick=()=>$('#block').showModal()
$('#block .close').onclick=()=>$('#block').close()
const networks=[
 ['ВКонтакте','vk.com vk.ru vkvideo.ru','VK VKMessenger'],
 ['Telegram','t.me telegram.org telegram.me','Telegram TelegramDesktop'],
 ['YouTube','youtube.com youtu.be youtube-nocookie.com'],
 ['Instagram','instagram.com'],['TikTok','tiktok.com'],
 ['X / Twitter','x.com twitter.com','Twitter'],
 ['Facebook','facebook.com fb.watch messenger.com','Messenger'],
 ['WhatsApp','whatsapp.com wa.me','WhatsApp'],
 ['Discord','discord.com discord.gg','Discord'],
 ['Одноклассники','ok.ru odnoklassniki.ru'],['Twitch','twitch.tv'],
 ['Reddit','reddit.com redd.it'],['Threads','threads.net threads.com'],
 ['Pinterest','pinterest.com pinterest.ru pin.it'],['Snapchat','snapchat.com'],
 ['LinkedIn','linkedin.com'],['Дзен','dzen.ru'],['Rutube','rutube.ru'],
 ['Bluesky','bsky.app'],['MAX','max.ru','MAX'],['Tumblr','tumblr.com']
]
data.blocked??=[];data.programs??=[]
function syncBlock(){
 const active=!!end&&!mode
 const domains=[],names=[]
 if(active)for(const [name,sites,apps] of networks)if(data.blocked.includes(name)){
  domains.push(...sites.split(' '));if(apps)names.push(...apps.split(' '))
 }
 const paths=active?data.programs.filter(p=>p.enabled).map(p=>p.path):[]
 const rule=[($('#guide').open?'?':'')+domains.join(','),names.join(','),...paths].join('\n')
 native?.postMessage({rule});win?.postMessage('block:'+rule)
 $('#shield').classList.toggle('chosen',!!(domains.length||paths.length))
}
function switchRow(parent,name,on,change){
 const row=node('label',parent,name),el=node('input',row)
 el.type='checkbox';el.checked=on;el.role='switch'
 el.onchange=()=>{change(el.checked);save();syncBlock()}
 return row
}
for(const [name] of networks)switchRow($('#sites'),name,data.blocked.includes(name),on=>{
 data.blocked=data.blocked.filter(n=>n!==name);if(on)data.blocked.push(name)
})
function programRows(){
 const list=$('#programs');list.replaceChildren()
 for(const p of data.programs){
  const row=node('div',list)
  switchRow(row,p.path.split(/[\\/]/).pop().replace(/\.(exe|app)$/i,''),p.enabled,v=>p.enabled=v).title=p.path
  const del=node('button',row,'×');del.title='Убрать'
  del.onclick=()=>{data.programs=data.programs.filter(item=>item!==p);save();syncBlock();programRows()}
 }
}
function addProgram(path){
 if(!path||data.programs.some(p=>p.path===path))return
 data.programs.push({path,enabled:true});save();programRows();syncBlock()
}
$('#appNote').textContent=native?'Выбранные приложения будут скрываться при открытии.':'Окна выбранных программ будут сворачиваться.'
$('#pick').onclick=()=>{native?.postMessage({pick:'app'});win?.postMessage('pick')}
win?.addEventListener('message',e=>addProgram(e.data))
programRows();refresh();render()

$('#showFolder').onclick=()=>{native?.postMessage({extension:'open'});win?.postMessage('extension')}
const guide=$('#guide')
function connectedFocus(){
 if(!guide.open)return
 $('#connection').textContent='✓ Связь с Tempo установлена. Выберите сайты и запустите фокус.'
 $('#connection').classList.add('success')
}
function pathCopied(){$('#copyPath').textContent='✓ Путь скопирован'}
function instructions(i){
 all('#browsers button').forEach((b,j)=>b.classList.toggle('chosen',i===j))
 const safari=i===0,firefox=i===4
 const steps=safari?[
 'В Safari откройте «Настройки» → «Дополнения» и включите функции для веб-разработчиков.',
 'На вкладке «Разработчик» нажмите «Добавить временное расширение». Подтвердите запрос Safari.'
 ]:firefox?[
 'Введите about:debugging#/runtime/this-firefox в адресную строку Firefox и нажмите Enter.',
 'Нажмите «Загрузить временное дополнение».'
 ]:['Введите в адресную строку '+['','chrome','edge','browser'][i]+'://extensions и нажмите Enter.',
 'Включите «Режим разработчика» и нажмите «Загрузить распакованное расширение».']
 steps.push(firefox?(native?'Скопируйте путь кнопкой ниже. В окне выбора нажмите ⇧⌘G, вставьте путь и нажмите Enter. Откройте manifest.json в папке Tempo-Focus.':'Скопируйте путь кнопкой ниже. В окне выбора нажмите Alt+D, вставьте путь и нажмите Enter. Откройте файл manifest.json.'):native?'Скопируйте путь кнопкой ниже. В окне выбора нажмите ⇧⌘G, вставьте путь и нажмите Enter. Выберите папку Tempo-Focus.':'Скопируйте путь кнопкой ниже. В окне выбора вставьте его в адресную строку, нажмите Enter и «Выбор папки».',
 'Разрешите доступ к нужным сайтам и 127.0.0.1. Оставьте это окно открытым и нажмите значок Tempo Focus в браузере для проверки.')
 $('#steps').replaceChildren()
 for(const s of steps)node('li',$('#steps'),s)
 $('#expiry').textContent=firefox?'После перезапуска Firefox загрузите дополнение заново. Разрешения можно проверить в about:addons → Tempo Focus → Разрешения.':safari?'Safari удалит временное расширение через 24 часа или при выходе из браузера.':'Если сайт уже был открыт, обновите вкладку после установки.'
 $('#copyPath').textContent='Скопировать путь к папке'
 $('#connection').textContent='Ожидаем проверку из браузера…'
 $('#connection').classList.remove('success')
}
all('#browsers button').forEach((b,i)=>b.onclick=()=>instructions(i))
$('#browsers button').hidden=!native
$('#extension').onclick=()=>{instructions(native?0:1);guide.showModal();syncBlock()}
$('#guide .close').onclick=()=>guide.close()
guide.onclose=syncBlock
$('#copyPath').onclick=()=>{native?.postMessage({extension:'copy'});win?.postMessage('copyPath')}

$('#author').onclick=e=>{
 if(!native&&!win)return
 e.preventDefault()
 native?.postMessage({author:'profile'})
 win?.postMessage('authorProfile')
}

// Positions are fractions of the available travel, independent of screen size.
;(()=>{
 const blocks=[$('main'),$('#tasks'),$('footer')]
 const bar=document.createElement('div')
 bar.id='layoutBar'
 bar.innerHTML='<label>Масштаб <select aria-label="Блок"><option>Таймер</option><option>Задачи</option><option>Панель</option></select><input aria-label="Размер блока" type="range" min="70" max="140" step="5"><output></output></label><button>Поменять местами</button><button>Сбросить</button><button>Отмена</button><button class="primary">Готово</button>'
 document.body.append(bar)
 const [swap,reset,cancel,done]=bar.querySelectorAll('button')
 let layout=data.desktopLayout||{},editing=false,drag
 const target=bar.querySelector('select'),slider=bar.querySelector('input'),percent=bar.querySelector('output')
 function showSize(){
  slider.value=layout['size'+target.selectedIndex]||100
  percent.textContent=slider.value+'%'
 }
 target.onchange=showSize
 slider.oninput=()=>{
  const i=target.selectedIndex,b=blocks[i],key='size'+i
  const old=layout[key]||100
  const previous=layout[i]
  if(!previous){
   const r=rect(b),{x,y,top}=limits(b)
   layout[i]=[clamp((r.left-8)/x),clamp((r.top-top)/y)]
  }
  layout[key]=Number(slider.value)
  position(b,i)
  if(collide()){layout[key]=old;layout[i]=previous;position(b,i)}
  showSize()
 }
 const rect=b=>b.getBoundingClientRect()
 const clamp=n=>Math.min(1,Math.max(0,n))
 function limits(b){
  const top=Math.max(editing?bar.offsetHeight+12:68,Math.ceil(rect($('header span')).bottom)+12)
  const {width,height}=rect(b)
  return {top,x:Math.max(1,innerWidth-width-16),y:Math.max(1,innerHeight-height-top-8)}
 }
 function position(b,i){
  const point=layout[i]
  const scale=(layout['size'+i]||100)/100
  if(!point&&scale===1){b.style.removeProperty('left');b.style.removeProperty('top');b.style.removeProperty('transform');b.style.removeProperty('bottom');return}
  const origin=point||[[.87,.39],[.04,.39],[.5,.97]][i]
  b.style.transform='none'
  const maxHeight=innerHeight-limits(b).top-8
  const fit=Math.min(scale,(innerWidth-16)/b.offsetWidth,maxHeight/b.offsetHeight)
  b.style.transform='scale('+fit+')'
  const {top,x,y}=limits(b)
  Object.assign(b.style,{left:8+x*origin[0]+'px',top:top+y*origin[1]+'px',bottom:'auto'})
 }
 function collide(){
  const boxes=blocks.map(rect)
  return boxes.some((r,i)=>boxes.slice(i+1).some(s=>r.left<s.right&&r.right>s.left&&r.top<s.bottom&&r.bottom>s.top))
 }
 function refreshLayout(){
  if(drag)return
  blocks.forEach(position)
  if(collide()&&Object.keys(layout).length){
   const saved=layout
   layout={}
   blocks.forEach(position)
   if(!editing)layout=saved
  }
 }
 function setFace(id){
  document.body.dataset.face=id
  Array.from($('#faces').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===id))
  refreshLayout()
 }
 ;['Классика','Моно','Контур','Табло'].forEach((name,i)=>{
  const b=document.createElement('button')
  b.type='button'
  b.innerHTML='<strong>25:00</strong>'+name
  b.onclick=()=>{data.timerFace=i;setFace(i);save()}
  $('#faces').append(b)
 })
 setFace(data.timerFace||0)
 const fonts=[
  ['По стилю',''],['Гротеск','Arial, sans-serif'],['Книжный','Georgia, serif'],
  ['Печатный','"Courier New", monospace'],['Мягкий','"Trebuchet MS", sans-serif'],
  ['Плакатный','Impact, "Arial Black", fantasy']
 ]
 function setFont(id){
  $('#time').style.fontFamily=fonts[id][1]
  Array.from($('#fonts').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===id))
  refreshLayout()
 }
 fonts.forEach(([name,font],i)=>{
  const b=document.createElement('button')
  b.innerHTML='<strong>25:00</strong>'+name
  b.firstChild.style.fontFamily=font
  b.onclick=()=>{data.timerFont=i;setFont(i);save()}
  $('#fonts').append(b)
 })
 setFont(data.timerFont||0)
 const observer=new ResizeObserver(refreshLayout)
 blocks.forEach((b,i)=>{
  observer.observe(b)
  b.addEventListener('pointerdown',e=>{
   if(!editing||drag||e.button!==0)return
   e.preventDefault()
   target.selectedIndex=i
   showSize()
   const r=rect(b)
   drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top,previous:layout[i]}
   b.setPointerCapture(e.pointerId)
   b.classList.add('moving')
  })
  b.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId||!b.hasPointerCapture(e.pointerId))return
   const {top,x,y}=limits(b)
   layout[i]=[clamp((e.clientX-drag.x-8)/x),clamp((e.clientY-drag.y-top)/y)]
   position(b,i)
   b.classList.toggle('overlap',collide())
  })
  b.addEventListener('lostpointercapture',e=>{
   b.classList.remove('moving','overlap')
   if(drag?.id!==e.pointerId)return
   if(collide())layout[i]=drag.previous
   drag=null
   refreshLayout()
  })
 })
 addEventListener('resize',refreshLayout)
 $('#arrange').onclick=()=>{
  panel.close()
  layout={...data.desktopLayout}
  showSize()
  editing=true
  document.body.classList.add('arranging')
  refreshLayout()
  done.focus()
 }
 swap.onclick=()=>{
  const right=rect(blocks[0]).left>rect(blocks[1]).left
  const old=layout
  layout={...layout,0:[right?.04:.96,.43],1:[right?.96:.04,.43]}
  blocks.forEach(position)
  if(collide())layout=old
  refreshLayout()
 }
 reset.onclick=()=>{layout={};showSize();refreshLayout()}
 function finish(commit){
  if(commit){data.desktopLayout=layout;save()}
  layout=data.desktopLayout||{}
  drag=null
  editing=false
  document.body.classList.remove('arranging')
  refreshLayout()
 }
 done.onclick=()=>finish(true)
 cancel.onclick=()=>finish(false)
 addEventListener('keydown',e=>{if(editing&&e.key==='Escape')finish(false)})
})()
