!addplugindir /x86-unicode "../build/win"
Caption "Установка Tempo"
BrandingText "© 2026 otherryzhkov-lang"
ManifestDPIAware true
!define MUI_BGCOLOR "F8FBF8"
!define MUI_TEXTCOLOR "103F3D"
!define MUI_WELCOMEFINISHPAGE_BITMAP "../build/win/panel.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "../build/win/header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "../build/win/header.bmp"
!define MUI_INSTFILESPAGE_COLORS "103F3D F8FBF8"
!define MUI_CUSTOMFUNCTION_GUIINIT StyleControls

!define MUI_WELCOMEPAGE_TITLE "Установка Tempo"
!define MUI_WELCOMEPAGE_TEXT ""
!define MUI_PAGE_CUSTOMFUNCTION_SHOW Welcome
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_HEADER_TEXT "Устанавливаем Tempo"
!define MUI_PAGE_HEADER_SUBTEXT "Копируем файлы и создаём ярлыки."
!define MUI_PAGE_CUSTOMFUNCTION_SHOW Progress
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT_LARGE
!define MUI_FINISHPAGE_TITLE "Tempo установлен"
!define MUI_FINISHPAGE_TEXT "Откройте Tempo с рабочего стола или из меню «Пуск». Длительность сессии можно изменить в настройках."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Tempo.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Открыть Tempo после установки"
!define MUI_FINISHPAGE_BUTTON "Открыть"
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!define MUI_PAGE_CUSTOMFUNCTION_SHOW Finish
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"

Var TitleFont
Var BodyFont
Var NoteFont
Function StyleControls
 CreateFont $TitleFont "Segoe UI" 15 700
 CreateFont $BodyFont "Segoe UI" 10 400
 CreateFont $NoteFont "Segoe UI" 9 400
 TempoUI::Style /NOUNLOAD
FunctionEnd
Function .onGUIEnd
 TempoUI::Detach /NOUNLOAD
FunctionEnd
Function Welcome
 SendMessage $mui.Button.Next ${WM_SETTEXT} 0 "STR:Установить"
 SendMessage $mui.WelcomePage.Title ${WM_SETFONT} $TitleFont 1
 ShowWindow $mui.WelcomePage.Text ${SW_HIDE}
 ${NSD_CreateLabel} 120u 45u 191u 64u "Чередуйте фокус и отдых. Выберите задачу, включите звуки природы и запустите таймер."
 Pop $0
 SetCtlColors $0 "103F3D" "F8FBF8"
 SendMessage $0 ${WM_SETFONT} $BodyFont 1
 ${NSD_CreateLabel} 120u 113u 191u 14u "Для запуска"
 Pop $0
 SetCtlColors $0 "10685C" "F8FBF8"
 SendMessage $0 ${WM_SETFONT} $BodyFont 1
 ${NSD_CreateLabel} 120u 129u 191u 55u "Нужен Microsoft Edge WebView2 Runtime. Если его нет, Tempo предложит открыть страницу загрузки Microsoft."
 Pop $0
 SetCtlColors $0 "44645E" "F8FBF8"
 SendMessage $0 ${WM_SETFONT} $NoteFont 1
FunctionEnd
Function Progress
 ${IfNot} ${IsHighContrastModeActive}
  System::Call 'uxtheme::SetWindowTheme(p$mui.InstFilesPage.ProgressBar, w " ", w " ")'
  SendMessage $mui.InstFilesPage.ProgressBar 0x409 0 0x5C6810
  SendMessage $mui.InstFilesPage.ProgressBar 0x2001 0 0xDBEEE5
 ${EndIf}
FunctionEnd
Function Finish
 SendMessage $mui.FinishPage.Title ${WM_SETFONT} $TitleFont 1
 SendMessage $mui.FinishPage.Text ${WM_SETFONT} $BodyFont 1
 SendMessage $mui.FinishPage.Run ${WM_SETFONT} $NoteFont 1
 ${NSD_OnClick} $mui.FinishPage.Run UpdateLaunch
FunctionEnd
Function UpdateLaunch
 Pop $0
 ${NSD_GetState} $mui.FinishPage.Run $1
 ${If} $1 == ${BST_CHECKED}
  SendMessage $mui.Button.Next ${WM_SETTEXT} 0 "STR:Открыть"
 ${Else}
  SendMessage $mui.Button.Next ${WM_SETTEXT} 0 "STR:Готово"
 ${EndIf}
FunctionEnd
