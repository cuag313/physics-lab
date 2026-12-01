const fs = require('fs')
const p = 'D:/PythonProject/physics-lab/src/lab/scenes/ElectricFieldDeflectionScene.jsx'
let s = fs.readFileSync(p, 'utf8')
const rep = (a, b) => {
  if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 50))
  s = s.replace(a, b)
}

// 屏窄一点，给右侧竖排钮腾位置
rep("const scR = { x: px + pw * 0.05, y: py + ph * 0.028, w: pw * 0.70, h: ph * 0.475 }",
    "const scR = { x: px + pw * 0.045, y: py + ph * 0.028, w: pw * 0.655, h: ph * 0.475 }")

// 竖排旋钮右移、略小
rep("    const kx = px + pw * 0.805\n    const kr = pw * 0.043",
    "    const kx = px + pw * 0.845\n    const kr = pw * 0.040")

// 电源按钮收窄，居中于竖列
rep("    const pwW = pw * 0.215, pwH = 24", "    const pwW = pw * 0.20, pwH = 24")

// 波形略收，避免贴边
rep("const spanX = rx * 0.88 * dy.xGain", "const spanX = rx * 0.855 * dy.xGain")

// BNC 变小，Y 输入标签不再压孔
rep("    ctx.fillText('Y 输入', px + pw * 0.345, botY - 5)\n    drawBNC(ctx, px + pw * 0.345, botY + 7, pw * 0.032, '')",
    "    ctx.fillText('Y 输入', px + pw * 0.35, botY - 5)\n    drawBNC(ctx, px + pw * 0.35, botY + 9, pw * 0.027, '')")
rep("    drawBNC(ctx, px + pw * 0.665, botY + 6, pw * 0.030, 'X')",
    "    drawBNC(ctx, px + pw * 0.675, botY + 9, pw * 0.027, 'X')")
rep("    ctx.fillText('X 输入', px + pw * 0.615, botY - 6)", "    ctx.fillText('X 输入', px + pw * 0.675, botY - 5)")

fs.writeFileSync(p, s)
console.log('ok')
