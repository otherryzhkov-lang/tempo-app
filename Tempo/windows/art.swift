import AppKit
import WebKit

let app=NSApplication.shared
let view=WKWebView(frame:NSMakeRect(0,0,640,480))
let logo=try Data(contentsOf:URL(fileURLWithPath:"build/icon.png")).base64EncodedString()
let scene=try String(contentsOfFile:"installer-scene.js",encoding:.utf8)
 .replacingOccurrences(of:"w=innerWidth,h=innerHeight,r=devicePixelRatio",with:"w=220,h=420,r=2")
 .replacingOccurrences(of:"sx=.171*w,sy=.55*h,s=Math.min(h,w)*.074",with:"sx=.265*w,sy=.54*h,s=24")
 .replacingOccurrences(of:"x*=w;y*=h",with:"x=x*w*0.92;y=y*h+68;a*=.65")
 .replacingOccurrences(of:"i<600",with:"i<100")
let code="""
const $=s=>document.querySelector(s)
\(scene)
const logo=$('img')
paint()
const art=$('canvas'), c=art.getContext('2d')
c.drawImage(logo,52,29,116,116)
c.fillStyle='#103f3d';c.font='bold 34px -apple-system';c.textAlign='center'
c.fillText('Tempo',110,170)
const head=document.createElement('canvas')
head.width=300;head.height=114
const g=head.getContext('2d')
g.fillStyle='#f8fbf8';g.fillRect(0,0,300,114)
g.drawImage(logo,12,2,110,110)
g.font='bold 48px -apple-system';g.fillStyle='#103f3d';g.fillText('Tempo',122,74)
;[art,head].map(a=>a.toDataURL().split(',')[1])
"""
final class Render:NSObject,WKNavigationDelegate {
 func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
  webView.evaluateJavaScript(code){ output,error in
   if let error{print(error);exit(1)}
   for (name,png) in zip(["panel","header"],output as! [String]){
    let bytes=Data(base64Encoded:png)!
    try! bytes.write(to:URL(fileURLWithPath:"build/win/"+name+".png"))
    let image=NSBitmapImageRep(data:bytes)!
    let w=image.pixelsWide,h=image.pixelsHigh
    var bmp=Data()
    func put(_ n:Int,_ count:Int=4){for i in 0..<count{bmp.append(UInt8(truncatingIfNeeded:n>>(8*i)))}}
    let stride=(3*w+3) & ~3
    put(0x4d42,2);put(54+stride*h);put(0);put(54);put(40);put(w);put(h)
    put(1,2);put(24,2);put(0);put(stride*h);put(3780);put(3780);put(0);put(0)
    for y in (0..<h).reversed(){
     for x in 0..<w {
      let rgb=image.colorAt(x:x,y:y)!.usingColorSpace(.sRGB)!
      for v in [rgb.blueComponent,rgb.greenComponent,rgb.redComponent]{bmp.append(UInt8(clamping:Int((v*255).rounded())))}
     }
     bmp.append(Data(count:stride-3*w))
    }
    try! bmp.write(to:URL(fileURLWithPath:"build/win/"+name+".bmp"))
   }
   exit(0)
  }
 }
}
let renderer=Render()
view.navigationDelegate=renderer
view.loadHTMLString("<canvas></canvas><img src='data:image/png;base64,\(logo)'>",baseURL:nil)
app.run()
