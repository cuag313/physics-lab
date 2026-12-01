import { spawnSync } from "node:child_process";
import fs from "node:fs";

const D = "D:/PythonProject/physics-lab/videos/video_2/04_脚本";
const SRC = "D:/PythonProject/physics-lab/videos/video_2/05_视频片段/真实实验录屏_电磁感应_12s.mp4";
const OUT = "D:/PythonProject/physics-lab/videos/video_2/05_视频片段/真实实验广告_电磁感应_12s_silent.mp4";
const FF = "C:/ffmpeg/bin/ffmpeg.exe";

// 工作目录设在素材目录，滤镜内只写文件名，规避盘符冒号与路径分隔符解析
const dt = (textFile, opts) =>
  `drawtext=fontfile=msyhbd.ttc:textfile=${textFile}:${opts}`;

const vf = [
  "drawbox=x=40:y=24:w=440:h=58:color=0x1f2937@0.78:t=fill",
  dt("t_brand.txt", "fontcolor=white:fontsize=30:x=60:y=36"),
  dt("t_sub1.txt", "fontcolor=white:fontsize=27:box=1:boxcolor=0x111827@0.72:boxborderw=14:x=(w-text_w)/2:y=660:enable='between(t,0.5,6.5)'"),
  "drawbox=x=0:y=612:w=1280:h=188:color=0x0f172a@0.82:t=fill:enable='between(t,9,12)'",
  dt("t_slogan.txt", "fontcolor=white:fontsize=42:x=(w-text_w)/2:y=638:enable='between(t,9,12)'"),
  dt("t_url.txt", "fontcolor=0x7dd3fc:fontsize=28:x=(w-text_w)/2:y=716:enable='between(t,9,12)'"),
].join(",");

const args = [
  "-hide_banner", "-y", "-i", SRC,
  "-vf", vf,
  "-c:v", "libx264", "-preset", "medium", "-crf", "20",
  "-pix_fmt", "yuv420p", "-r", "25", OUT,
];

const r = spawnSync(FF, args, { cwd: D, stdio: "inherit" });
console.log("exit:", r.status);
console.log("exists:", fs.existsSync(OUT), fs.existsSync(OUT) ? (fs.statSync(OUT).size / 1024).toFixed(1) + " KB" : "");
