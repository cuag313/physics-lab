Add-Type -AssemblyName System.Drawing
$p = "D:\PythonProject\physics-lab\public\assets\iconsnewname\线圈_6.png"
$b = [System.Drawing.Bitmap]::FromFile($p)
"size {0}x{1}" -f $b.Width, $b.Height
# 顶部 0..60 行内找“暗像素”（孔洞），统计质心与包围盒
$minX=999;$maxX=-1;$minY=999;$maxY=-1;$sx=0;$sy=0;$n=0
for ($y=0; $y -lt 60; $y++) {
  for ($x=0; $x -lt $b.Width; $x++) {
    $c = $b.GetPixel($x,$y)
    $a = $c.A
    if ($a -lt 40) { continue }
    if (($c.R + $c.G + $c.B) -lt 300) { $sx+=$x; $sy+=$y; $n++; if($x -lt $minX){$minX=$x}; if($x -gt $maxX){$maxX=$x}; if($y -lt $minY){$minY=$y}; if($y -gt $maxY){$maxY=$y} }
  }
}
"dark n=$n centroid=({0:N1},{1:N1}) bbox=[{2},{3}]-[{4},{5}]" -f ($sx/$n),($sy/$n),$minX,$minY,$maxX,$maxY
# 每行暗像素的 x 范围，看孔洞轮廓
for ($y=4; $y -lt 46; $y+=4) {
  $xs = @()
  for ($x=0; $x -lt $b.Width; $x++) {
    $c = $b.GetPixel($x,$y)
    if ($c.A -lt 40) { continue }
    if (($c.R + $c.G + $c.B) -lt 300) { $xs += $x }
  }
  if ($xs.Count -gt 0) { "y=$y  x=[{0}..{1}]  mid={2:N1}  count={3}" -f $xs[0], $xs[-1], (($xs[0]+$xs[-1])/2), $xs.Count }
}
$b.Dispose()
