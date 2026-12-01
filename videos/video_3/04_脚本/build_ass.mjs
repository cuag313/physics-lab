// 由 timeline.json 生成 ASS 字幕（规避 drawtext 命令行转义）
import fs from "node:fs";
import path from "node:path";

const SC = "D:/PythonProject/physics-lab/videos/video_3/04_脚本";
const tl = JSON.parse(fs.readFileSync(path.join(SC, "timeline.json"), "utf8"));
const toAss = (t) => {
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return `${h}:${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}`;
};

const header = `[Script Info]
Title: 电磁感应讲解片字幕
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Title, Microsoft YaHei, 44, &H00FFFFFF, &H000000FF, &H001F3A5F, &HCC1F3A5F, 1,0,0,0,100,100,0,0,1,2,1,8,40,40,40,1
Style: Cap, Microsoft YaHei, 38, &H00FFFFFF, &H000000FF, &H00222222, &HB8222222, 1,0,0,0,100,100,0,0,1,2,1,8,60,60,300,1
Style: Sub, Microsoft YaHei, 34, &H00F5F5F5, &H000000FF, &H00111111, &H99111111, 1,0,0,0,100,100,0,0,1,2,1,2,60,60,60,1
Style: Url, Microsoft YaHei, 52, &H004DD2FF, &H000000FF, &H001F3A5F, &HEB1F3A5F, 1,0,0,0,100,100,0,0,1,2,1,8,60,60,430,1
Style: Brand, Microsoft YaHei, 30, &H005F3A1F, &H000000FF, &H00FFFFFF, &H00FFFFFF, 1,0,0,0,100,100,0,0,1,1,0,7,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

const lines = [];
for (const tr of tl.tracks) {
  const s = toAss(tr.start), e = toAss(tr.end);
  lines.push(`Dialogue: 0,${s},${e},Title,,0,0,0,,${tr.title}`);
  lines.push(`Dialogue: 0,${toAss(tr.start + 0.15)},${e},Cap,,0,0,0,,${tr.cap}`);
  lines.push(`Dialogue: 0,${toAss(tr.start + 0.15)},${e},Sub,,0,0,0,,${tr.sub}`);
}
const last = tl.tracks[tl.tracks.length - 1];
lines.push(`Dialogue: 0,${toAss(last.start)},${toAss(tl.total)},Url,,0,0,0,,cuag313.github.io/physics-lab`);
lines.push(`Dialogue: 0,0:00:00.00,${toAss(tl.total)},Brand,,0,0,0,,物理仿真实验室`);

fs.writeFileSync(path.join(SC, "subs.ass"), header + lines.join("\n") + "\n", "utf8");
console.log("ASS 写出，条数:", lines.length, "时长:", tl.total.toFixed(2));
