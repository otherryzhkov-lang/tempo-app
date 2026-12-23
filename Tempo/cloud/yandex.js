const tempoYandex=(()=>{
 const pending=new Map(),encoder=new TextEncoder()
 let sequence=0
 window.tempoReply=(id,status,base64)=>{
  const finish=pending.get(id)
  if(!finish)return
  pending.delete(id)
  finish(status,new TextDecoder().decode(Uint8Array.from(atob(base64),c=>c.charCodeAt(0))))
 }
 function nativeCall(op,url='',token='',body=''){
  return new Promise((resolve,reject)=>{
   const id=++sequence
   const timeout=setTimeout(()=>{pending.delete(id);reject(Error('timeout'))},op==='wait'?315000:50000)
   pending.set(id,(status,text)=>{
    clearTimeout(timeout)
    if(status===302&&op==='get')resolve({location:text})
    else if(status>=200&&status<300)resolve(text)
    else reject(Object.assign(Error(op),{status}))
   })
   const yandex=[id,op,url,token,body].join('\n')
   if(native)native.postMessage({yandex})
   else if(win)win.postMessage('yandex:'+yandex)
   else window.tempoReply(id,0,'')
  })
 }
 function client(call=nativeCall){
  const validID=value=>/^[a-f0-9]{32}$/i.test(value)
  const redirect='http://127.0.0.1:48638/callback'
  async function begin(id,manual=false){
   if(!validID(id))throw Error('client')
   const verifier=tempoId()+tempoId()
   const challenge=(await call('challenge','','',verifier)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
   const state=tempoId()
   const query=new URLSearchParams({response_type:'code',client_id:id,state,redirect_uri:manual?'https://oauth.yandex.ru/verification_code':redirect,
    scope:'cloud_api:disk.app_folder login:avatar',force_confirm:'yes',code_challenge:challenge,code_challenge_method:'S256'})
   if(!manual)await call('listen')
   try{
    await call('open','https://oauth.yandex.ru/authorize?'+query)
    return {id,verifier,state,manual}
   }catch(error){
    if(!manual)await call('cancel')
    throw error
   }
  }
  async function receive(flow){
   const params=new URLSearchParams(await call('wait','','',flow.state))
   if(params.getAll('state').length!==1||params.get('state')!==flow.state)throw Error('state')
   if(params.has('error'))throw Error(params.get('error')==='access_denied'?'denied':'provider')
   if(params.getAll('code').length!==1||!params.get('code'))throw Error('code')
   return params.get('code')
  }
  async function login({id,verifier},code){
   code=code.trim()
   if(!code||/\s/.test(code))throw Error('code')
   const params=new URLSearchParams({grant_type:'authorization_code',code,client_id:id,code_verifier:verifier})
   const response=JSON.parse(await call('token','https://oauth.yandex.ru/token','',params.toString()))
   const token=response.access_token
   if(typeof token!=='string'||!token||/[\r\n]/.test(token))throw Error('code')
   const profile=JSON.parse(await call('api','https://login.yandex.ru/info?format=json',token))
   if(!/^\d+$/.test(profile.id)||profile.client_id!==id)throw Error('identity')
   return {client:id,id:String(profile.id),name:profile.login||'Яндекс ID',token,avatar:portrait(profile)}
  }
  function portrait(profile){
   if(profile.is_avatar_empty===true)return ''
   const id=String(profile.default_avatar_id||profile.avatar_id||'')
   return /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)?$/.test(id)?id:null
  }
  async function photo(user){
   const profile=JSON.parse(await call('api','https://login.yandex.ru/info?format=json',user.token))
   if(String(profile.id)!==user.id||profile.client_id!==user.client)throw Error('identity')
   return portrait(profile)
  }
  async function read(){
   const value=await call('read')
   return value?JSON.parse(value):null
  }
  const store=user=>call('store','','',JSON.stringify(user))
  const forget=()=>call('forget')
  return {begin,receive,cancel:()=>call('cancel'),login,photo,read,store,forget,validID,drive:user=>drive(user,call)}
 }
 // Strip only the default HTTPS port. Preserve signed paths and queries byte for byte.
 function diskLink(href){
  if(typeof href!=='string'||!/^https:\/\/(?:[a-z0-9-]+\.)+yandex\.(?:net|ru)(?::443)?\//i.test(href))throw Error('link')
  return href.replace(/^(https:\/\/[^/:]+):443\//i,'$1/')
 }
 function drive(user,call){
  const cache=new Map()
  async function step(stage,run){
   try{return await run()}catch(error){error.stage=stage;throw error}
  }
  const api=(path,params)=>step(path==='/upload'?'получение ссылки для отправки':path==='/download'?'получение ссылки для скачивания':'чтение папки',async()=>
   JSON.parse(await call('api','https://cloud-api.yandex.net/v1/disk/resources'+path+'?'+new URLSearchParams(params),user.token)))
  async function list(){
   const files=[]
   let offset=0
   while(true){
    const page=(await api('',{path:'app:/',limit:100,offset,sort:'name'}))._embedded
    if(!Array.isArray(page?.items))throw Error('format')
    files.push(...page.items.filter(item=>item.type==='file'&&/^tempo-v1-[a-f0-9]{32}\.json$/.test(item.name)))
    offset+=page.items.length
    if(!page.items.length||offset>=page.total)break
    if(offset>10000)throw Error('size')
   }
   return files
  }
  async function download(file){
   if(file.size>4194304)throw Error('size')
   const stamp=file.sha256||file.md5
   if(stamp&&cache.get(file.name)?.stamp===stamp)return cache.get(file.name).record
   let {href}=await api('/download',{path:'app:/'+file.name})
   for(let i=0;i<5;i++){
    const response=await step('скачивание прогресса',()=>call('get',diskLink(href)))
    if(response.location){href=response.location;continue}
    const record=JSON.parse(response)
    if(record.version!==1||record.owner!==user.id)throw Error('format')
    if(stamp)cache.set(file.name,{stamp,record})
    return record
   }
   throw Error('redirect')
  }
  return async(device,snapshot)=>{
   if(!/^[a-f0-9]{32}$/.test(device))throw Error('format')
   const name='tempo-v1-'+device+'.json'
   let result=snapshot,previous
   for(const file of await list()){
    const record=await download(file)
    if(result.preferences?.changed===0&&record.progress.preferences)result={...result,preferences:undefined}
    result=tempoMerge(result,record.progress)
    if(file.name===name)previous=record.progress
   }
   if(result.preferences?.changed===0)result={...result,preferences:{...result.preferences,changed:1}}
   if(JSON.stringify(previous)!==JSON.stringify(result)){
    const body=JSON.stringify({version:1,owner:user.id,progress:result})
    if(encoder.encode(body).length>4194304)throw Error('size')
    const {href}=await api('/upload',{path:'app:/'+name,overwrite:true})
    await step('отправка прогресса',()=>call('put',diskLink(href),'',body))
    cache.delete(name)
   }
   return result
  }
 }
 return client
})()
