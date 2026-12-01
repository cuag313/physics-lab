const fs = require('fs')
const p = 'D:/PythonProject/physics-lab/src/lab/scenes/ElectricFieldDeflectionScene.jsx'
let src = fs.readFileSync(p, 'utf8')

function replaceBetween(startAnchor, endAnchor, newText) {
  const i = src.indexOf(startAnchor)
  if (i < 0) throw new Error('start anchor missing: ' + startAnchor.slice(0, 40))
  const j = src.indexOf(endAnchor, i)
  if (j < 0) throw new Error('end anchor missing: ' + endAnchor.slice(0, 40))
  src = src.slice(0, i) + newText + src.slice(j)
}

// ── 1. 荧光屏：方屏 + 圆屏共用 ──
const screenFn = `  /** 荧光屏：方形（面板小屏）与圆形（放大屏）共用同一套网格与波形 */
  function drawScreenFace(ctx, g, dy, model, tSec, opts = {}) {
    const square = opts.shape === 'square'
    const cx = g.cx, cy = g.cy
    const rx = square ? g.rx : g.r
    const ry = square ? g.ry : g.r
    const rMax = Math.max(rx, ry)
    const small = !!opts.small
    const on = dy.power && dy.warm >= 1
    const facePath = () => {
      ctx.beginPath()
      if (square) ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.14)
      else ctx.arc(cx, cy, rx, 0, Math.PI * 2)
    }
    ctx.save()
    facePath()
    const gg = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, rMax * 0.05, cx, cy, rMax * 1.2)
    gg.addColorStop(0, on ? '#3A5A42' : '#2C3D31')
    gg.addColorStop(0.68, on ? '#1E3527' : '#1B241E')
    gg.addColorStop(1, '#101815')
    ctx.fillStyle = gg; ctx.fill()
    ctx.clip()

    // 网格 8×8 + 中心十字
    const gN = 8
    ctx.strokeStyle = \`rgba(150,220,170,\${on ? 0.16 : 0.10})\`; ctx.lineWidth = 1
    for (let i = 1; i < gN; i++) {
      const t = -1 + (2 * i) / gN
      ctx.beginPath(); ctx.moveTo(cx + t * rx, cy - ry); ctx.lineTo(cx + t * rx, cy + ry); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - rx, cy + t * ry); ctx.lineTo(cx + rx, cy + t * ry); ctx.stroke()
    }
    ctx.strokeStyle = \`rgba(180,240,200,\${on ? 0.40 : 0.16})\`
    ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx, cy + ry); ctx.stroke()
    if (!square) {
      ctx.fillStyle = \`rgba(170,235,190,\${on ? 0.22 : 0.10})\`
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2
        const rr0 = rx * (i % 5 === 0 ? 0.905 : 0.935)
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0, i % 5 === 0 ? 1.5 : 0.9, 0, Math.PI * 2); ctx.fill()
      }
    }

    if (!dy.power) {
      setFont(ctx, small ? 10 : 12); ctx.fillStyle = 'rgba(190,215,200,0.55)'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('电源关闭', cx, cy + ry * 0.62)
    } else if (dy.warm < 1) {
      setFont(ctx, small ? 10 : 12); ctx.fillStyle = 'rgba(214,240,220,0.72)'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('预热中…', cx, cy + ry * 0.62)
    }

    if (on) {
      const alpha = 0.28 + 0.72 * dy.bright
      const glow = 6 + 12 * dy.bright
      const ox = (dy.xPos - 0.5) * 1.15 * rx
      const oy = -(dy.yPos - 0.5) * 1.15 * ry
      const sharp = clamp(3.2 + 6 * (1 - dy.focus) + 3 * (1 - dy.aux), 1.4, 12)

      if (model.internal && !model.noSeq) {
        const phi = model.frac * Math.PI * 2 * (tSec * 0.55) + (dy.sync ? Math.PI : 0)
        const spanX = rx * 0.88 * dy.xGain
        const N = small ? 70 : 150
        ctx.beginPath()
        for (let i = 0; i <= N; i++) {
          const u = i / N
          const xx = cx + ox + (u - 0.5) * 2 * spanX
          const yy = cy + oy - model.amp * ry * Math.sin(2 * Math.PI * model.n * u + phi)
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
        }
        ctx.save()
        ctx.shadowColor = \`rgba(220,255,120,\${0.75 * alpha})\`; ctx.shadowBlur = glow * (small ? 0.65 : 1)
        ctx.strokeStyle = \`rgba(214,255,120,\${alpha})\`
        ctx.lineWidth = Math.max(1, (small ? 1.3 : 1.5) + 1.5 * (1 - dy.focus) + 0.8 * (1 - dy.aux))
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.stroke()
        ctx.restore()
      } else {
        const sp = ctx.createRadialGradient(cx + ox, cy + oy, 0.5, cx + ox, cy + oy, sharp * 2.4)
        sp.addColorStop(0, \`rgba(232,255,150,\${alpha})\`)
        sp.addColorStop(0.45, \`rgba(206,255,120,\${alpha * 0.55})\`)
        sp.addColorStop(1, 'rgba(190,255,110,0)')
        ctx.fillStyle = sp
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sharp * 2.4, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sharp * 0.55, 0, Math.PI * 2)
        ctx.fillStyle = \`rgba(246,255,200,\${alpha})\`; ctx.fill()
      }
    }
    ctx.restore()

    facePath()
    ctx.strokeStyle = 'rgba(120,140,130,0.75)'; ctx.lineWidth = small ? 2 : 3; ctx.stroke()
    if (!square) {
      const bez = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry)
      bez.addColorStop(0, 'rgba(228,238,241,0.9)')
      bez.addColorStop(0.5, 'rgba(150,166,172,0.9)')
      bez.addColorStop(1, 'rgba(228,238,241,0.9)')
      ctx.strokeStyle = bez; ctx.lineWidth = 5
      ctx.beginPath(); ctx.arc(cx, cy, rx + 3.5, 0, Math.PI * 2); ctx.stroke()
    }
  }

`
replaceBetween('  /** 画圆形荧光屏', '  /** 面板旋钮：竖直拖动改值 */', screenFn)

// ── 2. 面板方屏几何 ──
replaceBetween(
  '    const scR = {',
  '    // ── 右侧竖排',
  `    const scR = { x: px + pw * 0.05, y: py + ph * 0.028, w: pw * 0.70, h: ph * 0.475 }
    ctx.beginPath(); ctx.roundRect(scR.x, scR.y, scR.w, scR.h, 6)
    ctx.fillStyle = '#3B434A'; ctx.fill()
    ctx.strokeStyle = '#262C31'; ctx.lineWidth = 1.2; ctx.stroke()
    for (const [cx2, cy2] of [[scR.x + 10, scR.y + 10], [scR.x + scR.w - 10, scR.y + 10], [scR.x + 10, scR.y + scR.h - 10], [scR.x + scR.w - 10, scR.y + scR.h - 10]]) {
      ctx.beginPath(); ctx.arc(cx2, cy2, 4, 0, Math.PI * 2); ctx.fillStyle = '#6E7A81'; ctx.fill()
      ctx.strokeStyle = 'rgba(230,238,241,0.5)'; ctx.lineWidth = 1; ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx2 - 2, cy2); ctx.lineTo(cx2 + 2, cy2); ctx.stroke()
    }
    const scr = {
      cx: scR.x + scR.w / 2, cy: scR.y + scR.h / 2,
      rx: scR.w / 2 - 8, ry: scR.h / 2 - 8,
    }
    drawScreenFace(ctx, scr, dy, model, tSec, { small: true, shape: 'square' })

`
)

// ── 3. 气泡指南：点击展开 ──
replaceBetween(
  '  function drawBubbleGuide(ctx, box, dy, model, cur) {',
  '  /** Tab2 主体：实机面板',
  `  function drawBubbleGuide(ctx, box, dy, model, cur) {
    setFont(ctx, 10.6, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('操作指南（点气泡展开）', box.x, box.y)
    setFont(ctx, 8.2); ctx.fillStyle = C.sub
    ctx.fillText('橙色＝你现在该做的一步', box.x, box.y + 15)

    const top = box.y + 34
    setFont(ctx, 8.2)
    const items = STEP_GUIDE.map((s) => ({ ...s, lines: wrapText(ctx, s.text, box.w - 46).slice(0, 3) }))
    const openN = dy.guideOpen || 0
    const heights = items.map((s) => (s.n === openN ? 30 + s.lines.length * 12.5 + 4 : 32))
    const sumH = heights.reduce((a, b) => a + b, 0)
    const gap = clamp((box.h - 34 - sumH) / (items.length - 1), 3, 18)

    let by = top
    items.forEach((s, i) => {
      const per = heights[i]
      const y = by
      by += per + gap
      const on = s.n === cur
      const open = s.n === openN
      // 气泡本体
      ctx.beginPath(); ctx.roundRect(box.x + 22, y, box.w - 22, per, 10)
      ctx.fillStyle = on ? '#FFF3E0' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#E2A33C' : '#DCE6EA'; ctx.lineWidth = on ? 1.7 : 1; ctx.stroke()
      // 指向面板的小尾巴
      const my2 = y + 16
      ctx.beginPath()
      ctx.moveTo(box.x + 22, my2 - 6); ctx.lineTo(box.x + 11, my2); ctx.lineTo(box.x + 22, my2 + 6)
      ctx.closePath()
      ctx.fillStyle = on ? '#FFF3E0' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#E2A33C' : '#DCE6EA'; ctx.stroke()
      // 序号
      ctx.beginPath(); ctx.arc(box.x + 34, y + 16, 9.5, 0, Math.PI * 2)
      ctx.fillStyle = on ? '#E2A33C' : open ? '#9FB2BA' : '#CBD8DD'; ctx.fill()
      setFont(ctx, 9.6, 'bold'); ctx.fillStyle = on || open ? '#fff' : '#5A6A72'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(s.n), box.x + 34, y + 16)
      // 标题
      setFont(ctx, 9.4, 'bold'); ctx.fillStyle = on ? '#B0741F' : '#33434B'
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(s.title, box.x + 50, y + 9)
      // 展开/收起提示
      setFont(ctx, 9.5, 'bold'); ctx.fillStyle = on ? '#B0741F' : '#8FA2AB'
      ctx.textAlign = 'right'; ctx.textBaseline = 'top'
      ctx.fillText(open ? '−' : '＋', box.x + box.w - 12, y + 8)
      // 正文：点开才显示
      if (open) {
        setFont(ctx, 8.2); ctx.fillStyle = '#54666F'; ctx.textAlign = 'left'
        s.lines.forEach((ln, k) => ctx.fillText(ln, box.x + 34, y + 28 + k * 12.5))
      }
      pushArea({
        n: \`bubble:\${s.n}\`, x: box.x + 22, y, w: box.w - 22, h: per,
        onClick: () => { dy.guideOpen = dy.guideOpen === s.n ? 0 : s.n },
      })
    })
  }

`
)

// ── 4. 底部：Y 输入只有一个孔 ──
replaceBetween(
  "    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#3F4F57'\n    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'\n    ctx.fillText('DC　AC　Y 输入'",
  "    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#3F4F57'\n    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'\n    ctx.fillText('X 输入'",
  `    setFont(ctx, 8.6, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('DC', px + pw * 0.098, botY - 5)
    ctx.fillText('AC', px + pw * 0.182, botY - 5)
    drawPlateSwitch(ctx, px + pw * 0.055, botY, pw * 0.17, 14, ['DC', 'AC'], dy.acdc === 'DC' ? 0 : 1, hlOf('acdc'),
      () => { dy.acdc = dy.acdc === 'DC' ? 'AC' : 'DC'; say(dy.acdc === 'AC' ? 'AC 耦合：去掉信号里的直流分量' : 'DC 耦合：直通，含直流分量') }, false)
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('Y 输入', px + pw * 0.345, botY - 5)
    drawBNC(ctx, px + pw * 0.345, botY + 7, pw * 0.032, '')

`
)

fs.writeFileSync(p, src)
console.log('patched ok, length', src.length)
