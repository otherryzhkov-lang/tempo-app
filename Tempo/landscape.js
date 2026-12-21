function paint(theme,phase,motion){
 const night=phase==='night',dusk=phase==='sunset'
 document.body.classList.toggle('dark',night)
 const root=document.documentElement.style
 root.setProperty('--accent',(night?['#8ae3ca','#ffc2dc','#94d6ff','#c6bdff']:['#10685c','#a33c65','#245e96','#624baa'])[theme])
 root.setProperty('--ink',night?'#f0f6ff':['#113f3d','#64253d','#143954','#302555'][theme])
 const colors=[
 ['#b7dfdd','#f3f1db','#ffe5b9','#c2cbbc','#94b7ac','#64958e','#417e77','#22625f','#103f41'],
 ['#f7cedd','#fff3eb','#ffdbcc','#e2b9c9','#cf8caa','#b56c91','#9c5179','#773d67','#472a4d'],
 ['#a0d4f4','#eefaff','#dae8fb','#f8fdff','#a2c6e2','#719ec8','#477ba4','#28557d','#153551'],
 ['#cfc5ef','#f3edfe','#ffe5d4']
 ][theme]||[]
 if(dusk)colors.splice(0,3,['#cebadc','#edb6ca','#acb9e8','#eab5d3'][theme],'#ffdfce','#ffb17c')
 if(night)colors.splice(0,9,['#0d1d39','#291b3b','#0b1c42','#201b3d'][theme],'#223457',['#426377','#754c73','#386092','#493865'][theme],'#31496a','#233759','#192b49','#14233b','#101d34','#09162b')
 const canvas=$('canvas'),c=canvas.getContext('2d'),w=innerWidth,h=innerHeight,r=Math.min(2,devicePixelRatio)
 canvas.width=w*r;canvas.height=h*r;c.scale(r,r)
 let seed=6
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function wash(y,colors){
 const g=c.createLinearGradient(0,y,0,h)
 colors.forEach(([p,col])=>g.addColorStop(p,col))
 c.fillStyle=g;c.fillRect(0,y,w,h-y)
 }
 if(theme<4)wash(0,[[0,colors[0]],[.38,colors[1]],[.72,colors[2]],[1,colors[2]]])
 const air=$('#air');air.replaceChildren()
 function particle(css,name,duration){
  const el=document.createElement('span')
  el.style.cssText=css
  if(motion){el.style.animationName=name;el.style.animationDuration=duration+'s';el.style.animationDelay=-rand()*duration+'s'}
  air.append(el)
 }
 document.body.classList.toggle('hard',theme>=4)
 document.body.classList.toggle('mono',theme>=8)
 if(theme>=8){
  const black=theme===8
  document.body.classList.remove('hard')
  document.body.classList.toggle('dark',black)
  root.setProperty('--ink',black?'#fff':'#000');root.setProperty('--accent',black?'#fff':'#000')
  c.fillStyle=black?'#000':'#fff';c.fillRect(0,0,w,h);return
 }
 if(theme>=4){
  document.body.classList.add('dark')
  const accent=['#ff7139','#c4f34d','#ff70d4','#69dafd'][theme-4]
  root.setProperty('--accent',accent);root.setProperty('--ink','#fafafa')
  const tint=night?'38':dusk?'75':'58'
  wash(0,[[0,'#090a0d'],[1,'#111216']])
  wash(0,[[0,'#00000000'],[.47,accent+'10'],[.78,accent+tint],[1,'#00000000']])
  function line(x,y,a,b,color,width=1){
   c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  if(theme===5){
   for(let x=-h;x<w;x+=12)line(x,0,x+h,h,'#0005',5)
   for(let i=0;i<5;i++){
    const x=w*.16-i*17
    line(x,h*.67,x-150,h,accent+(i?'54':'ef'),i?4:9)
    line(w-x,h*.33,w-x+150,0,accent+(i?'54':'ef'),i?4:9)
   }
  }else if(theme===6){
   const x=w*.8,y=h*.48,r=Math.min(w,h)*.102
   c.save();c.beginPath();c.arc(x,y,r,0,7);c.clip()
   const g=c.createLinearGradient(0,y-r,0,y+r);g.addColorStop(0,'#ffb370');g.addColorStop(1,'#ff39bd')
   c.fillStyle=g
   for(let i=0;i<22;i++)c.fillRect(x-r,y-r+i*r/11,2*r,r/11*(1-i*.035))
   c.restore()
   const horizon=h*.76
   c.fillStyle='#100b1b';c.fillRect(0,horizon,w,h)
   for(let i=-16;i<=16;i++)line(w/2+i*w*.032,horizon,w/2+i*w*.16,h,accent+'60')
   for(let i=0;i<11;i++)line(0,horizon+h*.24*(i/10)**2,w,horizon+h*.24*(i/10)**2,accent+'65')
   for(let x=0;x<w;x+=23){
    let height=h*(.02+rand()*.28*Math.abs(2*x/w-1))
    c.fillStyle='#100b1b';c.fillRect(x,horizon-height,24,height)
    for(let j=6;j<height;j+=7)if(rand()>.56)line(x+4,horizon-j,x+13,horizon-j,'#df72fa88',2)
   }
  }else{
   for(let layer=0;layer<3;layer++){
    let lastY=0
    for(let x=-28;x<w+28;x+=28){
     const y=h*(.78+layer*.09-(.14+rand()*.27)*Math.abs(x*2/w-1))
     c.beginPath();c.moveTo(x-28,h);c.lineTo(x-28,lastY);c.lineTo(x,y);c.lineTo(x,h)
     c.fillStyle=['#252329','#16161b','#090a0c'][layer];c.fill()
     line(x-28,lastY,x,y,accent+(layer===1?'c0':'55'),1.5)
     lastY=y
    }
   }
   if(motion)for(let i=0;i<42;i++)particle('left:'+rand()*110+'%;width:2px;height:'+(theme===4?4:23)+'px;background:'+accent+'80',theme===4?'ember':'rain',theme===4?6+rand()*9:1+rand())
  }
  return
 }
 if(night)for(let i=0;i<40;i++)particle('left:'+rand()*100+'%;top:'+rand()*55+'%;width:2px;height:2px;border-radius:50%;background:#fffc;','twinkle',2+rand()*5)
 if(theme===3){
  if(motion)particle('width:55vw;height:55vw;top:-30vh;background:radial-gradient(#ffeefc35,transparent 70%)','drift',40)
  return
 }
 if(!night&&motion)for(let i=0;i<5;i++)particle('width:130px;height:20px;top:'+rand()*32+'%;background:radial-gradient(#ffffff70,transparent 70%)','drift',70+rand()*70)
 if(theme===1&&motion)for(let i=0;i<25;i++)particle('left:'+rand()*100+'%;width:10px;height:6px;border-radius:90% 15%;background:#ffaec899','fall',9+rand()*12)
 if(motion)for(let i=0;i<28;i++)particle('left:'+(32+rand()*33)+'%;top:'+(84+rand()*16)+'%;width:'+(8+rand()*43)+'px;height:1px;background:#ffffff65','wave',3+rand()*6)
 const sx=.171*w,sy=(dusk?.58:night?.37:.5)*h,s=Math.min(h,w)*.074
 let glow=c.createRadialGradient(sx,sy,s*.95,sx,sy,s*3)
 glow.addColorStop(0,night?'#bbddff42':'#ffcb7c88');glow.addColorStop(1,'#ffe59c00')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 c.fillStyle='#fffcde';c.beginPath();c.arc(sx,sy,s,0,Math.PI*2);c.fill()
 function shape(points,color){
 c.fillStyle=color;c.beginPath();for(let [x,y] of points)c.lineTo(x,y);c.closePath();c.fill()
 }
 for(let [x,y,a] of [[.805,.33,9],[.85,.30,6],[.877,.357,7],[.765,.38,5]]){
 if(motion){
  particle('left:'+x*100+'%;top:'+y*100+'%;width:'+a*2+'px;height:7px;color:'+(night?'#b4c5db':'#325f59'),'flight',8+rand()*6)
  air.lastChild.innerHTML='<svg viewBox="0 0 20 8" style="width:100%;height:100%;display:block"><path d="M1 2Q7 2 10 7Q12 2 19 1"/></svg>'
  continue
 }
 x*=w;y*=h;c.strokeStyle=night?'#b4c5db':'#325f59';c.lineWidth=1.6;c.beginPath();c.moveTo(x-a,y-3);c.quadraticCurveTo(x-3,y-3,x,y+2);c.quadraticCurveTo(x+2,y-4,x+a,y-5);c.stroke()
 }
 function pine(x,y,size,color){
 let points=[[x,y-size]]
 for(let side of [-1,1]){
 let branch=[]
 for(let j=1;j<=16;j++){
 let t=j/16,dx=side*size*t*(.095+rand()*.09),py=y-size*(1-.96*t)
 branch.push([x+dx*.33,py-size*.09],[x+dx,py],[x+dx*.56,py-size*.014],[x+dx*.77,py+size*.018])
 }
 points.push(...(side<0?branch:branch.reverse()))
 }
 shape(points,color);c.fillStyle=color;c.fillRect(x-size*.012,y-size*.2,size*.024,size*.21)
 }
 function ridge(levels,color,bottom,trees=0){
 let pts=[],noise=0
 for(let x=0;x<=w+2;x+=2){
 let u=Math.min(.99999,x/w)*(levels.length-1),k=Math.floor(u),t=u-k
 noise=noise*.91+(rand()-.5)*3
 let y=h*(levels[k]*(1-t)+levels[k+1]*t)+noise+Math.sin(x*.042)*2
 pts.push([x,y])
 if(trees&&rand()<.72)pine(x,y+3,trees*h*(.2+.8*rand()),color)
 }
 shape([...pts,[w,bottom*h],[0,bottom*h]],color)
 }
 ridge([.51,.56,.63,.61,.67,.72,.74,.68,.59,.56,.51,.55,.49],colors[3],.85)
 ridge([.56,.64,.65,.71,.74,.76,.72,.69,.63,.59,.55],colors[4],.85)
 ridge([.63,.67,.74,.79,.8,.8,.77,.71,.67,.63,.61],colors[5],.85,.029)
 wash(.8*h,[[0,colors[2]],[.24,colors[4]],[1,colors[6]]])
 for(let i=0;i<600;i++){
 c.fillStyle=rand()<.5?night?'#bfdaff28':'#fffbd965':'#34747222';c.fillRect(rand()*w,(.8+.2*rand())*h,rand()*60,rand()*1.7)
 }
 for(let side of [0,1]){
 c.save();if(side){c.translate(w,0);c.scale(-1,1)}
 for(let [length,base,rise,color,size] of [[.41,.84,.13,colors[6],.065],[.32,.904,.16,colors[7],.125],[.245,1.04,.245,colors[8],.32]]){
 let pts=[],n=w*length
 for(let x=0;x<n;x+=2){
 let t=1-x/n,y=h*(base-rise*t*t)+Math.sin(x*.03)*3*t
 pts.push([x,y]);if(rand()<.46)pine(x,y+2,h*size*t*(.25+rand()),color)
 }
 shape([...pts,[n,h*base],[0,h*base]],color)
 }
 c.restore()
 }
}
