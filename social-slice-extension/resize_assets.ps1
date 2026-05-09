Add-Type -AssemblyName System.Drawing

$srcIcon = "C:\Users\roedy\.gemini\antigravity\brain\a414d4b4-bf56-4867-a1f7-b26b2fc5f3c3\social_slice_icon_1778173212924.png"
$srcKecil = "C:\Users\roedy\.gemini\antigravity\brain\a414d4b4-bf56-4867-a1f7-b26b2fc5f3c3\promo_kecil_1778173824206.png"
$srcMarquee = "C:\Users\roedy\.gemini\antigravity\brain\a414d4b4-bf56-4867-a1f7-b26b2fc5f3c3\promo_marquee_1778173839387.png"
$srcScreenshot = "C:\Users\roedy\.gemini\antigravity\brain\a414d4b4-bf56-4867-a1f7-b26b2fc5f3c3\store_screenshot_1778173856218.png"

$outDir = "c:\Users\roedy\OneDrive\Desktop\schrome\social-slice-extension\chrome-store-assets"
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Force -Path $outDir | Out-Null }

function Resize-Image {
    param([string]$in, [string]$out, [int]$w, [int]$h)
    $img = [System.Drawing.Image]::FromFile($in)
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $img.Dispose()
}

Resize-Image $srcIcon "$outDir\icon_128x128.png" 128 128
Resize-Image $srcKecil "$outDir\promo_kecil_440x280.png" 440 280
Resize-Image $srcMarquee "$outDir\promo_marquee_1400x560.png" 1400 560
Resize-Image $srcScreenshot "$outDir\screenshot_1280x800.png" 1280 800

Write-Host "Done"
