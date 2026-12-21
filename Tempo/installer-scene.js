function paint(){
 const canvas=$('canvas'),c=canvas.getContext('2d'),w=innerWidth,h=innerHeight,r=devicePixelRatio
 canvas.width=w*r;canvas.height=h*r;c.scale(r,r)
 let seed=6
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function wash(y,colors){
 const g=c.createLinearGradient(0,y,0,h)
 colors.forEach(([p,col])=>g.addColorStop(p,col))
 c.fillStyle=g;c.fillRect(0,y,w,h-y)
 }
 wash(0,[[0,'#b7dfdd'],[.32,'#f3f1db'],[.65,'#ffe5b9'],[1,'#ffb387']])
 const sx=.171*w,sy=.55*h,s=Math.min(h,w)*.074
 let glow=c.createRadialGradient(sx,sy,s*.95,sx,sy,s*3)
 glow.addColorStop(0,'#ffcb7c88');glow.addColorStop(1,'#ffe59c00')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 c.fillStyle='#fffcde';c.beginPath();c.arc(sx,sy,s,0,Math.PI*2);c.fill()
 function shape(points,color){
 c.fillStyle=color;c.beginPath();for(let [x,y] of points)c.lineTo(x,y);c.closePath();c.fill()
 }
 for(let [x,y,a] of [[.805,.33,9],[.85,.30,6],[.877,.357,7],[.765,.38,5]]){
 x*=w;y*=h;c.strokeStyle='#325f59';c.lineWidth=1.6;c.beginPath();c.moveTo(x-a,y-3);c.quadraticCurveTo(x-3,y-3,x,y+2);c.quadraticCurveTo(x+2,y-4,x+a,y-5);c.stroke()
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
 ridge([.51,.56,.63,.61,.67,.72,.74,.68,.59,.56,.51,.55,.49],'#c2cbbc',.85)
 ridge([.56,.64,.65,.71,.74,.76,.72,.69,.63,.59,.55],'#94b7ac',.85)
 ridge([.63,.67,.74,.79,.8,.8,.77,.71,.67,.63,.61],'#64958e',.85,.029)
 wash(.8*h,[[0,'#f8e5bf'],[.24,'#aed2c2'],[1,'#549d98']])
 for(let i=0;i<600;i++){
 c.fillStyle=rand()<.5?'#fffbd965':'#34747222';c.fillRect(rand()*w,(.8+.2*rand())*h,rand()*60,rand()*1.7)
 }
 for(let side of [0,1]){
 c.save();if(side){c.translate(w,0);c.scale(-1,1)}
 for(let [length,base,rise,color,size] of [[.41,.84,.13,'#417e77',.065],[.32,.904,.16,'#22625f',.125],[.245,1.04,.245,'#103f41',.32]]){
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
