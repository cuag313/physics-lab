// 分段生成 TTS 旁白并测量时长，输出 JSON 时间基准
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const D = "D:/PythonProject/physics-lab/videos/video_3/04_脚本";
const TTS = "C:/Users/think/miniconda3/envs/manim_env/Scripts/edge-tts.exe";
const FF = "C:/ffmpeg/bin/ffprobe.exe";

// 与母版旁白一致，按镜头分段
const SEG = [
  { id: "AU001", text: "磁铁周围有磁场，那磁场能不能反过来变出电？这台电磁感应实验装置，就是来验证这个问题的。" },
  { id: "AU002", text: "看到这根导体棒没有？它在两极之间来回切割磁感线，旁边的灵敏电流计指针就跟着偏转，说明电路里产生了电流。" },
  { id: "AU003", text: "把导体棒停住，不切割了，指针回到中间，读数变成零。可见，不动、不切割，就没有感应电流。" },
  { id: "AU004", text: "所以产生感应电流要两个条件同时满足：第一，电路是闭合的；第二，电路里的一部分导体在做切割磁感线运动。" },
  { id: "AU005", text: "电流的方向，由导体运动方向和磁场方向共同决定。运动方向反过来，电流就反向；磁场方向反过来，电流也跟着反向。" },
  { id: "AU006", text: "电流的大小，由运动快慢决定。导体棒动得越快，切割磁感线越急，感应电流就越大，这就是公式 ε 等于 Blv。" },
  { id: "AU007", text: "闭合电路的一部分导体切割磁感线，就产生感应电流——这就是磁生电，也是发电机工作的原理基础。" },
  { id: "AU008", text: "物理仿真实验室，一百多个交互仿真实验，等你来动手。原理看不见，仿真看得见。" },
];

const probe = (f) => {
  const r = spawnSync(FF, ["-hide_banner", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", f], { encoding: "utf8" });
  return parseFloat(r.stdout.trim());
};

const out = [];
for (const s of SEG) {
  const f = path.join(D, `voice_${s.id}.mp3`);
  spawnSync(TTS, ["--voice", "zh-CN-YunxiNeural", "--rate", "+10%", "--text", s.text, "--write-media", f], { stdio: "inherit" });
  const dur = probe(f);
  out.push({ id: s.id, file: f, dur: Math.round(dur * 1000) / 1000, text: s.text });
  console.log(`${s.id}  ${dur.toFixed(2)}s  ${s.text}`);
}
const total = out.reduce((a, b) => a + b.dur, 0);
console.log(`旁白合计 ${total.toFixed(2)}s`);
fs.writeFileSync(path.join(D, "voice_segments.json"), JSON.stringify(out, null, 2));
