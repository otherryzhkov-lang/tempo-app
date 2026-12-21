import AppKit
import WebKit

let app = NSApplication.shared
let view = WKWebView(frame:NSMakeRect(0,0,700,460))
let html = try String(contentsOfFile:"installer-scene.js",encoding:.utf8)
let scene = html.components(separatedBy:"<script>").last!.components(separatedBy:"onresize=paint")[0]
    .replacingOccurrences(of:"w=innerWidth,h=innerHeight,r=devicePixelRatio",with:"w=700,h=460,r=scale")
    .replacingOccurrences(of:"sx=.171*w,sy=.55*h",with:"sx=.116*w,sy=.50*h")
    .replacingOccurrences(of:"y*=h",with:"y*=h*0.41")
let code = """
const $=s=>document.querySelector(s)
let scale=1
\(scene)
function renderImage(r){
 scale=r;paint()
 const canvas=$('canvas'),c=canvas.getContext('2d')
 c.fillStyle='#113f3d';c.textAlign='center'
 c.font='bold 36px -apple-system';c.fillText('Tempo',350,70)
 c.font='500 17px -apple-system';c.fillStyle='#325f59'
 c.fillText('Перетащите приложение в папку «Программы»',350,105)
 c.font='500 13px -apple-system';c.fillText("© 2026 otherryzhkov-lang",350,132,540)
 c.strokeStyle='#14665b';c.lineWidth=4;c.lineCap='round';c.lineJoin='round'
 c.beginPath();c.moveTo(311,199);c.lineTo(389,199);c.moveTo(375,185);c.lineTo(389,199);c.lineTo(375,213);c.stroke()
 return canvas.toDataURL().split(',')[1]
}
[renderImage(1),renderImage(2)]
"""
final class Render: NSObject, WKNavigationDelegate {
 func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    webView.evaluateJavaScript(code){ result,error in
        if let error {print(error);exit(1)}
        for (i,png) in (result as! [String]).enumerated(){
            try! Data(base64Encoded:png)!.write(to:URL(fileURLWithPath:i==0 ? "build/scene.png":"build/scene@2x.png"))
        }
        exit(0)
    }
 }
}
let renderer=Render()
view.navigationDelegate=renderer
view.loadHTMLString("<canvas></canvas>",baseURL:nil)
app.run()
