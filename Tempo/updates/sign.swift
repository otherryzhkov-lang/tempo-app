import Foundation
import CryptoKit

let home = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".config/tempo")
let secret = home.appendingPathComponent("updates.p256")
let fm = FileManager.default
let args = CommandLine.arguments
if args.count == 2 && args[1] == "init" {
    guard !fm.fileExists(atPath:secret.path) else {fatalError("Signing key already exists")}
    try fm.createDirectory(at:home,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
    umask(0o077)
    try P256.Signing.PrivateKey().rawRepresentation.write(to:secret,options:.withoutOverwriting)
}
let key = try P256.Signing.PrivateKey(rawRepresentation:Data(contentsOf:secret))
let pub = key.publicKey.rawRepresentation
if args.count == 2 && args[1] == "init" {
    umask(0o022)
    try pub.write(to:URL(fileURLWithPath:"updates/public.bin"))
    try pub.map{String($0)}.joined(separator:",").write(toFile:"updates/public.inc",atomically:true,encoding:.utf8)
} else {
    let pinned = try Data(contentsOf:URL(fileURLWithPath:"updates/public.bin"))
    let inc = try String(contentsOfFile:"updates/public.inc",encoding:.utf8)
    guard args.count == 3, pub == pinned, inc == pub.map({String($0)}).joined(separator:",") else {fatalError("Check signing key and arguments")}
    let file = URL(fileURLWithPath:args[2])
    let bytes = try Data(contentsOf:file)
    guard !bytes.isEmpty, bytes.count <= 64*1024*1024 else {fatalError("Invalid package size")}
    let payload = Data(("Tempo/"+args[1]+"/"+file.lastPathComponent+"\n").utf8) + bytes
    let signature = try key.signature(for:payload)
    precondition(key.publicKey.isValidSignature(signature,for:payload))
    try signature.rawRepresentation.write(to:file.appendingPathExtension("sig"),options:.atomic)
}
