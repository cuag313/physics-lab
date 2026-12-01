const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.stack));
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 2 });
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' });
  await sleep(900);
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click(); });
  await sleep(500);
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '练习使用多用电表'); if (d.length) d[d.length - 1].click(); });
  await sleep(2600);

  const canvasBox = await p.evaluate(() => {
    const c = document.querySelector('canvas'); const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  });
  const shotFace = async (name, pad = 0) => {
    // 表盘大致在 canvas 左上 6% 处，占宽 40%、高 46%
    await p.screenshot({
      path: name,
      clip: {
        x: canvasBox.left + canvasBox.width * 0.02 - pad,
        y: canvasBox.top + canvasBox.height * 0.01 - pad,
        width: canvasBox.width * 0.46 + pad * 2,
        height: canvasBox.height * 0.50 + pad * 2,
      },
    });
  };

  console.log('canvas', JSON.stringify(canvasBox));
  await shotFace('shot-mm15-tab1-face.png');

  // Tab1：点「二极管」演示卡 → 应自动切到 Ω×100
  const demoText = await p.evaluate(() => [...document.querySelectorAll('button')].map((x) => x.innerText).filter((t) => /二极管/.test(t)));
  console.log('diode buttons:', JSON.stringify(demoText));
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => /二极管/.test(x.innerText)); q && q.click(); });
  await sleep(900);
  const sel = await p.evaluate(() => {
    const s = [...document.querySelectorAll('select')].filter((x) => x.value);
    return s.map((x) => `${x.value}|${x.options[x.selectedIndex] && x.options[x.selectedIndex].text}`);
  });
  console.log('selects after diode:', JSON.stringify(sel));
  await shotFace('shot-mm15-tab1-diode.png');

  // Tab2（自己动手）：切 10A 档看表盘和读数卡
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手')); q && q.click(); });
  await sleep(1200);
  await p.evaluate(() => {
    const s = [...document.querySelectorAll('select')].filter((x) => x.value)[0];
    if (s) { s.value = 'a10'; s.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await sleep(1200);
  await shotFace('shot-mm15-tab2-a10.png');
  await p.screenshot({ path: 'shot-mm15-tab2-full.png' });
  const geo = await p.evaluate(() => { const c = document.querySelector('canvas'); return c._geo && { ranges: c._geo.ranges, knobAng: c._geo.knobAng }; });
  console.log('geo', JSON.stringify(geo));
  await b.close();
})();
