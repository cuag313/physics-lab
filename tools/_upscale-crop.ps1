Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile("C:\Users\think\AppData\Local\Doubao\User Data\ClipboardTemp\cc0347a7-0341-4adb-99c6-3b8974ddcc76.png")
$w = $src.Width*3; $h = $src.Height*3
$dst = New-Object System.Drawing.Bitmap $w,$h
$g = [System.Drawing.Graphics]::FromImage($dst)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.DrawImage($src, 0, 0, $w, $h)
$dst.Save("D:\PythonProject\physics-lab\shot-user-crop-3x.png", [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $dst.Dispose(); $src.Dispose()
"ok"
