$ErrorActionPreference = "Stop"
$d = "D:\PythonProject\physics-lab\videos\video_2\04_脚本"
$src = "D:\PythonProject\physics-lab\videos\video_2\05_视频片段\真实实验录屏_电磁感应_12s.mp4"
$out = "D:\PythonProject\physics-lab\videos\video_2\05_视频片段\真实实验广告_电磁感应_12s_silent.mp4"
$ff = "C:\ffmpeg\bin\ffmpeg.exe"
$font = "C:\Windows\Fonts\msyhbd.ttc"

function Txt($name) { Join-Path $d $name }

# 滤镜链：顶部品牌标签(0-12s) + 说明字幕(0.5-6.5s) + 底部主张与网址(9-12s)
$fc = @"
drawbox=x=40:y=24:w=430:h=58:color=0x1f2937@0.78:t=fill,
drawtext=fontfile='$font':textfile='$(Txt 't_brand.txt')':fontcolor=white:fontsize=30:x=60:y=36,
drawtext=fontfile='$font':textfile='$(Txt 't_sub1.txt')':fontcolor=white:fontsize=27:box=1:boxcolor=0x111827@0.72:boxborderw=14:x=(w-text_w)/2:y=660:enable='between(t,0.5,6.5)',
drawbox=x=0:y=612:w=1280:h=188:color=0x0f172a@0.82:t=fill:enable='between(t,9,12)',
drawtext=fontfile='$font':textfile='$(Txt 't_slogan.txt')':fontcolor=white:fontsize=42:x=(w-text_w)/2:y=638:enable='between(t,9,12)',
drawtext=fontfile='$font':textfile='$(Txt 't_url.txt')':fontcolor=0x7dd3fc:fontsize=28:x=(w-text_w)/2:y=716:enable='between(t,9,12)'
"@

& $ff -hide_banner -y -i $src -vf $fc -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 25 $out 2>&1 | Select-Object -Last 8
Write-Output "OUT: $out"
