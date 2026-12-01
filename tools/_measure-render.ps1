Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("D:\PythonProject\physics-lab\shot-faraday-case-1.png")
"size {0}x{1}" -f $b.Width,$b.Height
for ($y=418; $y -le 462; $y+=2) {
  $blue=@(); $dark=@(); $silver=@()
  for ($x=330; $x -lt 620; $x++) {
    $c=$b.GetPixel($x,$y); $s=$c.R+$c.G+$c.B
    if ($c.B -gt $c.R + 35 -and $c.B -gt 60) { $blue+=$x }
    elseif ($s -lt 330) { $dark+=$x }
    elseif ($s -gt 560 -and [Math]::Abs($c.R-$c.B) -lt 40) { $silver+=$x }
  }
  $bs = if($blue.Count){"[{0}..{1}] mid={2:N1}" -f $blue[0],$blue[-1],(($blue[0]+$blue[-1])/2)}else{"-"}
  $ds = if($dark.Count){"[{0}..{1}] mid={2:N1}" -f $dark[0],$dark[-1],(($dark[0]+$dark[-1])/2)}else{"-"}
  $ss = if($silver.Count){"[{0}..{1}]" -f $silver[0],$silver[-1]}else{"-"}
  "y=$y blue=$bs | dark=$ds | silver=$ss"
}
$b.Dispose()
