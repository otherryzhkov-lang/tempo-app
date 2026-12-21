#include <commdlg.h>
#include <sstream>
#include <vector>
#include <algorithm>
std::vector<std::wstring> blockedPaths,blockedNames;
std::string domains;
SOCKET listener=INVALID_SOCKET;
const UINT focusEvent=WM_APP+12;
void serveFocus(SOCKET sock,LPARAM lp){
 if(WSAGETSELECTEVENT(lp)==FD_ACCEPT){
  SOCKET client=accept(sock,nullptr,nullptr);
  if(client!=INVALID_SOCKET)WSAAsyncSelect(client,mainWnd,focusEvent,FD_READ|FD_CLOSE);
  return;
 }
 if(WSAGETSELECTEVENT(lp)==FD_READ){
  char buf[4096];
  int n=recv(sock,buf,sizeof(buf),0);
  bool test=n>0&&std::string(buf,n).rfind("GET /tempo-check ",0)==0;
  if(test|| (n>0&&std::string(buf,n).rfind("GET /tempo-focus ",0)==0)){
   if(test&&web)web->ExecuteScript(L"connectedFocus()",nullptr);
   std::string body=test?"tempo-ok":domains;
   std::string reply="HTTP/1.1 200 OK\r\nCache-Control: no-store\r\nContent-Type: text/plain\r\nConnection: close\r\nContent-Length: "+std::to_string(body.size())+"\r\n\r\n"+body;
   send(sock,reply.data(),reply.size(),0);
   shutdown(sock,SD_SEND);
  }
 }
 WSAAsyncSelect(sock,mainWnd,0,0);closesocket(sock);
}
void enforce(){
 if(blockedPaths.empty()&&blockedNames.empty())return;
 HWND h=GetForegroundWindow();DWORD pid=0;
 GetWindowThreadProcessId(h,&pid);
 if(!pid||pid==GetCurrentProcessId())return;
 HANDLE proc=OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION,FALSE,pid);
 if(!proc)return;
 wchar_t path[32768];DWORD n=32768;
 BOOL ok=QueryFullProcessImageNameW(proc,0,path,&n);CloseHandle(proc);
 if(!ok)return;
 for(auto& p:blockedPaths)if(!_wcsicmp(path,p.c_str())){ShowWindowAsync(h,SW_MINIMIZE);return;}
 for(auto& name:blockedNames)if(!_wcsicmp(PathFindFileNameW(path),name.c_str())){ShowWindowAsync(h,SW_MINIMIZE);return;}
}
void configure(const std::wstring& rule){
 std::wistringstream in(rule);std::wstring sites,names,item;
 std::getline(in,sites);std::getline(in,names);
 domains.assign(sites.begin(),sites.end());
 blockedPaths.clear();blockedNames.clear();
 while(std::getline(in,item))blockedPaths.push_back(item);
 std::wistringstream list(names);
 while(std::getline(list,item,L','))blockedNames.push_back(item+L".exe");
 enforce();
 bool testing=!domains.empty()&&domains.front()=='?';
 if(testing)domains.erase(0,1);
 if(domains.empty()&&!testing){
  if(listener!=INVALID_SOCKET){closesocket(listener);listener=INVALID_SOCKET;}
 }else if(listener==INVALID_SOCKET){
  listener=socket(AF_INET,SOCK_STREAM,IPPROTO_TCP);
  sockaddr_in addr{};addr.sin_family=AF_INET;addr.sin_port=htons(48637);addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
  if(bind(listener,(sockaddr*)&addr,sizeof(addr))||listen(listener,12)){closesocket(listener);listener=INVALID_SOCKET;return;}
  WSAAsyncSelect(listener,mainWnd,focusEvent,FD_ACCEPT);
 }
}
void pickProgram(){
 wchar_t path[MAX_PATH]={};
 OPENFILENAMEW p{};p.lStructSize=sizeof(p);p.hwndOwner=mainWnd;
 p.lpstrFilter=L"Приложения (*.exe)\0*.exe\0\0";p.lpstrFile=path;p.nMaxFile=MAX_PATH;
 p.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR;
 if(GetOpenFileNameW(&p)&&!_wcsicmp(PathFindExtensionW(path),L".exe")&&_wcsicmp(PathFindFileNameW(path),L"Tempo.exe"))web->PostWebMessageAsString(path);
}
