const fs = require('fs')
const p = 'D:/PythonProject/physics-lab/src/lab/scenes/ElectricFieldDeflectionScene.jsx'
const src = fs.readFileSync(p, 'utf8')
const lines = src.split(/\r?\n/)
const start = lines.findIndex((l) => l.includes('Tab2：示波器（'))
const end = lines.findIndex((l) => l.includes('// ── 主渲染 ──'))
if (start < 0 || end < 0) { console.error('marker not found', start, end); process.exit(1) }
const block = fs.readFileSync('D:/PythonProject/physics-lab/tools/_ef-tab2-block.jsx', 'utf8').split(/\r?\n/)
const a = start - 1
const next = [...lines.slice(0, a), ...block, '', ...lines.slice(end - 1)]
fs.writeFileSync(p, next.join('\n'))
console.log('replaced from line', a + 1, 'to', end - 1, '-> block', block.length, 'lines; new total', next.length)

