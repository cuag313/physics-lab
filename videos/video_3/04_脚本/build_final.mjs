// 终版合成：ASS 字幕轨 + 人声垫音混合 → 16:9 成片
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = "D:/PythonProject/physics-lab/videos/video_3";
const SC = `${ROOT}/04_脚本`;
const OUTDIR = `${ROOT}/06_成片`;
const FFMPEG = "C:/ffmpeg/bin/ffmpeg.exe";
const tl = JSON.parse(fs.readFileSync(path.join(SC, "timeline.json"), "utf8"));
const TOTAL = tl.total;

fs.mkdirSync(OUTDIR, { recursive: true });
// ass 滤镜对盘符冒号敏感，复制到纯英文临时路径
const tmpAss = "C:/Users/think/AppData/Local/Temp/subs_lab.ass";
fs.copyFileSync(path.join(SC, "subs.ass"), tmpAss);
const assPath = tmpAss;

const out = path.join(OUTDIR, "物理仿真实验室_电磁感应讲解片_74s_16x9.mp4");
const args = [
  "-hide_banner", "-y",
  "-i", path.join(SC, "video_silent.mp4"),
  "-i", path.join(SC, "voice_mix.wav"),
  "-i", path.join(SC, "bgm.wav"),
  "-vf", `ass=filename='${assPath.replace(/:/g, "\\:")}'`,
  "-filter_complex", "[1:a]volume=1.0[voice];[2:a]volume=0.32[bgm];[voice][bgm]amix=inputs=2:duration=longest:normalize=0[aout]",
  "-map", "0:v", "-map", "[aout]",
  "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "160k", "-r", "25", "-t", TOTAL,
  out,
];
const r = spawnSync(FFMPEG, args, { stdio: "inherit" });
console.log("exit:", r.status, "exists:", fs.existsSync(out), out);
