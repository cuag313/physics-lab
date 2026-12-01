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
const info = await page.evaluate(() => {
  const cv = document.querySelector("canvas");
  const rect = cv.getBoundingClientRect();
  const areas = (cv._clickAreas || []).map((a, idx) => ({ idx, x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) }));
  const root = document.getElementById("root");
  return { rect: { left: Math.round(rect.left), top: Math.round(rect.top), w: Math.round(rect.width), h: Math.round(rect.height) }, areas, dpr: window.devicePixelRatio, rootRect: root ? { left: Math.round(root.getBoundingClientRect().left), top: Math.round(root.getBoundingClientRect().top), w: Math.round(root.getBoundingClientRect().width), h: Math.round(root.getBoundingClientRect().height) } : null };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
