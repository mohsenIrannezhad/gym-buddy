# Renders public/icon.svg to the PNG sizes phones need, using headless Edge.
# Run after the body shapes change:  npm run icon:png
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$pub = Join-Path $root 'public'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
$tmp = Join-Path $env:TEMP "gb-icon-$PID"
New-Item -ItemType Directory -Force $tmp | Out-Null
$html = Join-Path $tmp 'icon.html'
$svg = Get-Content (Join-Path $pub 'icon.svg') -Raw
"<!doctype html><html><body style='margin:0;background:#14171c'><div style='width:512px;height:512px'>$svg</div></body></html>" |
  Set-Content $html -Encoding utf8
$big = Join-Path $tmp 'big.png'
& $edge --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$tmp\profile" --window-size=800,800 --screenshot="$big" "file:///$($html -replace '\\','/')" 2>$null | Out-Null
Start-Sleep 1

Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile($big)
foreach ($t in @(@{ n = 'icon-512.png'; s = 512 }, @{ n = 'icon-192.png'; s = 192 }, @{ n = 'apple-touch-icon.png'; s = 180 })) {
  $bmp = New-Object System.Drawing.Bitmap $t.s, $t.s
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $t.s, $t.s), 0, 0, 512, 512, [System.Drawing.GraphicsUnit]::Pixel)
  $bmp.Save((Join-Path $pub $t.n), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  "wrote $($t.n)"
}
$src.Dispose()
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
