// 后期主脚本：素材分段拼接 → 叠标题/要点/片尾字幕 → 旁白+垫音混合 → 16:9 成片
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = "D:/PythonProject/physics-lab/videos/video_3";
const SC = `${ROOT}/04_脚本`;
const RAW = `${ROOT}/05_视频片段/电磁感应_高清录屏_raw.mp4`;
const OUTDIR = `${ROOT}/06_成片`;
const FFMPEG = "C:/ffmpeg/bin/ffmpeg.exe";
const FFPROBE = "C:/ffmpeg/bin/ffprobe.exe";
const W = 1920, H = 1080, FPS = 25;
const FONT = "msyhbd.ttc";

fs.mkdirSync(OUTDIR, { recursive: true });

const probeDur = (f) => parseFloat(spawnSync(FFPROBE, ["-hide_banner", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", f], { encoding: "utf8" }).stdout.trim());

// 旁白分段（文件、实测时长、素材源区间、字幕要点）
const SEG = [
  { id: "AU001", src: [0, 6],   title: "电磁感应 磁生电",  cap: "磁铁能不能反过来变出电？", sub: "探究 磁场如何产生电流" },
  { id: "AU002", src: [6, 13],  title: "电磁感应 磁生电",  cap: "导体棒切割磁感线，指针偏转", sub: "切割磁感线，产生感应电流" },
  { id: "AU003", src: [22, 28], title: "停止对照 不切割就没有电流", cap: "停住后指针回到零点，读数为 0", sub: "不动、不切割，就没有感应电流" },
  { id: "AU004", src: [6, 13],  title: "产生感应电流的两个条件", cap: "① 电路是闭合的", sub: "② 一部分导体在做切割磁感线运动" },
  { id: "AU005", src: [13, 21], title: "电流方向由什么决定", cap: "运动方向变，电流反向", sub: "磁场方向变，电流也反向" },
  { id: "AU006", src: [42, 50], title: "电流大小由什么决定", cap: "运动越快，感应电流越大", sub: "感应电动势 正比于 Blv" },
  { id: "AU007", src: [0, 6],   title: "磁生电 发电机原理基础", cap: "闭合电路的一部分导体切割磁感线", sub: "就产生感应电流" },
  { id: "AU008", src: [6, 13],  title: "物理仿真实验室", cap: "原理看不见，仿真看得见", sub: "一百多个交互仿真实验，等你来动手" },
];

// 1) 读取旁白时长，编排时间轴（段间 0.25s 停顿）
const GAP = 0.25;
let t = 0;
const tracks = [];
for (const s of SEG) {
  const f = path.join(SC, `voice_${s.id}.mp3`);
  const dur = Math.max(0.5, probeDur(f));
  tracks.push({ ...s, file: f, dur, start: t, end: t + dur });
  t += dur + GAP;
}
const TOTAL = Math.max(t - GAP, t);
console.log("成片总时长:", TOTAL.toFixed(2), "s");

// 2) 为每段裁出静音（仅画面）片段，统一 16:9；源段不足时长时用 -stream_loop 重复，-t 控制成片长度
const segFiles = tracks.map((tr, i) => {
  const out = path.join(SC, `seg_${String(i + 1).padStart(2)}.mp4`);
  const [a, b] = tr.src;
  const len = b - a;
  const loops = Math.max(1, Math.ceil(tr.dur / len));
  const args = ["-hide_banner", "-y", "-stream_loop", String(loops - 1)];
  args.push("-ss", String(a), "-i", RAW);
  args.push("-vf", `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0xf3ede0,fps=${FPS}`);
  args.push("-t", String(tr.dur), "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "19", out);
  const r = spawnSync(FFMPEG, args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`段 ${tr.id} 裁切失败`);
  return out;
});

// 3) 拼接清单
const concatFile = path.join(SC, "concat.txt");
fs.writeFileSync(concatFile, segFiles.map(f => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
const silentVideo = path.join(SC, "video_silent.mp4");
spawnSync(FFMPEG, ["-hide_banner", "-y", "-f", "concat", "-safe", "0", "-i", concatFile, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-an", silentVideo], { stdio: "inherit" });

// 4) 合成中性垫音（双声道轻柔正弦铺底，静音段兜底），长度对齐 TOTAL
const bgm = path.join(SC, "bgm.wav");
spawnSync(FFMPEG, ["-hide_banner", "-y", "-f", "lavfi", "-i", `sine=frequency=220:duration=${TOTAL}`, "-f", "lavfi", "-i", `sine=frequency=330:duration=${TOTAL}`, "-filter_complex", "[0:a]volume=0.05[a0];[1:a]volume=0.03[a1];[a0][a1]amix=inputs=2:duration=longest,afade=t=in:d=2,afade=t=out:st=" + (TOTAL - 3) + ":d=3", bgm], { stdio: "inherit" });

// 5) 拼接旁白轨（段间 0.25s 停顿）
const pause = 0.25;
const voiceParts = [];
tracks.forEach((tr, i) => { voiceParts.push(tr.file); });
// 用 adelay 把各段铺到时间轴
const inputs = [];
const filters = [];
tracks.forEach((tr, i) => {
  inputs.push("-i", tr.file);
  const delay = Math.round(tr.start * 1000);
  filters.push(`[${i}:a]adelay=${delay}|${delay}[v${i}]`);
});
const voiceMix = filters.map((_, i) => `[v${i}]`).join("");
filters.push(`${voiceMix}amix=inputs=${tracks.length}:normalize=0[voice]`);
const voiceTrack = path.join(SC, "voice_mix.wav");
const vargs = ["-hide_banner", "-y", ...inputs, "-filter_complex", filters.join(";"), "-map", "[voice]", voiceTrack];
spawnSync(FFMPEG, vargs, { stdio: "inherit" });

console.log("中间素材完成:", silentVideo, bgm, voiceTrack);
fs.writeFileSync(path.join(SC, "timeline.json"), JSON.stringify({ total: TOTAL, tracks: tracks.map(tr => ({ id: tr.id, start: tr.start, end: tr.end, dur: tr.dur, src: tr.src, title: tr.title, cap: tr.cap, sub: tr.sub })) }, null, 2));
