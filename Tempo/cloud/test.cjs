const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const context=vm.createContext({crypto:globalThis.crypto,URLSearchParams,TextEncoder,window:{}})
vm.runInContext(fs.readFileSync(__dirname+'/progress.js','utf8'),context)
const {tempoMerge,tempoId}=context
const id=tempoId()
const todo={id,date:'2026-01-10',text:'Task',done:false,changed:1}
const a={log:[[101,25]],tasks:[todo],removed:{}}
const b={log:[[102,25],[101,25]],tasks:[{...todo,changed:2,done:true}],removed:{}}
const merged=tempoMerge(a,b)
assert.equal(merged.log.length,2)
assert.equal(merged.tasks[0].done,true)
assert.equal(JSON.stringify(tempoMerge(b,a)),JSON.stringify(merged))
assert.equal(tempoMerge(merged,{log:[],tasks:[],removed:{[id]:true}}).tasks.length,0)
assert.throws(()=>tempoMerge(a,{...b,tasks:[{}]}))
const crypto=require('node:crypto')
vm.runInContext(fs.readFileSync(__dirname+'/yandex.js','utf8')+';window.create=tempoYandex',context)
vm.runInContext(fs.readFileSync(__dirname+'/config.js','utf8'),context)
const clientID=context.window.tempoYandexClientID,files=new Map()
assert.match(clientID,/^[a-f0-9]{32}$/i)
assert.doesNotMatch(fs.readFileSync(__dirname+'/../index.html','utf8'),/id="client(ID|Field)"/)
let opened,uploads=0,receivedCode
let callback,transferHost='test.disk.yandex.net:443'
async function fake(op,url,token,body){
 if(op==='listen'||op==='cancel')return ''
 if(op==='wait'){assert.equal(body,opened.searchParams.get('state'));return callback}
 if(op==='challenge')return crypto.createHash('sha256').update(body).digest('base64')
 if(op==='open'){opened=new URL(url);return}
 if(op==='token'){
  const params=new URLSearchParams(body)
  receivedCode=params.get('code')
  assert(!params.has('client_secret'))
  assert.equal(crypto.createHash('sha256').update(params.get('code_verifier')).digest('base64url'),opened.searchParams.get('code_challenge'))
  return '{"access_token":"sample"}'
 }
 if(op==='api'){
  assert.equal(token,'sample')
  const u=new URL(url)
  if(u.host==='login.yandex.ru')return JSON.stringify({id:'7654321',login:'test',client_id:clientID,default_avatar_id:'123-abc'})
  assert.equal(u.host,'cloud-api.yandex.net')
  assert(u.searchParams.get('path').startsWith('app:/'))
  if(u.pathname.endsWith('/resources'))return JSON.stringify({_embedded:{items:[...files.keys()].map(name=>({type:'file',name})),total:files.size}})
  return JSON.stringify({href:'https://'+transferHost+'/'+u.searchParams.get('path').slice(5)+'?signature=a%2Bb%2Fc&key=1+2'})
 }
 assert(!token)
 assert(!url.includes(':443/'))
 assert(url.endsWith('?signature=a%2Bb%2Fc&key=1+2'))
 const name=new URL(url).pathname.slice(1)
 if(op==='put'){uploads++;files.set(name,body);return}
 if(op==='get')return files.get(name)
 throw Error(op)
}
async function run(){
 const api=context.window.create(fake)
 const flow=await api.begin(clientID)
 assert.equal(opened.searchParams.get('client_id'),clientID)
 assert.equal(opened.searchParams.get('scope'),'cloud_api:disk.app_folder login:avatar')
 assert.equal(opened.searchParams.get('redirect_uri'),'http://127.0.0.1:48638/callback')
 assert.match(flow.state,/^[a-f0-9]{32}$/)
 callback='state=invalid&code=sample'
 await assert.rejects(api.receive(flow),/state/)
 callback='state='+flow.state+'&error=access_denied'
 await assert.rejects(api.receive(flow),/denied/)
 callback='state='+flow.state+'&code=Ab12cd34ef56gh78'
 assert.equal(await api.receive(flow),'Ab12cd34ef56gh78')
 await assert.rejects(api.login(flow,'   '),/code/)
 await api.login(flow,'0123456')
 assert.equal(receivedCode,'0123456')
 const user=await api.login(flow,'  Ab12cd34ef56gh78  ')
 assert.equal(user.avatar,'123-abc')
 assert.equal(await api.photo(user),'123-abc')
 await assert.rejects(api.photo({...user,id:'999'}),/identity/)
 assert.equal(receivedCode,'Ab12cd34ef56gh78')
 const driveA=api.drive(user),driveB=api.drive(user),devA=tempoId(),devB=tempoId()
 for(const invalid of ['test.disk.yandex.net:444','test.disk.yandex.net.evil.example','fake@disk.yandex.net:443']){
  transferHost=invalid
  await assert.rejects(driveA(devA,a),e=>e.message==='link'&&e.stage==='отправка прогресса')
 }
 assert.equal(uploads,0)
 transferHost='test.disk.yandex.net:443'
 await driveA(devA,a)
 transferHost='test.disk.yandex.ru'
 const second=await driveB(devB,b)
 assert.equal(second.log.length,2)
 assert.equal(files.size,2)
 assert((await driveA(devA,a)).tasks[0].done)
 const before=uploads
 await driveA(devA,second)
 assert.equal(uploads,before)
 await driveB(devB,{...second,tasks:[],removed:{[id]:true}})
 assert.equal((await driveA(devA,a)).tasks.length,0)
 await assert.rejects(api.drive({...user,id:'other'})(devB,b),/format/)
 files.set('tempo-v1-'+devA+'.json','bad')
 await assert.rejects(driveA(devA,b))
 console.log('PKCE, app folder, two-device merge, deduplication, deletion and owner isolation OK')
}
run().catch(e=>{console.error(e);process.exit(1)})
