const fs = require('fs')
const p = 'D:/PythonProject/physics-lab/src/lab/scenes/LenzLawScene.jsx'
let s = fs.readFileSync(p, 'utf8')

const a = s.indexOf('  // ── 布局 ─')
const bMark = '  //  Tab2：一台接好线的可操作设备'
const b = s.indexOf(bMark)
if (a < 0 || b < 0 || b < a) throw new Error('anchors missing: ' + a + ',' + b)
// 回退到该注释上方的分隔线之前
const bLine = s.lastIndexOf('  // ════', b)
const block = fs.readFileSync('D:/PythonProject/physics-lab/tools/_lenz-tab1-block.jsx', 'utf8')
s = s.slice(0, a) + block + s.slice(bLine)
fs.writeFileSync(p, s)
console.log('tab1 replaced, len', s.length)
