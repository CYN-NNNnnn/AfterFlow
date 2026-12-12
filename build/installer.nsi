Unicode True
!include "MUI2.nsh"
Name "余映 Afterglow"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Afterglow"
OutFile "..\release\Afterglow-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Afterglow"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "afterglow.ico"
!define MUI_UNICON "afterglow.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!define MUI_DIRECTORYPAGE_TEXT_TOP "请选择程序的安装位置。典藏数据单独保存，可在余映的「设置 → 数据与备份」中更改。"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Afterglow.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
Section
 ReadRegStr $0 HKCU "${KEY}" "DisplayIcon"
 StrCmp $0 "$INSTDIR\Afterglow.exe" install
 IfFileExists "$INSTDIR\Afterglow.exe" conflict
 IfFileExists "$INSTDIR\Uninstall.exe" conflict
 IfFileExists "$INSTDIR\NOTICES.txt" conflict
 Goto install
 conflict:
 MessageBox MB_OK|MB_ICONSTOP "目标目录包含同名文件，请重新选择其他安装目录。" /SD IDOK
 Abort
 install:
 SetOutPath "$INSTDIR"
 StrCpy $1 3
 writeUninstaller:
 ClearErrors
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 IfErrors retryUninstaller
 IfFileExists "$INSTDIR\Uninstall.exe" installFiles
 retryUninstaller:
 Sleep 500
 IntOp $1 $1 - 1
 StrCmp $1 0 0 writeUninstaller
 MessageBox MB_OK|MB_ICONSTOP "无法写入卸载程序。请检查目录权限并关闭正在运行的安装或卸载程序，然后重试。" /SD IDOK
 Abort
 installFiles:
 File "..\release\Afterglow.exe"
 File "..\docs\NOTICES.txt"
 IfFileExists "$INSTDIR\Uninstall.exe" register
 MessageBox MB_OK|MB_ICONSTOP "安装未完成，未找到卸载程序。请检查安装目录后重试。" /SD IDOK
 Abort
 register:
 CreateShortcut "$SMPROGRAMS\余映 Afterglow.lnk" "$INSTDIR\Afterglow.exe"
 CreateShortcut "$DESKTOP\余映 Afterglow.lnk" "$INSTDIR\Afterglow.exe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "余映 Afterglow"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Afterglow.exe"
 WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.5.0-dev.4"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
 StrCmp $0 "$INSTDIR" 0 files
 Delete "$SMPROGRAMS\余映 Afterglow.lnk"
 Delete "$DESKTOP\余映 Afterglow.lnk"
 DeleteRegKey HKCU "${KEY}"
 files:
 Delete "$INSTDIR\Afterglow.exe"
 Delete "$INSTDIR\NOTICES.txt"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
