#define UNICODE
#define _UNICODE
#include <windows.h>
#include <commctrl.h>

// Retain the native button's input, focus and accessibility behavior.
static LRESULT CALLBACK paintButton(HWND h,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR id,DWORD_PTR primary){
    if(msg==WM_NCDESTROY) RemoveWindowSubclass(h,paintButton,id);
    if(msg==WM_PAINT && IsWindowEnabled(h)){
        PAINTSTRUCT ps;
        HDC dc=BeginPaint(h,&ps);
        RECT r;GetClientRect(h,&r);
        POINT pos;GetCursorPos(&pos);ScreenToClient(h,&pos);
        BOOL hover=PtInRect(&r,pos);
        BOOL down=SendMessageW(h,BM_GETSTATE,0,0)&BST_PUSHED;
        COLORREF bg=primary?(down?0x403909:hover?0x514f0b:0x5C6810):(hover?0xDFEDE6:0xF8FBF8);
        FillRect(dc,&r,GetSysColorBrush(COLOR_3DFACE));
        HBRUSH brush=CreateSolidBrush(bg);
        HPEN pen=CreatePen(PS_SOLID,1,primary?bg:0xCFD8C6);
        HGDIOBJ oldBrush=SelectObject(dc,brush),oldPen=SelectObject(dc,pen);
        int radius=r.bottom*2/3;
        RoundRect(dc,0,0,r.right,r.bottom,radius,radius);
        SelectObject(dc,oldBrush);SelectObject(dc,oldPen);
        DeleteObject(brush);DeleteObject(pen);
        WCHAR title[120];GetWindowTextW(h,title,120);
        HFONT font=(HFONT)SendMessageW(h,WM_GETFONT,0,0);
        HGDIOBJ oldFont=SelectObject(dc,font);
        SetBkMode(dc,TRANSPARENT);SetTextColor(dc,primary?RGB(255,255,255):RGB(22,70,64));
        DrawTextW(dc,title,-1,&r,DT_CENTER|DT_VCENTER|DT_SINGLELINE);
        SelectObject(dc,oldFont);
        if(GetFocus()==h && !(SendMessageW(h,WM_QUERYUISTATE,0,0)&UISF_HIDEFOCUS)){
            InflateRect(&r,-5,-3);DrawFocusRect(dc,&r);
        }
        EndPaint(h,&ps);return 0;
    }
    if(msg==WM_MOUSEMOVE){
        TRACKMOUSEEVENT track={sizeof(track),TME_LEAVE,h,0};TrackMouseEvent(&track);
    }
    LRESULT res=DefSubclassProc(h,msg,wp,lp);
    if(msg==WM_MOUSEMOVE||msg==WM_MOUSELEAVE||msg==WM_SETTEXT||msg==WM_SETFOCUS||
       msg==WM_KILLFOCUS||msg==BM_SETSTATE||msg==WM_ENABLE)InvalidateRect(h,NULL,FALSE);
    return res;
}
__declspec(dllexport) void __cdecl Style(HWND parent,int size,WCHAR* vars,void* stack,void* extra){
    HIGHCONTRASTW hc={sizeof(hc),0,NULL};
    if(SystemParametersInfoW(SPI_GETHIGHCONTRAST,sizeof(hc),&hc,0)&&(hc.dwFlags&HCF_HIGHCONTRASTON))return;
    for(int id=IDOK;id<=IDCANCEL;id++){
        HWND button=GetDlgItem(parent,id);
        if(!button)continue;
        SetWindowSubclass(button,paintButton,1,id==IDOK);
        InvalidateRect(button,NULL,TRUE);
    }
}
__declspec(dllexport) void __cdecl Detach(HWND parent,int size,WCHAR* vars,void* stack,void* extra){
    for(int id=IDOK;id<=IDCANCEL;id++)RemoveWindowSubclass(GetDlgItem(parent,id),paintButton,1);
}
