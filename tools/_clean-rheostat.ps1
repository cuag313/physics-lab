# 由原素材生成「去布纹 + 去滑片周围白底」的变阻器图：其余像素与原图完全一致
#   1) y < 76 全部清透明（顶部两块布纹装饰）
#   2) y < 92 且 x < 185 的暖色像素清透明（布纹残留阴影）
#   3) 滑片上方 y 155..182、x 0..46 的近白像素清透明（滑片自带的浅色垫底）
Add-Type -AssemblyName System.Drawing
$srcPath = 'E:\cuag313\physics-lab\public\assets\iconsnewname\4滑动变阻器.png'
$outPath = 'D:\PythonProject\physics-lab\public\assets\faraday\rheostat-clean.png'
$src = [System.Drawing.Bitmap]::FromFile($srcPath)
$dst = New-Object System.Drawing.Bitmap(256, 256, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
for ($y = 0; $y -lt 256; $y++) {
  for ($x = 0; $x -lt 256; $x++) {
    $c = $src.GetPixel($x, $y)
    $kill = $false
    if ($y -lt 76) { $kill = $true }
    elseif ($y -lt 92 -and $x -lt 185 -and ($c.R - $c.B) -ge 6 -and $c.R -gt 110) { $kill = $true }
    elseif ($y -ge 155 -and $y -lt 184 -and $x -lt 46 -and [Math]::Min($c.R, [Math]::Min($c.G, $c.B)) -gt 192) { $kill = $true }
    elseif ($y -ge 148 -and $y -lt 186 -and $x -lt 50 -and $c.A -lt 45) { $kill = $true }
    if ($kill) { $dst.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0)) }
    else { $dst.SetPixel($x, $y, $c) }
  }
}
$dst.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$dst.Dispose(); $src.Dispose()
"written $outPath"
