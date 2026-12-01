import { spawnSync } from "node:child_process";
import fs from "node:fs";

const D = "D:/PythonProject/physics-lab/videos/video_2/04_脚本";
const SILENT = "D:/PythonProject/physics-lab/videos/video_2/05_视频片段/真实实验广告_电磁感应_12s_silent.mp4";
const VOICE = `${D}/voice_track.m4a`;
const BG = `${D}/bg_track.m4a`;
const OUT = "D:/PythonProject/physics-lab/videos/video_2/05_视频片段/物理仿真实验室_推广广告_12s.mp4";
const FF = "C:/ffmpeg/bin/ffmpeg.exe";

const filter = [
  // 旁白为主，底乐压低垫在下方
  `[1:a]volume=1.0[v]`,
  `[2:a]volume=0.30[bg]`,
  `[v][bg]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[aout]`,
].join(";");

const args = [
  "-hide_banner", "-y",
  "-i", SILENT,
  "-i", VOICE,
  "-i", BG,
  "-filter_complex", filter,
  "-map", "0:v", "-map", "[aout]",
  "-c:v", "copy",
  "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
  "-shortest", OUT,
];

const r = spawnSync(FF, args, { stdio: "inherit" });
console.log("exit:", r.status);
console.log("exists:", fs.existsSync(OUT), fs.existsSync(OUT) ? (fs.statSync(OUT).size / 1024).toFixed(1) + " KB" : "");
