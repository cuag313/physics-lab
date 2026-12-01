Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("D:\PythonProject\physics-lab\public\assets\iconsnewname\线圈_6.png")
"--- 素材：法兰/孔洞 横向轮廓（256 基准）---"
for ($y=2; $y -lt 60; $y+=3) {
  $silver=@()
  for ($x=0; $x -lt 256; $x++) {
    $c=$b.GetPixel($x,$y); $s=$c.R+$c.G+$c.B; $mx=[Math]::Max($c.R,[Math]::Max($c.G,$c.B)); $mn=[Math]::Min($c.R,[Math]::Min($c.G,$c.B))
    if ($s -gt 470 -and $s -lt 700 -and ($mx-$mn) -lt 30) { $silver+=$x }
  }
  $f = { param($a) if($a.Count){"[{0}..{1}] mid={2:N1} w={3}" -f $a[0],$a[-1],(($a[0]+$a[-1])/2),($a[-1]-$a[0])} else {"-"} }
  "y=$y silver=$(& $f $silver)"
}
$b.Dispose()
