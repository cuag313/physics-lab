// CDP 导航探测：打开站点 -> 电学 -> 点击「电磁感应（法拉第实验）」-> 截一张图
import puppeteer from "file:///C:/Users/think/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js";

const CHROME = "C:/Users/think/.cache/puppeteer/chrome/win64-152.0.7977.42/chrome-win64/chrome.exe";
const BASE = "http://localhost:5173/physics-lab/";
const OUT = "D:/PythonProject/physics-lab/videos/video_2/02_资产/cdp_probe.png";

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: false,
  defaultViewport: { width: 1280, height: 800 },
  args: ["--no-sandbox", "--disable-blink-features=AutomationControlled"],
});
const page = await browser.newPage();
await page.goto(BASE, { waitUntil: "networkidle0" });
await new Promise(r => setTimeout(r, 800));

// 点电学分类
const elec = await page.evaluateHandle(() => {
  const el = [...document.querySelectorAll("div,button,span")].find(
    e => /电学/.test(e.textContent) && /\d+\/\d+/.test(e.textContent) && e.textContent.trim().length < 20
  );
  return el || null;
});
if (elec.asElement()) { await elec.click(); }
await new Promise(r => setTimeout(r, 600));

// 用真实 DOM 选择器定位卡片：标题 div 精确匹配，向上取卡片根（带点击进入实验提示的那层）
const clicked = await page.evaluate(() => {
  const nameEl = [...document.querySelectorAll("div")].find(
    d => d.textContent.trim() === "电磁感应（法拉第实验）"
  );
  if (!nameEl) return "no-name";
  let card = nameEl;
  for (let i = 0; i < 6 && card.parentElement; i++) {
    card = card.parentElement;
    if (card.textContent.includes("点击进入实验")) break;
  }
  card.click();
  return "clicked";
});
console.log("card clicked:", clicked);
await new Promise(r => setTimeout(r, 1500));

const inScene = await page.evaluate(() => document.body.innerText.includes("返回目录"));
console.log("inScene:", inScene);

// 验证 CDP screencast 单帧回传
const client = await page.createCDPSession();
await client.send("Page.enable");
let frameGot = 0;
client.on("Page.screencastFrame", async (meta) => {
  frameGot++;
  const buf = meta.data ? Buffer.from(meta.data, "base64") : null;
  if (buf && frameGot === 1) {
    const fs = await import("node:fs");
    fs.writeFileSync("D:/PythonProject/physics-lab/videos/video_2/02_资产/cdp_screencast_frame.png", buf);
  }
  await client.send("Page.screencastFrameAck", { sessionId: meta.sessionId });
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
await new Promise(r => setTimeout(r, 1200));
console.log("screencast frames:", frameGot);
await client.send("Page.stopScreencast");

await page.screenshot({ path: OUT });
console.log("screenshot:", OUT);
await browser.close();
