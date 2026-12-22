// No device settings or account credentials are part of the sync payload.
function tempoId(){
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
function tempoSnapshot(source){
 return {log:source.log,tasks:source.tasks,removed:source.removed||{},preferences:source.preferences}
}
function tempoMerge(local,remote){
 let preferences
 const log=new Map(),items=new Map(),removed={}
 for(const state of [local,remote]){
  if(!Array.isArray(state.log)||!Array.isArray(state.tasks)||!state.removed||typeof state.removed!=='object')throw Error('format')
  if(state.preferences){
   const {changed,theme,day,motion,volume,minutes,sound}=state.preferences
   if(!Number.isSafeInteger(changed)||changed<0||!Number.isInteger(theme)||theme<0||theme>9||
      !['auto','day','sunset','night'].includes(day)||typeof motion!=='boolean'||typeof sound!=='boolean'||
      !Number.isFinite(volume)||volume<0||volume>100||!Array.isArray(minutes)||minutes.length!==3||
      minutes.some(m=>!Number.isInteger(m)||m<1||m>99))throw Error('format')
   const candidate={changed,theme,day,motion,volume,minutes,sound}
   if(!preferences||changed>preferences.changed||(changed===preferences.changed&&JSON.stringify(candidate)>JSON.stringify(preferences)))preferences=candidate
  }
  for(const entry of state.log){
   if(!Array.isArray(entry))throw Error('format')
   const [stamp,minutes]=entry
   if(!Number.isSafeInteger(stamp)||!Number.isFinite(+new Date(stamp))||!Number.isFinite(minutes)||minutes<=0)throw Error('format')
   log.set(stamp+':'+minutes,[stamp,minutes])
  }
  for(const id of Object.keys(state.removed)){
   if(!/^[a-f0-9]{32}$/.test(id))throw Error('format')
   removed[id]=true
  }
  for(const t of state.tasks){
   if(!t||typeof t.id!=='string'||!/^[a-f0-9]{32}$/.test(t.id)||!Number.isSafeInteger(t.changed)||
      typeof t.text!=='string'||typeof t.done!=='boolean'||typeof t.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(t.date))throw Error('format')
   const old=items.get(t.id)
   if(!old||t.changed>old.changed||(t.changed===old.changed&&t.done&&!old.done)){
    items.set(t.id,{id:t.id,text:t.text,date:t.date,done:t.done,changed:t.changed})
   }
  }
 }
 return {log:[...log.values()].sort((a,b)=>a[0]-b[0]),tasks:[...items.values()].filter(t=>!removed[t.id]),removed,preferences}
}
