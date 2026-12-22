const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const crypto = require('node:crypto')
const src=fs.readFileSync('app.js','utf8')
const ui=src.slice(src.indexOf('const version='),src.indexOf('function resetCycle()'))
const nodes={}, $=key=>nodes[key]??={classList:{add(){},remove(){}}}
const sent=[]
let release={tag_name:'Focus',name:'Tempo 3.3.1'}
const context=vm.createContext({$,data:{auto:false,repo:'wrong/repo'},AbortSignal,save(){},end:0,
 native:{postMessage({update}){sent.push(update)}},fetch:async url=>{
  assert.equal(url,'https://api.github.com/repos/otherryzhkov-lang/tempo-app/releases/latest')
  return {ok:true,json:async()=>release}
 }})
vm.runInContext(ui,context)
async function test(){
 await context.checkUpdates()
 assert.match($('#result').textContent,/актуальная/)
 assert.equal(context.data.repo,undefined)
 const name='Tempo-9.0.0-macOS-arm64.zip'
 const exe='Tempo-Setup-9.0.0-x64.exe'
 release={tag_name:'v9.0.0',assets:[name,name+'.sig',exe,exe+'.sig'].map(name=>({name,browser_download_url:'https://github.com/otherryzhkov-lang/tempo-app/releases/download/v9.0.0/'+name}))}
 assert(context.releaseInfo(release,false).signed)
 release.assets[1].browser_download_url='https://invalid.example'
 assert(!context.releaseInfo(release,true).signed)
 release.assets[1].browser_download_url=release.assets[0].browser_download_url+'.sig'
 await context.checkUpdates()
 assert.deepEqual(sent,['fetch:9.0.0'])
 context.updateStatus('ready')
 context.end=100
 $('#download').onclick()
 assert.equal(sent.length,1)
 $('#later').onclick();$('#later').onclick()
 context.end=0
 $('#download').onclick()
 assert.deepEqual(sent.slice(1),['queue','cancel','install'])
 const version=vm.runInContext('version',context)
 const folder='releases/v'+version+'/'
 const bytes=fs.readFileSync('updates/public.bin')
 assert.deepEqual(bytes,Buffer.from(fs.readFileSync('updates/public.inc','utf8').split(',').map(Number)))
 const key=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:bytes.subarray(0,32).toString('base64url'),y:bytes.subarray(32).toString('base64url')}})
 for(const file of [name,exe].map(s=>s.replace('9.0.0',version))){
  const content=Buffer.concat([Buffer.from('Tempo/'+version+'/'+file+'\n'),fs.readFileSync(folder+file)])
  const sig=fs.readFileSync(folder+file+'.sig')
  const verify=()=>crypto.verify('sha256',content,{key,dsaEncoding:'ieee-p1363'},sig)
  assert(verify())
  content[content.length-1]^=1
  assert(!verify())
 }
 console.log('Update checks, install controls and both package signatures OK')
}
test().catch(error=>{console.error(error);process.exitCode=1})
