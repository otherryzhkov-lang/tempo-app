import Cocoa
import CryptoKit

enum UpdateError: Error { case invalid }

struct MacPackage {
    let directory: URL
    let app: URL

    static func verify(_ bytes: Data, _ signature: Data, version: String, key: Data) throws {
        let signer = try P256.Signing.PublicKey(rawRepresentation:key)
        let sig = try P256.Signing.ECDSASignature(rawRepresentation:signature)
        let prefix = "Tempo/\(version)/Tempo-\(version)-macOS-arm64.zip\n"
        guard signer.isValidSignature(sig,for:Data(prefix.utf8)+bytes) else {throw UpdateError.invalid}
    }
    static func fetch(_ version: String) async throws -> Self {
        let current = Bundle.main
        guard version.range(of:#"^[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}$"#,options:.regularExpression) != nil,
              let installed = current.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String,
              installed.compare(version,options:.numeric) == .orderedAscending,
              let key = current.url(forResource:"public",withExtension:"bin") else {throw UpdateError.invalid}
        let url = "https://github.com/otherryzhkov-lang/tempo-app/releases/download/v\(version)/Tempo-\(version)-macOS-arm64.zip"
        func download(_ suffix:String, limit:Int) async throws -> Data {
            let (tmp,response) = try await URLSession.shared.download(from:URL(string:url+suffix)!)
            defer {try? FileManager.default.removeItem(at:tmp)}
            guard (response as? HTTPURLResponse)?.statusCode == 200,
                  response.url?.scheme == "https",
                  let size = try tmp.resourceValues(forKeys:[.fileSizeKey]).fileSize,
                  size > 0, size <= limit else {throw UpdateError.invalid}
            return try Data(contentsOf:tmp)
        }
        let signature = try await download(".sig",limit:64)
        let archive = try await download("",limit:64*1024*1024)
        try verify(archive,signature,version:version,key:Data(contentsOf:key))
        let fm = FileManager.default
        let dir = try fm.url(for:.itemReplacementDirectory,in:.userDomainMask,appropriateFor:current.bundleURL,create:true)
        do {
            let file = dir.appendingPathComponent("update.zip")
            try archive.write(to:file)
            let app = dir.appendingPathComponent("Tempo.app")
            let unpack = Process()
            unpack.executableURL=URL(fileURLWithPath:"/usr/bin/ditto")
            unpack.arguments=["-x","-k",file.path,dir.path]
            try unpack.run()
            unpack.waitUntilExit()
            guard unpack.terminationStatus==0, let bundle=Bundle(url:app),
                  bundle.bundleIdentifier==current.bundleIdentifier,
                  bundle.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String == version,
                  let exe=bundle.executablePath, fm.isExecutableFile(atPath:exe) else {throw UpdateError.invalid}
            return Self(directory:dir,app:app)
        } catch {try? fm.removeItem(at:dir);throw error}
    }
    func swap(with target:URL) throws {
        guard renamex_np(app.path,target.path,UInt32(RENAME_SWAP))==0 else {throw POSIXError(.EACCES)}
    }
}

@MainActor extension App {
    func updateState(_ state:String) {
        web.callAsyncJavaScript("updateStatus(state)",arguments:["state":state],in:nil,in:.page)
    }
    func update(_ command:String) {
        switch command {
        case "release": NSWorkspace.shared.open(URL(string:"https://github.com/otherryzhkov-lang/tempo-app/releases/latest")!)
        case "queue": queued = prepared != nil
        case "cancel": queued = false
        case "install":
            guard timer == nil, prepared != nil else {updateState("ready");return}
            restartAfterUpdate=true
            NSApp.terminate(nil)
        default:
            guard command.hasPrefix("fetch:"), !downloading, prepared == nil else {return}
            downloading=true
            Task {
                defer {downloading=false}
                do {
                    prepared = try await MacPackage.fetch(String(command.dropFirst(6)))
                    updateState("ready")
                } catch {updateState("failed")}
            }
        }
    }
    func applicationShouldTerminate(_ sender:NSApplication) -> NSApplication.TerminateReply {
        guard let package=prepared else {return .terminateNow}
        defer {
            try? FileManager.default.removeItem(at:package.directory)
            prepared=nil
        }
        guard queued || restartAfterUpdate else {return .terminateNow}
        let target=Bundle.main.bundleURL
        do {
            try package.swap(with:target)
            if restartAfterUpdate {
                let launch=Process()
                launch.executableURL=URL(fileURLWithPath:"/usr/bin/open")
                launch.arguments=["-n",target.path]
                do {try launch.run()} catch {try package.swap(with:target);throw error}
            }
        } catch {
            restartAfterUpdate=false
            queued=false
            updateState("installError")
            show()
            return .terminateCancel
        }
        return .terminateNow
    }
}
