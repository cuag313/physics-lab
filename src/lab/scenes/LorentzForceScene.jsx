import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import SceneShell from '../ui/SceneShell'
import { beamPhysics } from './lorentzArt'

// 3D 演示仪按懒加载挂进 Tab2（整机仪器，用 3D 显示），不拖慢首屏
const Lorentz3DView = lazy(() => import('./Lorentz3DView'))

/**
 * LorentzForceScene — ⚡ 洛伦兹力与带电粒子偏转（J2433-1 洛伦兹力演示仪）
 *
 * 教学结构（按整改计划，与电场偏转场景对齐）：
 *  Tab1「符号板书」：黑板符号图——v、B、F 三向正交（B 用 ⊗/· 标纸面方向）、
 *    左手定则、向心力方程 → r、T 推导；目的/原理/结论/注意事项；末尾对照卡。
 *  Tab2「一台可操作的设备」：演示仪接好线，面板开关/旋钮/极性可操作；
 *    磁场段圆弧（r=mv/qB），电场段抛物线（类平抛）；读数按状态切换。
 *
 * 物理口径：v=√(2eU/m)，B=0.8mT·I，r=mv/(eB)，T=2πm/(eB)。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  pos: '#DE453F', neg: '#2C6FAF', gold: '#E2A33C', ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', red: '#C62828', green: '#2E7D32',
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function fitFont(ctx, text, maxW, size, weight = '') {
  let fs = size
  setFont(ctx, fs, weight)
  while (ctx.measureText(text).width > maxW && fs > 6.5) { fs -= 0.5; setFont(ctx, fs, weight) }
  return fs
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
function sup(n) { return String(n).split('').map((ch) => SUP[ch] || ch).join('') }
function sci(v, d = 2) {
  if (!Number.isFinite(v)) return '∞'
  if (Math.abs(v) < 1e-12) return '0'
  const sg = v < 0 ? '−' : ''
  const a = Math.abs(v), e = Math.floor(Math.log10(a)), m = a / 10 ** e
  return `${sg}${m.toFixed(d)}×10${sup(e)}`
}
function arrow(ctx, x1, y1, x2, y2, color, width = 1.6, head = 6) {
  ctx.strokeStyle = color; ctx.lineWidth = width
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  const ang = Math.atan2(y2 - y1, x2 - x1)
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45))
  ctx.closePath(); ctx.fillStyle = color; ctx.fill()
}
function wrapText(ctx, text, maxW) {
  const lines = []; let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch } else cur += ch
  }
  if (cur) lines.push(cur)
  return lines
}

export default function LorentzForceScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTab] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)

  const S = useRef({
    tab: 1,
    phase: 0,
    toast: null,
    // Tab2 设备状态
    closed: false,
    warm: 0,
    U: 150, Ud: 0, I: 1.2, pol: 1,
    eOn: false, bOn: false,
    mode: 'U',
    records: [],
    dragSlider: null,
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, { closed: false, warm: 0, U: 150, Ud: 0, I: 1.2, pol: 1, eOn: false, bOn: false, mode: 'U', records: [], phase: 0 })
    say('参数已复位')
  }

  // 状态判定
  function beamState(s) {
    if (!s.closed) return 'off'
    if (s.warm < 1) return 'warm'
    if (s.U < 60) return 'dark'
    if (s.bOn && s.I > 0.05) return 'circle'
    if (s.eOn && s.Ud > 5) return 'electric'
    return 'straight'
  }

  function measure(s) {
    const ph = beamPhysics(s.U, s.I)
    const live = s.closed && s.warm >= 1
    return { ...ph, D: ph.rCm * 2, live }
  }

  function layout(W, H) {
    const PAD = 10
    const palW = clamp(W * 0.19, 200, 240)
    const top = 50
    const stage = { x: PAD, y: top, w: W - palW - PAD * 3, h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
  }

  // ══════════════════════════════════════════════════════════
  //  Tab1：符号板书
  // ══════════════════════════════════════════════════════════
  function boardLayout(A) {
    const x0 = A.stage.x + 16, y0 = A.stage.y + 16
    const w = A.stage.w - 32, h = A.stage.h - 32
    const figW = clamp(w * 0.46, 360, 520)
    const textX = x0 + figW + 24, textW = w - figW - 24
    return { x0, y0, w, h, figW, textX, textW }
  }

  function drawBoardFigure(ctx, B) {
    const { x0, y0, figW } = B
    const cy = y0 + 120
    // ① 加速平行板（左右两片竖直陈列，电子加速用）
    const accX0 = x0 + 24, accX1 = x0 + figW * 0.24
    const vx = accX1 + 8, vy = cy
    const fx = x0 + figW * 0.62
    const halfGap = 38

    // 电子枪
    ctx.fillStyle = '#8C9AA2'
    ctx.beginPath(); ctx.roundRect(x0 - 2, cy - 8, 14, 16, 3); ctx.fill()
    ctx.strokeStyle = '#FF8A65'; ctx.lineWidth = 1.3
    ctx.beginPath()
    for (let i = 0; i <= 5; i++) { const x = x0 + 1 + i * 1.6, y = cy + (i % 2 ? -2 : 2); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) }
    ctx.stroke()

    // 加速平行板：左右竖直陈列
    for (const side of [-1, 1]) {
      const ax = side < 0 ? accX0 : accX1
      ctx.fillStyle = '#B9C6CD'
      ctx.beginPath(); ctx.roundRect(ax - 3, cy - halfGap, 6, halfGap * 2, 2); ctx.fill()
    }
    setFont(ctx, 10, 'bold'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = C.neg; ctx.fillText('−', accX0, cy)
    ctx.fillStyle = C.pos; ctx.fillText('+', accX1, cy)
    for (let i = 0; i < 3; i++) {
      const y = cy - halfGap + 14 + i * (halfGap - 14)
      arrow(ctx, accX0 + 6, y, accX1 - 6, y, 'rgba(37,110,190,0.55)', 1.2, 5)
    }
    setFont(ctx, 8.5); ctx.fillStyle = C.blue
    ctx.fillText('加速电压 U', (accX0 + accX1) / 2, cy - halfGap - 16)

    // 纸面坐标系：v 水平向右，B 垂直纸面（⊗ 向里），F 竖直向上
    // v 矢量
    arrow(ctx, vx, vy, vx + 70, vy, C.teal, 2, 7)
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.teal
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('v', vx + 84, vy - 14)
    // B：⊗ 表示穿进纸面（置于 v 箭头上方空白处，避开圆心与 F 箭头）
    const bx = vx + 24, by = vy - 44
    ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(bx - 4.5, by - 4.5); ctx.lineTo(bx + 4.5, by + 4.5)
    ctx.moveTo(bx + 4.5, by - 4.5); ctx.lineTo(bx - 4.5, by + 4.5)
    ctx.stroke()
    setFont(ctx, 8.5); ctx.fillStyle = C.blue; ctx.textAlign = 'center'
    ctx.fillText('B 向里（⊗）', bx, by + 20)
    // F 矢量（竖直向上，洛伦兹力指向圆心方向）
    arrow(ctx, fx, cy, fx, cy - 56, C.red, 2, 7)
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.red; ctx.textAlign = 'left'
    ctx.fillText('F = qv×B', fx + 14, cy - 52)

    // 圆心 / 半径示意：圆弧轨迹
    const pts = []
    const rpx = 64
    for (let i = 0; i <= 24; i++) {
      const th = Math.PI * 0.5 * (i / 24)
      pts.push({ x: fx - rpx + Math.sin(th) * rpx, y: cy - rpx + Math.cos(th) * rpx })
    }
    ctx.strokeStyle = '#F08A24'; ctx.lineWidth = 2.2
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke()
    // 圆心点
    ctx.beginPath(); ctx.arc(fx, cy - rpx, 3, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill()
    setFont(ctx, 8.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'
    ctx.fillText('圆心', fx + 6, cy - rpx - 4)
    // 半径标注
    arrow(ctx, fx, cy - rpx, fx, cy, '#888', 1.2, 4)
    setFont(ctx, 8.5); ctx.fillStyle = C.sub
    ctx.fillText('r', fx + 6, cy - rpx / 2)

    // 分区标签（上：① 加速板 / ② 磁场偏转；下：左手定则说明，互不重叠）
    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'center'
    ctx.fillText('① 加速板', (accX0 + accX1) / 2, cy + halfGap + 14)
    ctx.fillText('② 磁场偏转', fx, cy + halfGap + 14)
    setFont(ctx, 8.5); ctx.fillStyle = C.sub
    ctx.fillText('左手定则：四指 v（负电荷取反），掌心迎 B，拇指即 F', x0 + figW / 2, cy + halfGap + 32)
  }

  const BOARD = {
    purpose: '观察带电粒子垂直射入匀强磁场时的圆周运动：理解洛伦兹力始终垂直于速度、只改方向不做功，量出半径 r 随速度 v、磁场 B 的变化规律。',
    principle: [
      ['① 受力', '电子以 v 垂直射入磁场 B，受洛伦兹力 F = qvB；方向始终垂直于 v，由左手定则判定（电子带负电，四指取运动反方向）。'],
      ['② 向心力', 'F 不做功、速率不变，大小不变，恰好提供向心力：qvB = mv²/r。'],
      ['③ 半径与周期', '解得 r = mv/(qB)；周期 T = 2πm/(qB)，与速度 v 无关。'],
    ],
    conclusion: [
      'r ∝ mv/(qB)：v 越大（加速电压 U 越大）环越大；B 越大（励磁电流 I 越大）环越小。',
      '洛伦兹力永不做功：只改方向，速率不变；轨迹是圆弧（匀强场中为整圆）。',
    ],
    notes: ['v 必须与 B 垂直；平行入射时不受洛伦兹力；电子左手定则四指取反；两段实验分开做，别让电场和磁场同时起作用。'],
  }

  function drawBoardText(ctx, B) {
    const x = B.textX, w = B.textW
    let y = B.y0 + 6
    const secs = [
      { title: '🎯 实验目的', color: C.blue, lines: [BOARD.purpose] },
      { title: '📐 实验原理', color: C.green, lines: BOARD.principle },
      { title: '✅ 主要结论', color: C.gold, lines: BOARD.conclusion },
      { title: '⚠ 注意事项', color: C.red, lines: BOARD.notes },
    ]
    for (const sec of secs) {
      setFont(ctx, 10.5, 'bold'); ctx.fillStyle = sec.color
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(sec.title, x, y); y += 18
      for (const ln of sec.lines) {
        const head = Array.isArray(ln) ? ln[0] : null
        const body = Array.isArray(ln) ? ln[1] : ln
        if (head) { setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink; ctx.fillText(head, x, y); y += 14 }
        setFont(ctx, 8.6); ctx.fillStyle = '#37474F'
        for (const l of wrapText(ctx, body, w - 4)) { ctx.fillText(l, x, y); y += 13 }
        y += 4
      }
      y += 8
    }
    // 对照小卡
    const cy = B.y0 + B.h - 102
    ctx.fillStyle = '#F5F9F5'
    ctx.beginPath(); ctx.roundRect(x, cy, w, 86, 8); ctx.fill()
    ctx.strokeStyle = '#D7E4DA'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.green
    ctx.fillText('🔗 电场力 ↔ 洛伦兹力（上一节）', x + 12, cy + 12)
    setFont(ctx, 8.4); ctx.fillStyle = '#37474F'
    const cmp = [
      '电场力 F=qE：可做功，改变速度大小；轨迹是抛物线。',
      '洛伦兹力 F=qv×B：永不做功，只改方向；轨迹是圆。',
      '本场景只研究磁场作用下的圆周偏转。',
    ]
    cmp.forEach((t, i) => { ctx.fillText(t, x + 12, cy + 30 + i * 15) })
  }

  function drawBoard(ctx, A) {
    const B = boardLayout(A)
    ctx.beginPath(); ctx.roundRect(A.stage.x, A.stage.y, A.stage.w, A.stage.h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    drawBoardFigure(ctx, B)
    drawBoardText(ctx, B)
  }

  // ══════════════════════════════════════════════════════════
  //  Tab2：整机演示仪（3D 嵌入舞台）+ 右侧读数/参数面板
  // ══════════════════════════════════════════════════════════

  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  function drawBtn(ctx, x, y, w, h, label, tone, onClick, name) {
    const t = {
      primary: { bg: C.teal, bd: C.tealDark, fg: '#fff' },
      plain: { bg: '#F3F8F9', bd: '#D2E1E6', fg: '#205863' },
    }[tone] || { bg: '#fff', bd: '#ddd', fg: '#333' }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7)
    ctx.fillStyle = t.bg; ctx.fill(); ctx.strokeStyle = t.bd; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = t.fg
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    fitFont(ctx, label, w - 8, 9.5, 'bold')
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5)
    pushArea({ n: name || 'btn', x, y, w, h, onClick })
  }

  function drawSlider(ctx, { x, y, w, ratio, onChange, name }) {
    ctx.beginPath(); ctx.roundRect(x, y - 3, w, 6, 3); ctx.fillStyle = '#DCE4E8'; ctx.fill()
    ctx.beginPath(); ctx.roundRect(x, y - 3, Math.max(3, clamp(ratio, 0, 1) * w), 6, 3); ctx.fillStyle = C.teal; ctx.fill()
    const kx = x + clamp(ratio, 0, 1) * w
    ctx.beginPath(); ctx.arc(kx, y, 6.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
    ctx.strokeStyle = C.teal; ctx.lineWidth = 1.6; ctx.stroke()
    pushArea({ n: name, x: x - 10, y: y - 14, w: w + 20, h: 28, drag: 'slider', setX: (mx) => onChange(clamp((mx - x) / w, 0, 1)) })
  }

  function drawDevicePanel(ctx, A, s) {
    const x = A.pal.x, w = A.pal.w, y = A.pal.y, h = A.pal.h
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    let ky = y + 14
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('设备面板', x + 12, ky); ky += 26

    drawBtn(ctx, x + 12, ky, w - 24, 30, s.closed ? '⏻ 断开电源' : '⏻ 合上电源', s.closed ? 'plain' : 'primary',
      () => {
        s.closed = !s.closed
        if (s.closed) say('电源接通，预热后电子束射出')
        else { s.warm = 0; say('电源断开，束熄灭') }
      }, 'diyPower')
    ky += 40

    // 实验模式开关：偏转（电场）/ 励磁（磁场）
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub
    ctx.fillText('实验段', x + 12, ky); ky += 16
    const sw = [
      { k: 'eOn', label: '偏转（电场）', on: s.eOn, onClick: () => { s.eOn = !s.eOn; if (s.eOn) s.bOn = false } },
      { k: 'bOn', label: '励磁（磁场）', on: s.bOn, onClick: () => { s.bOn = !s.bOn; if (s.bOn) s.eOn = false } },
    ]
    sw.forEach((item, i) => {
      const px = x + 10 + i * ((w - 24) / 2)
      const on = item.on
      ctx.beginPath(); ctx.roundRect(px, ky, (w - 24) / 2 - 6, 26, 7)
      ctx.fillStyle = on ? C.teal : '#F3F8F9'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D2E1E6'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 8.6, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(item.label, px + ((w - 24) / 2 - 6) / 2, ky + 13)
      pushArea({ n: `diySw:${item.k}`, x: px, y: ky, w: (w - 24) / 2 - 6, h: 26, onClick: item.onClick })
    })
    ky += 34

    // 极性（仅电场段有效）
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('电场极性', x + 12, ky); ky += 16
    const pols = [[1, '上板 +'], [-1, '上板 −']]
    pols.forEach(([v, label], i) => {
      const px = x + 10 + i * ((w - 24) / 2)
      const on = s.pol === v
      ctx.beginPath(); ctx.roundRect(px, ky, (w - 24) / 2 - 6, 26, 7)
      ctx.fillStyle = on ? C.teal : '#F3F8F9'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D2E1E6'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + ((w - 24) / 2 - 6) / 2, ky + 13)
      pushArea({ n: `diyPol:${v}`, x: px, y: ky, w: (w - 24) / 2 - 6, h: 26, onClick: () => { s.pol = v } })
    })
    ky += 34

    // 参数滑块
    const rows = [
      { name: 'diyU', label: '加速极电压 U', val: s.U, min: 60, max: 250, step: 10, fmt: (v) => `${Math.round(v)} V`, set: (v) => { s.U = v } },
      { name: 'diyUd', label: '偏转板电压 Ud', val: s.Ud, min: 0, max: 300, step: 10, fmt: (v) => `${Math.round(v)} V`, set: (v) => { s.Ud = v } },
      { name: 'diyI', label: '励磁电流 I', val: s.I, min: 0, max: 2.5, step: 0.1, fmt: (v) => `${v.toFixed(1)} A`, set: (v) => { s.I = v } },
    ]
    rows.forEach((r) => {
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'
      ctx.fillText(r.label, x + 12, ky)
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
      ctx.fillText(r.fmt(r.val), x + w - 12, ky); ctx.textAlign = 'left'
      ky += 12
      drawSlider(ctx, {
        x: x + 12, y: ky + 8, w: w - 24, ratio: (r.val - r.min) / (r.max - r.min), name: r.name,
        onChange: (ratio) => {
          const raw = r.min + ratio * (r.max - r.min)
          const v = Math.round(raw / r.step) * r.step
          r.set(clamp(+v.toFixed(4), r.min, r.max)); s.phase = 0
        },
      })
      ky += 30
    })

    // 读数卡（按状态切换）
    const st = beamState(s)
    const m = measure(s)
    const ry = y + h - 168
    ctx.fillStyle = 'rgba(246,251,249,0.97)'
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 156, 8); ctx.fill()
    ctx.strokeStyle = '#CFE5E0'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.tealDark
    ctx.fillText(liveLabel(st), x + 20, ry + 10)
    if (st === 'off' || st === 'warm' || st === 'dark') {
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      ctx.fillText('合上电源、预热、提高加速电压后，这里显示速度、场强与轨迹量。', x + 20, ry + 30)
      return
    }
    if (st === 'circle') {
      setFont(ctx, 12, 'bold'); ctx.fillStyle = C.red
      ctx.fillText(`r = ${m.rCm > 9 ? '—' : m.rCm.toFixed(2)} cm`, x + 20, ry + 28)
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      ctx.fillText(`v = ${sci(m.v)} m/s`, x + 20, ry + 50)
      ctx.fillText(`B = ${(m.B * 1000).toFixed(2)} mT`, x + 20, ry + 66)
      ctx.fillText(`D = ${m.rCm > 9 ? '—' : m.D.toFixed(2)} cm`, x + 20, ry + 82)
      ctx.fillText(`T = ${(m.T * 1e9).toFixed(1)} ns（与 v 无关）`, x + 20, ry + 98)
      ctx.fillText('洛伦兹力作向心力：轨迹是圆，速率不变', x + 20, ry + 120)
    } else if (st === 'electric') {
      setFont(ctx, 12, 'bold'); ctx.fillStyle = C.red
      ctx.fillText('类平抛（电场偏转）', x + 20, ry + 28)
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      ctx.fillText(`v = ${sci(m.v)} m/s`, x + 20, ry + 50)
      ctx.fillText('板内抛物线，出板后沿出射方向直线', x + 20, ry + 66)
      ctx.fillText('极性决定朝哪边偏；换极性轨迹镜像', x + 20, ry + 82)
      ctx.fillText('与上一节「电场偏转」同一物理模型', x + 20, ry + 100)
    } else {
      setFont(ctx, 12, 'bold'); ctx.fillStyle = C.red
      ctx.fillText('匀速直线', x + 20, ry + 28)
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      ctx.fillText(`v = ${sci(m.v)} m/s`, x + 20, ry + 50)
      ctx.fillText('未加场：电子走一条直线', x + 20, ry + 66)
    }
  }

  function liveLabel(st) {
    return { off: '未通电', warm: '预热中', dark: '电压过低', straight: '匀速直线', circle: '磁场 ⊗ 圆周', electric: '电场 抛物线' }[st]
  }

  // ── 主渲染（Canvas 板书 + 右侧面板；3D 仪器叠在舞台上） ─────
  function render(R2) {
    const ctx = R2.ctx, W = R2.W, H = R2.H
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    const A = layout(W, H)
    if (s.tab === 1) drawBoard(ctx, A)
    else drawDevicePanel(ctx, A, s)

    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + A.stage.h - 34
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }

    canvasRef.current._dbg = (() => {
      const st = beamState(s)
      const dbg = { tab: s.tab, phase: s.phase, state: st, areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
      if (s.tab === 2) {
        const m = measure(s)
        dbg.diy = { closed: s.closed, particle: 'electron', pol: s.pol, eOn: s.eOn, bOn: s.bOn, params: { U: s.U, Ud: s.Ud, I: s.I }, result: { rCm: m.rCm, v: m.v, B: m.B, T: m.T } }
      }
      return dbg
    })()
  }

  const renderRef = useRef(null)
  renderRef.current = render
  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    const resize = () => {
      cvs.width = cvs.clientWidth * devicePixelRatio
      cvs.height = cvs.clientHeight * devicePixelRatio
      R2.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      R2.W = cvs.clientWidth; R2.H = cvs.clientHeight
    }
    resize(); cvs._R = R2
    let last = performance.now(), raf = 0
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now
      const s = S.current
      if (s.closed) s.warm = Math.min(1, s.warm + dt / 2)
      if (s.warm >= 1) s.phase = (s.phase + dt / 0.16) % 1
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  function getPos(e) {
    const cvs = canvasRef.current
    const r = cvs.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  function handleDown(e) {
    if (e.button !== 0) return
    const s = S.current
    const { x, y } = getPos(e)
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.drag === 'slider') { s.dragSlider = a; a.setX(x); return }
      if (a.onClick) { a.onClick(); return }
    }
  }
  function handleMove(e) {
    const s = S.current
    const { x } = getPos(e)
    if (s.dragSlider) s.dragSlider.setX(x)
  }
  function handleUp() { S.current.dragSlider = null }

  const purposeText = S.current.tab === 1 ? BOARD.purpose : '把演示仪接好线：合电源预热，调加速电压打出电子束；开励磁看束绕成圆环，或开偏转看电场抛物线。'
  const desc = S.current.tab === 1
    ? '电子垂直射入匀强磁场，受洛伦兹力 F=qvB，方向始终垂直于 v：只改方向、不做功，轨迹是圆；r=mv/(qB)，T=2πm/(qB)。'
    : '操作演示仪：合电源 → 加速出束 → 开励磁成环（或开偏转弯弧）；调 U、Ud、I 与极性，看半径/偏转向怎么变。'

  return (
    <SceneShell
      title="洛伦兹力与带电粒子偏转"
      tab={S.current.tab}
      onTabChange={(t) => { S.current.tab = t; S.current.phase = 0; setTab(t); forceUpdate((n) => n + 1) }}
      tab1Label="📊 符号板书"
      tab2Label="🔧 设备操作"
      onReset={reset}
      purpose={purposeText}
      desc={desc}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={{
        phenomenon: '磁场越强环越小，速度越大环越大；洛伦兹力始终垂直于 v，速率不变。',
        formula: 'r = mv/(qB)，T = 2πm/(qB)（与 v 无关）',
        summary: '洛伦兹力永不做功，只把电子的速度方向扳成圆周；r 随 v 增大、随 B 减小。',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        onMouseDown={handleDown}
        onMouseMove={handleMove}
        onMouseUp={handleUp}
        onMouseLeave={handleUp}
      />
      {/* Tab2：整机演示仪以 3D 嵌入舞台左侧（与右侧面板并排） */}
      {S.current.tab === 2 && (
        <div style={{
          position: 'absolute', left: 10, top: 50, bottom: 14,
          right: 262, minWidth: 320,
          borderRadius: 12, overflow: 'hidden', background: '#101519',
          border: '1px solid #2b363d',
        }}>
          <Suspense fallback={<div style={{ color: '#8fa4b4', fontSize: 12, padding: 16 }}>3D 演示仪加载中…</div>}>
            <Lorentz3DView st={S.current} embed onClose={() => {}} />
          </Suspense>
        </div>
      )}
    </SceneShell>
  )
}
