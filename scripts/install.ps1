# Antigravity 中文版 - 安装脚本
# 作用：检查环境 -> 找到 Antigravity -> 在桌面创建「Antigravity-中文版」快捷方式

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Write-Step($msg) { Write-Host "[*] $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "[OK] $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[!] $msg" -ForegroundColor Yellow }
function Write-Err($msg)  { Write-Host "[x] $msg" -ForegroundColor Red }

Write-Host ""
Write-Host "==========================================" -ForegroundColor White
Write-Host " Antigravity 中文版 安装" -ForegroundColor White
Write-Host "==========================================" -ForegroundColor White
Write-Host ""

# 1) Node.js
Write-Step '检查 Node.js ...'
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Err '未找到 node。请先安装 Node.js 18 或更高版本：https://nodejs.org/'
  exit 1
}
$ver = (& node -v) -replace '^v', ''
Write-Ok "Node.js $ver"

# 2) Antigravity
Write-Step '查找 Antigravity ...'
$candidates = @(
  (Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'),
  (Join-Path $env:ProgramFiles 'Antigravity\Antigravity.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Antigravity\Antigravity.exe')
)
$app = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $app) {
  Write-Err '未找到 Antigravity.exe。请先安装 Antigravity：https://antigravity.google/'
  Write-Host '    如果你装在其他位置，可以先手动运行 start-zh.bat 测试。'
  exit 1
}
Write-Ok "已找到: $app"

# 3) 图标：复制到固定目录，避免移动仓库或路径变化导致图标失效
$iconSrc = Join-Path $root 'assets\icon.ico'
$icon = $app
if (Test-Path $iconSrc) {
  Write-Step '部署图标 ...'
  $iconDir = Join-Path $env:LOCALAPPDATA 'Antigravity-zh'
  New-Item -ItemType Directory -Path $iconDir -Force | Out-Null
  $icon = Join-Path $iconDir 'antigravity-zh.ico'
  Copy-Item $iconSrc $icon -Force
  Write-Ok "已部署: $icon"
} else {
  Write-Warn '缺少 assets\icon.ico，快捷方式将使用应用默认图标。'
}

# 4) 创建桌面快捷方式
Write-Step '创建桌面快捷方式 ...'
$vbs = Join-Path $root 'start-zh.vbs'
if (-not (Test-Path $vbs)) {
  Write-Err "缺少 $vbs，项目文件不完整。"
  exit 1
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop 'Antigravity-中文版.lnk'

$shell = New-Object -ComObject WScript.Shell
$sc = $shell.CreateShortcut($lnkPath)
$sc.TargetPath = Join-Path $env:SystemRoot 'System32\wscript.exe'
$sc.Arguments = '"' + $vbs + '"'
$sc.WorkingDirectory = $root
$sc.IconLocation = "$icon,0"
$sc.Description = '以中文界面启动 Antigravity'
$sc.WindowStyle = 7
$sc.Save()
Write-Ok "已创建: $lnkPath"

# 5) 刷新图标缓存（失败不影响使用）
try {
  $ie4uinit = Join-Path $env:SystemRoot 'System32\ie4uinit.exe'
  Start-Process $ie4uinit -ArgumentList '-show' -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
  Start-Process $ie4uinit -ArgumentList '-ClearIconCache' -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
} catch { }

Write-Host ""
Write-Host "------------------------------------------" -ForegroundColor White
Write-Ok '安装完成'
Write-Host ''
Write-Host '使用方法：双击桌面的「Antigravity-中文版」' -ForegroundColor White
Write-Host '  · 它会自动关闭正在运行的 Antigravity，再以调试模式重启并注入中文'
Write-Host '  · 想用回英文：直接双击原来的 Antigravity 图标即可'
Write-Host '  · 出问题：运行 diagnose.bat 看日志，或 stop-zh.bat 停止汉化'
Write-Host ''
Write-Host '注意：不要移动本项目文件夹，否则快捷方式和图标会失效。' -ForegroundColor Yellow
Write-Host ''
