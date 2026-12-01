const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new' });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.setViewport({ width: 1366, height: 768, deviceScaleFactor: 1.5 });
  await p.goto('http://localhost:5173/physics-lab/', { waitUntil: 'networkidle2' });
  await sleep(900);
  await p.evaluate(() => { const e = [...document.querySelectorAll('.category-tab')].find((x) => x.innerText.includes('电学')); if (e) e.click(); });
  await sleep(500);
  await p.evaluate(() => { const d = [...document.querySelectorAll('div')].filter((x) => x.innerText.trim() === '洛伦兹力与带电粒子偏转'); if (d.length) d[d.length - 1].click(); });
  await sleep(2000);
  await p.screenshot({ path: 'shot-lz-1366-tab1.png' });
  await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('自己动手')); q && q.click(); });
  await sleep(1200);

  const geo = await p.evaluate(() => {
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    const W = r.width, H = r.height;
    const panelW = Math.max(306, Math.min(W * 0.285, 420));
    const panelX = W - 10 - 44 - panelW;
    const stageW = panelX - 18, stageH = H - 16;
    const ss = Math.max(0.58, Math.min(1.32, Math.min(stageW / 1000, stageH / 760)));
    return { left: r.left, top: r.top, ss, ox: 8 + (stageW - 1000 * ss) / 2, oy: 8 + (stageH - 760 * ss) / 2 };
  });
  console.log('geo', JSON.stringify(geo));
  const click = async (lx, ly, wait = 400) => {
    await p.mouse.click(geo.left + geo.ox + lx * geo.ss, geo.top + geo.oy + ly * geo.ss);
    await sleep(wait);
  };
  await click(476, 546);
  await sleep(4000);
  await click(441, 522, 900);
  await p.screenshot({ path: 'shot-lz-1366-tab2.png' });

  // 记录 3 组（改 U）
  const dragKnob = async (lx, dy) => {
    await p.mouse.move(geo.left + geo.ox + lx * geo.ss, geo.top + geo.oy + 544 * geo.ss);
    await p.mouse.down();
    await p.mouse.move(geo.left + geo.ox + lx * geo.ss, geo.top + geo.oy + (544 + dy) * geo.ss, { steps: 5 });
    await p.mouse.up();
    await sleep(300);
  };
  const rec = async () => {
    await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('记录')); q && q.click(); });
    await sleep(300);
  };
  await rec();
  await dragKnob(172, -20);
  await rec();
  await dragKnob(172, -20);
  await rec();
  const st = await p.evaluate(() => {
    const c = document.querySelector('canvas');
    return c._st && { U: c._st.U, I: c._st.I, dir: c._st.dir, tasks: c._st.tasks, recs: c._st.records };
  });
  console.log('state', JSON.stringify(st));
  console.log('errors', JSON.stringify(errs));
  await p.screenshot({ path: 'shot-lz-1366-records.png' });
  await b.close();
})();
