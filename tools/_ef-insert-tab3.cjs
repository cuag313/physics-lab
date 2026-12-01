const fs = require('fs')
const p = 'D:/PythonProject/physics-lab/src/lab/scenes/ElectricFieldDeflectionScene.jsx'
let s = fs.readFileSync(p, 'utf8')
const marker = '  // ── 主渲染 ──'
const i = s.indexOf(marker)
if (i < 0) throw new Error('marker missing')
const block = fs.readFileSync('D:/PythonProject/physics-lab/tools/_ef-tab3-block.jsx', 'utf8')
if (s.includes('Tab3：示波器原理')) throw new Error('already inserted')
s = s.slice(0, i) + block + s.slice(i)
fs.writeFileSync(p, s)
console.log('inserted tab3 block, total length', s.length)
