const fs = require('fs')
const FILE = 'src/lab/scenes/LenzLawScene.jsx'
const BLOCK = 'tools/_lenz-tab2-block.jsx'
let t = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n')
const block = fs.readFileSync(BLOCK, 'utf8').replace(/\r\n/g, '\n')
const startMark = '  // ══════════════════════════════════════════════════════════\n  //  Tab2：拖动磁铁 · 悬挂环'
const endMark = '  // ── 主渲染 ──'
const i0 = t.indexOf(startMark)
const i1 = t.indexOf(endMark)
if (i0 < 0 || i1 < 0 || i1 < i0) { console.error('marker miss', i0, i1); process.exit(1) }
t = t.slice(0, i0) + block + t.slice(i1)
fs.writeFileSync(FILE, t)
console.log('block replaced')
