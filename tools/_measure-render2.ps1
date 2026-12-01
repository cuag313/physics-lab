Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("D:\PythonProject\physics-lab\shot-faraday-case-1.png")
foreach ($y in 424,428,432,436) {
  $silver=@(); $dark=@(); $blue=@()
  for ($x=300; $x -lt 640; $x++) {
    $c=$b.GetPixel($x,$y); $s=$c.R+$c.G+$c.B; $mx=[Math]::Max($c.R,[Math]::Max($c.G,$c.B)); $mn=[Math]::Min($c.R,[Math]::Min($c.G,$c.B))
    if ($c.B -gt $c.R + 30) { $blue+=$x }
    elseif ($s -lt 340) { $dark+=$x }
    elseif ($s -ge 480 -and $s -le 700 -and ($mx-$mn) -lt 26) { $silver+=$x }
  }
  $f = { param($a) if($a.Count){"[{0}..{1}] mid={2:N1} w={3}" -f $a[0],$a[-1],(($a[0]+$a[-1])/2),($a[-1]-$a[0]+1)} else {"-"} }
  "y=$y silver=$(& $f $silver) | dark=$(& $f $dark) | rod=$(& $f $blue)"
}
$b.Dispose()
