Unicode True
!include "MUI2.nsh"
Name "余映 Afterglow"
OutFile "..\release\Afterglow-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Afterglow"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "afterglow.ico"
!define MUI_UNICON "afterglow.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Afterglow.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Afterglow"
Section
 SetOutPath "$INSTDIR"
 File "..\release\Afterglow.exe"
 File "..\docs\NOTICES.txt"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\余映 Afterglow.lnk" "$INSTDIR\Afterglow.exe"
 CreateShortcut "$DESKTOP\余映 Afterglow.lnk" "$INSTDIR\Afterglow.exe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "余映 Afterglow"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Afterglow.exe"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.0.0-dev.1"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 Delete "$SMPROGRAMS\余映 Afterglow.lnk"
 Delete "$DESKTOP\余映 Afterglow.lnk"
 Delete "$INSTDIR\Afterglow.exe"
 Delete "$INSTDIR\NOTICES.txt"
 Delete "$INSTDIR\Uninstall.exe"
 DeleteRegKey HKCU "${KEY}"
 RMDir "$INSTDIR"
SectionEnd
