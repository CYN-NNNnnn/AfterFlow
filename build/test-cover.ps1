# Run with PowerShell 7 on an interactive Windows desktop after building.
param([string]$Exe = (Join-Path $PSScriptRoot '../release/Afterglow.exe'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class AfterglowPicker {
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")]
    static extern IntPtr GetAncestor(IntPtr hwnd, uint kind);
    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr hwnd, out int id);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr SendMessage(IntPtr hwnd, uint msg, IntPtr w, string value);
    [DllImport("user32.dll")]
    static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);
    public static IntPtr FindOwned(int pid) {
        foreach (string title in new[] {"打开", "Open"}) {
            IntPtr hwnd = FindWindow("#32770", title);
            if (hwnd == IntPtr.Zero) continue;
            int owner;
            GetWindowThreadProcessId(GetAncestor(hwnd, 3), out owner);
            if (owner == pid) return hwnd;
        }
        return IntPtr.Zero;
    }
    public static void SetFile(IntPtr edit, string path) {
        if (SendMessage(edit, 0x000C, IntPtr.Zero, path) == IntPtr.Zero) // WM_SETTEXT
            throw new Exception("Could not enter file name");
    }
    public static void Click(IntPtr button) {
        if (!PostMessage(button, 0x00F5, IntPtr.Zero, IntPtr.Zero)) // BM_CLICK
            throw new Exception("Could not click picker button");
    }
}
'@
$exePath = (Resolve-Path -LiteralPath $Exe).Path
$base = Join-Path $PSScriptRoot '../.local'
$testDir = (New-Item -ItemType Directory -Path (Join-Path $base "cover-$([guid]::NewGuid())")).FullName
$sample = Join-Path $testDir '封面 示例.png'
Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../frontend/public/atrium.png') -Destination $sample
$invalid = Join-Path $testDir '损坏.png'
Set-Content -LiteralPath $invalid -Value 'not an image'

function Find-TestControl($Parent, $Name, $Kind, $ById = $false) {
    $property = [Windows.Automation.AutomationElement]::NameProperty
    if ($ById) { $property = [Windows.Automation.AutomationElement]::AutomationIdProperty }
    $cond = [Windows.Automation.PropertyCondition]::new($property, $Name)
    for ($i = 0; $i -lt 35; $i++) {
        if ($app.HasExited) { throw "Afterglow exited with code $($app.ExitCode) while waiting for $Name" }
        foreach ($c in $Parent.FindAll([Windows.Automation.TreeScope]::Descendants, $cond)) {
            if ($ById -and $c.Current.ClassName -eq $Kind) { return $c }
            if (!$ById -and (!$Kind -or $c.Current.ControlType.ProgrammaticName -eq "ControlType.$Kind")) { return $c }
        }
        Start-Sleep -Milliseconds 150
    }
    throw "Missing control: $Name"
}

function Invoke-TestButton($Name) {
    Write-Host "Click $Name"
    $button = Find-TestControl $win $Name 'Button'
    $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
    Start-Sleep -Milliseconds 300
}

function Select-TestCover($ButtonName, $File) {
    Invoke-TestButton $ButtonName
    for ($i = 0; $i -lt 60; $i++) {
        $hwnd = [AfterglowPicker]::FindOwned($app.Id)
        if ($hwnd -ne [IntPtr]::Zero) { break }
        Start-Sleep -Milliseconds 150
    }
    if ($hwnd -eq [IntPtr]::Zero) { throw 'Missing owned open dialog' }
    $dialog = [Windows.Automation.AutomationElement]::FromHandle($hwnd)
    # WebView2 can expose native controls as Pane. Match the Win32 class and ID.
    $buttonId = '2'
    if ($File) {
        $field = Find-TestControl $dialog '1148' 'Edit' $true
        [AfterglowPicker]::SetFile($field.Current.NativeWindowHandle, $File)
        $buttonId = '1'
    }
    $button = Find-TestControl $dialog $buttonId 'Button' $true
    [AfterglowPicker]::Click($button.Current.NativeWindowHandle)
    for ($i = 0; $i -lt 60 -and [AfterglowPicker]::FindOwned($app.Id) -ne [IntPtr]::Zero; $i++) { Start-Sleep -Milliseconds 120 }
    if ([AfterglowPicker]::FindOwned($app.Id) -ne [IntPtr]::Zero) { throw "File dialog still open: $buttonId" }
    Start-Sleep -Milliseconds 950
    if ($app.HasExited) { throw "Afterglow exited after file dialog: $($app.ExitCode)" }
    $app.Refresh()
    $script:win = [Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
    Write-Host "Returned from picker $buttonId"
}

foreach ($run in 1,2) {
    if (Get-Process -Name Afterglow -ErrorAction SilentlyContinue) { throw 'Close Afterglow before testing.' }
    $info = [Diagnostics.ProcessStartInfo]::new($exePath)
    $info.UseShellExecute = $false
    $info.Environment['LOCALAPPDATA'] = $testDir
    $info.Environment['APPDATA'] = Join-Path $testDir 'roaming'
    $info.Environment['WEBVIEW2_USER_DATA_FOLDER'] = Join-Path $testDir 'webview'
    $app = [Diagnostics.Process]::Start($info)
    try {
        Start-Sleep -Seconds 3
        for ($i = 0; $i -lt 60 -and $app.MainWindowHandle -eq [IntPtr]::Zero; $i++) {
            Start-Sleep -Milliseconds 200
            $app.Refresh()
        }
        $win = [Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
        if ($win.Current.ProcessId -ne $app.Id) { throw 'Unexpected owner' }
        if ($run -eq 1) {
            Invoke-TestButton '添加第一部作品'
            $name = Find-TestControl $win '作品名称' 'Edit'
            $name.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue('选图回归')
            Select-TestCover '添加封面' $sample
            Select-TestCover '更换封面' $null
            Select-TestCover '更换封面' $invalid
            $null = Find-TestControl $win '无法读取图片，请选择 20 MB 以内的 JPG、PNG 或 WebP。'
            Select-TestCover '更换封面' $sample
            Invoke-TestButton '保存'
            $null = Find-TestControl $win '选图回归'
            if (!(Test-Path -LiteralPath (Join-Path $testDir 'Afterglow/Data/library.sqlite'))) {
                throw 'Missing test database'
            }
        } else {
            $null = Find-TestControl $win '选图回归封面' 'Image'
            Invoke-TestButton '查看详情'
            Invoke-TestButton '编辑资料'
            Select-TestCover '更换封面' (Join-Path $PSScriptRoot '../frontend/public/shelves.png' | Resolve-Path).Path
            Invoke-TestButton '保存'
            $null = Find-TestControl $win '选图回归封面' 'Image'
        }
    } finally {
        if (!$app.HasExited) {
            $app.Refresh()
            [void]$app.CloseMainWindow()
            if (!$app.WaitForExit(6000)) { throw 'Test window did not close' }
        }
        if ($app.ExitCode -ne 0) { throw "Unexpected exit code $($app.ExitCode)" }
    }
}
Write-Host "Native cover test passed. Test data: $testDir"
