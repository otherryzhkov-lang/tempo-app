let recent=0,request
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message!=='check'||!sender.url)return
 const host=new URL(sender.url).hostname
 if(!request||Date.now()-recent>450){
  recent=Date.now()
  request=fetch('http://127.0.0.1:48637/tempo-focus',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(900)})
   .then(r=>r.ok?r.text():'').then(s=>s.split(',')).catch(()=>[])
 }
 request.then(domains=>reply(domains.some(d=>d&&(host===d||host.endsWith('.'+d)))))
 return true
})
