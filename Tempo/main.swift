import Network
import UniformTypeIdentifiers
import Cocoa
import WebKit

@MainActor final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandler, NSWindowDelegate {
    var blockedPaths = Set<String>()
    var blockedNames = Set<String>()
    var domains = ""
    var listener: NWListener?
    func enforce(){
        guard !blockedPaths.isEmpty || !blockedNames.isEmpty,
              let app = NSWorkspace.shared.frontmostApplication,
              app.processIdentifier != ProcessInfo.processInfo.processIdentifier,
              let url = app.bundleURL else {return}
        if blockedPaths.contains(url.path) || blockedNames.contains(url.deletingPathExtension().lastPathComponent.lowercased()){
            app.hide()
        }
    }
    func configure(_ rule:String){
        let parts=rule.components(separatedBy:"\n")
        guard parts.count>=2 else{return}
        blockedPaths=Set(parts.dropFirst(2))
        blockedNames=Set(parts[1].lowercased().split(separator:",").map(String.init))
        enforce()
        domains=parts[0]
        let testing=domains.hasPrefix("?")
        if testing{domains.removeFirst()}
        if domains.isEmpty && !testing {listener?.cancel();listener=nil;return}
        if listener != nil{return}
        let params=NWParameters.tcp
        params.requiredLocalEndpoint = .hostPort(host:"127.0.0.1",port:48637)
        guard let server=try? NWListener(using:params) else{return}
        listener=server
        server.newConnectionHandler={ connection in
            connection.start(queue:.main)
            connection.receive(minimumIncompleteLength:1,maximumLength:4096){ bytes,_,_,_ in
                Task { @MainActor in
                    let request=String(decoding:bytes ?? Data(),as:UTF8.self)
                    let test=request.hasPrefix("GET /tempo-check ")
                    guard test || request.hasPrefix("GET /tempo-focus ") else{connection.cancel();return}
                    if test {self.web.evaluateJavaScript("connectedFocus()",completionHandler:nil)}
                    let body=test ? "tempo-ok" : self.domains
                    let response="HTTP/1.1 200 OK\r\nCache-Control: no-store\r\nContent-Type: text/plain\r\nConnection: close\r\nContent-Length: \(body.utf8.count)\r\n\r\n"+body
                    connection.send(content:Data(response.utf8),completion:.contentProcessed{_ in connection.cancel()})
                }
            }
            DispatchQueue.main.asyncAfter(deadline:.now()+2){connection.cancel()}
        }
        server.start(queue:.main)
    }
    var window: NSWindow!
    var web: WKWebView!
    var homePage: URL?
    var status: NSStatusItem?
    var timer: Timer?
    var prepared: MacPackage?
    var downloading=false, queued=false, restartAfterUpdate=false
    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        NSApp.mainMenu = menu
        let appMenu = NSMenu()
        menu.addItem(withTitle:"",action:nil,keyEquivalent:"").submenu = appMenu
        appMenu.addItem(withTitle:"О приложении Tempo",action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle:"Скрыть Tempo",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        appMenu.addItem(withTitle:"Завершить Tempo", action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let win = NSMenu(title:"Окно")
        menu.addItem(withTitle:"",action:nil,keyEquivalent:"").submenu = win
        win.addItem(withTitle:"Свернуть",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        win.addItem(withTitle:"Закрыть",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        window = NSWindow(contentRect:NSMakeRect(0,0,980,720),styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView], backing:.buffered,defer:false)
        window.title="Tempo"
        window.titlebarAppearsTransparent=true
        window.titleVisibility = .hidden
        window.minSize=NSMakeSize(540,480)
        window.isReleasedWhenClosed=false
        window.delegate=self
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self,name:"pomodoro")
        config.userContentController.addUserScript(WKUserScript(source:"document.querySelector('header').style.top='20px'",injectionTime:.atDocumentEnd,forMainFrameOnly:true))
        if let json=UserDefaults.standard.string(forKey:"preferences"),
           let bytes=json.data(using:.utf8){
            let base64=bytes.base64EncodedString()
            let script="window.savedPrefs=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('\(base64)'), c=>c.charCodeAt(0))))"
            config.userContentController.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        web=WKWebView(frame:window.contentView!.bounds,configuration:config)
        window.contentView=web
        let file=Bundle.main.url(forResource:"index",withExtension:"html")!
        homePage=file.standardizedFileURL
        web.loadFileURL(file,allowingReadAccessTo:file.deletingLastPathComponent())
        window.center()
        show()
    }
    @objc func show() {
        NSApp.activate(ignoringOtherApps:true)
        window.makeKeyAndOrderFront(nil)
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {show();return true}
    @objc func tick(){ enforce();web.evaluateJavaScript("tick()") }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage){
        if let action=message.body as? [String:String]{
            if let request=action["yandex"] {
                if message.frameInfo.isMainFrame, let url=message.frameInfo.request.url,
                   url.isFileURL, url.standardizedFileURL==homePage, web.url?.standardizedFileURL==homePage,
                   url.lastPathComponent=="index.html" {yandex(request)}
                return
            }
            if action["author"]=="profile"{
                NSWorkspace.shared.open(URL(string:"https://github.com/otherryzhkov-lang")!)
                return
            }
            if let rule=action["rule"]{configure(rule);return}
            if action["attention"] != nil{show();return}
            if action["extension"] != nil,let folder=Bundle.main.resourceURL?.appendingPathComponent("Tempo-Focus"){
                if action["extension"]=="copy"{
                    NSPasteboard.general.clearContents()
                    if NSPasteboard.general.setString(folder.path,forType:.string){web.evaluateJavaScript("pathCopied()")}
                }else{NSWorkspace.shared.activateFileViewerSelecting([folder])}
                return
            }
            if action["pick"] != nil{
                let picker=NSOpenPanel()
                picker.allowedContentTypes=[.applicationBundle]
                picker.directoryURL=URL(fileURLWithPath:"/Applications")
                picker.beginSheetModal(for:window){ result in
                    guard result == .OK,let url=picker.url,Bundle(url:url)?.bundleIdentifier != Bundle.main.bundleIdentifier else{return}
                    self.web.callAsyncJavaScript("addProgram(path)",arguments:["path":url.path],in:nil,in:.page)
                }
                return
            }
        }
        if let messageBody=message.body as? [String:String],let command=messageBody["update"],
           message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL==true {
            update(command)
            return
        }
        if let request=message.body as? [String:String],let json=request["save"],
           let bytes=json.data(using:.utf8),(try? JSONSerialization.jsonObject(with:bytes)) is [String:Any]{
            UserDefaults.standard.set(json,forKey:"preferences")
            return
        }
        guard let value=message.body as? String else{return}
        if value=="bell" { NSSound(named:"Glass")?.play();return }
        if value.isEmpty {
            timer?.invalidate();timer=nil
            if let item=status {
                NSStatusBar.system.removeStatusItem(item)
                status=nil
                if !window.isVisible || window.isMiniaturized {NSApp.requestUserAttention(.informationalRequest)}
            }
        } else {
            if status==nil {
                status=NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
                status?.button?.target=self
                status?.button?.action=#selector(show)
                status?.button?.font = .monospacedDigitSystemFont(ofSize:13,weight:.medium)
                let pulse=Timer(timeInterval:1.0,target:self,selector:#selector(tick),userInfo:nil,repeats:true)
                timer=pulse
                RunLoop.main.add(pulse,forMode:.common)
            }
            status?.button?.title=String(value.prefix(5))
            status?.button?.toolTip=value

        }
    }
}
let app=NSApplication.shared
let delegate=App()
app.delegate=delegate
app.setActivationPolicy(.regular)
app.run()
