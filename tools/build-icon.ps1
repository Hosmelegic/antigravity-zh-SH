# 生成带 CN 角标的 Antigravity 图标
# 输出: antigravity-zh.ico + preview-256.png
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$exe = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
$outIco = Join-Path $PSScriptRoot '..\antigravity-zh.ico'
$outPreview = Join-Path $PSScriptRoot '..\preview-256.png'

if (-not (Test-Path $exe)) { throw "找不到 $exe" }

if (-not ('AgIconEx' -as [type])) {
  Add-Type @"
using System;
using System.Runtime.InteropServices;
public class AgIconEx {
  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern int PrivateExtractIcons(string lpszFile, int nIconIndex, int cxIcon, int cyIcon, IntPtr[] phicon, int[] piconid, int nIcons, int flags);
  [DllImport("user32.dll")]
  public static extern bool DestroyIcon(IntPtr hIcon);
}
"@
}

$hicon = New-Object IntPtr[] 1
$ids = New-Object int[] 1
$n = [AgIconEx]::PrivateExtractIcons($exe, 0, 256, 256, $hicon, $ids, 1, 0)
if ($n -lt 1 -or $hicon[0] -eq [IntPtr]::Zero) { throw '提取图标失败' }

$icon = [System.Drawing.Icon]::FromHandle($hicon[0])
$base = $icon.ToBitmap()
[AgIconEx]::DestroyIcon($hicon[0]) | Out-Null

if ($base.Width -lt 256 -or $base.Height -lt 256) {
  $tmp = New-Object System.Drawing.Bitmap 256, 256
  $g0 = [System.Drawing.Graphics]::FromImage($tmp)
  $g0.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g0.DrawImage($base, 0, 0, 256, 256)
  $g0.Dispose()
  $base = $tmp
}

# ---- 合成 256x256 母版：原图标 + 右下角 CN 角标 ----
$master = New-Object System.Drawing.Bitmap 256, 256
$g = [System.Drawing.Graphics]::FromImage($master)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)
$g.DrawImage($base, 0, 0, 256, 256)

# 白色描边 + 蓝色圆底
$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
$blue = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 47, 113, 227))
$g.FillEllipse($white, 164, 164, 88, 88)
$g.FillEllipse($blue, 170, 170, 76, 76)

$font = New-Object System.Drawing.Font('Segoe UI', 26, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$fmt = New-Object System.Drawing.StringFormat
$fmt.Alignment = [System.Drawing.StringAlignment]::Center
$fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
$rect = New-Object System.Drawing.RectangleF 170, 168, 76, 76
$g.DrawString('CN', $font, [System.Drawing.Brushes]::White, $rect, $fmt)
$g.Dispose()

$master.Save($outPreview, [System.Drawing.Imaging.ImageFormat]::Png)

# ---- 生成多尺寸 ICO（PNG 压缩条目）----
$sizes = @(16, 24, 32, 48, 64, 128, 256)
$pngs = @()
foreach ($s in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s
  $gg = [System.Drawing.Graphics]::FromImage($bmp)
  $gg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $gg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $gg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $gg.DrawImage($master, (New-Object System.Drawing.Rectangle 0, 0, $s, $s))
  $gg.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngs += , $ms.ToArray()
  $ms.Dispose()
  $bmp.Dispose()
}

$out = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($out)
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]
  $dim = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([Byte]$dim)
  $bw.Write([Byte]$dim)
  $bw.Write([Byte]0)
  $bw.Write([Byte]0)
  $bw.Write([UInt16]1)
  $bw.Write([UInt16]32)
  $bw.Write([UInt32]$pngs[$i].Length)
  $bw.Write([UInt32]$offset)
  $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Flush()
[System.IO.File]::WriteAllBytes($outIco, $out.ToArray())
$bw.Dispose(); $out.Dispose()

Write-Output ("ICO 已生成: {0}  ({1:N0} 字节, {2} 个尺寸)" -f $outIco, (Get-Item $outIco).Length, $sizes.Count)
Write-Output ("预览图: {0}" -f $outPreview)
