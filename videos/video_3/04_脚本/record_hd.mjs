// 高清真实录屏：puppeteer-core 直连本地站点，1920×1080，CDP screencast 连续抓帧
// 动作顺序（对应分镜 SH001–SH008 素材）：自动往复 → 停住 → 恢复往复 → 调速由慢到快对照
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const CHROME = "C:/Users/think/.cache/puppeteer/chrome/win64-152.0.7977.42/chrome-win64/chrome.exe";
const BASE = "http://localhost:5173/physics-lab/";
const WORK = "D:/PythonProject/physics-lab/videos/video_3/04_脚本/_frames_hd";
const RAW = "D:/PythonProject/physics-lab/videos/video_3/05_视频片段/电磁感应_高清录屏_raw.mp4";
const FFMPEG = "C:/ffmpeg/bin/ffmpeg.exe";
const W = 1920, H = 1080, FPS = 25;

// 阶段：动作, 保持秒数
const STAGES = [
  { label: "auto_01", hold: 6 },   // SH001 开场往复
  { label: "auto_02", hold: 7 },   // SH002 切割+指针
  { label: "stop",    hold: 8 },   // SH003 停住对照
  { label: "auto_03", hold: 9 },   // SH004 往复+条件
  { label: "dir",     hold: 9 },   // SH005 方向对照
  { label: "speed",   hold: 9 },   // SH006 快慢对照
  { label: "auto_04", hold: 12 },  // SH007-008 结论+片尾底
];

async function main() {
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(WORK, { recursive: true });
  fs.mkdirSync(path.dirname(RAW), { recursive: true });

  const puppeteer = (await import("file:///C:/Users/think/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js")).default;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: false,
    defaultViewport: { width: W, height: H },
    args: ["--no-sandbox", "--disable-blink-features=AutomationControlled", "--mute-audio"],
  });
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await new Promise(r => setTimeout(r, 700));

  // 进电学 → 进电磁感应场景
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("div,button,span")].find(
      e => /电学/.test(e.textContent) && /\d+\/\d+/.test(e.textContent) && e.textContent.trim().length < 20);
    if (el) el.click();
  });
  await new Promise(r => setTimeout(r, 500));
  const clicked = await page.evaluate(() => {
    const nameEl = [...document.querySelectorAll("div")].find(d => d.textContent.trim() === "电磁感应（法拉第实验）");
    if (!nameEl) return false;
    let card = nameEl;
    for (let i = 0; i < 6 && card.parentElement; i++) { card = card.parentElement; if (card.textContent.includes("点击进入实验")) break; }
    card.click(); return true;
  });
  console.log("scene clicked:", clicked);
  await new Promise(r => setTimeout(r, 1800));

  // 定位按钮区域（停住/自动 与 调速条）；记录 canvas 视口偏移，点击坐标需叠加
  const geo = await page.evaluate(() => {
    const cv = document.querySelector("canvas");
    const rect = cv.getBoundingClientRect();
    const areas = (cv._clickAreas || []).map((a, idx) => ({ idx, x: a.x, y: a.y, w: a.w, h: a.h }));
    return { offX: rect.left, offY: rect.top, areas };
  });
  const areas = geo.areas;
  console.log("canvas offset:", geo.offX, geo.offY, "areas:", JSON.stringify(areas));

  const client = await page.createCDPSession();
  await client.send("Page.enable");
  let idx = 0;
  client.on("Page.screencastFrame", async (meta) => {
    const buf = Buffer.from(meta.data, "base64");
    fs.writeFileSync(`${WORK}/f_${String(idx).padStart(5, "0")}.jpg`, buf);
    idx++;
    await client.send("Page.screencastFrameAck", { sessionId: meta.sessionId });
  });
  await client.send("Page.startScreencast", { format: "jpeg", quality: 84, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  const totalHold = STAGES.reduce((a, s) => a + s.hold, 0);
  console.log(`录制总时长约 ${totalHold}s，开始`);

  for (const st of STAGES) {
    const t0 = Date.now();
    // 阶段动作：通过真实按钮热区点击切换 auto / 调速（坐标叠加 canvas 偏移）
    if (st.label === "stop") {
      await clickAreaByLabel(page, areas, geo.offX, geo.offY, "stop");
    } else if (st.label === "auto_03" || st.label === "auto_04") {
      await clickAreaByLabel(page, areas, geo.offX, geo.offY, "stop"); // 切回自动
    } else if (st.label === "speed") {
      await setSpeed(page, areas, geo.offX, geo.offY, 0.3); await sleep(2500);
      await setSpeed(page, areas, geo.offX, geo.offY, 1.0); await sleep(2500);
      await setSpeed(page, areas, geo.offX, geo.offY, 0.55);
    }
    const stNow = await page.evaluate(() => { const cv = document.querySelector("canvas"); return cv._dbg ? { auto: cv._dbg.auto, speed: cv._dbg.speed } : null; });
    console.log(`阶段 ${st.label} 动作后状态:`, JSON.stringify(stNow));
    while (Date.now() - t0 < st.hold * 1000) await sleep(120);
    console.log(`阶段 ${st.label} 完成，累计帧 ${idx}`);
  }

  await client.send("Page.stopScreencast");
  const saved = fs.readdirSync(WORK).filter(f => f.endsWith(".jpg")).length;
  console.log("保存帧:", saved);

  const r = spawnSync(FFMPEG, [
    "-hide_banner", "-y", "-framerate", String(FPS), "-i", `${WORK}/f_%05d.jpg`,
    "-vf", `scale=${W}:${H},format=yuv420p`,
    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-r", String(FPS), RAW,
  ], { stdio: "inherit" });
  console.log("ffmpeg exit:", r.status, "exists:", fs.existsSync(RAW));
  await browser.close();
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function clickAreaByLabel(page, areas, offX, offY, label) {
  // areas 顺序：0 调速条, 1 停住/自动, 2 记录, 3 归零（按源码 push 顺序）
  const map = { stop: 1, record: 2, reset: 3 };
  const a = areas[map[label]];
  if (!a) return;
  const cx = offX + a.x + a.w / 2, cy = offY + a.y + a.h / 2;
  await page.mouse.click(cx, cy);
}

async function setSpeed(page, areas, offX, offY, v) {
  const a = areas[0];
  if (!a) return;
  const cx = offX + a.x + a.w * v, cy = offY + a.y + a.h / 2;
  await page.mouse.click(cx, cy);
}

main().catch(e => { console.error(e); process.exit(1); });
