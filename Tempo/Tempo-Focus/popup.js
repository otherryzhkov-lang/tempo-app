async function check(){
 const state=document.querySelector('#state')
 try{
  const r=await fetch('http://127.0.0.1:48637/tempo-check',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(2500)})
  if(await r.text()!=='tempo-ok')throw Error()
  state.textContent='✓ Связь установлена. Выберите сайты в Tempo → Блокировка и запустите фокус. Обновите открытые вкладки.'
 }catch{
  state.textContent='Откройте в Tempo «Блокировка» → «Подключить Tempo Focus». Разрешите доступ к 127.0.0.1 и повторите проверку.'
 }
}
document.querySelector('button').onclick=check
check()
