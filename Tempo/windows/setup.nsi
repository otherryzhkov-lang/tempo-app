Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
Var RestartTempo
Name "Tempo"
OutFile "../Tempo-Setup-3.4.0-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Tempo"
RequestExecutionLevel user
VIProductVersion "3.4.0.0"
VIAddVersionKey /LANG=1049 "ProductName" "Tempo"
VIAddVersionKey /LANG=1049 "CompanyName" "otherryzhkov-lang"
VIAddVersionKey /LANG=1049 "LegalCopyright" "© 2026 otherryzhkov-lang"
VIAddVersionKey /LANG=1049 "FileDescription" "Установка Tempo"
VIAddVersionKey /LANG=1049 "FileVersion" "3.4.0"
VIAddVersionKey /LANG=1049 "ProductVersion" "3.4.0"
SetCompressor /SOLID lzma
!define MUI_ICON "../build/win/icon.ico"
!define MUI_UNICON "../build/win/icon.ico"
!include "skin.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MopsPomodoro"
Function .onInit
 ${If} ${Silent}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/TEMPORESTART" $1
  ${IfNot} ${Errors}
   StrCpy $RestartTempo "yes"
  ${EndIf}
  ClearErrors
  StrCpy $2 100
  waitTempo:
   FindWindow $0 "MopsPomodoroV3"
   ${If} $0 != 0
    Sleep 100
    IntOp $2 $2 - 1
    IntCmp $2 0 timeout timeout waitTempo
    timeout:
    SetErrorLevel 1
    Abort
   ${EndIf}
  Sleep 500
 ${EndIf}
 IfFileExists "$LOCALAPPDATA\Programs\MopsPomodoro\WebView2Loader.dll" 0 done
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\MopsPomodoro"
 done:
FunctionEnd
!macro checkRunning
 FindWindow $0 "MopsPomodoroV3"
 ${If} $0 != 0
 MessageBox MB_OK "Закройте Tempo и повторите попытку." /SD IDOK
 Abort
 ${EndIf}
!macroend
Section
 !insertmacro checkRunning
 SetOutPath "$INSTDIR"
 File /oname=LICENSE.txt "../LICENSE"
 File "../build/win/Tempo.exe"
 File "../build/sdk/build/native/x64/WebView2Loader.dll"
 File /oname=WebView2-LICENSE.txt "../build/sdk/LICENSE.txt"
 File "../build/win/index.html"
 File "../tempo.png"
 SetOutPath "$INSTDIR\cloud"
 File "../cloud/*.js"
 Delete "$INSTDIR\cloud\supabase.js"
 Delete "$INSTDIR\cloud\SUPABASE-LICENSE.txt"
 SetOutPath "$INSTDIR\Tempo-Focus"
 File "../Tempo-Focus/*"
 SetOutPath "$INSTDIR"
 File "../build/win/app.js"
 File "../landscape.js"
 File "../build/win/style.css"
 IfFileExists "$INSTDIR\Pomodoro.exe" 0 migrated
 Delete "$INSTDIR\Pomodoro.exe"
 Delete "$SMPROGRAMS\Помодоро.lnk"
 Delete "$DESKTOP\Помодоро.lnk"
 migrated:
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\Tempo.lnk" "$INSTDIR\Tempo.exe"
 CreateShortcut "$DESKTOP\Tempo.lnk" "$INSTDIR\Tempo.exe"
 WriteRegStr HKCU "${KEY}" "URLInfoAbout" "https://github.com/otherryzhkov-lang"
 WriteRegStr HKCU "${KEY}" "Publisher" "otherryzhkov-lang"
 WriteRegStr HKCU "${KEY}" "DisplayName" "Tempo"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "3.4.0"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Tempo.exe"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegDWORD HKCU "${KEY}" "NoModify" 1
 WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
 ${If} $RestartTempo == "yes"
  Exec '"$INSTDIR\Tempo.exe"'
 ${EndIf}
SectionEnd
Section "Uninstall"
 !insertmacro checkRunning
 Delete "$SMPROGRAMS\Tempo.lnk"
 Delete "$DESKTOP\Tempo.lnk"
 Delete "$INSTDIR\Tempo.exe"
 Delete "$INSTDIR\LICENSE.txt"
 Delete "$INSTDIR\Tempo-Focus\LICENSE.txt"
 Delete "$INSTDIR\WebView2Loader.dll"
 Delete "$INSTDIR\WebView2-LICENSE.txt"
 Delete "$INSTDIR\index.html"
 Delete "$INSTDIR\tempo.png"
 Delete "$INSTDIR\Tempo-Focus\manifest.json"
 Delete "$INSTDIR\Tempo-Focus\site.js"
 Delete "$INSTDIR\Tempo-Focus\worker.js"
 Delete "$INSTDIR\Tempo-Focus\tempo.png"
 Delete "$INSTDIR\Tempo-Focus\popup.html"
 Delete "$INSTDIR\Tempo-Focus\popup.js"
 RMDir "$INSTDIR\Tempo-Focus"
 Delete "$INSTDIR\cloud\config.js"
 Delete "$INSTDIR\cloud\yandex.js"
 Delete "$INSTDIR\cloud\account.js"
 Delete "$INSTDIR\cloud\progress.js"
 Delete "$INSTDIR\cloud\SUPABASE-LICENSE.txt"
 RMDir "$INSTDIR\cloud"
 Delete "$INSTDIR\app.js"
 Delete "$INSTDIR\landscape.js"
 Delete "$INSTDIR\style.css"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "${KEY}"
SectionEnd
