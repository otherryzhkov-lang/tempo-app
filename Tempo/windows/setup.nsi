Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"
Name "Tempo"
OutFile "../Tempo-Setup-3.3.1-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Tempo"
RequestExecutionLevel user
VIProductVersion "3.3.1.0"
VIAddVersionKey /LANG=1049 "ProductName" "Tempo"
VIAddVersionKey /LANG=1049 "CompanyName" "otherryzhkov-lang"
VIAddVersionKey /LANG=1049 "LegalCopyright" "© 2026 otherryzhkov-lang"
VIAddVersionKey /LANG=1049 "FileDescription" "Установка Tempo"
VIAddVersionKey /LANG=1049 "FileVersion" "3.3.1"
VIAddVersionKey /LANG=1049 "ProductVersion" "3.3.1"
SetCompressor /SOLID lzma
!define MUI_ICON "../build/win/icon.ico"
!define MUI_UNICON "../build/win/icon.ico"
!include "skin.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MopsPomodoro"
Function .onInit
 IfFileExists "$LOCALAPPDATA\Programs\MopsPomodoro\WebView2Loader.dll" 0 done
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\MopsPomodoro"
 done:
FunctionEnd
!macro checkRunning
 FindWindow $0 "MopsPomodoroV3"
 ${If} $0 != 0
 MessageBox MB_OK "Закройте Tempo и повторите попытку."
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
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "3.3.1"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Tempo.exe"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegDWORD HKCU "${KEY}" "NoModify" 1
 WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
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
 Delete "$INSTDIR\app.js"
 Delete "$INSTDIR\landscape.js"
 Delete "$INSTDIR\style.css"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "${KEY}"
SectionEnd
