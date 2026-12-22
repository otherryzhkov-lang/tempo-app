#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <shellapi.h>
#include <shlwapi.h>
#include <shlobj.h>
#include <string>
#include <WebView2.h>

HWND mainWnd,mini;
bool ticking=false,showMini=false;
ICoreWebView2Controller* controller=nullptr;
ICoreWebView2* web=nullptr;
std::wstring title=L"Tempo",clockText;
#include "focus.h"
#include "update.h"
#include "yandex.h"
void error(){
 if(MessageBoxW(mainWnd,L"Не удалось открыть таймер. Проверьте Microsoft Edge WebView2 Runtime. Открыть страницу загрузки Microsoft?",title.c_str(),MB_YESNO|MB_ICONERROR)==IDYES)
  ShellExecuteW(nullptr,L"open",L"https://developer.microsoft.com/microsoft-edge/webview2/",nullptr,nullptr,SW_SHOW);
 PostQuitMessage(1);
}
void layout(){
 if(!controller)return;
 RECT r;GetClientRect(mainWnd,&r);
 if(!IsIconic(mainWnd))controller->put_Bounds(r);
 if(IsIconic(mainWnd)&&showMini&&!clockText.empty()){
  MONITORINFO m{sizeof(m)};
  GetMonitorInfoW(MonitorFromWindow(mainWnd,MONITOR_DEFAULTTONEAREST),&m);
  SetWindowPos(mini,HWND_TOPMOST,(m.rcWork.left+m.rcWork.right-126)/2,m.rcWork.top+6,126,40,SWP_SHOWWINDOW|SWP_NOACTIVATE);
  InvalidateRect(mini,nullptr,TRUE);
 }else ShowWindow(mini,SW_HIDE);
}
template<class T> struct Handler: T {
 IID id;
 Handler(const wchar_t* guid){IIDFromString(guid,&id);}
 HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid,void** pp) override{
  if(!pp)return E_POINTER;
  *pp=nullptr;
  if(riid!=IID_IUnknown && riid!=id)return E_NOINTERFACE;
  *pp=static_cast<T*>(this);AddRef();return S_OK;
 }
 ULONG STDMETHODCALLTYPE AddRef() override{return 2;}
 ULONG STDMETHODCALLTYPE Release() override{return 1;}
};
struct MessageHandler:Handler<ICoreWebView2WebMessageReceivedEventHandler>{
 using Handler::Handler;
 HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* args) override{
  LPWSTR p=nullptr;
  if(SUCCEEDED(args->TryGetWebMessageAsString(&p))){
   std::wstring value=p;CoTaskMemFree(p);
   if(value.rfind(L"yandex:",0)==0){
    LPWSTR src=nullptr;
    if(SUCCEEDED(args->get_Source(&src))&&src){
     wchar_t file[MAX_PATH];DWORD size=MAX_PATH;
     if(!ya::page.empty()&&SUCCEEDED(PathCreateFromUrlW(src,file,&size,0))&&
        _wcsicmp(file,ya::page.c_str())==0)ya::start(value.substr(7));
     CoTaskMemFree(src);
    }
    return S_OK;
   }
   if(value==L"extension"||value==L"copyPath"){
    wchar_t folder[MAX_PATH];GetModuleFileNameW(nullptr,folder,MAX_PATH);PathRemoveFileSpecW(folder);PathAppendW(folder,L"Tempo-Focus");
    if(value==L"copyPath"&&OpenClipboard(mainWnd)){
     SIZE_T bytes=(wcslen(folder)+1)*sizeof(wchar_t);
     HGLOBAL mem=GlobalAlloc(GMEM_MOVEABLE,bytes);
     void* data=mem?GlobalLock(mem):nullptr;
     if(data){memcpy(data,folder,bytes);GlobalUnlock(mem);EmptyClipboard();
      if(SetClipboardData(CF_UNICODETEXT,mem)){mem=nullptr;web->ExecuteScript(L"pathCopied()",nullptr);}
     }
     if(mem)GlobalFree(mem);
     CloseClipboard();return S_OK;
    }
    ShellExecuteW(nullptr,L"open",L"explorer.exe",(std::wstring(L"/select,\"")+folder+L"\"").c_str(),nullptr,SW_SHOW);return S_OK;
   }
   if(value==L"authorProfile"){
    ShellExecuteW(nullptr,L"open",L"https://github.com/otherryzhkov-lang",nullptr,nullptr,SW_SHOW);return S_OK;
   }
   if(value==L"pick"){PostMessageW(mainWnd,WM_APP+13,0,0);return S_OK;}
   if(value==L"review"){ShowWindow(mainWnd,SW_RESTORE);SetForegroundWindow(mainWnd);FlashWindow(mainWnd,TRUE);return S_OK;}
   if(value.rfind(L"block:",0)==0){configure(value.substr(6));return S_OK;}
   if(value.rfind(L"update:",0)==0){
    LPWSTR source=nullptr;
    if(SUCCEEDED(args->get_Source(&source))&&source){
     if(wcsncmp(source,L"file:///",8)==0)updates::command(value.substr(7));
     CoTaskMemFree(source);
    }
    return S_OK;
   }
   clockText=value;
   showMini=clockText.size()==6 && clockText.back()==L'+';
   if(clockText.size()==6)clockText.resize(5);
   else clockText.clear();
   if(!clockText.empty()&&!ticking)ticking=SetTimer(mainWnd,1,1000,nullptr)!=0;
   if(clockText.empty()&&ticking){KillTimer(mainWnd,1);ticking=false;}
   SetWindowTextW(mainWnd,clockText.empty()?title.c_str():(clockText+L" · "+title).c_str());
   layout();
  }
  return S_OK;
 }
} messages(L"{57213f19-00e6-49fa-8e07-898ea01ecbd2}");
struct Created:Handler<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>{
 using Handler::Handler;
 HRESULT STDMETHODCALLTYPE Invoke(HRESULT hr,ICoreWebView2Controller* c) override{
  if(FAILED(hr)||!c){error();return S_OK;}
  controller=c;c->AddRef();
  if(FAILED(c->get_CoreWebView2(&web))){error();return S_OK;}
  EventRegistrationToken token{};
  web->add_WebMessageReceived(&messages,&token);
  wchar_t file[MAX_PATH],url[2048];DWORD size=2048;
  GetModuleFileNameW(nullptr,file,MAX_PATH);PathRemoveFileSpecW(file);
  PathAppendW(file,L"index.html");
  if(FAILED(UrlCreateFromPathW(file,url,&size,0))||FAILED(web->Navigate(url)))error();
  else ya::page=file;
  layout();return S_OK;
 }
} created(L"{6c4819f3-c9b7-4260-8127-c9f5bde7f68c}");
struct Environment:Handler<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>{
 using Handler::Handler;
 HRESULT STDMETHODCALLTYPE Invoke(HRESULT hr,ICoreWebView2Environment* env) override{
  if(FAILED(hr)||!env||FAILED(env->CreateCoreWebView2Controller(mainWnd,&created)))error();
  return S_OK;
 }
} environment(L"{4e8a3389-c9d8-4bd2-b6b5-124fee6cc14d}");
LRESULT CALLBACK proc(HWND h,UINT msg,WPARAM wp,LPARAM lp){
 if(h==mini){
  if(msg==WM_LBUTTONUP){ShowWindow(mainWnd,SW_RESTORE);SetForegroundWindow(mainWnd);return 0;}
  if(msg==WM_PAINT){
   PAINTSTRUCT ps;HDC dc=BeginPaint(h,&ps);
   RECT r;GetClientRect(h,&r);
   FillRect(dc,&r,(HBRUSH)GetStockObject(BLACK_BRUSH));
   SetTextColor(dc,RGB(142,241,211));SetBkMode(dc,TRANSPARENT);
   HFONT f=CreateFontW(-22,0,0,0,600,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Segoe UI");
   auto old=SelectObject(dc,f);
   DrawTextW(dc,clockText.c_str(),-1,&r,DT_SINGLELINE|DT_CENTER|DT_VCENTER);
   SelectObject(dc,old);DeleteObject(f);EndPaint(h,&ps);return 0;
  }
 }else switch(msg){
 case WM_GETMINMAXINFO:{
   const LONG dpi=GetDpiForWindow(h);
   ((MINMAXINFO*)lp)->ptMinTrackSize={MulDiv(585,dpi,96),MulDiv(560,dpi,96)};return 0;}
 case focusEvent:serveFocus(wp,lp);return 0;
 case WM_APP+13:pickProgram();return 0;
 case WM_TIMER:
   enforce();
   if(wp==1&&web&&ticking)web->ExecuteScript(L"tick()",nullptr);
   return 0;
 case WM_SIZE:layout();return 0;
 case WM_MOVE:if(controller)controller->NotifyParentWindowPositionChanged();break;
 case WM_SETFOCUS:if(controller)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);break;
 case ya::done:ya::deliver((ya::Reply*)lp);return 0;
 case updates::done:updates::received((updates::Bytes*)lp);return 0;
 case WM_CLOSE:
   if(updates::queued&&!updates::install(false)){
    updates::queued=false;updates::status(L"installError");return 0;
   }
   break;
 case WM_DESTROY:PostQuitMessage(0);return 0;
 }
 return DefWindowProcW(h,msg,wp,lp);
}
int WINAPI wWinMain(HINSTANCE inst,HINSTANCE,LPWSTR,int){
 if(auto existing=FindWindowW(L"MopsPomodoroV3",nullptr)){
  ShowWindow(existing,SW_RESTORE);SetForegroundWindow(existing);return 0;
 }
 WSADATA ws;WSAStartup(MAKEWORD(2,2),&ws);
 CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
 SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
 WNDCLASSW cls{};cls.hInstance=inst;cls.lpfnWndProc=proc;cls.hCursor=LoadCursor(nullptr,IDC_ARROW);
 cls.hIcon=LoadIconW(inst,MAKEINTRESOURCE(1));cls.lpszClassName=L"MopsPomodoroV3";RegisterClassW(&cls);
 const int dpi=GetDpiForSystem();
 RECT work;SystemParametersInfoW(SPI_GETWORKAREA,0,&work,0);
 mainWnd=CreateWindowW(cls.lpszClassName,title.c_str(),WS_OVERLAPPEDWINDOW,CW_USEDEFAULT,CW_USEDEFAULT,
  std::min<LONG>(MulDiv(980,dpi,96),work.right-work.left),std::min<LONG>(MulDiv(760,dpi,96),work.bottom-work.top),nullptr,nullptr,inst,nullptr);
 cls.lpszClassName=L"MopsMiniV3";RegisterClassW(&cls);
 mini=CreateWindowExW(WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE,cls.lpszClassName,L"",WS_POPUP,0,0,126,40,nullptr,nullptr,inst,nullptr);
 SetWindowRgn(mini,CreateRoundRectRgn(0,0,127,41,26,26),TRUE);
 ShowWindow(mainWnd,SW_SHOW);
 wchar_t path[MAX_PATH];SHGetFolderPathW(nullptr,CSIDL_LOCAL_APPDATA,nullptr,0,path);
 PathAppendW(path,L"PomodoroData");
 auto loader=LoadLibraryExW(L"WebView2Loader.dll",nullptr,LOAD_LIBRARY_SEARCH_APPLICATION_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32);
 auto create=(decltype(&CreateCoreWebView2EnvironmentWithOptions))GetProcAddress(loader,"CreateCoreWebView2EnvironmentWithOptions");
 if(!create||FAILED(create(nullptr,path,nullptr,&environment)))error();
 MSG msg;
 while(GetMessageW(&msg,nullptr,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
 if(controller){controller->Close();controller->Release();}
 if(web)web->Release();
 WSACleanup();CoUninitialize();return (int)msg.wParam;
}
