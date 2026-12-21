const curtain=document.createElement('dialog')
curtain.style.cssText='position:fixed!important;inset:0!important;margin:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;border:0!important;padding:0!important;background:linear-gradient(145deg,#103e41,#07191e)!important;color:white!important'
curtain.innerHTML='<div style="display:grid;place-content:center;height:100%;text-align:center;font:17px system-ui;color:#cef4de"><strong style="font:700 40px system-ui;color:white">Tempo</strong><p>Сейчас время фокуса.<br>Сайт откроется на перерыве или паузе.</p></div>'
curtain.addEventListener('cancel',e=>e.preventDefault())
let busy=false
async function check(){
 if(busy)return
 busy=true
 let active=false
 try{active=await (globalThis.browser||chrome).runtime.sendMessage('check')}catch{}
 busy=false
 if(active){
  if(!curtain.isConnected)document.documentElement.append(curtain)
  if(!curtain.open)curtain.showModal()
  document.querySelectorAll('video,audio').forEach(el=>el.pause())
 }else if(curtain.open){curtain.close();curtain.remove()}
}
document.addEventListener('visibilitychange',check)
setInterval(check,1000);check()
