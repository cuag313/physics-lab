// 真实站点录屏（CDP screencast，不经过任何模型重绘）
// 受控浏览器直连本地 dev server，进入「电磁感应（法拉第实验）」，连续抓帧后用 ffmpeg 封装 H.264 mp4。
import puppeteer from "file:///C:/Users/think/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const CHROME = "C:/Users/think/.cache/puppeteer/chrome/win64-152.0.7977.42/chrome-win64/chrome.exe";
const BASE = "http://localhost:5173/physics-lab/";
const WORK = "D:/PythonProject/physics-lab/videos/video_2/04_脚本/_frames_induction";
const OUT = "D:/PythonProject/physics-lab/videos/video_2/05_视频片段/真实实验录屏_电磁感应_raw.mp4";
const FFMPEG = "C:/ffmpeg/bin/ffmpeg.exe";

const FPS = 25;
const DURATION_S = 12;
const TARGET_W = 1280;
const TARGET_H = 800;

const frames = [];

async function main() {
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(WORK, { recursive: true });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: false,
    defaultViewport: { width: TARGET_W, height: TARGET_H },
    args: ["--no-sandbox", "--disable-blink-features=AutomationControlled", "--mute-audio"],
  });
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: "networkidle0" });
  await new Promise(r => setTimeout(r, 700));

  // 点电学分类
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("div,button,span")].find(
      e => /电学/.test(e.textContent) && /\d+\/\d+/.test(e.textContent) && e.textContent.trim().length < 20
    );
    if (el) el.click();
  });
  await new Promise(r => setTimeout(r, 500));

  // 进入电磁感应场景
  const clicked = await page.evaluate(() => {
    const nameEl = [...document.querySelectorAll("div")].find(
      d => d.textContent.trim() === "电磁感应（法拉第实验）"
    );
    if (!nameEl) return false;
    let card = nameEl;
    for (let i = 0; i < 6 && card.parentElement; i++) {
      card = card.parentElement;
      if (card.textContent.includes("点击进入实验")) break;
    }
    card.click();
    return true;
  });
  console.log("card clicked:", clicked);
  await new Promise(r => setTimeout(r, 1800));

  const inScene = await page.evaluate(() => document.body.innerText.includes("返回目录"));
  console.log("inScene:", inScene);
  if (!inScene) throw new Error("未进入实验场景，中止录制");

  const client = await page.createCDPSession();
  await client.send("Page.enable");

  let idx = 0;
  client.on("Page.screencastFrame", async (meta) => {
    const buf = Buffer.from(meta.data, "base64");
    fs.writeFileSync(path.join(WORK, `f_${String(idx).padStart(5, "0")}.jpg`), buf);
    idx++;
    await client.send("Page.screencastFrameAck", { sessionId: meta.sessionId });
  });
  await client.send("Page.startScreencast", {
    format: "jpeg", quality: 82, everyNthFrame: 1,
    maxWidth: TARGET_W, maxHeight: TARGET_H,
  });

  const hold = Math.round(DURATION_S * FPS);
  console.log(`录制中：目标 ${DURATION_S}s / ${FPS}fps`);
  await new Promise(r => setTimeout(r, DURATION_S * 1000));
  await client.send("Page.stopScreencast");

  const saved = fs.readdirSync(WORK).filter(f => f.endsWith(".jpg")).length;
  console.log("实际保存帧数:", saved);

  // ffmpeg 按帧序列封装（libx264，yuv420p，25fps）
  const seq = path.join(WORK, "f_%05d.jpg");
  const ff = spawnSync(FFMPEG, [
    "-hide_banner", "-y",
    "-framerate", String(FPS), "-i", seq,
    "-vf", `scale=${TARGET_W}:${TARGET_H},format=yuv420p`,
    "-c:v", "libx264", "-preset", "medium", "-crf", "20",
    "-pix_fmt", "yuv420p", "-r", String(FPS),
    OUT,
  ], { stdio: "inherit" });

  console.log("ffmpeg exit:", ff.status);
  if (fs.existsSync(OUT)) {
    const st = fs.statSync(OUT);
    console.log("OUT:", OUT, (st.size / 1024).toFixed(1) + " KB");
  }
  await browser.close();
}

main().catch(e => { console.error(e); process.exit(1); });
