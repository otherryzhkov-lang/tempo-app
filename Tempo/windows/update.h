#include <winhttp.h>
#include <bcrypt.h>
#include <memory>
#include <array>
namespace updates {
using Bytes=std::vector<UCHAR>;
using Text=std::wstring;
constexpr UINT done=WM_APP+21;
Bytes ready;
bool busy=false,queued=false;

bool newer(const Text& version){
 std::array<int,3> parts{};
 int i=0,digits=0;
 for(auto c:version){
  if(c==L'.'&&digits&&i<2){++i;digits=0;continue;}
  if(c<L'0'||c>L'9'||++digits>5||(digits>1&&!parts[i]))return false;
  parts[i]=parts[i]*10+c-L'0';
 }
 return i==2&&digits&&parts>std::array<int,3>{3,4,0};
}
Bytes get(const Text& path,size_t limit){
 using Http=std::unique_ptr<void,decltype(&WinHttpCloseHandle)>;
 Http session(WinHttpOpen(L"Tempo",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0),WinHttpCloseHandle);
 if(!session)return {};
 WinHttpSetTimeouts(session.get(),10000,15000,15000,30000);
 Http host(WinHttpConnect(session.get(),L"github.com",443,0),WinHttpCloseHandle);
 if(!host)return {};
 Http req(WinHttpOpenRequest(host.get(),L"GET",path.c_str(),nullptr,nullptr,nullptr,WINHTTP_FLAG_SECURE),WinHttpCloseHandle);
 if(!req||!WinHttpSendRequest(req.get(),nullptr,0,nullptr,0,0,0)||!WinHttpReceiveResponse(req.get(),nullptr))return {};
 DWORD code=0,size=sizeof(code);
 if(!WinHttpQueryHeaders(req.get(),WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&code,&size,nullptr)||code!=200)return {};
 Bytes bytes;
 for(;;){
  UCHAR chunk[16384];DWORD n=0;
  if(!WinHttpReadData(req.get(),chunk,sizeof(chunk),&n)||bytes.size()+n>limit)return {};
  if(!n)return bytes;
  bytes.insert(bytes.end(),chunk,chunk+n);
 }
}
bool valid(const Text& version,const Text& name,Bytes& bytes,Bytes& sig){
 if(sig.size()!=64||bytes.empty())return false;
 Text label=L"Tempo/"+version+L"/"+name+L"\n";
 std::string prefix(label.begin(),label.end());
 struct {BCRYPT_ECCKEY_BLOB header; UCHAR xy[64];} blob={{BCRYPT_ECDSA_PUBLIC_P256_MAGIC,32},{
 #include "../updates/public.inc"
 }};
 BCRYPT_ALG_HANDLE sha=nullptr,ec=nullptr;
 BCRYPT_HASH_HANDLE hash=nullptr;
 BCRYPT_KEY_HANDLE pub=nullptr;
 UCHAR digest[32];
 bool ok=BCryptOpenAlgorithmProvider(&sha,BCRYPT_SHA256_ALGORITHM,nullptr,0)==0&&
  BCryptCreateHash(sha,&hash,nullptr,0,nullptr,0,0)==0&&
  BCryptHashData(hash,(PUCHAR)prefix.data(),prefix.size(),0)==0&&
  BCryptHashData(hash,bytes.data(),bytes.size(),0)==0&&
  BCryptFinishHash(hash,digest,sizeof(digest),0)==0&&
  BCryptOpenAlgorithmProvider(&ec,BCRYPT_ECDSA_P256_ALGORITHM,nullptr,0)==0&&
  BCryptImportKeyPair(ec,nullptr,BCRYPT_ECCPUBLIC_BLOB,&pub,(PUCHAR)&blob,sizeof(blob),0)==0&&
  BCryptVerifySignature(pub,nullptr,digest,sizeof(digest),sig.data(),sig.size(),0)==0;
 if(pub)BCryptDestroyKey(pub);
 if(hash)BCryptDestroyHash(hash);
 if(ec)BCryptCloseAlgorithmProvider(ec,0);
 if(sha)BCryptCloseAlgorithmProvider(sha,0);
 return ok;
}
DWORD WINAPI fetch(void* arg){
 std::unique_ptr<Text> version((Text*)arg);
 Text name=L"Tempo-Setup-"+*version+L"-x64.exe";
 Text path=L"/otherryzhkov-lang/tempo-app/releases/download/v"+*version+L"/"+name;
 auto sig=get(path+L".sig",64);
 auto bytes=sig.size()==64?get(path,64*1024*1024):Bytes{};
 if(!valid(*version,name,bytes,sig))bytes.clear();
 auto result=new Bytes(std::move(bytes));
 if(!PostMessageW(mainWnd,done,0,(LPARAM)result))delete result;
 return 0;
}
void status(const Text& state){
 web->ExecuteScript((L"updateStatus('"+state+L"')").c_str(),nullptr);
}
void received(Bytes* result){
 busy=false;
 ready=std::move(*result);delete result;
 status(ready.empty()?L"failed":L"ready");
}
bool install(bool restart){
 if(ready.empty())return false;
 wchar_t tmp[MAX_PATH];GUID guid;wchar_t id[40];
 DWORD n=GetTempPathW(MAX_PATH,tmp);
 if(!n||n>MAX_PATH-50||FAILED(CoCreateGuid(&guid))||!StringFromGUID2(guid,id,40))return false;
 Text path=Text(tmp)+L"Tempo"+id+L".exe";
 HANDLE file=CreateFileW(path.c_str(),GENERIC_WRITE,0,nullptr,CREATE_NEW,FILE_ATTRIBUTE_NORMAL,nullptr);
 if(file==INVALID_HANDLE_VALUE)return false;
 DWORD written=0;
 bool ok=WriteFile(file,ready.data(),ready.size(),&written,nullptr)&&written==ready.size();
 CloseHandle(file);
 Text cmd=L"\""+path+L"\" /S "+(restart?L"/TEMPORESTART":L"/TEMPOEXIT");
 STARTUPINFOW startup{};startup.cb=sizeof(startup);
 PROCESS_INFORMATION proc{};
 if(!ok||!CreateProcessW(path.c_str(),cmd.data(),nullptr,nullptr,FALSE,0,nullptr,nullptr,&startup,&proc)){
  DeleteFileW(path.c_str());return false;
 }
 CloseHandle(proc.hThread);CloseHandle(proc.hProcess);
 return true;
}
void command(const Text& action){
 if(action==L"release")ShellExecuteW(nullptr,L"open",L"https://github.com/otherryzhkov-lang/tempo-app/releases/latest",nullptr,nullptr,SW_SHOW);
 else if(action==L"queue")queued=!ready.empty();
 else if(action==L"cancel")queued=false;
 else if(action==L"install"){
  if(ticking){status(L"ready");return;}
  queued=false;
  if(install(true))PostMessageW(mainWnd,WM_CLOSE,0,0);
  else status(L"installError");
 }else if(action.rfind(L"fetch:",0)==0&&!busy&&ready.empty()){
  auto version=std::make_unique<Text>(action.substr(6));
  if(newer(*version)){
   HANDLE thread=CreateThread(nullptr,0,fetch,version.get(),0,nullptr);
   if(thread){version.release();CloseHandle(thread);busy=true;return;}
  }
  status(L"failed");
 }
}
}
