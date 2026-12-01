const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.stack));
  await p.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 });
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' });
  await sleep(900);
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click(); });
  await sleep(500);
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '练习使用多用电表'); if (d.length) d[d.length - 1].click(); });
  await sleep(2500);
  await p.evaluate(() => { const q=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('自己动手')); q&&q.click(); });
  await sleep(1200);
  const geo = await p.evaluate(() => { const c=document.querySelector('canvas'); const r=c.getBoundingClientRect(); const g=c._geo; return { left:r.left, top:r.top, mech:g.mech, zk:g.zeroKnob }; });
  const tasks = () => p.evaluate(() => [...document.querySelectorAll('span')].map(x=>x.textContent).find(t=>/^任务 \d\/8$/.test(t)));
  const X = geo.left + geo.mech.x, Y = geo.top + geo.mech.y;
  console.log('start', await tasks());
  await p.mouse.click(X, Y); await sleep(400); console.log('mech click 1', await tasks());
  await p.mouse.click(X, Y); await sleep(500); console.log('mech click 2', await tasks());
  // 机械调零拖动：向下拖 30px（指针应往左回）
  await p.mouse.move(X, Y); await p.mouse.down(); await p.mouse.move(X, Y + 30, { steps: 10 }); await p.mouse.up(); await sleep(400);
  console.log('after mech drag', await tasks());
  // 换 Ω×1、短接表笔，再拖 Ω ADJ
  await p.evaluate(() => { const s=[...document.querySelectorAll('select')].find(x=>x.value); s.value='ohm1'; s.dispatchEvent(new Event('change',{bubbles:true})); });
  await sleep(300);
  await p.evaluate(() => { const q=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('短接表笔')); q&&q.click(); });
  await sleep(600);
  const ZX = geo.left + geo.zk.x, ZY = geo.top + geo.zk.y;
  await p.mouse.move(ZX, ZY); await p.mouse.down(); await p.mouse.move(ZX, ZY + 30, { steps: 10 }); await p.mouse.up(); await sleep(500);
  console.log('after zero drag 30px', await tasks());
  await p.mouse.move(ZX, ZY); await p.mouse.down(); await p.mouse.move(ZX, ZY + 20, { steps: 8 }); await p.mouse.up(); await sleep(600);
  console.log('after zero drag +20px', await tasks());
  await p.screenshot({ path: 'shot-mm-trim.png', clip: { x: 0, y: 100, width: 560, height: 700 } });
  await b.close();
})();
