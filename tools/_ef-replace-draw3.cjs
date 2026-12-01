const fs = require('fs')
const p = 'D:/PythonProject/physics-lab/src/lab/scenes/ElectricFieldDeflectionScene.jsx'
let s = fs.readFileSync(p, 'utf8')
const a = s.indexOf('  function drawPrinciple(ctx, A) {')
const bMark = '  // ── 主渲染 ──'
const b = s.indexOf(bMark)
if (a < 0 || b < 0 || b < a) throw new Error('anchors missing')
const body = fs.readFileSync('D:/PythonProject/physics-lab/tools/_ef-tab3-draw.jsx', 'utf8')
s = s.slice(0, a) + body + s.slice(b)
fs.writeFileSync(p, s)
console.log('drawPrinciple replaced, len', s.length)
