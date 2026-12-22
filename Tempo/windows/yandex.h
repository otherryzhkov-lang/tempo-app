#include <wincred.h>
#include <wincrypt.h>
extern "C" int tempoListen();
extern "C" int tempoWait(const char*,char*);
extern "C" void tempoCancel();
namespace ya {
using Text=std::wstring;
constexpr UINT done=WM_APP+26;
Text page;
struct Reply{unsigned long id;DWORD status=0;std::string bytes;bool focus=false;};
std::string utf8(const Text& value){
 int n=WideCharToMultiByte(CP_UTF8,0,value.data(),value.size(),nullptr,0,nullptr,nullptr);
 std::string bytes(n,0);
 if(n)WideCharToMultiByte(CP_UTF8,0,value.data(),value.size(),bytes.data(),n,nullptr,nullptr);
 return bytes;
}
void vault(const Text& op,std::string& value,Reply& r){
 wchar_t key[]=L"Tempo/Yandex";
 bool ok=false;
 if(op==L"store"){
  CREDENTIALW entry{};
  entry.Type=CRED_TYPE_GENERIC;entry.TargetName=key;
  entry.CredentialBlob=(LPBYTE)value.data();entry.CredentialBlobSize=value.size();
  entry.Persist=CRED_PERSIST_LOCAL_MACHINE;
  ok=CredWriteW(&entry,0);
 }else if(op==L"forget"){
  ok=CredDeleteW(key,CRED_TYPE_GENERIC,0)||GetLastError()==ERROR_NOT_FOUND;
 }else{
  PCREDENTIALW item=nullptr;
  if(CredReadW(key,CRED_TYPE_GENERIC,0,&item)){
   r.bytes.assign((char*)item->CredentialBlob,item->CredentialBlobSize);CredFree(item);ok=true;
  }else ok=GetLastError()==ERROR_NOT_FOUND;
 }
 r.status=ok?200:503;
}
void request(const Text& op,const Text& url,const Text& token,std::string body,Reply& r){
 if(op==L"listen"){r.status=tempoListen()?200:409;return;}
 if(op==L"cancel"){tempoCancel();r.status=200;return;}
 if(op==L"wait"){
  char query[8192]={};
  r.status=tempoWait(body.c_str(),query);
  if(r.status==200){r.bytes=query;r.focus=true;}
  return;
 }
 if(op==L"challenge"){
  BCRYPT_ALG_HANDLE alg=nullptr;
  UCHAR digest[32];
  if(BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,nullptr,0)==0){
   if(BCryptHash(alg,nullptr,0,(PUCHAR)body.data(),body.size(),digest,sizeof(digest))==0){
    char buffer[48];DWORD length=sizeof(buffer);
    if(CryptBinaryToStringA(digest,sizeof(digest),CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF,buffer,&length)){
     r.status=200;r.bytes=buffer;
    }
   }
   BCryptCloseAlgorithmProvider(alg,0);
  }
  return;
 }
 if(op==L"read"||op==L"store"||op==L"forget"){vault(op,body,r);return;}
 if(url.rfind(L"https://",0)!=0||url.find_first_of(L"\r\n\\ ")!=Text::npos)return;
 auto pos=url.find(L'/',8);
 if(pos==Text::npos)return;
 Text host=url.substr(8,pos-8),path=url.substr(pos);
 if(host.find_first_not_of(L"abcdefghijklmnopqrstuvwxyz0123456789.-")!=Text::npos)return;
 if(op==L"open"&&host==L"oauth.yandex.ru"&&path.rfind(L"/authorize?",0)==0){
  if((INT_PTR)ShellExecuteW(nullptr,L"open",url.c_str(),nullptr,nullptr,SW_SHOW)>32)r.status=200;
  return;
 }
 Text method=L"GET",header;
 if(op==L"api"&&(url==L"https://login.yandex.ru/info?format=json"||
    (host==L"cloud-api.yandex.net"&&path.rfind(L"/v1/disk/resources",0)==0))){
  if(token.find_first_of(L"\r\n")!=Text::npos)return;
  header=L"Authorization: OAuth "+token;
 }else if(op==L"token"&&url==L"https://oauth.yandex.ru/token"){
  method=L"POST";header=L"Content-Type: application/x-www-form-urlencoded";
 }else if(op==L"get"||op==L"put"){
  auto suffix=[&](Text s){return host.size()>s.size()&&host.substr(host.size()-s.size())==s;};
  if(!suffix(L".yandex.net")&&!suffix(L".yandex.ru"))return;
  if(op==L"put"){method=L"PUT";header=L"Content-Type: application/json";}
 }else return;
 using Http=std::unique_ptr<void,decltype(&WinHttpCloseHandle)>;
 Http session(WinHttpOpen(L"Tempo",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0),WinHttpCloseHandle);
 if(!session)return;
 WinHttpSetTimeouts(session.get(),6000,8000,16000,22000);
 Http server(WinHttpConnect(session.get(),host.c_str(),443,0),WinHttpCloseHandle);
 if(!server)return;
 Http req(WinHttpOpenRequest(server.get(),method.c_str(),path.c_str(),nullptr,nullptr,nullptr,WINHTTP_FLAG_SECURE|WINHTTP_FLAG_ESCAPE_DISABLE),WinHttpCloseHandle);
 DWORD flags=WINHTTP_DISABLE_REDIRECTS|WINHTTP_DISABLE_COOKIES;
 if(!req||!WinHttpSetOption(req.get(),WINHTTP_OPTION_DISABLE_FEATURE,&flags,sizeof(flags))||
    !WinHttpSendRequest(req.get(),header.empty()?nullptr:header.c_str(),header.size(),
      body.empty()?nullptr:body.data(),body.size(),body.size(),0)||!WinHttpReceiveResponse(req.get(),nullptr))return;
 DWORD code=0,size=sizeof(code);
 if(!WinHttpQueryHeaders(req.get(),WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&code,&size,nullptr))return;
 if(code>=300&&code<400&&op==L"get"){
  wchar_t location[8192];size=sizeof(location);
  if(WinHttpQueryHeaders(req.get(),WINHTTP_QUERY_LOCATION,nullptr,location,&size,nullptr)){
   r.status=302;r.bytes=utf8(location);
  }
  return;
 }
 for(;;){
  char buffer[16384];DWORD n=0;
  if(!WinHttpReadData(req.get(),buffer,sizeof(buffer),&n)||r.bytes.size()+n>4194304)return;
  if(!n){r.status=code;return;}
  r.bytes.append(buffer,n);
 }
}
DWORD WINAPI run(void* arg){
 std::unique_ptr<Text> msg((Text*)arg);
 std::wistringstream in(*msg);
 Text id,op,url,token;
 if(!std::getline(in,id)||!std::getline(in,op)||!std::getline(in,url)||!std::getline(in,token))return 0;
 auto result=new Reply{wcstoul(id.c_str(),nullptr,10)};
 const auto offset=in.tellg();
 request(op,url,token,offset<0?std::string{}:utf8(msg->substr((size_t)offset)),*result);
 if(!PostMessageW(mainWnd,done,0,(LPARAM)result))delete result;
 return 0;
}
void start(const Text& msg){
 auto argument=new Text(msg);
 HANDLE worker=CreateThread(nullptr,0,run,argument,0,nullptr);
 if(worker)CloseHandle(worker);else delete argument;
}
void deliver(Reply* ptr){
 if(ptr->focus){
  ShowWindow(mainWnd,SW_RESTORE);SetForegroundWindow(mainWnd);FlashWindow(mainWnd,TRUE);
 }
 std::unique_ptr<Reply> r(ptr);
 Text encoded;
 if(!r->bytes.empty()){
  DWORD length=0,flags=CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF;
  auto bytes=(BYTE*)r->bytes.data();
  CryptBinaryToStringW(bytes,r->bytes.size(),flags,nullptr,&length);
  encoded.resize(length);
  if(!CryptBinaryToStringW(bytes,r->bytes.size(),flags,encoded.data(),&length))return;
  encoded.resize(length);
 }
 Text js=L"tempoReply("+std::to_wstring(r->id)+L","+std::to_wstring(r->status)+L",'"+encoded+L"')";
 web->ExecuteScript(js.c_str(),nullptr);
}
}
