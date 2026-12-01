import puppeteer from "file:///C:/Users/think/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js";
const CHROME = "C:/Users/think/.cache/puppeteer/chrome/win64-152.0.7977.42/chrome-win64/chrome.exe";
const BASE = "http://localhost:5173/physics-lab/";

const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1920, height: 1080 }, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.goto(BASE, { waitUntil: "networkidle0" });
await new Promise(r => setTimeout(r, 700));
await page.evaluate(() => { const el = [...document.querySelectorAll("div,button,span")].find(e => /电学/.test(e.textContent) && /\d+\/\d+/.test(e.textContent) && e.textContent.trim().length < 20); if (el) el.click(); });
await new Promise(r => setTimeout(r, 500));
await page.evaluate(() => {
  const nameEl = [...document.querySelectorAll("div")].find(d => d.textContent.trim() === "电磁感应（法拉第实验）");
  let card = nameEl; for (let i=0;i<6&&card.parentElement;i++){card=card.parentElement; if(card.textContent.includes("点击进入实验"))break;} card.click();
});
await new Promise(r => setTimeout(r, 1800));
const areas = await page.evaluate(() => {
  const cv = document.querySelector("canvas");
  return (cv._clickAreas || []).map((a, idx) => ({ idx, x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) }));
});
const st = await page.evaluate(() => { const cv = document.querySelector("canvas"); return cv._dbg ? { auto: cv._dbg.auto, speed: cv._dbg.speed, i: cv._dbg.i } : null; });
console.log("areas:", JSON.stringify(areas, null, 0));
console.log("state:", JSON.stringify(st));
await page.screenshot({ path: "D:/PythonProject/physics-lab/videos/video_3/02_资产/hd_probe.png" });
await browser.close();
