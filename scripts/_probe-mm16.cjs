const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' });
  const p = await b.newPage();
  await p.setViewport({ width: 1366, height: 768, deviceScaleFactor: 2 });
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' });
  await sleep(900);
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click(); });
  await sleep(500);
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '练习使用多用电表'); if (d.length) d[d.length - 1].click(); });
  await sleep(2500);
  const r = await p.evaluate(() => { const c = document.querySelector('canvas'); const q = c.getBoundingClientRect(); return { left: q.left, top: q.top, width: q.width, height: q.height }; });
  console.log('canvas', JSON.stringify(r));
  await p.screenshot({
    path: 'shot-mm15-1366.png',
    clip: { x: r.left + r.width * 0.02, y: r.top + r.height * 0.01, width: r.width * 0.46, height: r.height * 0.50 },
  });
  await b.close();
})();
