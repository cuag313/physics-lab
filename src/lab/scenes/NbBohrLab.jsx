/**
 * NbBohrLab.jsx — 「玻尔氢原子能级与光谱」Tab2 自己动手 · 氢原子光谱观测台
 *
 * 设计：720 × 480（与 NbRutherfordLab / NbPhotoelectricLab 一致）。左侧为写实实验场景（侧视实物示意，
 * 比例 ≈ 5.2 px/cm：氢放电管总长 ≈ 27 cm、平行光管长 17.7 cm、读数望远镜 ≈ 22 cm、高压电源 16×11.5 cm），
 * 右侧为器材台（4 件器材按顺序装配，1:1 实物还原的写实画法）。
 *
 * 实验台（从左到右）：
 *   ① 氢放电管（光谱管）  θTUBE: x = −204，玻璃管两端为电极帽、中间为细毛细管（φ≈1.2 mm），装在支架上
 *   ② 高压电源（约 10 kV，红/黑高压线接放电管两端） ④ 装好后氢气放电，毛细管发粉紫色光
 *   ③ 平行光管 + 光栅（600 条/mm 透射光栅，d = 1666.7 nm） 在光栅中心 GRAT = (−12, 10)
 *   ④ 读数望远镜（放在可绕光栅转动的臂上，转角 θ ∈ [10°, 30°]）
 *
 * 物理（模型见 bohrModel.js）：
 *   光栅方程 d·sinθ = kλ（k = 1）→ 望远镜转角 θ 处测得的波长 λ测 = d·sinθ；
 *   四条可见巴尔末线（由 E_n = −13.6/n² eV 推出）：
 *     Hδ 410.2 nm（n=6→2，14.25°） Hγ 434.1 nm（n=5→2，15.09°） Hβ 486.2 nm（n=4→2，16.97°） Hα 656.4 nm（n=3→2，23.20°）
 *   对准某条谱线（±0.32°）时目镜视场里看到对应颜色的亮线，并自动记入「已测谱线」；4 条全记录后给出结论
 *   （由 λ测 反算 R = 1/[λ(1/2² − 1/n²)] ≈ 1.097×10⁷ m⁻¹，与公认值偏差 < 0.1%）。
 *
 * 交互与 DOM 约定（QA 用）：
 *   .res-canvas canvas 画布；.res-bench 侧栏；.res-bench [data-role="status"] 状态；[data-role="records"] 已测记录；[data-role="conclusion"] 结论
 *   [data-act="build"] 装配下一件（仅 build 阶段）；[data-act="drive"] 自动扫描/暂停/继续/再扫一次；[data-act="rewind"] 回到起点；.res-reset 重新开始
 *   .res-bench .res-slider[data-role="theta"] 望远镜转角滑块（range 10..30, step 0.1）；.res-part[data-part="tube"|"power"|"grating"|"scope"] 器材卡
 *   画布热区：build 阶段点亮虚线框装对应器材；run 阶段望远镜只受滑块/自动扫描控制（画布不做拖动）
 */
import { useEffect, useRef, useState } from 'react'
import {
  BALMER_NAMES,
  DIFF_ORDER,
  GRATING_D_NM,
  GRATING_LINES_PER_MM,
  R_ACCEPTED,
  SCAN_DURATION,
  THETA_MAX,
  THETA_MIN,
  THETA_SCAN_MAX,
  THETA_STEP,
  balmerRydbergCheck,
  balmerVisibleLines,
  matchBalmer,
  regionOf,
  wavelengthFromAngleDeg,
} from './bohrModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'
const BALMER = balmerVisibleLines()
const SCAN_SPEED = (THETA_SCAN_MAX - THETA_MIN) / SCAN_DURATION // °/s
const HB_TXT = { Hα: '#FF8A80', Hβ: '#80DEEA', Hγ: '#9FA8DA', Hδ: '#CE93D8' }
const HB_WEIGHT = { Hα: 1.0, Hβ: 0.52, Hγ: 0.38, Hδ: 0.26 } // 相对光强（示意）
const SIGMA_NM = 4.2

/* ---------------- 布局常量（设计坐标 720×480，中心为原点） ---------------- */
const ORDER = ['tube', 'power', 'grating', 'scope']
const CHART = { x: -344, y: -180, w: 330, h: 82 }
const READ = { x: -6, y: -180, w: 350, h: 82 }
const MAT = { x0: -338, x1: 338, y0: -94, y1: 98 }
const AXIS_Y = 10 // 光轴高度
const TUBE = { x: -204, top: -60, bot: 80 }
const POWER = { x: -334, y: 26, w: 82, h: 60 }
const GRAT = { x: -12, y: 10, r: 15.5 }
const ARC_R = 150
const EYEP = { x: 258, y: -44, r: 30 }
const LAM_X0 = 390
const LAM_X1 = 690
const CHART_BOX = { x0: CHART.x + 36, x1: CHART.x + CHART.w - 10, y0: CHART.y + 22, y1: CHART.y + CHART.h - 14 }

const PART_INFO = {
  tube: { name: '氢放电管', short: '氢放电管', desc: '玻璃管内封有稀薄氢气，两端为电极、中间为细毛细管', tip: '装在最左边：玻璃管里封着稀薄氢气，管内两端是电极，中间细毛细管是发光区' },
  power: { name: '高压电源', short: '高压电源', desc: '约 10 kV 高压：红、黑高压线接放电管两端电极', tip: '装在放电管左边：两根高压线接到放电管两端电极，接通后管内氢气放电，毛细管发粉紫色光' },
  grating: { name: '平行光管 + 光栅', short: '光管+光栅', desc: '平行光管（狭缝+透镜）+ 600 条/mm 透射光栅：d·sinθ = kλ', tip: '装在放电管右边：狭缝取出一条细光束，透镜把它变成平行光，垂直照到 600 条/mm 的透射光栅上' },
  scope: { name: '读数望远镜', short: '读数望远镜', desc: '可绕光栅转动的望远镜：转到角度 θ 才看到对应谱线，λ = d·sinθ', tip: '装在光栅右侧的转臂上：转动望远镜，对准哪条谱线，目镜里就出现哪条彩色亮线' },
}
const ORDER_TEXT = '① 氢放电管 → ② 高压电源 → ③ 平行光管+光栅 → ④ 读数望远镜'
const NEXT_BTN = {
  tube: '装「氢放电管」',
  power: '装「高压电源」',
  grating: '装「平行光管 + 光栅」',
  scope: '装「读数望远镜」',
}
const INSTALL_MSG = {
  tube: '✓ 氢放电管装好了 —— 玻璃管里封着稀薄氢气，两端有金属电极，中间的细毛细管是发光区；高压电源还没接，管子在“熄着”。',
  power: '✓ 高压电源装好了 —— 红、黑两根高压线接到放电管两端电极。约 10 kV 高压使管内稀薄氢气放电，毛细管发出粉紫色光（被激发的氢原子发光）。',
  grating: '✓ 平行光管 + 光栅装好了 —— 放电管毛细管的光经狭缝和平行光管变成平行光，垂直照到 600 条/mm 的透射光栅上，不同波长的光按 d·sinθ = kλ 向不同角度衍射。',
}
const READY_MSG = '✓ 四件器材全部装好，放电管已点燃！光栅把放电管的光按波长色散开。点「▶ 自动扫描谱线」让望远镜从 10° 转到 27° 找谱线（对准时目镜视场会亮起彩色亮线并自动记录）；也可以直接拖「望远镜转角 θ」逐条对准。'
const INIT_MSG = '按顺序装配：① 氢放电管 → ② 高压电源 → ③ 平行光管+光栅 → ④ 读数望远镜（点右侧橙色「▶」按钮，或点画布上亮着的虚线框）。装好后用光栅分光计测氢原子的可见光谱线。'
const GHOST_RECT = {
  tube: [-204, 10, 70, 156],
  power: [-293, 56, 94, 70],
  grating: [-82, 24, 160, 132],
  scope: [74, -8, 130, 76],
}
const GHOST_TXT = {
  tube: ['① 氢放电管', '点此安装'],
  power: ['② 高压电源', '点此安装'],
  grating: ['③ 平行光管+光栅', '点此安装'],
  scope: ['④ 读数望远镜', '点此安装'],
}
const GHOST_COL = { tube: '#FFB74D', power: '#FFB74D', grating: '#FFB74D', scope: '#FFB74D' }

/* ---------------- 状态 ---------------- */
function makeState() {
  return {
    phase: 'build', // 'build' 装配 4 件器材 → 'run' 点燃放电管，扫描/读谱
    installed: { tube: false, power: false, grating: false, scope: false },
    theta: THETA_MIN, // 望远镜转角 / °（从光栅中心沿光轴 +x 方向向上转）
    running: false, // 自动扫描中
    completed: false, // 4 条可见巴尔末线全部记录
    records: [], // [{ name, nHi, nLo, lambdaNm, thetaDeg, dE, color }]
    msg: INIT_MSG,
    clock: 0,
  }
}

function recordLine(s, m) {
  if (s.records.some(r => r.name === m.name)) return false
  s.records.push({ name: m.name, nHi: m.nHi, nLo: m.nLo, lambdaNm: m.lambdaNm, thetaDeg: m.thetaDeg, dE: m.dE, color: m.color })
  s.records.sort((a, b) => a.nHi - b.nHi) // Hα, Hβ, Hγ, Hδ
  return true
}

/** 自动扫描一步：向大角度方向转动望远镜，对准谱线即自动记录；4 条找齐即停 */
function stepScan(s, dt) {
  if (!s.running) return
  s.theta += SCAN_SPEED * dt
  if (s.theta >= THETA_SCAN_MAX) s.theta = THETA_SCAN_MAX
  const m = matchBalmer(s.theta)
  if (m && recordLine(s, m)) {
    const meas = wavelengthFromAngleDeg(s.theta)
    s.msg = `🎯 对准 ${m.name}：θ = ${s.theta.toFixed(1)}°，测得 λ = d·sinθ = ${meas.toFixed(1)} nm（${m.colorName}）；${m.name} 对应 n=${m.nHi}→2，ΔE = ${m.dE.toFixed(2)} eV，理论 λ = ${m.lambdaNm.toFixed(1)} nm。已记入「已测谱线」。`
    if (s.records.length >= BALMER.length) {
      s.running = false
      s.completed = true
      s.msg = '扫描完成：4 条可见谱线全部找到（Hδ 410 nm、Hγ 434 nm、Hβ 486 nm、Hα 656 nm），都是 n=3、4、5、6 → n=2 的跃迁 —— 见结论。'
      return
    }
  }
  if (s.theta >= THETA_SCAN_MAX) {
    s.running = false
    s.completed = s.records.length >= BALMER.length
    s.msg = s.completed
      ? '扫描完成：4 条可见谱线全部找到 —— 见结论。'
      : `已扫到 θ = ${THETA_SCAN_MAX}°，找到 ${s.records.length}/4 条谱线。可拖「望远镜转角 θ」回到 14°–23° 之间用手动对准漏掉的谱线。`
  }
}

/* ---------------- 画布小工具 ---------------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function rad(deg) {
  return (deg * Math.PI) / 180
}
function dirOf(deg) {
  return { x: Math.cos(rad(deg)), y: -Math.sin(rad(deg)) }
}
/** hex 颜色 → rgba 字符串 */
function hexA(hex, a) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
function txt(ctx, s, x, y, { fs = 8, color = '#CFD8DC', weight = 600, align = 'left', base = 'middle', alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
  ctx.restore()
}
function fitFs(ctx, s, maxW, fs, weight = 600) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(5, (fs * maxW) / w) : fs
}
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CFD8DC', bg = 'rgba(10,18,24,0.88)', stroke = 'rgba(120,160,185,0.35)', pad = 6 } = {}) {
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + pad * 2
  const h = fs + 6
  rr(ctx, x - w / 2, y - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#14202B')
  g.addColorStop(0.5, '#0E1821')
  g.addColorStop(1, '#090F15')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  // 顶部冷色灯光 + 墙面竖缝
  const rg = ctx.createRadialGradient(-60, -190, 10, -60, -190, 420)
  rg.addColorStop(0, 'rgba(130,190,235,0.10)')
  rg.addColorStop(1, 'rgba(130,190,235,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
  ctx.fillStyle = 'rgba(90,140,180,0.06)'
  for (let x = -300; x <= 300; x += 150) ctx.fillRect(x, top, 2, bot - top)
}
function drawDeskAndMat(ctx) {
  // 夜间实验室的木质实验台
  const dx = -352
  const dy = -100
  const dw = 704
  const dh = 268
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 8
  const wood = ctx.createLinearGradient(0, dy, 0, dy + dh)
  wood.addColorStop(0, '#7A5638')
  wood.addColorStop(0.14, '#5E412A')
  wood.addColorStop(0.24, '#3F2B1C')
  wood.addColorStop(1, '#2A1C12')
  rr(ctx, dx, dy, dw, dh, 10)
  ctx.fillStyle = wood
  ctx.fill()
  ctx.restore()
  // 台面高光
  const hi = ctx.createLinearGradient(0, dy, 0, dy + 45)
  hi.addColorStop(0, 'rgba(255,220,170,0.22)')
  hi.addColorStop(1, 'rgba(255,220,170,0)')
  rr(ctx, dx + 2, dy + 1, dw - 4, 44, 8)
  ctx.fillStyle = hi
  ctx.fill()
  // 木纹
  ctx.save()
  ctx.globalAlpha = 0.14
  for (let i = 0; i < 9; i++) {
    const y = dy + dh - 118 + i * 11
    ctx.beginPath()
    ctx.moveTo(dx + 14, y)
    ctx.bezierCurveTo(dx + dw * 0.3, y + 2, dx + dw * 0.6, y - 2, dx + dw - 14, y + 1)
    ctx.strokeStyle = '#1A0F08'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
  // 防滑橡胶垫
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 8)
  const mat = ctx.createLinearGradient(0, MAT.y0, 0, MAT.y1)
  mat.addColorStop(0, '#1B2C3B')
  mat.addColorStop(0.5, '#14222E')
  mat.addColorStop(1, '#0F1A24')
  ctx.fillStyle = mat
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,150,180,0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 垫面细纹
  ctx.save()
  ctx.globalAlpha = 0.5
  ctx.strokeStyle = 'rgba(90,130,160,0.10)'
  ctx.lineWidth = 1
  for (let x = MAT.x0 + 14; x < MAT.x1; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x, MAT.y0 + 4)
    ctx.lineTo(x, MAT.y1 - 4)
    ctx.stroke()
  }
  ctx.restore()
  // 右侧台面烫印
  txt(ctx, '氢原子光谱观测台 · 侧视实物示意（光栅 600 条/mm · 1 px ≈ 2 mm）', MAT.x1 - 10, MAT.y1 + 36, { fs: 8.2, color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
}
function drawDarkCard(ctx, c) {
  ctx.save()
  rr(ctx, c.x, c.y, c.w, c.h, 8)
  ctx.fillStyle = 'rgba(8,18,27,0.95)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,165,205,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
}
function inGhost(rect, p) {
  const [cx, cy, w, h] = rect
  return Math.abs(p.x - cx) <= w / 2 && Math.abs(p.y - cy) <= h / 2
}
function drawGhostBox(ctx, rect, lines, clock, color) {
  const [cx, cy, w, h] = rect
  ctx.save()
  const pulse = 0.55 + 0.35 * Math.sin(clock * 4.2)
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 9)
  ctx.fillStyle = `rgba(255,174,60,${0.08 + 0.04 * pulse})`
  ctx.fill()
  ctx.setLineDash([5, 4])
  ctx.lineDashOffset = -clock * 14
  ctx.strokeStyle = `rgba(255,183,77,${0.55 + 0.35 * pulse})`
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.setLineDash([])
  // 序号圆 + 器材名
  const fs = fitFs(ctx, lines[0], w - 22, 10.5, 800)
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(lines[0]).width
  const cyT = cy - 6
  rr(ctx, cx - tw / 2 - 9, cyT - 9, tw + 18, 18, 9)
  ctx.fillStyle = 'rgba(24,16,6,0.82)'
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(lines[0], cx, cyT + 0.5)
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle = 'rgba(255,224,178,0.85)'
  ctx.fillText(lines[1], cx, cy + 10)
  ctx.restore()
}

/* ================= 器材绘制 ================= */

/** ② 高压电源（氢光谱灯专用，约 10 kV） */
function drawHvPower(ctx, on, clock) {
  const P = POWER
  ctx.save()
  // 投影
  rr(ctx, P.x + 4, P.y + 5, P.w, P.h, 6)
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fill()
  // 机箱
  const g = ctx.createLinearGradient(0, P.y, 0, P.y + P.h)
  g.addColorStop(0, '#5C7382')
  g.addColorStop(0.45, '#33454F')
  g.addColorStop(1, '#19252D')
  rr(ctx, P.x, P.y, P.w, P.h, 6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0B1218'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 顶部倒角高光
  rr(ctx, P.x + 5, P.y + 2.5, P.w - 10, 4.5, 2.2)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fill()
  // 前面板
  rr(ctx, P.x + 6, P.y + 11, P.w - 12, P.h - 17, 4)
  ctx.fillStyle = '#0E181F'
  ctx.fill()
  ctx.strokeStyle = 'rgba(140,170,190,0.32)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 铭牌
  txt(ctx, '氢光谱灯电源', P.x + P.w / 2, P.y + 18.5, { fs: 6.6, color: '#CFE3F0', weight: 800, align: 'center' })
  // 电压警示
  txt(ctx, '~10 kV', P.x + 11, P.y + 31, { fs: 9.6, color: '#FFD54F', weight: 900 })
  ctx.save()
  ctx.fillStyle = '#FFB300'
  ctx.beginPath()
  ctx.moveTo(P.x + 42.5, P.y + 24.5)
  ctx.lineTo(P.x + 46.5, P.y + 24.5)
  ctx.lineTo(P.x + 44.5, P.y + 28.2)
  ctx.lineTo(P.x + 47, P.y + 28.2)
  ctx.lineTo(P.x + 42.5, P.y + 35)
  ctx.lineTo(P.x + 44, P.y + 30.2)
  ctx.lineTo(P.x + 41.2, P.y + 30.2)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // 指示灯
  ctx.beginPath()
  ctx.arc(P.x + 55, P.y + 30.5, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#69F0AE' : '#3A4A54'
  ctx.fill()
  if (on) {
    const gl = ctx.createRadialGradient(P.x + 55, P.y + 30.5, 0.5, P.x + 55, P.y + 30.5, 9)
    gl.addColorStop(0, `rgba(105,240,174,${0.55 + 0.25 * Math.sin(clock * 6)})`)
    gl.addColorStop(1, 'rgba(105,240,174,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.arc(P.x + 55, P.y + 30.5, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  // 电源开关（翘板）
  rr(ctx, P.x + 63, P.y + 23.5, 12.5, 20, 2.6)
  ctx.fillStyle = '#1E2A32'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 0.8
  ctx.stroke()
  rr(ctx, P.x + 64.8, on ? P.y + 24.8 : P.y + 33.8, 8.9, 8.2, 2)
  ctx.fillStyle = on ? '#EF5350' : '#90A4AE'
  ctx.fill()
  txt(ctx, on ? 'ON' : 'OFF', P.x + 69.2, P.y + 47.4, { fs: 5.4, color: on ? '#FF8A80' : 'rgba(160,185,200,0.7)', weight: 800, align: 'center' })
  txt(ctx, 'POWER', P.x + 22, P.y + 46, { fs: 5.8, color: 'rgba(160,190,210,0.75)', weight: 800 })
  // 散热格栅
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(P.x + 11 + i * 4.5, P.y + 51)
    ctx.lineTo(P.x + 11 + i * 4.5, P.y + 60)
    ctx.stroke()
  }
  // 顶部两接线柱：红（左）/ 黑（右）
  for (const [tx, col, hi] of [[-296, '#D32F2F', '#FF8A80'], [-266, '#263238', '#90A4AE']]) {
    rr(ctx, tx - 4, P.y - 7.5, 8, 8.5, 2)
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(tx, P.y - 8.5, 3.8, 0, Math.PI * 2)
    ctx.fillStyle = hi
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  ctx.restore()
}

/** 高压导线（红 → 放电管下端电极，黑 → 上端电极） */
function drawHvWires(ctx, clock) {
  const tx = TUBE.x
  ctx.save()
  ctx.lineCap = 'round'
  // 红线
  ctx.beginPath()
  ctx.moveTo(-296, POWER.y - 10)
  ctx.bezierCurveTo(-290, POWER.y - 34, -226, POWER.y - 14, tx - 7, 72)
  ctx.strokeStyle = '#B71C1C'
  ctx.lineWidth = 3.2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,138,128,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 黑线（向上绕过放电管顶部接到上端电极）
  ctx.beginPath()
  ctx.moveTo(-266, POWER.y - 10)
  ctx.bezierCurveTo(-262, -36, -244, -64, tx + 2, -53)
  ctx.strokeStyle = '#0D151B'
  ctx.lineWidth = 3.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  void clock
}

/** ① 氢放电管（光谱管，竖直安装，长约 26 cm） */
function drawTube(ctx, lit, clock) {
  const tx = TUBE.x
  ctx.save()
  // 支架底座
  rr(ctx, tx - 24, 79, 48, 9, 3)
  const bg = ctx.createLinearGradient(0, 79, 0, 88)
  bg.addColorStop(0, '#3B4A56')
  bg.addColorStop(1, '#12191F')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#080D11'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 立杆（在管左侧）
  rr(ctx, tx - 27, -46, 4.5, 130, 2)
  const rg = ctx.createLinearGradient(tx - 27, 0, tx - 22.5, 0)
  rg.addColorStop(0, '#7F909D')
  rg.addColorStop(0.5, '#3A4853')
  rg.addColorStop(1, '#1A242C')
  ctx.fillStyle = rg
  ctx.fill()
  // 两个夹臂（夹住上下两端的玻璃泡）
  for (const cy of [-36, 56]) {
    rr(ctx, tx - 24, cy - 2.5, 15, 5, 2)
    ctx.fillStyle = '#465764'
    ctx.fill()
    ctx.strokeStyle = '#10181E'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  // 点亮时的整体光晕
  if (lit) {
    const flick = 0.9 + 0.1 * Math.sin(clock * 15)
    ctx.save()
    const gl = ctx.createRadialGradient(tx, AXIS_Y, 2, tx, AXIS_Y, 68)
    gl.addColorStop(0, `rgba(255,120,225,${0.34 * flick})`)
    gl.addColorStop(0.5, `rgba(224,64,251,${0.16 * flick})`)
    gl.addColorStop(1, 'rgba(224,64,251,0)')
    ctx.fillStyle = gl
    ctx.beginPath()
    ctx.ellipse(tx, AXIS_Y, 68, 96, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  // 玻璃管三段：上泡、毛细管、下泡
  const drawGlassPart = (x, y, w, h, r) => {
    rr(ctx, x, y, w, h, r)
    if (lit) {
      const g = ctx.createLinearGradient(0, y, 0, y + h)
      g.addColorStop(0, 'rgba(255,190,238,0.92)')
      g.addColorStop(0.5, 'rgba(232,124,235,0.88)')
      g.addColorStop(1, 'rgba(190,100,230,0.9)')
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,225,250,0.95)'
      ctx.lineWidth = 1.1
      ctx.stroke()
    } else {
      const g = ctx.createLinearGradient(x, 0, x + w, 0)
      g.addColorStop(0, 'rgba(120,150,172,0.42)')
      g.addColorStop(0.45, 'rgba(205,228,242,0.42)')
      g.addColorStop(1, 'rgba(96,124,146,0.40)')
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = 'rgba(200,224,240,0.78)'
      ctx.lineWidth = 1.1
      ctx.stroke()
    }
  }
  drawGlassPart(tx - 9, -50, 18, 30, 8) // 上电极泡
  drawGlassPart(tx - 3, -24, 6, 68, 2.6) // 中间细毛细管
  drawGlassPart(tx - 9, 42, 18, 32, 8) // 下电极泡
  // 毛细管中的辉光核心
  if (lit) {
    ctx.save()
    ctx.shadowColor = 'rgba(255,120,235,0.9)'
    ctx.shadowBlur = 8
    rr(ctx, tx - 1.4, -22, 2.8, 64, 1.4)
    ctx.fillStyle = 'rgba(255,245,252,0.95)'
    ctx.fill()
    ctx.restore()
    // 玻璃反光
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(tx - 5.5, -45)
    ctx.lineTo(tx - 5.5, -26)
    ctx.moveTo(tx - 5.5, 48)
    ctx.lineTo(tx - 5.5, 68)
    ctx.stroke()
  }
  // 金属电极帽（两端）
  for (const cy of [-60, 70]) {
    rr(ctx, tx - 6.5, cy, 13, 10.5, 2)
    const mg = ctx.createLinearGradient(0, cy, 0, cy + 10.5)
    mg.addColorStop(0, '#E3EBF2')
    mg.addColorStop(0.45, '#9AA8B4')
    mg.addColorStop(1, '#3E4A54')
    ctx.fillStyle = mg
    ctx.fill()
    ctx.strokeStyle = '#0E141A'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.fillRect(tx - 4.5, cy + 1.6, 9, 1.3)
  }
  // 电极杆（伸入玻璃泡内）
  ctx.strokeStyle = 'rgba(60,76,88,0.85)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(tx, -50)
  ctx.lineTo(tx, -42)
  ctx.moveTo(tx, 72)
  ctx.lineTo(tx, 64)
  ctx.stroke()
  ctx.restore()
}

/** ③ 平行光管（水平，狭缝朝左对准放电管，右端透镜射出平行光） */
function drawCollimator(ctx, lit) {
  ctx.save()
  // 底座与立柱
  rr(ctx, -116, 82, 32, 6, 2)
  ctx.fillStyle = '#384854'
  ctx.fill()
  ctx.strokeStyle = '#0A1015'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, -101.5, 20, 5, 62, 2)
  const pg = ctx.createLinearGradient(-101.5, 0, -96.5, 0)
  pg.addColorStop(0, '#8093A1')
  pg.addColorStop(0.5, '#3E4E5A')
  pg.addColorStop(1, '#1B252D')
  ctx.fillStyle = pg
  ctx.fill()
  // 镜筒
  rr(ctx, -154, 0, 92, 20, 4)
  const g = ctx.createLinearGradient(0, 0, 0, 20)
  g.addColorStop(0, '#2B3944')
  g.addColorStop(0.26, '#9FB3C2')
  g.addColorStop(0.5, '#5E7280')
  g.addColorStop(0.8, '#222F39')
  g.addColorStop(1, '#0E161C')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#080D12'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 两端金属环
  for (const x of [-158, -66]) {
    rr(ctx, x, -2, 7, 24, 2)
    const mg = ctx.createLinearGradient(0, -2, 0, 22)
    mg.addColorStop(0, '#D5DFE7')
    mg.addColorStop(0.5, '#8797A4')
    mg.addColorStop(1, '#33404A')
    ctx.fillStyle = mg
    ctx.fill()
    ctx.strokeStyle = '#0C1217'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  // 狭缝板（竖直遮光片，中间一条窄缝）
  rr(ctx, -161, -7, 4.5, 34, 1.4)
  ctx.fillStyle = '#1A242C'
  ctx.fill()
  ctx.strokeStyle = '#080D12'
  ctx.lineWidth = 0.9
  ctx.stroke()
  if (lit) {
    ctx.save()
    ctx.shadowColor = 'rgba(255,140,235,0.9)'
    ctx.shadowBlur = 6
    ctx.strokeStyle = 'rgba(255,214,248,0.95)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-157.2, 3.5)
    ctx.lineTo(-157.2, 16.5)
    ctx.stroke()
    ctx.restore()
  }
  // 右端物镜玻璃（略泛蓝）
  rr(ctx, -60.5, 1, 3, 18, 1)
  ctx.fillStyle = 'rgba(160,215,245,0.75)'
  ctx.fill()
  ctx.restore()
}

/** 光栅架（中心 GRAT = (−12, 10)，透射光栅 600 条/mm） */
function drawGrating(ctx) {
  ctx.save()
  // 底座与立柱
  rr(ctx, -32, 82, 40, 6, 2)
  ctx.fillStyle = '#384854'
  ctx.fill()
  ctx.strokeStyle = '#0A1015'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, -14.5, 24, 5, 58, 2)
  const pg = ctx.createLinearGradient(-14.5, 0, -9.5, 0)
  pg.addColorStop(0, '#8093A1')
  pg.addColorStop(0.5, '#3E4E5A')
  pg.addColorStop(1, '#1B252D')
  ctx.fillStyle = pg
  ctx.fill()
  // 光栅座圆环
  const ring = ctx.createRadialGradient(GRAT.x - 5, GRAT.y - 5, 1, GRAT.x, GRAT.y, GRAT.r)
  ring.addColorStop(0, '#B9C8D5')
  ring.addColorStop(0.55, '#637687')
  ring.addColorStop(1, '#222E38')
  ctx.beginPath()
  ctx.arc(GRAT.x, GRAT.y, GRAT.r, 0, Math.PI * 2)
  ctx.fillStyle = ring
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 透射光栅片（深色玻璃 + 竖向刻痕）
  rr(ctx, GRAT.x - 9.5, GRAT.y - 8, 19, 16, 1.5)
  const gg = ctx.createLinearGradient(0, GRAT.y - 8, 0, GRAT.y + 8)
  gg.addColorStop(0, '#1A2C3B')
  gg.addColorStop(1, '#0A1118')
  ctx.fillStyle = gg
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,200,230,0.55)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.strokeStyle = 'rgba(140,196,235,0.5)'
  ctx.lineWidth = 0.55
  for (let x = GRAT.x - 8; x <= GRAT.x + 8.01; x += 1.6) {
    ctx.beginPath()
    ctx.moveTo(x, GRAT.y - 7)
    ctx.lineTo(x, GRAT.y + 7)
    ctx.stroke()
  }
  // 玻璃反光
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(GRAT.x - 6.5, GRAT.y + 5)
  ctx.lineTo(GRAT.x + 1.5, GRAT.y - 5)
  ctx.stroke()
  ctx.restore()
}

/** 光路：放电管 → 狭缝 → 平行光管 → 光栅（复色光，粉紫白） */
function drawFeedBeams(ctx) {
  ctx.save()
  const beam = (x0, x1, y, h, a0, a1) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, `rgba(255,190,244,${a0})`)
    g.addColorStop(1, `rgba(255,215,250,${a1})`)
    rr(ctx, x0, y - h / 2, x1 - x0, h, h / 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,240,252,0.85)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
    ctx.stroke()
  }
  ctx.save()
  ctx.shadowColor = 'rgba(255,140,235,0.7)'
  ctx.shadowBlur = 7
  beam(TUBE.x + 5, -158, AXIS_Y, 6, 0.9, 0.92) // 毛细管 → 狭缝
  beam(-152, -64, AXIS_Y, 8, 0.42, 0.80) // 平行光管内
  beam(-63, GRAT.x - 8, AXIS_Y, 8, 0.80, 0.72) // 出平行光管 → 光栅
  ctx.restore()
  // 透镜处的一抹白光
  ctx.beginPath()
  ctx.arc(-58, AXIS_Y, 10, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,235,252,0.22)'
  ctx.fill()
  ctx.restore()
}

/** 光栅衍射：四条巴尔末可见线（细彩色光束） */
function drawDiffraction(ctx, matched) {
  ctx.save()
  for (const ln of BALMER) {
    const isCur = matched && matched.name === ln.name
    const d = dirOf(ln.thetaDeg)
    const r1 = 19
    const r2 = isCur ? 118 : 104
    const x1 = GRAT.x + d.x * r1
    const y1 = GRAT.y + d.y * r1
    const x2 = GRAT.x + d.x * r2
    const y2 = GRAT.y + d.y * r2
    const g = ctx.createLinearGradient(x1, y1, x2, y2)
    g.addColorStop(0, hexA(ln.color, isCur ? 0.85 : 0.30))
    g.addColorStop(0.7, hexA(ln.color, isCur ? 0.95 : 0.42))
    g.addColorStop(1, hexA(ln.color, isCur ? 1 : 0))
    ctx.save()
    if (isCur) {
      ctx.shadowColor = hexA(ln.color, 0.9)
      ctx.shadowBlur = 9
    }
    ctx.strokeStyle = g
    ctx.lineWidth = isCur ? 3.6 : 1.7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
    if (isCur) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x1 + d.x * 6, y1 + d.y * 6)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    ctx.restore()
  }
  // 光栅处复色光的散射光点
  const gl = ctx.createRadialGradient(GRAT.x, GRAT.y, 0.5, GRAT.x, GRAT.y, 21)
  gl.addColorStop(0, 'rgba(255,235,252,0.30)')
  gl.addColorStop(1, 'rgba(255,235,252,0)')
  ctx.fillStyle = gl
  ctx.beginPath()
  ctx.arc(GRAT.x, GRAT.y, 21, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** 角度刻度弧（以光栅中心为圆心，半径 150，6°–33°）+ 四条谱线位置彩点 + 当前指针 */
function drawArc(ctx, s, matched) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(GRAT.x, GRAT.y, ARC_R, rad(-33), rad(-6))
  ctx.strokeStyle = 'rgba(150,188,214,0.55)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 刻度
  for (let th = 6; th <= 33; th++) {
    const d = dirOf(th)
    const long = th % 5 === 0
    const ra = ARC_R
    const rb = ARC_R + (long ? 8 : 4)
    ctx.beginPath()
    ctx.moveTo(GRAT.x + d.x * ra, GRAT.y + d.y * ra)
    ctx.lineTo(GRAT.x + d.x * rb, GRAT.y + d.y * rb)
    ctx.strokeStyle = long ? 'rgba(180,210,232,0.8)' : 'rgba(150,185,210,0.45)'
    ctx.lineWidth = long ? 1.3 : 0.8
    ctx.stroke()
    if (long) {
      const rt = ARC_R + 17
      txt(ctx, `${th}°`, GRAT.x + d.x * rt, GRAT.y + d.y * rt, { fs: 6.6, color: 'rgba(186,214,236,0.9)', align: 'center', weight: 700 })
    }
  }
  // 四条谱线在刻度弧上的位置
  for (const ln of BALMER) {
    const d = dirOf(ln.thetaDeg)
    const px = GRAT.x + d.x * ARC_R
    const py = GRAT.y + d.y * ARC_R
    const isCur = matched && matched.name === ln.name
    if (isCur) {
      const gl = ctx.createRadialGradient(px, py, 1, px, py, 13)
      gl.addColorStop(0, hexA(ln.color, 0.75))
      gl.addColorStop(1, hexA(ln.color, 0))
      ctx.fillStyle = gl
      ctx.beginPath()
      ctx.arc(px, py, 13, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(px, py, isCur ? 4.6 : 3.0, 0, Math.PI * 2)
    ctx.fillStyle = ln.color
    ctx.fill()
    ctx.strokeStyle = isCur ? '#FFFFFF' : 'rgba(255,255,255,0.7)'
    ctx.lineWidth = isCur ? 1.3 : 0.8
    ctx.stroke()
  }
  // 当前 θ 指针（橙色短线）
  {
    const d = dirOf(s.theta)
    ctx.strokeStyle = '#FFB300'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(GRAT.x + d.x * (ARC_R - 11), GRAT.y + d.y * (ARC_R - 11))
    ctx.lineTo(GRAT.x + d.x * (ARC_R + 2.5), GRAT.y + d.y * (ARC_R + 2.5))
    ctx.stroke()
  }
  ctx.restore()
}

/** ④ 读数望远镜（绕光栅中心转动，转角 θ 向上偏） */
function drawTelescope(ctx, theta, matched) {
  const c = Math.cos(rad(theta))
  const sn = Math.sin(rad(theta))
  const px = GRAT.x + 86 * c
  const py = GRAT.y - 86 * sn
  ctx.save()
  // 转臂底座（随角度移动到立柱下方）
  ctx.beginPath()
  ctx.ellipse(px, 84, 15, 3.5, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fill()
  rr(ctx, px - 14, 81, 28, 6, 2)
  const bg = ctx.createLinearGradient(0, 81, 0, 87)
  bg.addColorStop(0, '#465867')
  bg.addColorStop(1, '#131C24')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#080D12'
  ctx.lineWidth = 1
  ctx.stroke()
  // 立柱（望远镜下方 → 底座）
  const postTop = py + 11
  if (postTop < 82) {
    rr(ctx, px - 2.6, postTop, 5.2, 82 - postTop, 2)
    const pg = ctx.createLinearGradient(px - 2.6, 0, px + 2.6, 0)
    pg.addColorStop(0, '#8B9DAB')
    pg.addColorStop(0.5, '#44535F')
    pg.addColorStop(1, '#1B252D')
    ctx.fillStyle = pg
    ctx.fill()
  }
  // 转臂（黄铜杆：光栅中心 → 镜身卡箍）
  ctx.strokeStyle = '#8D7350'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(GRAT.x + 20 * c, GRAT.y - 20 * sn)
  ctx.lineTo(GRAT.x + 88 * c, GRAT.y - 88 * sn)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,224,178,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(GRAT.x + 24 * c, GRAT.y - 24 * sn - 1)
  ctx.lineTo(GRAT.x + 86 * c, GRAT.y - 86 * sn - 1)
  ctx.stroke()
  // 镜身（局部坐标：+x 为望远镜光轴方向）
  ctx.translate(GRAT.x, GRAT.y)
  ctx.rotate(-rad(theta))
  // 镜筒
  rr(ctx, 44, -11, 90, 22, 5)
  const g = ctx.createLinearGradient(0, -11, 0, 11)
  g.addColorStop(0, '#0F171E')
  g.addColorStop(0.24, '#486173')
  g.addColorStop(0.42, '#85A0B4')
  g.addColorStop(0.66, '#2B3D4B')
  g.addColorStop(1, '#0A1116')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#05090C'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 镜身高光线
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(50, -6)
  ctx.lineTo(128, -6)
  ctx.stroke()
  // 物镜端金属环 + 物镜玻璃
  rr(ctx, 34, -13.5, 11, 27, 3)
  const og = ctx.createLinearGradient(0, -13.5, 0, 13.5)
  og.addColorStop(0, '#E1EAF1')
  og.addColorStop(0.5, '#8B9BA8')
  og.addColorStop(1, '#37444E')
  ctx.fillStyle = og
  ctx.fill()
  ctx.strokeStyle = '#080D12'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(36.2, 0, 2.6, 9.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(150,215,250,0.85)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(35.6, -5)
  ctx.lineTo(37.2, -1)
  ctx.stroke()
  // 中部黄铜卡箍
  rr(ctx, 82, -13.8, 12, 27.6, 3)
  const cg = ctx.createLinearGradient(0, -13.8, 0, 13.8)
  cg.addColorStop(0, '#E8CD96')
  cg.addColorStop(0.5, '#A88650')
  cg.addColorStop(1, '#57411E')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#2E2110'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(88, 16, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#C9AE7A'
  ctx.fill()
  ctx.strokeStyle = '#2E2110'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 目镜端
  rr(ctx, 134, -7, 15, 14, 2.5)
  const eg = ctx.createLinearGradient(0, -7, 0, 7)
  eg.addColorStop(0, '#2B3944')
  eg.addColorStop(0.4, '#8FA2B0')
  eg.addColorStop(1, '#1A242C')
  ctx.fillStyle = eg
  ctx.fill()
  ctx.strokeStyle = '#05090C'
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, 148, -9.8, 6, 19.6, 2.6)
  ctx.fillStyle = '#121A20'
  ctx.fill()
  ctx.strokeStyle = '#33424E'
  ctx.lineWidth = 1
  ctx.stroke()
  // 目镜处看到的谱线（对准时出现彩色竖线）
  if (matched) {
    ctx.save()
    ctx.shadowColor = hexA(matched.color, 0.9)
    ctx.shadowBlur = 7
    ctx.strokeStyle = matched.color
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(143.5, -5.2)
    ctx.lineTo(143.5, 5.2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(143.5, -4)
    ctx.lineTo(143.5, 4)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

/** 右侧「目镜视场」圆形放大窗 */
function drawEyepieceInset(ctx, s, matched) {
  const { x, y, r } = EYEP
  ctx.save()
  txt(ctx, '目镜视场', x, y - r - 10, { fs: 7.6, color: '#B3E5FC', align: 'center', weight: 800 })
  // 外金属环
  const ring = ctx.createRadialGradient(x - 9, y - 9, 2, x, y, r + 5)
  ring.addColorStop(0, '#B4C4D2')
  ring.addColorStop(0.6, '#5D6E7C')
  ring.addColorStop(1, '#1E2932')
  ctx.beginPath()
  ctx.arc(x, y, r + 5, 0, Math.PI * 2)
  ctx.fillStyle = ring
  ctx.fill()
  ctx.strokeStyle = '#060B0F'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 视场黑底
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#04070A'
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  if (matched) {
    // 彩色亮线 + 辉光
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r - 1, 0, Math.PI * 2)
    ctx.clip()
    ctx.shadowColor = hexA(matched.color, 0.95)
    ctx.shadowBlur = 14
    rr(ctx, x - 2.6, y - r + 5, 5.2, 2 * r - 10, 2.6)
    ctx.fillStyle = matched.color
    ctx.fill()
    ctx.shadowBlur = 0
    rr(ctx, x - 1.1, y - r + 7, 2.2, 2 * r - 14, 1.1)
    ctx.fillStyle = 'rgba(255,255,255,0.82)'
    ctx.fill()
    ctx.restore()
    // 刻度小标记
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(x + 8, y - 8)
    ctx.lineTo(x + 8, y + 8)
    ctx.stroke()
    miniChip(ctx, `${matched.name} · ${matched.lambdaNm.toFixed(0)} nm · ${matched.colorName}`, x, y + r + 13, {
      fs: 7.2, color: '#FFFFFF', bg: 'rgba(8,16,22,0.92)', stroke: matched.color, pad: 7,
    })
  } else {
    // 暗视场：淡淡刻线
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y - r + 6)
    ctx.lineTo(x, y + r - 6)
    ctx.stroke()
    txt(ctx, '暗', x, y - 1, { fs: 10, color: 'rgba(130,152,170,0.7)', align: 'center', weight: 800 })
    txt(ctx, '无谱线', x, y + 12, { fs: 6.8, color: 'rgba(130,152,170,0.7)', align: 'center' })
    miniChip(ctx, '这个角度没有谱线', x, y + r + 13, { fs: 6.8, color: '#90A4AE', bg: 'rgba(8,16,22,0.9)', stroke: 'rgba(110,140,160,0.35)', pad: 7 })
  }
  ctx.restore()
}

/* ================= 顶部两张数据卡 ================= */

function chartX(nm) {
  return CHART_BOX.x0 + ((nm - LAM_X0) / (LAM_X1 - LAM_X0)) * (CHART_BOX.x1 - CHART_BOX.x0)
}
function chartI(nm) {
  let v = 0
  for (const ln of BALMER) {
    const w = HB_WEIGHT[ln.name] || 0.3
    const d = (nm - ln.lambdaNm) / SIGMA_NM
    v += w * Math.exp(-d * d)
  }
  return Math.min(1, v)
}
function chartY(I) {
  return CHART_BOX.y1 - I * (CHART_BOX.y1 - CHART_BOX.y0)
}

function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  txt(ctx, '📈 巴尔末系谱线 · 相对光强–波长', c.x + 12, c.y + 11, { fs: 9.2, color: '#B3E5FC', weight: 800 })
  txt(ctx, '1/λ = R(1/2² − 1/n²)', c.x + c.w - 10, c.y + 11, { fs: 7.2, color: '#FFD54F', align: 'right', weight: 700 })
  const B = CHART_BOX
  // 网格
  ctx.save()
  ctx.strokeStyle = 'rgba(120,160,190,0.16)'
  ctx.lineWidth = 0.8
  for (const nm of [400, 450, 500, 550, 600, 650]) {
    const x = chartX(nm)
    ctx.beginPath()
    ctx.moveTo(x, B.y0)
    ctx.lineTo(x, B.y1)
    ctx.stroke()
    txt(ctx, `${nm}`, x, B.y1 + 7, { fs: 6.2, color: 'rgba(160,192,212,0.85)', align: 'center' })
  }
  for (const I of [0.5]) {
    const y = chartY(I)
    ctx.beginPath()
    ctx.moveTo(B.x0, y)
    ctx.lineTo(B.x1, y)
    ctx.stroke()
  }
  // 坐标轴
  ctx.strokeStyle = 'rgba(150,188,214,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'nm', B.x1 + 1, B.y1 - 7, { fs: 5.8, color: 'rgba(160,192,212,0.8)', align: 'right' })
  txt(ctx, '1.0', B.x0 - 4, B.y0, { fs: 5.6, color: 'rgba(150,180,200,0.75)', align: 'right' })
  txt(ctx, '0', B.x0 - 4, B.y1, { fs: 5.6, color: 'rgba(150,180,200,0.75)', align: 'right' })
  // 光谱曲线
  ctx.save()
  ctx.beginPath()
  const N = 160
  for (let i = 0; i <= N; i++) {
    const nm = LAM_X0 + ((LAM_X1 - LAM_X0) * i) / N
    const x = chartX(nm)
    const y = chartY(chartI(nm))
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.4
  ctx.shadowColor = 'rgba(255,213,79,0.55)'
  ctx.shadowBlur = 5
  ctx.stroke()
  ctx.lineTo(B.x1, B.y1)
  ctx.lineTo(B.x0, B.y1)
  ctx.closePath()
  const fg = ctx.createLinearGradient(0, B.y0, 0, B.y1)
  fg.addColorStop(0, 'rgba(255,213,79,0.24)')
  fg.addColorStop(1, 'rgba(255,213,79,0.02)')
  ctx.shadowBlur = 0
  ctx.fillStyle = fg
  ctx.fill()
  ctx.restore()
  // 峰值彩色竖线 + 名称
  for (const ln of BALMER) {
    const x = chartX(ln.lambdaNm)
    const yTop = chartY(chartI(ln.lambdaNm))
    ctx.strokeStyle = hexA(ln.color, 0.9)
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(x, yTop)
    ctx.lineTo(x, B.y1)
    ctx.stroke()
    if (ln.name === 'Hα') {
      // 最高峰顶到图框上沿：名称放到峰线左侧、图框内，避免压住标题行的公式
      txt(ctx, ln.name, x - 5, yTop + 9, { fs: 6.4, color: HB_TXT[ln.name] || '#ECEFF1', align: 'right', weight: 800 })
    } else {
      txt(ctx, ln.name, x, yTop - 6, { fs: 6.4, color: HB_TXT[ln.name] || '#ECEFF1', align: 'center', weight: 800 })
    }
  }
  // 当前望远镜测得的波长游标
  const lam = wavelengthFromAngleDeg(s.theta)
  if (lam >= LAM_X0 && lam <= LAM_X1) {
    const xm = chartX(lam)
    ctx.save()
    ctx.setLineDash([2.5, 2.5])
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(xm, B.y0)
    ctx.lineTo(xm, B.y1)
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(xm, chartY(chartI(lam)), 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
}

function drawReadCard(ctx, s, matched) {
  const c = READ
  drawDarkCard(ctx, c)
  txt(ctx, '📟 实时读数', c.x + 12, c.y + 11, { fs: 9.2, color: '#B3E5FC', weight: 800 })
  txt(ctx, `光栅 ${GRATING_LINES_PER_MM} 条/mm · d = ${GRATING_D_NM.toFixed(1)} nm`, c.x + c.w - 10, c.y + 11, { fs: 6.8, color: '#90A4AE', align: 'right', weight: 600 })
  const meas = wavelengthFromAngleDeg(s.theta)
  const cells = [
    { label: '望远镜转角 θ', value: `${s.theta.toFixed(1)}°`, sub: '滑块 10°–30° 可调', color: '#FFB74D' },
    { label: '测得波长 d·sinθ', value: `${meas.toFixed(1)} nm`, sub: `k=${DIFF_ORDER} → λ = d·sinθ`, color: '#64B5F6' },
    { label: '谱线归属', value: matched ? matched.name : '—', sub: matched ? `n=${matched.nHi}→2 · ${matched.colorName}` : '对准谱线才显示', color: matched ? HB_TXT[matched.name] || '#E1F5FE' : '#607D8B' },
    { label: '能级差 ΔE', value: matched ? `${matched.dE.toFixed(2)} eV` : '—', sub: 'hν = ΔE → λ = hc/ΔE', color: matched ? '#CE93D8' : '#607D8B' },
  ]
  const cw = (c.w - 20 - 3 * 6) / 4
  cells.forEach((cell, i) => {
    const x = c.x + 10 + i * (cw + 6)
    const y = c.y + 21
    rr(ctx, x, y, cw, 55, 6)
    ctx.fillStyle = 'rgba(20,36,48,0.78)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,155,180,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, cell.label, x + 6, y + 10, { fs: 6.4, color: 'rgba(150,180,200,0.92)', weight: 700 })
    txt(ctx, cell.value, x + 6, y + 28, { fs: 13, color: cell.color, weight: 900 })
    txt(ctx, cell.sub, x + 6, y + 45, { fs: 5.9, color: 'rgba(140,168,188,0.85)', weight: 600 })
  })
}

/** 画布底部总结胶囊 + 提示行 */
function drawFooter(ctx, s) {
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `700 9.4px ${FONT}`
  const maxW = 712
  const w = Math.min(maxW, ctx.measureText(sum).width + 26)
  const h = 22
  const y = 190
  rr(ctx, -w / 2, y - h / 2, w, h, h / 2)
  ctx.fillStyle = 'rgba(8,18,27,0.88)'
  ctx.fill()
  ctx.strokeStyle = s.completed ? 'rgba(105,240,174,0.65)' : 'rgba(110,165,205,0.45)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.fillStyle = s.completed ? '#B9F6CA' : '#D7ECF8'
  const sfs = fitFs(ctx, sum, maxW - 20, 9.4, 700)
  ctx.font = `700 ${sfs}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(sum, 0, y + 0.5)
  // hint 行
  const hint = hintText(s)
  const hfs = fitFs(ctx, hint, maxW, 7.8, 600)
  txt(ctx, hint, 0, 210, { fs: hfs, color: 'rgba(170,198,220,0.72)', align: 'center', weight: 600 })
  ctx.restore()
}

/* ================= 场景总装 ================= */
function drawScene(ctx, s, W, H, clock) {
  const inst = s.installed
  const run = s.phase === 'run'
  const lit = inst.tube && inst.power
  const matched = run ? matchBalmer(s.theta) : null
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)
  // 器材本体
  if (inst.power) drawHvPower(ctx, lit, clock)
  if (inst.tube) drawTube(ctx, lit, clock)
  if (inst.power && inst.tube) drawHvWires(ctx, clock)
  if (inst.grating) {
    drawCollimator(ctx, lit)
    drawGrating(ctx)
  }
  if (lit && inst.grating) drawFeedBeams(ctx)
  if (run && inst.scope) {
    drawArc(ctx, s, matched)
    drawDiffraction(ctx, matched)
    drawTelescope(ctx, s.theta, matched)
    drawEyepieceInset(ctx, s, matched)
  }
  // 装配阶段：亮虚线框提示下一件
  if (s.phase === 'build') {
    const next = ORDER.find(k => !inst[k])
    if (next) drawGhostBox(ctx, GHOST_RECT[next], GHOST_TXT[next], clock, GHOST_COL[next])
  } else {
    drawChartCard(ctx, s)
    drawReadCard(ctx, s, matched)
  }
  drawFooter(ctx, s)
}

/* ================= 器材台缩略图 ================= */
function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  const g = ctx.createLinearGradient(0, 0, 0, 44)
  g.addColorStop(0, '#16242F')
  g.addColorStop(1, '#0D161E')
  rr(ctx, 0, 0, 96, 44, 6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,150,180,0.28)'
  ctx.lineWidth = 1
  ctx.stroke()
  if (kind === 'tube') {
    // 支架
    ctx.fillStyle = '#3A4A56'
    ctx.fillRect(42, 39, 14, 3)
    ctx.fillRect(38, 6, 2, 34)
    // 玻璃管
    const g1 = ctx.createLinearGradient(0, 4, 0, 40)
    g1.addColorStop(0, 'rgba(255,180,236,0.95)')
    g1.addColorStop(0.5, 'rgba(230,120,235,0.9)')
    g1.addColorStop(1, 'rgba(190,100,230,0.95)')
    rr(ctx, 41, 6, 8, 9, 3.5)
    ctx.fillStyle = g1
    ctx.fill()
    rr(ctx, 43.2, 14, 3.6, 16, 1.8)
    ctx.fillStyle = '#FF9FE4'
    ctx.fill()
    rr(ctx, 41, 29, 8, 10, 3.5)
    ctx.fillStyle = g1
    ctx.fill()
    ctx.fillStyle = '#FFEFFB'
    ctx.fillRect(44, 15, 1.8, 14)
    ctx.fillStyle = '#C7D2DB'
    ctx.fillRect(40.5, 3.5, 9, 3.2)
    ctx.fillRect(40.5, 38, 9, 3.2)
    ctx.fillStyle = '#FF80E0'
    ctx.beginPath()
    ctx.arc(45, 22, 15, 0, Math.PI * 2)
    ctx.globalAlpha = 0.16
    ctx.fill()
    ctx.globalAlpha = 1
  } else if (kind === 'power') {
    rr(ctx, 22, 13, 52, 25, 4)
    const pg = ctx.createLinearGradient(0, 13, 0, 38)
    pg.addColorStop(0, '#5C7382')
    pg.addColorStop(1, '#18242C')
    ctx.fillStyle = pg
    ctx.fill()
    ctx.strokeStyle = '#0A1015'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#0E181F'
    ctx.fillRect(25, 19, 46, 16)
    ctx.fillStyle = '#FFD54F'
    ctx.font = `900 6.4px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('~10 kV', 27, 27)
    ctx.fillStyle = '#EF5350'
    ctx.fillRect(59, 21, 8, 5)
    ctx.fillStyle = '#69F0AE'
    ctx.beginPath()
    ctx.arc(52, 24, 1.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#E53935'
    ctx.beginPath()
    ctx.arc(34, 11, 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#263238'
    ctx.beginPath()
    ctx.arc(42, 11, 2.6, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'grating') {
    // 平行光管
    const cg = ctx.createLinearGradient(0, 18, 0, 30)
    cg.addColorStop(0, '#2B3944')
    cg.addColorStop(0.3, '#9FB3C2')
    cg.addColorStop(0.7, '#445866')
    cg.addColorStop(1, '#101920')
    rr(ctx, 8, 19, 40, 10, 3)
    ctx.fillStyle = cg
    ctx.fill()
    ctx.fillStyle = '#8A9AA6'
    ctx.fillRect(6, 17, 3, 14)
    ctx.fillRect(47, 17, 3, 14)
    ctx.fillStyle = '#3E4E5A'
    ctx.fillRect(27, 29, 3, 12)
    ctx.fillRect(22, 39, 13, 3)
    // 光栅
    ctx.beginPath()
    ctx.arc(60, 24, 9, 0, Math.PI * 2)
    ctx.fillStyle = '#6E8190'
    ctx.fill()
    ctx.strokeStyle = '#0A1116'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#12202C'
    ctx.fillRect(55, 19.5, 10, 9)
    ctx.strokeStyle = 'rgba(150,200,235,0.6)'
    ctx.lineWidth = 0.6
    for (let x = 56; x <= 64; x += 2) {
      ctx.beginPath()
      ctx.moveTo(x, 20)
      ctx.lineTo(x, 28)
      ctx.stroke()
    }
    // 色散彩线
    const cols = ['#E53935', '#00ACC1', '#3949AB', '#7B1FA2']
    cols.forEach((col, i) => {
      ctx.strokeStyle = col
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(68, 23)
      ctx.lineTo(88, 36 - i * 3.2)
      ctx.stroke()
    })
  } else {
    // 读数望远镜（斜放）
    ctx.save()
    ctx.translate(20, 34)
    ctx.rotate(-0.42)
    rr(ctx, 0, -6, 52, 12, 4)
    const tg = ctx.createLinearGradient(0, -6, 0, 6)
    tg.addColorStop(0, '#0F171E')
    tg.addColorStop(0.35, '#7F9AAF')
    tg.addColorStop(1, '#0A1116')
    ctx.fillStyle = tg
    ctx.fill()
    ctx.strokeStyle = '#05090C'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#C9AE7A'
    ctx.fillRect(22, -7.4, 6, 14.8)
    ctx.fillStyle = '#8B9BA8'
    ctx.fillRect(-2.5, -7, 4, 14)
    ctx.fillStyle = '#121A20'
    ctx.fillRect(52, -5, 6, 10)
    // 目镜红线
    ctx.strokeStyle = '#E53935'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(56, -2.6)
    ctx.lineTo(56, 2.6)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#44535F'
    ctx.fillRect(49, 30, 3, 9)
    ctx.fillRect(44, 39, 13, 3)
  }
  void BALMER_NAMES
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ================= 文案 ================= */
function summaryText(s) {
  if (s.phase === 'build') return s.msg
  if (s.completed) {
    return '✓ 4 条可见谱线全部找到：Hδ 410 nm · Hγ 434 nm · Hβ 486 nm · Hα 656 nm（n = 6、5、4、3 → n = 2）—— 线状光谱，见结论'
  }
  if (s.running) {
    return `🔍 自动扫描中：望远镜转到 θ = ${s.theta.toFixed(1)}°（λ测 = d·sinθ = ${wavelengthFromAngleDeg(s.theta).toFixed(1)} nm），对准谱线时目镜视场会亮起彩色亮线并自动记录…`
  }
  if (s.records.length) {
    return `已找到 ${s.records.length}/4 条谱线（${s.records.map(r => `${r.name} ${r.lambdaNm.toFixed(0)} nm`).join('、')}）：点「▶ 继续扫描」，或拖滑块逐条对准；还差 ${4 - s.records.length} 条`
  }
  return '四件器材已装好、放电管已点燃：点「▶ 自动扫描谱线」，或拖「望远镜转角 θ」（约 14°–23° 之间）亲手对准谱线'
}
function hintText(s) {
  if (s.phase !== 'run') {
    return '实验台按实物尺寸示意绘制：左 → 右依次为氢放电管（光谱管）、约 10 kV 高压电源、平行光管 + 600 条/mm 透射光栅、可绕光栅转动的读数望远镜；点橙色按钮或画布上亮着的虚线框安装下一件器材'
  }
  return '光栅方程 d·sinθ = kλ（d = 1666.7 nm，k = 1）：望远镜转角 θ 处的波长 λ测 = d·sinθ；只有转到某条谱线的角度（±0.32°）目镜里才出现彩色亮线 —— 氢原子只发出分立的线状光谱'
}
function conclusionText(ck) {
  const ls = BALMER.map(l => `${l.name} ${l.lambdaNm.toFixed(0)} nm（${l.colorName}）`).join('、')
  return `4 条可见谱线全部找到：${ls}，分别对应 n = 3、4、5、6 → n = 2 的跃迁。用光栅测角 λ测 = d·sinθ（d = ${GRATING_D_NM.toFixed(1)} nm）与 λ = hc/ΔE（E_n = −13.6/n² eV）一致；由 1/λ = R(1/2² − 1/n²) 反算 R 平均 ${(ck.meanR / 1e7).toFixed(3)}×10⁷ m⁻¹（公认 ${(R_ACCEPTED / 1e7).toFixed(3)}×10⁷ m⁻¹，偏差 ${(ck.dev * 100).toFixed(2)}%）—— 氢原子能量量子化，发光是分立的线状光谱。`
}
function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「氢放电管」' : `🔧 装配中（${n}/4）`
  }
  if (s.running) return '🔍 正在扫描谱线…'
  if (s.completed) return '✓ 4 条谱线全部找到'
  if (s.records.length) return `✓ 已找到 ${s.records.length}/4 条谱线`
  return '✓ 已装好 · 待扫描'
}
function buildKey(s) {
  return [
    s.phase,
    ORDER.map(k => (s.installed[k] ? '1' : '0')).join(''),
    s.msg,
    s.running ? 1 : 0,
    s.completed ? 1 : 0,
    Math.round(s.theta * 10),
    s.records.map(r => r.name).join(','),
  ].join('|')
}

/* ================= 主组件 ================= */
export default function NbBohrLab() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const compactSide = compact && !portrait

  const canvasRef = useRef(null)
  const S_ = useRef(null)
  if (!S_.current) S_.current = makeState()
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const [, setTick] = useState(0)
  const bump = () => setTick(t => t + 1)

  /* ---- 坐标换算 ---- */
  function toDesign(e) {
    const c = canvasRef.current
    const rect = c.getBoundingClientRect()
    const { k } = R_.current
    return {
      x: (e.clientX - rect.left - rect.width / 2) / k,
      y: (e.clientY - rect.top - rect.height / 2) / k,
    }
  }

  /* ---- 画布自适应与动画 ---- */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const R = { W: 720, H: 480, k: 1, dpr: 1 }
    R_.current = R
    let raf = 0
    let last = performance.now()
    let lastKey = ''
    const resize = () => {
      const cw = canvas.clientWidth || 720
      const ch = canvas.clientHeight || 480
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(cw * dpr))
      const h = Math.max(1, Math.round(ch * dpr))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      R.k = Math.min(cw / 720, ch / 480)
      R.dpr = dpr
      R.W = cw / R.k
      R.H = ch / R.k
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const frame = now => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const s = S_.current
      const clock = (s.clock += dt)
      if (s.phase === 'run') stepScan(s, dt)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock)
      ctx.restore()
      const key = buildKey(s)
      if (key !== lastKey) {
        lastKey = key
        setTick(t => t + 1)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  /* ---- 交互 ---- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) {
      s.phase = 'run'
      s.theta = THETA_MIN
      s.running = false
      s.completed = false
      s.records = []
      s.msg = READY_MSG
    } else {
      s.msg = INSTALL_MSG[key] || READY_MSG
    }
    bump()
  }

  function setTheta(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const th = Math.round(Math.max(THETA_MIN, Math.min(THETA_MAX, v)) / THETA_STEP) * THETA_STEP
    const thR = Math.round(th * 10) / 10
    if (Math.abs(thR - s.theta) < 1e-6 && !s.running) return
    s.running = false
    s.theta = thR
    const m = matchBalmer(thR)
    const meas = wavelengthFromAngleDeg(thR)
    if (m) {
      const isNew = recordLine(s, m)
      s.completed = s.records.length >= BALMER.length
      s.msg = isNew
        ? `🎯 对准 ${m.name}：θ = ${thR.toFixed(1)}°，λ测 = d·sinθ = ${meas.toFixed(1)} nm（理论 ${m.lambdaNm.toFixed(1)} nm，差 ${Math.abs(meas - m.lambdaNm).toFixed(1)} nm）—— ${m.name}：n=${m.nHi}→2，ΔE = ${m.dE.toFixed(2)} eV，已记入「已测谱线」。`
        : `对准 ${m.name}：θ = ${thR.toFixed(1)}°，λ测 = ${meas.toFixed(1)} nm（${m.colorName}）—— 这条谱线已经记录过了。${s.records.length < BALMER.length ? '换一个角度继续找下一条。' : ''}`
    } else {
      s.msg = `θ = ${thR.toFixed(1)}°：目镜视场是暗的 —— 这个角度没有谱线（此刻 λ测 = d·sinθ = ${meas.toFixed(1)} nm，${regionOf(meas)}波段；氢原子并不发出这个波长的光）。拖滑块对准 14°–23° 之间的位置找谱线。`
    }
    bump()
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) {
      s.running = false
      s.msg = `已暂停扫描：望远镜停在 θ = ${s.theta.toFixed(1)}°。点「▶ 继续扫描」接着找，或直接拖「望远镜转角 θ」逐条对准。`
      bump()
      return
    }
    if (s.completed) {
      s.records = []
      s.completed = false
      s.theta = THETA_MIN
      s.running = true
      s.msg = `重新扫描：望远镜从 θ = ${THETA_MIN}° 出发绕光栅慢慢转动，对准谱线时目镜里会看到彩色亮线并自动记入记录…`
      bump()
      return
    }
    if (s.theta >= THETA_SCAN_MAX - 0.05) s.theta = THETA_MIN
    s.running = true
    s.msg = `自动扫描：望远镜由 θ = ${s.theta.toFixed(1)}° 慢慢向上转动（${SCAN_DURATION} s 慢动示意），对准哪条谱线，目镜视场里就会看到哪条彩色亮线，并自动记入「已测谱线」。`
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    s.running = false
    s.completed = false
    s.theta = THETA_MIN
    s.records = []
    s.msg = `已回到起点：望远镜回到 θ = ${THETA_MIN}°，记录清零。点「▶ 自动扫描谱线」，或直接拖「望远镜转角 θ」逐条对准。`
    bump()
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function onClick(e) {
    const s = S_.current
    if (s.phase !== 'build') return
    const p = toDesign(e)
    const next = ORDER.find(k => !s.installed[k])
    if (!next) return
    if (inGhost(GHOST_RECT[next], p)) {
      installPart(next)
      return
    }
    for (const k of ORDER) {
      if (!s.installed[k] && k !== next && inGhost(GHOST_RECT[k], p)) {
        installPart(k) // 会给出“先装…”提示
        return
      }
    }
  }

  function onMove(e) {
    const c = canvasRef.current
    if (!c) return
    const s = S_.current
    if (s.phase !== 'build') {
      c.style.cursor = 'default'
      return
    }
    const p = toDesign(e)
    const next = ORDER.find(k => !s.installed[k])
    c.style.cursor = next && inGhost(GHOST_RECT[next], p) ? 'pointer' : 'default'
  }

/* ---- 渲染 ---- */
  const s = S_.current
  const inst = s.installed
  const next = ORDER.find(k => !inst[k])
  const m = s.phase === 'run' ? matchBalmer(s.theta) : null
  const ck = balmerRydbergCheck(s.records)
  const heading = statusHeading(s)
  const conclusion = ck ? conclusionText(ck) : ''
  const atRest = s.theta === THETA_MIN && !s.running && !s.completed && s.records.length === 0
  const meas = wavelengthFromAngleDeg(s.theta)
  const thetaPct = ((s.theta - THETA_MIN) / (THETA_MAX - THETA_MIN)) * 100
  const stColor = s.phase === 'build' ? '#EF6C00' : s.running ? '#6A1B9A' : s.completed ? '#2E7D32' : '#546E7A'

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onClick={onClick}
            onPointerMove={onMove}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="res-bench"
        style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '调 θ · 记录谱线' : '调 θ · 对准并记录谱线')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map((k, idx) => {
            const info = PART_INFO[k]
            const on = !!inst[k]
            const isNext = !on && k === next && s.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={k}
                type="button"
                data-part={k}
                className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${info.name}：${info.desc}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{compactSide ? `${idx + 1} ${info.short}` : info.name}{on ? ' ✓' : ''}</span>
                {isNext && <em style={styles.palBadge}>点我</em>}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <button
            type="button"
            className="res-primary res-start"
            data-act="build"
            style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
            onClick={() => next && installPart(next)}
          >
            ▶ {NEXT_BTN[next || 'tube']}
          </button>
        )}

        <div
          className="res-status"
          data-role="status"
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
        >
          <b style={{ color: stColor, fontSize: compact ? 10.5 : 11 }}>{heading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>
                  🔭 {compact ? '望远镜转角 θ' : '望远镜转角 θ（绕光栅转动）'}
                </span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>θ = {s.theta.toFixed(1)}°</b>
              </div>
              <div style={styles.trackWrap}>
                <div style={styles.trackMarks}>
                  {BALMER.map(ln => (
                    <span
                      key={ln.name}
                      style={{
                        ...styles.markDot,
                        left: `${((ln.thetaDeg - THETA_MIN) / (THETA_MAX - THETA_MIN)) * 100}%`,
                        background: ln.color,
                        ...(m && m.name === ln.name ? styles.markDotOn : null),
                      }}
                      title={`${ln.name}：${ln.lambdaNm.toFixed(1)} nm / θ = ${ln.thetaDeg.toFixed(2)}°`}
                    />
                  ))}
                </div>
                <input
                  type="range"
                  className="res-slider"
                  data-role="theta"
                  min={THETA_MIN}
                  max={THETA_MAX}
                  step={THETA_STEP}
                  value={s.theta}
                  onChange={e => setTheta(parseFloat(e.target.value))}
                  style={{ ...styles.slider, background: `linear-gradient(90deg, #FB8C00 0%, #FB8C00 ${thetaPct}%, #DDE5ED ${thetaPct}%, #DDE5ED 100%)` }}
                />
              </div>
              <div style={styles.sliderScale}>
                <span>10°</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>谱线区 14.2°–23.2°</span>
                <span>30°</span>
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.running ? styles.driveBtnOn : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.4 } : null),
                }}
                onClick={toggleDrive}
              >
                {s.running ? '■ 暂停扫描' : s.completed ? '↺ 再扫一次' : s.records.length ? '▶ 继续扫描' : '▶ 自动扫描谱线'}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(atRest ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10 } : null) }}
                disabled={atRest}
                onClick={rewind}
              >
                ↺ 回到起点
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '转角 θ', value: `${s.theta.toFixed(1)}°`, color: '#E65100' },
                { label: 'λ测 = d·sinθ', value: `${meas.toFixed(1)} nm`, color: '#1565C0' },
                { label: '谱线归属', value: m ? `${m.name} ${m.nHi}→2` : '—', color: m ? '#2E7D32' : '#90A4AE' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 已测谱线（{s.records.length}/{BALMER.length} 条）</span>
                <b style={{ color: ck ? '#2E7D32' : '#90A4AE' }}>
                  {ck ? `R ≈ ${(ck.meanR / 1e7).toFixed(3)}×10⁷ ✓` : `还差 ${BALMER.length - s.records.length} 条`}
                </b>
              </div>
              <div style={styles.recChips}>
                {s.records.length === 0 && <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 自动扫描，或拖滑块对准谱线</span>}
                {s.records.map(r => (
                  <span
                    key={r.name}
                    style={{ ...styles.recChip, borderColor: r.color }}
                    title={`${r.name}：n=${r.nHi}→2，ΔE = ${r.dE.toFixed(2)} eV，λ = ${r.lambdaNm.toFixed(1)} nm`}
                  >
                    <i style={{ ...styles.recDot, background: r.color }} />
                    {compact ? `${r.name} ${r.lambdaNm.toFixed(0)}` : `${r.name} ${r.lambdaNm.toFixed(0)} nm`}
                  </span>
                ))}
              </div>
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>光栅方程</b>：d·sinθ = kλ（k = 1，600 条/mm → d = 1/600 mm = 1666.7 nm），所以 λ测 = d·sinθ。只有转到某条谱线的角度（±0.32°）目镜视场里才出现彩色亮线 —— 氢原子只发出分立的线状光谱。四条可见谱线是电子从 n = 3、4、5、6 跃迁到 n = 2 发出的。
              </div>
            )}

            {ck && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>{conclusion}
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 248,
    flex: '0 0 248px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 10px 8px',
    boxSizing: 'border-box',
    gap: 7,
    overflowY: 'auto',
  },
  benchCompact: {
    width: 200,
    flex: '0 0 200px',
    padding: '6px 7px 36px',
    gap: 5,
  },
  benchStack: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.06)',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal',
    fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap',
    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  trackWrap: { position: 'relative', paddingTop: 5 },
  trackMarks: { position: 'relative', height: 7, marginBottom: -4, pointerEvents: 'none' },
  markDot: { position: 'absolute', top: 0.5, width: 6, height: 6, marginLeft: -3, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.95)', boxShadow: '0 0 0 0.5px rgba(0,0,0,0.35)' },
  markDotOn: { width: 8, height: 8, marginLeft: -4, boxShadow: '0 0 0 2px #fff, 0 0 0 3px #FB8C00' },
  slider: { width: '100%', height: 6, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '4px 0 2px', cursor: 'pointer', accentColor: '#FB8C00' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.8, color: '#90A4AE', gap: 3 },
  btnRow: { display: 'flex', gap: 5 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  recBox: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4 },
  recHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, fontSize: 9.5, color: '#546E7A', fontWeight: 700, whiteSpace: 'nowrap' },
  recChips: { display: 'flex', flexWrap: 'wrap', gap: 3 },
  recChip: { display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 8.6, fontFamily: 'ui-monospace,Menlo,Consolas,monospace', color: '#37474F', background: '#fff', border: '1.5px solid #CFD8DC', borderRadius: 6, padding: '1px 5px', whiteSpace: 'nowrap' },
  recDot: { display: 'inline-block', width: 6, height: 6, borderRadius: '50%' },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}