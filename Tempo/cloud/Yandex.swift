import CryptoKit
import Cocoa
import Security
import WebKit

@_silgen_name("tempoListen") private func tempoListen() -> Int32
@_silgen_name("tempoWait") private func tempoWait(_ state: UnsafePointer<CChar>, _ output: UnsafeMutablePointer<CChar>) -> Int32
@_silgen_name("tempoCancel") private func tempoCancel()

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

private enum YandexTransport {
    static let session = URLSession(configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil)

    static func vault(_ op: String, _ value: String) -> (Int, Data) {
        let key: [String:Any] = [kSecClass as String:kSecClassGenericPassword,
            kSecAttrService as String:"local.mops.Pomodoro.Yandex",
            kSecAttrAccount as String:"Tempo"]
        var query=key
        var item: CFTypeRef?
        var status: OSStatus
        switch op {
        case "read":
            query[kSecReturnData as String]=true
            status=SecItemCopyMatching(query as CFDictionary,&item)
        case "forget":
            status=SecItemDelete(key as CFDictionary)
        default:
            let update=[kSecValueData as String:Data(value.utf8)]
            status=SecItemUpdate(key as CFDictionary,update as CFDictionary)
            if status==errSecItemNotFound {
                query[kSecValueData as String]=Data(value.utf8)
                query[kSecAttrAccessible as String]=kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
                status=SecItemAdd(query as CFDictionary,nil)
            }
        }
        let ok=status==errSecSuccess || (op != "store" && status==errSecItemNotFound)
        return (ok ? 200 : 503,item as? Data ?? Data())
    }

    static func run(_ op:String, _ link:String, _ token:String, _ body:String) async -> (Int,Data) {
        let fail=(0,Data())
        if op=="listen" {return (tempoListen()==1 ? 200 : 409,Data())}
        if op=="cancel" {tempoCancel();return (200,Data())}
        if op=="wait" {
            return await withCheckedContinuation { continuation in
                DispatchQueue.global(qos:.userInitiated).async {
                    var bytes=[CChar](repeating:0,count:8192)
                    let code=body.withCString {tempoWait($0,&bytes)}
                    let result=bytes.withUnsafeBytes {Data($0.prefix(while:{$0 != 0}))}
                    continuation.resume(returning:(Int(code),result))
                }
            }
        }
        if op=="challenge" {
            return (200,Data(Data(SHA256.hash(data:Data(body.utf8))).base64EncodedString().utf8))
        }
        if ["read","store","forget"].contains(op){return vault(op,body)}
        guard let url=URL(string:link),url.scheme=="https",let host=url.host,
              url.port==nil,url.user==nil,url.password==nil else{return fail}
        if op=="open" {
            guard host=="oauth.yandex.ru",url.path=="/authorize" else{return fail}
            return await MainActor.run { (NSWorkspace.shared.open(url) ? 200 : 0,Data()) }
        }
        var request=URLRequest(url:url,timeoutInterval:22)
        switch op {
        case "token":
            guard link=="https://oauth.yandex.ru/token" else{return fail}
            request.httpMethod="POST"
            request.setValue("application/x-www-form-urlencoded",forHTTPHeaderField:"Content-Type")
            request.httpBody=Data(body.utf8)
        case "api":
            guard link=="https://login.yandex.ru/info?format=json" ||
                  (host=="cloud-api.yandex.net" && url.path.hasPrefix("/v1/disk/resources")),
                  !token.contains("\r"), !token.contains("\n") else{return fail}
            request.setValue("OAuth "+token,forHTTPHeaderField:"Authorization")
        case "put","get":
            guard host.hasSuffix(".yandex.net") || host.hasSuffix(".yandex.ru") else{return fail}
            if op=="put" {
                request.httpMethod="PUT"
                request.setValue("application/json",forHTTPHeaderField:"Content-Type")
                request.httpBody=Data(body.utf8)
            }
        default:return fail
        }
        do {
            if op=="put" {
                // A successful Disk upload can return 201 with an empty body.
                let (_,response)=try await session.data(for:request)
                return ((response as? HTTPURLResponse)?.statusCode ?? 0,Data())
            }
            let (tmp,response)=try await session.download(for:request)
            defer {try? FileManager.default.removeItem(at:tmp)}
            guard let http=response as? HTTPURLResponse,
                  let size=try tmp.resourceValues(forKeys:[.fileSizeKey]).fileSize,size<=4194304 else{return fail}
            if (300...399).contains(http.statusCode),op=="get",
               let location=http.value(forHTTPHeaderField:"Location"){
                return (302,Data(location.utf8))
            }
            return (http.statusCode,try Data(contentsOf:tmp))
        } catch {return fail}
    }
}
@MainActor extension App {
    func yandex(_ request:String) {
        let parts=request.split(separator:"\n",maxSplits:4,omittingEmptySubsequences:false).map(String.init)
        guard parts.count==5,let id=Int(parts[0]) else{return}
        Task {
            let (status,result)=await YandexTransport.run(parts[1],parts[2],parts[3],parts[4])
            if parts[1]=="wait" && status==200 {show()}
            web.callAsyncJavaScript("tempoReply(id,status,bytes)",arguments:["id":id,"status":status,"bytes":result.base64EncodedString()],in:nil,in:.page)
        }
    }
}
