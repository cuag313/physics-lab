Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("C:\Users\think\AppData\Local\Doubao\User Data\ClipboardTemp\cc0347a7-0341-4adb-99c6-3b8974ddcc76.png")
"size {0}x{1}" -f $b.Width,$b.Height
for ($y=120; $y -lt 240; $y+=6) {
  $blue=@(); $red=@(); $dark=@(); $light=@()
  for ($x=0; $x -lt $b.Width; $x++) {
    $c=$b.GetPixel($x,$y); $s=$c.R+$c.G+$c.B
    if ($c.B -gt $c.R + 35 -and $c.B -gt 60) { $blue+=$x }
    elseif ($c.R -gt $c.B + 45 -and $c.R -gt 90) { $red+=$x }
    elseif ($s -lt 400 -and [Math]::Abs($c.R-$c.B) -lt 60) { $dark+=$x }
    elseif ($s -gt 560) { $light+=$x }
  }
  $f = { param($a) if($a.Count){"[{0}..{1}] mid={2:N1}" -f $a[0],$a[-1],(($a[0]+$a[-1])/2)} else {"-"} }
  "y=$y blue=$(& $f $blue) red=$(& $f $red) dark=$(& $f $dark) light=$(& $f $light)"
}
$b.Dispose()
