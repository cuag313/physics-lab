/**
 * NbMillikanLab.jsx — Tab2「自己动手」：密立根油滴实验台（静态/平衡法测元电荷 e）
 *
 * 右侧器材台 4 件器材按顺序装配（1:1 实物还原示意）：
 *   ① 油滴喷雾器（压缩空气雾化钟表油，摩擦带电）→ ② 平行极板盒（d = 5.00 mm，上极板 +、下极板 −）
 *   → ③ 读数显微镜（刻度线 A、B 间距 l = 1.00 mm，把 1 μm 油滴放大成视场亮点）→ ④ 高压直流电源（0–600 V，电压表）
 *
 * 物理口径（见 millikanModel.js）：
 *   平衡（静止）：mg = qE = qU/d  →  q = m g d / U
 *   断电匀速下落：mg = 6πηr·v_f  →  v_f = l/t，r = √(9η·v_f / (2(ρ油−ρ空)g))，m = (4/3)πr³(ρ油−ρ空)
 *   得 q，发现 q/e 总为整数 n → e = q/n；6 颗油滴（u_平衡 = 240/180/150/90/360/200 V，n = 2/3/4/5/1/2）平均得 e = 1.602×10⁻¹⁹ C。
 *
 * 操作流程（对应真实静态法）：
 *   喷入油滴 → 选一颗（视场亮点或「🎯 选/换油滴」）→ 拖电压滑块让油滴停住（平衡 ✓）
 *   → 点「▶ 断电测下落」：电场断开（U=0），油滴从刻度线 A 匀速下落到 B（1.00 mm），实验计时（示意 ×8 快进）
 *   → 自动算 v_f、r、m、q、q/e、n 并写入记录表；换一颗油滴重复。
 *
 * 示意简化（tipBox 已注明）：只追踪选中的那一颗油滴（其余油滴冻结作背景）；未计坎宁安滑移修正；
 * 油滴到达视场上下边界即停在边缘，避免调压时丢失；滑块步进 0.5 V，|U − U_平衡| ≤ 1.0 V 判为平衡。
 */
import { useEffect, useRef, useState } from 'react'
import {
  U_MAX, U_MIN, U_STEP, U_DEFAULT, U_BALANCE_TOL,
  TIME_SCALE, START_Y_MM, END_Y_MM, VIEW_TOP_MM, VIEW_BOTTOM_MM, OIL_DROPS,
  electricField, isBalanced, netForce, terminalVelocity, analyzeFall, fitElement,
} from './millikanModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"Consolas","Menlo","SFMono-Regular",monospace'

/* ---------------- 布局（设计坐标 720×480，原点居中） ---------------- */
const VOLT = { x: -344, y: -180, w: 392, h: 84 } // 左上：电压表卡
const INFO = { x: 58, y: -180, w: 286, h: 84 } // 右上：显微镜读数卡
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 } // 实验垫
const CH = { x0: -226, x1: 30, y0: -62, y1: 62 } // 平行极板盒（有机玻璃罩）
const PL = { x0: -212, x1: 22, u0: -52, u1: -44, l0: 44, l1: 52 } // 上/下极板
const HV = { x: -216, y: 66, w: 192, h: 30 } // 高压电源
const RED_POST = { x: HV.x + 12, y: HV.y - 1 } // 红接线柱（+，通向上极板）
const BLK_POST = { x: HV.x + 30, y: HV.y - 1 } // 黑接线柱（−，通向下极板）
const FIELD = { cx: 206, cy: 2, r: 92 } // 显微镜视场（圆）
const PX_MM = 62 // 视场放大率：1 mm = 62 设计 px
const SIDE_DROP_X = -96 // 侧视图中被选中油滴的水平位置
const SIDE_PX_MM = 42 // 侧视图竖直比例：1 mm = 42 设计 px（极板间隙 5.00 mm ↔ 92 px 示意）

/* ---------------- 器材 ---------------- */
const ORDER = ['spray', 'chamber', 'scope', 'hv']
const PART_INFO = {
  spray: { name: '油滴喷雾器', short: '喷雾器', desc: '压缩空气把钟表油雾化成直径约 1 μm 的微小油滴，摩擦使油滴带上少量负电荷' },
  chamber: { name: '平行极板盒', short: '平行极板', desc: '两块水平平行金属板，间距 d = 5.00 mm；上极板接正、下极板接负，之间形成匀强电场 E = U/d' },
  scope: { name: '读数显微镜', short: '显微镜', desc: '带刻度线的读数显微镜：把 1 μm 的油滴放大成视场里的亮点，用刻度线 A、B（间距 l = 1.00 mm）测下落距离' },
  hv: { name: '高压直流电源', short: '高压电源', desc: '0–600 V 可调直流高压电源：给极板加电压 U（电压表实时显示），电场 E = U/d 使带负电的油滴受向上的电场力' },
}
const ORDER_TEXT = '① 油滴喷雾器 → ② 平行极板盒 → ③ 读数显微镜 → ④ 高压直流电源'
const NEXT_BTN = { spray: '安装 ① 油滴喷雾器', chamber: '安装 ② 平行极板盒', scope: '安装 ③ 读数显微镜', hv: '安装 ④ 高压电源' }
/* 虚线框 [cx, cy, w, h]（设计坐标） */
const GHOST_RECT = {
  spray: [-278, 0, 112, 96],
  chamber: [-97, 0, 272, 130],
  scope: [64, 1, 84, 56],
  hv: [-120, 81, 204, 34],
}
const GHOST_TXT = {
  spray: ['油滴喷雾器', '点这里安装 ①'],
  chamber: ['平行极板盒', '点这里安装 ②'],
  scope: ['读数显微镜', '点这里安装 ③'],
  hv: ['高压电源', '点这里安装 ④'],
}
const GHOST_COLOR = '#FFB74D'

/* ---------------- 文案 ---------------- */
const INIT_MSG = `按顺序装配：${ORDER_TEXT}。点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框。装好后：💨 喷入油滴 → 🎯 选一颗油滴 → 拖电压滑块让它停住（接近平衡后用 ±0.5 V 细调）→ ▶ 断电测下落（1.00 mm 计时）。`
const INSTALL_MSG = {
  spray: '✓ 油滴喷雾器装好了 —— 捏动橡胶球，压缩空气把钟表油从喷嘴雾化喷进极板间，油滴在摩擦中带上少量负电荷（−ne，n = 1, 2, 3…）。',
  chamber: '✓ 平行极板盒装好了 —— 两块水平金属板相距 d = 5.00 mm，上极板接正、下极板接负；极板间是匀强电场 E = U/d（方向向下）。',
  scope: '✓ 读数显微镜装好了 —— 物镜对准极板间的观察区，把半径约 0.7 μm 的油滴放大成视场里的亮点；视场里有 A、B 两条刻度线，间距 l = 1.00 mm，用来测油滴匀速下落的距离。',
  hv: '✓ 高压电源装好了！电压表显示极板电压 U（0–600 V 可调），红接线柱接上极板（+）、黑接线柱接下极板（−）。带负电的油滴受向上的电场力 qE = qU/d：电压合适时 qE = mg，油滴静止（平衡）。',
}
const READY_MSG = '✓ 四件器材全部装好！点「💨 喷入油滴」把 6 颗油滴喷入极板间（都停在刻度线 A 处）。点视场里的一颗亮点（或「🎯 选/换油滴」）选中一颗，再拖「极板电压 U」滑块让它停住。'
const SPRAY_MSG = '已喷入 6 颗油滴（A–F，均停在刻度线 A 处），电压已回到 0 V。点视场里的一颗亮点或「🎯 选/换油滴」选中一颗，再缓慢拖「极板电压 U」滑块找平衡：油滴停住不动即 qE = mg。'
function uMsg(s, u) {
  const d = selectedDrop(s)
  const E = electricField(u)
  if (!d) return `极板电压 U = ${u.toFixed(1)} V，电场 E = U/d = ${fmtSci(E)} V/m。还没有选中油滴：先点视场亮点或「🎯 选/换油滴」。`
  if (isBalanced(d.r, d.n, u)) {
    return `油滴 ${d.key} 静止 ✓：U = ${u.toFixed(1)} V 时 qE = mg（E = ${fmtSci(E)} V/m）—— 平衡！记下这个平衡电压，点「▶ 断电测下落」。`
  }
  const v = terminalVelocity(d.r, d.n, u)
  return `U = ${u.toFixed(1)} V（E = ${fmtSci(E)} V/m）：油滴 ${d.key} ${v > 0 ? '向上加速（电场力偏大）—— 把电压调低一点' : '向下加速（电场力偏小）—— 把电压调高一点'}，速度 ${(Math.abs(v) * 1e6).toFixed(1)} μm/s。`
}
function fmtSci(x) {
  if (!(x > 0)) return '0'
  const e = Math.floor(Math.log10(x))
  const m = x / 10 ** e
  return `${m.toFixed(2)}×10${sup(e)}`
}
function sup(n) {
  const map = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
  return String(n).split('').map(ch => map[ch] || ch).join('')
}
function doneMsg(d, r, uBal) {
  return `油滴 ${d.key} 测完：断电后下落 l = 1.00 mm 用时 t_f = ${r.tFall.toFixed(2)} s → v_f = l/t = ${(r.vf * 1e6).toFixed(1)} μm/s → 半径 r = ${(r.rMeasured * 1e6).toFixed(3)} μm、质量 m = ${(r.massMeasured * 1e15).toFixed(2)}×10⁻¹⁵ kg；再由平衡电压 U = ${uBal.toFixed(1)} V 得 q = mgd/U = ${(r.charge * 1e19).toFixed(2)}×10⁻¹⁹ C，q/e = ${r.ratio.toFixed(2)} ≈ ${r.nNearest} → q = ${r.nNearest}e ✓。已记入记录表，换一颗油滴继续测！`
}
function conclusionText(d, r, uBal) {
  return `油滴 ${d.key}：平衡电压 U = ${uBal.toFixed(1)} V，断电下落 1.00 mm 用时 t_f = ${r.tFall.toFixed(2)} s → v_f = ${(r.vf * 1e6).toFixed(1)} μm/s → 半径 r = ${(r.rMeasured * 1e6).toFixed(3)} μm、质量 m = ${(r.massMeasured * 1e15).toFixed(2)}×10⁻¹⁵ kg → 电荷量 q = mgd/U = ${(r.charge * 1e19).toFixed(2)}×10⁻¹⁹ C = ${r.ratio.toFixed(2)} e ≈ ${r.nNearest} e（单次 e_i = q/n = ${(r.elementMeasured * 1e19).toFixed(3)}×10⁻¹⁹ C）。换一颗油滴继续测，看 q/e 是不是总是整数！`
}
function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「① 油滴喷雾器」' : `🔧 装配中（${n}/4）`
  }
  if (s.meas && !s.meas.done) return `⏱ 断电测下落 · ${Math.round((s.meas.t / s.meas.tTotal) * 100)}%`
  if (!s.drops.length) return '✓ 已装好 · 待喷入油滴'
  const d = selectedDrop(s)
  if (!d) return '✓ 已喷入 6 颗油滴 · 选一颗'
  if (s.meas && s.meas.done && s.meas.key === d.key) return `✓ 测量完成 · q = ${s.meas.result.nNearest} e（油滴 ${d.key}）`
  if (isBalanced(d.r, d.n, s.U)) return `✓ 油滴 ${d.key} 已平衡 · 可断电测下落`
  return `🔎 油滴 ${d.key} 未平衡 · 调电压`
}

/* ---------------- 状态 ---------------- */
function makeState() {
  return {
    phase: 'build',
    installed: { spray: false, chamber: false, scope: false, hv: false },
    drops: [],
    selectedKey: null,
    U: U_DEFAULT,
    meas: null, // { key, uBalance, t, tTotal, y0Mm, done, result }
    records: [],
    sprayAnim: 0,
    clock: 0,
    msg: INIT_MSG,
  }
}
function selectedDrop(s) {
  if (!s.selectedKey) return null
  return s.drops.find(d => d.key === s.selectedKey) || null
}
function buildKey(s) {
  const d = selectedDrop(s)
  return [
    s.phase,
    ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
    s.drops.length,
    s.selectedKey || '-',
    s.U,
    s.meas ? `${s.meas.key}:${s.meas.done ? 1 : 0}:${Math.round(s.meas.t * 15)}` : '-',
    d ? `${Math.round(d.yMm * 40)}:${d.result ? 1 : 0}` : '-',
    s.records.length,
    Math.round(s.sprayAnim * 12),
    s.msg,
  ].join('|')
}

/* ============================================================
 * 画布小工具
 * ============================================================ */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function txt(ctx, s, x, y, { fs = 8, color = '#CFD8DC', weight = 600, align = 'left', base = 'middle', alpha = 1, font = FONT } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
  ctx.restore()
}
function fitFs(ctx, s, maxW, fs, weight = 600, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(4.6, (fs * maxW) / w) : fs
}
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CFD8DC', bg = 'rgba(10,18,24,0.9)', stroke = 'rgba(120,160,185,0.35)', pad = 6 } = {}) {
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
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
const clamp01 = v => Math.max(0, Math.min(1, v))

/* ============================================================
 * 场景底板
 * ============================================================ */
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
  const rg = ctx.createRadialGradient(-120, -170, 10, -120, -170, 440)
  rg.addColorStop(0, 'rgba(130,190,235,0.10)')
  rg.addColorStop(1, 'rgba(130,190,235,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
  ctx.fillStyle = 'rgba(90,140,180,0.06)'
  for (let x = -300; x <= 300; x += 150) ctx.fillRect(x, top, 2, bot - top)
}

function drawDeskAndMat(ctx) {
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
  const hi = ctx.createLinearGradient(0, dy, 0, dy + 45)
  hi.addColorStop(0, 'rgba(255,220,170,0.22)')
  hi.addColorStop(1, 'rgba(255,220,170,0)')
  rr(ctx, dx + 2, dy + 1, dw - 4, 44, 8)
  ctx.fillStyle = hi
  ctx.fill()
  ctx.save()
  ctx.globalAlpha = 0.14
  for (let i = 0; i < 6; i++) {
    const y = dy + dh - 110 + i * 13
    ctx.beginPath()
    ctx.moveTo(dx + 14, y)
    ctx.bezierCurveTo(dx + dw * 0.3, y + 2, dx + dw * 0.6, y - 2, dx + dw - 14, y + 1)
    ctx.strokeStyle = '#1A0F08'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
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
  const foot = '① 油滴喷雾器（钟表油雾化，油滴 r ≈ 0.7–0.8 μm、带负电 −ne）· ② 平行极板盒（d = 5.00 mm，上 + 下 −）· ③ 读数显微镜（视场刻度线 A、B：l = 1.00 mm）· ④ 高压电源（0–600 V）—— 平衡 mg = qE = qU/d；断电匀速下落 mg = 6πηr·v_f'
  txt(ctx, foot, MAT.x1 - 10, MAT.y1 + 30, { fs: fitFs(ctx, foot, 664, 7.2, 700), color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
}

function drawDarkCard(ctx, c) {
  ctx.save()
  rr(ctx, c.x, c.y, c.w, c.h, 8)
  ctx.fillStyle = 'rgba(8,18,27,0.95)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,150,180,0.32)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

/* ============================================================
 * 顶部左卡：高压电压表
 * ============================================================ */
function drawVoltCard(ctx, s) {
  const c = VOLT
  drawDarkCard(ctx, c)
  const measuring = s.meas && !s.meas.done
  const U = measuring ? 0 : s.U
  const d = selectedDrop(s)
  const balanced = !measuring && d && isBalanced(d.r, d.n, U)
  txt(ctx, '⚡ 平行极板电源 · 高压电压表', c.x + 8, c.y + 10, { fs: fitFs(ctx, '⚡ 平行极板电源 · 高压电压表', 250, 8.6, 800), color: '#E3F2FD', weight: 800 })
  txt(ctx, 'd = 5.00 mm', c.x + c.w - 8, c.y + 10, { fs: 7.2, color: '#90CAF9', weight: 700, align: 'right' })
  const Ustr = measuring ? 'U = 0 V' : `U = ${s.U.toFixed(1)} V`
  txt(ctx, Ustr, c.x + 10, c.y + 34, { fs: 23, color: measuring ? '#FFB74D' : '#7CFFB2', weight: 800, font: MONO })
  const E = electricField(U)
  txt(ctx, `E = U/d = ${fmtSci(E)} V/m`, c.x + c.w - 8, c.y + 27, { fs: 8.2, color: '#B39DDB', weight: 700, align: 'right' })
  txt(ctx, measuring ? '⚡ 已断开电场：油滴自由下落' : balanced ? '● 平衡：mg = qE ✓' : '匀强电场方向：上极板 + → 下极板 −（向下）', c.x + c.w - 8, c.y + 43, { fs: 7.0, color: measuring ? '#FFB74D' : balanced ? '#7CFFB2' : 'rgba(160,190,210,0.75)', weight: balanced ? 800 : 600, align: 'right' })
  /* 电压表刻度条 0–600 V */
  const bx0 = c.x + 12
  const bx1 = c.x + c.w - 12
  const bw = bx1 - bx0
  const by = c.y + 60
  rr(ctx, bx0, by, bw, 8, 4)
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fill()
  const fw = Math.max(0, Math.min(1, U / U_MAX)) * bw
  if (fw > 0.6) {
    ctx.save()
    rr(ctx, bx0, by, bw, 8, 4)
    ctx.clip()
    const g = ctx.createLinearGradient(bx0, 0, bx1, 0)
    g.addColorStop(0, '#42A5F5')
    g.addColorStop(0.55, '#FFD54F')
    g.addColorStop(1, '#FF7043')
    ctx.fillStyle = g
    ctx.fillRect(bx0, by, fw, 8)
    ctx.restore()
  }
  for (let v = 0; v <= 600; v += 50) {
    const x = bx0 + (bw * v) / U_MAX
    ctx.strokeStyle = 'rgba(180,205,225,0.45)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(x, by + 8)
    ctx.lineTo(x, by + (v % 150 === 0 ? 12 : 10.2))
    ctx.stroke()
  }
  for (const v of [0, 150, 300, 450, 600]) {
    const x = bx0 + (bw * v) / U_MAX
    txt(ctx, v === 600 ? '600 V' : String(v), x, by + 16, { fs: 6.2, color: '#78909C', weight: 700, align: v === 0 ? 'left' : v === 600 ? 'right' : 'center', font: MONO })
  }
  /* 指针 */
  const px = bx0 + bw * Math.max(0, Math.min(1, U / U_MAX))
  ctx.save()
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.moveTo(px, by - 1.5)
  ctx.lineTo(px - 3.4, by - 6.2)
  ctx.lineTo(px + 3.4, by - 6.2)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/* ============================================================
 * 顶部右卡：显微镜读数（选中的油滴状态 / 计时 / 测量结果）
 * ============================================================ */
function drawInfoCard(ctx, s) {
  const c = INFO
  drawDarkCard(ctx, c)
  txt(ctx, '🔬 显微镜读数', c.x + 8, c.y + 10, { fs: 8.6, color: '#E3F2FD', weight: 800 })
  const d = selectedDrop(s)
  if (!d) {
    txt(ctx, s.phase === 'build' ? '装好器材并喷入油滴后开始测量' : (s.drops.length ? '未选油滴：点视场亮点 或「🎯 选/换油滴」' : '视场是空的：先点「💨 喷入油滴」'), c.x + 8, c.y + 32, { fs: 8.0, color: 'rgba(207,216,220,0.8)', weight: 700 })
    txt(ctx, s.phase === 'build' ? `按顺序装 4 件器材：${ORDER_TEXT}` : '选好后调电压找平衡 →「▶ 断电测下落」', c.x + 8, c.y + 50, { fs: 7.2, color: '#78909C', weight: 600 })
    return
  }
  const m = s.meas && s.meas.key === d.key ? s.meas : null
  const measuring = !!(m && !m.done)
  const done = !!(m && m.done)
  const balanced = isBalanced(d.r, d.n, s.U)
  let line1
  let col1
  if (measuring) {
    line1 = `油滴 ${d.key} · ⏱ 断电下落计时中`
    col1 = '#FFB74D'
  } else if (done) {
    line1 = `油滴 ${d.key} · ✓ 本次测量完成`
    col1 = '#7CFFB2'
  } else if (balanced) {
    line1 = `油滴 ${d.key} · ● 平衡：mg = qE`
    col1 = '#7CFFB2'
  } else {
    const v = terminalVelocity(d.r, d.n, s.U)
    if (d.yMm >= VIEW_BOTTOM_MM - 1e-6) {
      line1 = `油滴 ${d.key} · ↓ 停在下极板边缘`
      col1 = '#FF8A65'
    } else if (d.yMm <= VIEW_TOP_MM + 1e-6) {
      line1 = `油滴 ${d.key} · ↑ 停在上极板边缘`
      col1 = '#81D4FA'
    } else {
      line1 = `油滴 ${d.key} · ${v > 0 ? '↑ 上升（未平衡）' : '↓ 下落（未平衡）'}`
      col1 = v > 0 ? '#81D4FA' : '#FF8A65'
    }
  }
  txt(ctx, line1, c.x + 8, c.y + 26, { fs: 9.4, color: col1, weight: 800 })
  if (measuring) {
    const yNow = m.y0Mm + (m.t / m.tTotal) * 1.0
    const prog = clamp01(m.t / m.tTotal)
    txt(ctx, `t = ${m.t.toFixed(2)} s（实验计时，示意 ×${TIME_SCALE} 快进）`, c.x + 8, c.y + 45, { fs: 7.8, color: '#FFE082', weight: 700, font: MONO })
    // 下落进度条
    const bx = c.x + 8
    const bw = 170
    const by = c.y + 57
    rr(ctx, bx, by, bw, 7, 3.5)
    ctx.fillStyle = 'rgba(255,255,255,0.10)'
    ctx.fill()
    if (prog > 0.01) {
      rr(ctx, bx, by, Math.max(4, bw * prog), 7, 3.5)
      ctx.fillStyle = '#FFB74D'
      ctx.fill()
    }
    txt(ctx, `${(yNow - m.y0Mm).toFixed(2)} / 1.00 mm`, bx + bw + 6, by + 3.6, { fs: 7.0, color: '#FFE082', weight: 700, font: MONO })
    txt(ctx, 'A → B 匀速下落（mg = 6πηr·v_f）', bx, c.y + 73, { fs: 7.0, color: '#90A4AE', weight: 600 })
  } else if (done) {
    const r = m.result
    txt(ctx, `t_f = ${r.tFall.toFixed(2)} s → v_f = ${(r.vf * 1e6).toFixed(1)} μm/s`, c.x + 8, c.y + 45, { fs: 8.2, color: '#FFE082', weight: 700, font: MONO })
    txt(ctx, `r = ${(r.rMeasured * 1e6).toFixed(3)} μm · m = ${(r.massMeasured * 1e15).toFixed(2)}×10⁻¹⁵ kg`, c.x + 8, c.y + 61, { fs: 7.8, color: '#B39DDB', weight: 700 })
    txt(ctx, `q = mgd/U = ${(r.charge * 1e19).toFixed(2)}×10⁻¹⁹ C → q/e = ${r.ratio.toFixed(2)} ≈ ${r.nNearest} e`, c.x + 8, c.y + 75, { fs: 7.8, color: '#7CFFB2', weight: 800 })
  } else if (balanced) {
    txt(ctx, `U = ${s.U.toFixed(1)} V 时电场力 qE 恰好托住油滴：qE = mg ✓`, c.x + 8, c.y + 45, { fs: 7.8, color: 'rgba(207,216,220,0.9)', weight: 700 })
    txt(ctx, '点「▶ 断电测下落」：关掉电场，油滴匀速下落 1.00 mm', c.x + 8, c.y + 62, { fs: 7.4, color: '#78909C', weight: 600 })
    txt(ctx, `F = qE = qU/d，mg = ${(d.gravity * 1e14).toFixed(2)}×10⁻¹⁴ N`, c.x + 8, c.y + 75, { fs: 7.0, color: '#78909C', weight: 600 })
  } else {
    const v = terminalVelocity(d.r, d.n, s.U)
    let hint
    if (d.yMm >= VIEW_BOTTOM_MM - 1e-6 && v < 0) hint = '已贴在下极板边缘（电压偏低）—— 把电压调高'
    else if (d.yMm <= VIEW_TOP_MM + 1e-6 && v > 0) hint = '已贴在上极板边缘（电压偏高）—— 把电压调低'
    else hint = `${(Math.abs(v) * 1e6).toFixed(1)} μm/s ${v > 0 ? '↑ 上升 —— 电压偏高，调低一点' : '↓ 下落 —— 电压偏低，调高一点'}`
    txt(ctx, hint, c.x + 8, c.y + 46, { fs: 8.0, color: '#FFCC80', weight: 700 })
    txt(ctx, '目标：拖电压滑块让视场里这颗油滴停住不动（mg = qE）', c.x + 8, c.y + 64, { fs: 7.2, color: '#78909C', weight: 600 })
    if (d.result) txt(ctx, `（上次测得 q = ${d.result.nNearest} e · e_i = ${(d.result.elementMeasured * 1e19).toFixed(3)}×10⁻¹⁹ C）`, c.x + 8, c.y + 77, { fs: 6.8, color: 'rgba(124,255,178,0.75)', weight: 600 })
  }
}

/* ============================================================
 * 平行极板盒（罩壳 → 导线 → 极板 → 电场线）
 * ============================================================ */
function drawChamberBack(ctx) {
  rr(ctx, CH.x0, CH.y0, CH.x1 - CH.x0, CH.y1 - CH.y0, 9)
  ctx.fillStyle = 'rgba(120,165,200,0.07)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,190,0.36)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 有机玻璃罩四角螺钉
  for (const [sx, sy] of [[CH.x0 + 7, CH.y0 + 7], [CH.x1 - 7, CH.y0 + 7], [CH.x0 + 7, CH.y1 - 7], [CH.x1 - 7, CH.y1 - 7]]) {
    ctx.beginPath()
    ctx.arc(sx, sy, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(180,205,225,0.35)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,30,38,0.6)'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.moveTo(sx - 1.5, sy)
    ctx.lineTo(sx + 1.5, sy)
    ctx.stroke()
  }
  // 左侧喷雾入口小孔
  rr(ctx, CH.x0 - 1.5, -8, 17, 16, 4)
  ctx.fillStyle = 'rgba(6,12,18,0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,190,0.4)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 标签
  miniChip(ctx, '② 平行极板盒', -152, -74, { fs: 7.0, color: '#B3E5FC', bg: 'rgba(10,20,28,0.9)', stroke: 'rgba(120,160,190,0.4)' })
}

function drawWires(ctx) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  // 红线：高压正极 → 上极板 +
  ctx.strokeStyle = 'rgba(255,82,82,0.25)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(RED_POST.x, RED_POST.y)
  ctx.bezierCurveTo(RED_POST.x, 56, -242, 58, -242, 42)
  ctx.lineTo(-242, -36)
  ctx.bezierCurveTo(-242, -44, -238, -48, -226, -48)
  ctx.lineTo(PL.x0 + 2, -48)
  ctx.stroke()
  ctx.strokeStyle = '#FF5252'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(RED_POST.x, RED_POST.y)
  ctx.bezierCurveTo(RED_POST.x, 56, -242, 58, -242, 42)
  ctx.lineTo(-242, -36)
  ctx.bezierCurveTo(-242, -44, -238, -48, -226, -48)
  ctx.lineTo(PL.x0 + 2, -48)
  ctx.stroke()
  // 黑线：高压负极 → 下极板 −
  ctx.strokeStyle = 'rgba(144,164,174,0.22)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(BLK_POST.x, BLK_POST.y)
  ctx.bezierCurveTo(BLK_POST.x, 58, -236, 60, -236, 48)
  ctx.lineTo(PL.x0 + 2, 48)
  ctx.stroke()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(BLK_POST.x, BLK_POST.y)
  ctx.bezierCurveTo(BLK_POST.x, 58, -236, 60, -236, 48)
  ctx.lineTo(PL.x0 + 2, 48)
  ctx.stroke()
  ctx.restore()
}

function drawPlates(ctx) {
  const plate = (y0, edge) => {
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 8)
    g.addColorStop(0, '#DCE6ED')
    g.addColorStop(0.35, '#9FB2BF')
    g.addColorStop(1, '#5B7080')
    rr(ctx, PL.x0, y0, PL.x1 - PL.x0, 8, 2.5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(16,26,34,0.7)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.fillStyle = edge
    ctx.fillRect(PL.x0 + 2, y0 + (y0 < 0 ? 0.6 : 6), PL.x1 - PL.x0 - 4, 1.6)
  }
  plate(PL.u0, '#FF5252')
  plate(PL.l0, '#448AFF')
  // 接线柱端头
  for (const [px, py, col] of [[PL.x0 + 2, -48, '#FF5252'], [PL.x0 + 2, 48, '#90A4AE']]) {
    ctx.beginPath()
    ctx.arc(px, py, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = 'rgba(10,16,22,0.8)'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  txt(ctx, '上极板 +', PL.x0 + 4, PL.u0 - 8.5, { fs: 7.4, color: '#FF8A80', weight: 800 })
  txt(ctx, '下极板 −', PL.x1 - 4, PL.l1 + 10, { fs: 7.4, color: '#82B1FF', weight: 800, align: 'right' })
  miniChip(ctx, 'd = 5.00 mm', -142, 36, { fs: 6.8, color: '#B3E5FC', bg: 'rgba(8,18,26,0.88)', stroke: 'rgba(120,160,190,0.38)' })
}

function drawFieldLines(ctx, s) {
  const measuring = s.meas && !s.meas.done
  const U = measuring ? 0 : s.U
  if (U <= 0.01) return
  const a = 0.10 + 0.42 * Math.min(1, U / 300)
  ctx.save()
  ctx.strokeStyle = hexA('#64B5F6', a)
  ctx.fillStyle = hexA('#64B5F6', a + 0.12)
  ctx.lineWidth = 1.0
  const yTop = PL.u1 + 1
  const yBot = PL.l0 - 1
  const yMid = (yTop + yBot) / 2 + 10
  for (let x = -200; x <= 12; x += 26.5) {
    ctx.beginPath()
    ctx.moveTo(x, yTop)
    ctx.lineTo(x, yBot)
    ctx.stroke()
    // 向下箭头
    ctx.beginPath()
    ctx.moveTo(x, yMid + 4.5)
    ctx.lineTo(x - 3.2, yMid - 2)
    ctx.lineTo(x + 3.2, yMid - 2)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  txt(ctx, 'E', -206, yTop + 10, { fs: 8.6, color: '#64B5F6', weight: 900, align: 'right' })
}

/* ============================================================
 * 高压电源盒
 * ============================================================ */
function drawHVBox(ctx, s) {
  const c = HV
  const measuring = s.meas && !s.meas.done
  const U = measuring ? 0 : s.U
  const ledOn = U > 0
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  rr(ctx, c.x, c.y, c.w, c.h, 5)
  const g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h)
  g.addColorStop(0, '#394A57')
  g.addColorStop(0.5, '#25323C')
  g.addColorStop(1, '#141C22')
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  rr(ctx, c.x, c.y, c.w, c.h, 5)
  ctx.strokeStyle = '#4E6474'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '④ 高压电源 HV', c.x + 6, c.y + 7, { fs: 6.4, color: '#90A4AE', weight: 800 })
  txt(ctx, '0–600 V', c.x + c.w - 6, c.y + 7, { fs: 6.4, color: '#78909C', weight: 700, align: 'right', font: MONO })
  // 数码屏
  rr(ctx, c.x + 6, c.y + 12.5, 78, 14, 2.5)
  ctx.fillStyle = '#05140E'
  ctx.fill()
  ctx.strokeStyle = 'rgba(124,255,178,0.35)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, measuring ? 'U =   0.0 V' : `U = ${s.U.toFixed(1).padStart(5, ' ')} V`, c.x + 45, c.y + 20, { fs: 8.6, color: measuring ? '#FFB74D' : '#7CFFB2', weight: 800, align: 'center', font: MONO })
  // 调压旋钮
  const kx = c.x + 101
  const ky = c.y + 19.5
  ctx.beginPath()
  ctx.arc(kx, ky, 6, 0, Math.PI * 2)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  ctx.stroke()
  const ang = (-2.2 + (s.U / U_MAX) * 4.0)
  ctx.beginPath()
  ctx.moveTo(kx, ky)
  ctx.lineTo(kx + Math.cos(ang) * 4.6, ky + Math.sin(ang) * 4.6)
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '调压', kx, c.y + c.h - 3, { fs: 5.6, color: '#78909C', align: 'center' })
  // 高压指示灯
  const lx = c.x + 124
  ctx.beginPath()
  ctx.arc(lx, ky, 3, 0, Math.PI * 2)
  ctx.fillStyle = ledOn ? '#FF5252' : '#3E2723'
  ctx.fill()
  if (ledOn) {
    const lg = ctx.createRadialGradient(lx, ky, 0, lx, ky, 9)
    lg.addColorStop(0, 'rgba(255,82,82,0.55)')
    lg.addColorStop(1, 'rgba(255,82,82,0)')
    ctx.fillStyle = lg
    ctx.beginPath()
    ctx.arc(lx, ky, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  txt(ctx, ledOn ? '高压 ON' : '高压 OFF', lx + 9, ky, { fs: 6.0, color: ledOn ? '#FF8A80' : '#607D8B', weight: 700 })
  // 接线柱标注（+ 红在左，− 黑在右）
  txt(ctx, '+', RED_POST.x, RED_POST.y - 6.5, { fs: 8.4, color: '#FF5252', weight: 900, align: 'center' })
  txt(ctx, '−', BLK_POST.x, BLK_POST.y - 6.5, { fs: 9.6, color: '#82B1FF', weight: 900, align: 'center' })
  for (const [p, col, ring] of [[RED_POST, '#E53935', 'rgba(255,138,128,0.6)'], [BLK_POST, '#263238', 'rgba(144,164,174,0.7)']]) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = ring
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

/* ============================================================
 * 油滴喷雾器（左）
 * ============================================================ */
function drawSprayer(ctx, s, clock) {
  // 标签
  miniChip(ctx, '① 油滴喷雾器', -278, -66, { fs: 7.0, color: '#FFE0B2', bg: 'rgba(26,16,8,0.9)', stroke: 'rgba(255,183,77,0.4)' })
  // 橡胶球
  ctx.save()
  const bg = ctx.createRadialGradient(-329, -4, 1, -324, 0, 18)
  bg.addColorStop(0, '#D9785E')
  bg.addColorStop(0.55, '#9C4433')
  bg.addColorStop(1, '#5A2118')
  ctx.beginPath()
  ctx.ellipse(-324, 0, 12.5, 15.5, 0, 0, Math.PI * 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = 'rgba(40,12,8,0.8)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(-328, -5, 3.2, 5.2, -0.4, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,220,200,0.35)'
  ctx.fill()
  ctx.restore()
  // 球颈
  rr(ctx, -315, -4.5, 12, 9, 2)
  ctx.fillStyle = '#607D8B'
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 喷嘴管
  const tg = ctx.createLinearGradient(0, -5, 0, 5)
  tg.addColorStop(0, '#CFD8DC')
  tg.addColorStop(0.5, '#90A4AE')
  tg.addColorStop(1, '#546E7A')
  rr(ctx, -304, -5, 78, 10, 3)
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 锥形喷嘴头
  ctx.beginPath()
  ctx.moveTo(-226, -5.5)
  ctx.lineTo(-215, -2.2)
  ctx.lineTo(-215, 2.2)
  ctx.lineTo(-226, 5.5)
  ctx.closePath()
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 储油玻璃瓶（油壶）
  rr(ctx, -300, 2, 28, 42, 5)
  ctx.fillStyle = 'rgba(150,195,215,0.13)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,205,225,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 瓶内钟表油（琥珀色）
  ctx.save()
  rr(ctx, -297, 20, 22, 21, 4)
  ctx.fillStyle = '#6E4A10'
  ctx.fill()
  ctx.clip()
  const og = ctx.createLinearGradient(0, 20, 0, 41)
  og.addColorStop(0, '#F0B44A')
  og.addColorStop(1, '#9A6518')
  rr(ctx, -297, 20, 22, 21, 4)
  ctx.fillStyle = og
  ctx.fill()
  ctx.restore()
  // 油面高光
  ctx.strokeStyle = 'rgba(255,236,180,0.6)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(-295, 20.5)
  ctx.lineTo(-277, 20.5)
  ctx.stroke()
  // 瓶塞与吸油管
  rr(ctx, -301, -0.5, 30, 5, 2)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  ctx.strokeStyle = 'rgba(215,235,245,0.55)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-286, 36)
  ctx.lineTo(-286, 2)
  ctx.stroke()
  txt(ctx, '钟表油', -286, 52, { fs: 6.2, color: 'rgba(255,220,160,0.7)', weight: 700, align: 'center' })
  // 喷雾动画：喷口处的小油滴雾团
  if (s.sprayAnim > 0 && s.sprayAnim < 1) {
    const k = s.sprayAnim
    const fade = Math.sin(Math.PI * Math.min(1, k * 1.15))
    ctx.save()
    for (let i = 0; i < 30; i++) {
      const ph = (i * 0.6180339) % 1
      const u = (ph + k * 1.5) % 1
      const dist = 6 + u * 108
      const spread = (i % 2 ? 1 : -1) * ((i * 0.37) % 1) * (4 + u * 20)
      const px = -214 + dist
      if (px > -104) continue
      ctx.globalAlpha = (1 - u * 0.85) * fade * 0.85
      ctx.beginPath()
      ctx.arc(px, spread * 0.72, 1.1 + (i % 3) * 0.35, 0, Math.PI * 2)
      ctx.fillStyle = '#FFD180'
      ctx.fill()
    }
    ctx.restore()
    // 球被捏动的提示
    const pulse = 0.5 + 0.5 * Math.sin(clock * 16)
    miniChip(ctx, '捏', -324, -22 - pulse * 1.5, { fs: 6.2, color: '#FFCC80', bg: 'rgba(30,18,8,0.9)', stroke: 'rgba(255,183,77,0.5)', pad: 4 })
  }
}

/* ============================================================
 * 读数显微镜筒 + 视场放大示意
 * ============================================================ */
function drawMicroscope(ctx) {
  miniChip(ctx, '③ 读数显微镜', 60, -30, { fs: 7.0, color: '#B3E5FC', bg: 'rgba(10,20,28,0.9)', stroke: 'rgba(120,160,190,0.4)' })
  // 物镜
  const mg = ctx.createLinearGradient(0, -10, 0, 10)
  mg.addColorStop(0, '#D7E1E8')
  mg.addColorStop(0.5, '#8EA3B2')
  mg.addColorStop(1, '#506575')
  rr(ctx, 30, -10, 26, 20, 4)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#24343F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 物镜前镜片
  ctx.beginPath()
  ctx.ellipse(32.5, 0, 2.4, 7, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#7FD8F5'
  ctx.fill()
  ctx.strokeStyle = 'rgba(230,250,255,0.8)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  // 镜筒（带滚花环）
  rr(ctx, 56, -13, 34, 26, 3)
  const bg = ctx.createLinearGradient(0, -13, 0, 13)
  bg.addColorStop(0, '#3E4F5B')
  bg.addColorStop(0.5, '#26333C')
  bg.addColorStop(1, '#151E25')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0E161C'
  ctx.lineWidth = 1
  ctx.stroke()
  for (const rx of [62, 67, 72, 77]) {
    ctx.strokeStyle = 'rgba(180,205,225,0.22)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(rx, -11.5)
    ctx.lineTo(rx, 11.5)
    ctx.stroke()
  }
  // 目镜筒 + 眼罩
  rr(ctx, 90, -9, 12, 18, 2)
  ctx.fillStyle = '#2B3A44'
  ctx.fill()
  ctx.strokeStyle = '#0E161C'
  ctx.lineWidth = 0.9
  ctx.stroke()
  rr(ctx, 100, -11.5, 9, 23, 3.5)
  ctx.fillStyle = '#12191F'
  ctx.fill()
  ctx.strokeStyle = '#3B4C58'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 支架
  ctx.fillStyle = '#33434E'
  rr(ctx, 62, 13, 10, 30, 2)
  ctx.fill()
  rr(ctx, 52, 42, 34, 6, 2)
  ctx.fillStyle = '#26343D'
  ctx.fill()
  // 放大光路示意（目镜 → 视场圆）
  const a1 = (156 * Math.PI) / 180
  const a2 = (204 * Math.PI) / 180
  const p1 = { x: FIELD.cx + FIELD.r * Math.cos(a1), y: FIELD.cy + FIELD.r * Math.sin(a1) }
  const p2 = { x: FIELD.cx + FIELD.r * Math.cos(a2), y: FIELD.cy + FIELD.r * Math.sin(a2) }
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(108, -4)
  ctx.lineTo(p1.x, p1.y)
  ctx.lineTo(p2.x, p2.y)
  ctx.lineTo(108, 4)
  ctx.closePath()
  const cg = ctx.createLinearGradient(108, 0, FIELD.cx - FIELD.r, 0)
  cg.addColorStop(0, 'rgba(255,205,110,0.16)')
  cg.addColorStop(1, 'rgba(255,205,110,0.03)')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(255,205,110,0.5)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(108, -4)
  ctx.lineTo(p1.x, p1.y)
  ctx.moveTo(108, 4)
  ctx.lineTo(p2.x, p2.y)
  ctx.stroke()
  ctx.restore()
  txt(ctx, '× 放大', 122, -6, { fs: 6.6, color: 'rgba(255,213,120,0.85)', weight: 800, align: 'center' })
}

/* ============================================================
 * 显微镜视场圆（刻度线 A/B、标尺、油滴、选中标记）
 * ============================================================ */
function drawFieldCircle(ctx, s, clock) {
  const { cx, cy, r } = FIELD
  /* 外圈镜筒 */
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r + 5.5, 0, Math.PI * 2)
  ctx.fillStyle = '#17222A'
  ctx.fill()
  const bez = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  bez.addColorStop(0, '#7C94A4')
  bez.addColorStop(0.45, '#41525F')
  bez.addColorStop(1, '#202E38')
  ctx.beginPath()
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2)
  ctx.strokeStyle = bez
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.restore()

  /* 视场内 */
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r)
  bg.addColorStop(0, '#1C2822')
  bg.addColorStop(0.55, '#101A18')
  bg.addColorStop(1, '#050B0D')
  ctx.fillStyle = bg
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  const wg = ctx.createRadialGradient(cx - 12, cy - 8, 0, cx - 12, cy - 8, r * 0.95)
  wg.addColorStop(0, 'rgba(255,196,90,0.09)')
  wg.addColorStop(1, 'rgba(255,196,90,0)')
  ctx.fillStyle = wg
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)

  /* 目镜十字丝 */
  ctx.strokeStyle = 'rgba(140,190,210,0.14)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(cx - r, cy)
  ctx.lineTo(cx + r, cy)
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx, cy + r)
  ctx.stroke()

  /* 左侧目镜标尺（每 0.1 mm 一小格，每 0.5 mm 一大格） */
  const rulerX = cx - 79
  for (let i = -12; i <= 12; i++) {
    const ym = i * 0.1
    const py = cy + ym * PX_MM
    if (Math.abs(py - cy) > r * 0.8) continue
    const major = i % 5 === 0
    ctx.strokeStyle = `rgba(160,205,225,${major ? 0.55 : 0.28})`
    ctx.lineWidth = major ? 1.0 : 0.7
    ctx.beginPath()
    ctx.moveTo(rulerX, py)
    ctx.lineTo(rulerX + (major ? 7 : 3.6), py)
    ctx.stroke()
  }

  /* 刻度线 A / B（l = 1.00 mm） */
  const yA = cy + START_Y_MM * PX_MM
  const yB = cy + END_Y_MM * PX_MM
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.lineWidth = 1.15
  ctx.strokeStyle = 'rgba(255,183,77,0.78)'
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.94, yA)
  ctx.lineTo(cx + r * 0.9, yA)
  ctx.moveTo(cx - r * 0.94, yB)
  ctx.lineTo(cx + r * 0.9, yB)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'A', cx - 62, yA - 8, { fs: 7.8, color: '#FFB74D', weight: 800, align: 'left' })
  txt(ctx, 'B', cx - 62, yB + 8, { fs: 7.8, color: '#FFB74D', weight: 800, align: 'left' })
  /* 右侧距离标尺括号 */
  const bx = cx + 70
  ctx.strokeStyle = 'rgba(255,183,77,0.8)'
  ctx.lineWidth = 1.0
  ctx.beginPath()
  ctx.moveTo(bx, yA)
  ctx.lineTo(bx, yB)
  ctx.moveTo(bx - 4, yA)
  ctx.lineTo(bx + 4, yA)
  ctx.moveTo(bx - 4, yB)
  ctx.lineTo(bx + 4, yB)
  ctx.moveTo(bx - 2.4, yA + 4)
  ctx.lineTo(bx, yA)
  ctx.lineTo(bx + 2.4, yA + 4)
  ctx.moveTo(bx - 2.4, yB - 4)
  ctx.lineTo(bx, yB)
  ctx.lineTo(bx + 2.4, yB - 4)
  ctx.stroke()
  txt(ctx, 'l = 1.00 mm', cx + 30, yA - 10.5, { fs: 6.8, color: '#FFD180', weight: 800, align: 'center' })

  /* 油滴 */
  const m = s.meas && !s.meas.done ? s.meas : null
  for (const d of s.drops) {
    const px = cx + d.xMm * PX_MM
    const py = cy + d.yMm * PX_MM
    const sel = d.key === s.selectedKey
    // 下落轨迹（本次测量）
    if (m && m.key === d.key && m.t > 0) {
      const steps = 16
      for (let i = 1; i <= steps; i++) {
        const yy = cy + (m.y0Mm + (d.yMm - m.y0Mm) * (i / steps)) * PX_MM
        ctx.beginPath()
        ctx.arc(px, yy, 0.9 + 1.4 * (i / steps), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,213,79,${0.08 + 0.32 * (i / steps)})`
        ctx.fill()
      }
    }
    // 亮点光晕
    const gr = sel ? 11 : 7.5
    const g = ctx.createRadialGradient(px, py, 0, px, py, gr)
    g.addColorStop(0, sel ? 'rgba(255,241,170,0.95)' : 'rgba(255,224,130,0.7)')
    g.addColorStop(0.35, sel ? 'rgba(255,213,79,0.5)' : 'rgba(255,193,7,0.28)')
    g.addColorStop(1, 'rgba(255,193,7,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(px, py, gr, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px, py, sel ? 3.1 : 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#FFF6D0'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px, py, sel ? 3.1 : 2.2, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,160,40,0.75)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    if (sel) {
      // 选中：旋转虚线环 + 十字准星 + 字母牌
      ctx.save()
      ctx.setLineDash([3.4, 2.8])
      ctx.lineDashOffset = -clock * 16
      ctx.strokeStyle = '#7CFFB2'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(px, py, 9.5, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      ctx.strokeStyle = 'rgba(124,255,178,0.85)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(px - 14, py)
      ctx.lineTo(px - 10.5, py)
      ctx.moveTo(px + 10.5, py)
      ctx.lineTo(px + 14, py)
      ctx.moveTo(px, py - 14)
      ctx.lineTo(px, py - 10.5)
      ctx.moveTo(px, py + 10.5)
      ctx.lineTo(px, py + 14)
      ctx.stroke()
      miniChip(ctx, d.key, px + 15, py - 12, { fs: 6.8, color: '#7CFFB2', bg: 'rgba(6,20,14,0.92)', stroke: 'rgba(124,255,178,0.55)', pad: 4 })
    } else {
      txt(ctx, d.key, px + 7.5, py - 7.5, { fs: 6.4, color: 'rgba(170,200,215,0.72)', weight: 800 })
    }
  }

  /* 空视场提示 */
  if (!s.drops.length) {
    txt(ctx, s.phase === 'build' ? '视场（装好器材后显示）' : '视场空', cx, cy - 8, { fs: 8.2, color: 'rgba(180,205,225,0.55)', weight: 700, align: 'center' })
    if (s.phase === 'run') txt(ctx, '点「💨 喷入油滴」', cx, cy + 8, { fs: 7.6, color: 'rgba(255,213,120,0.75)', weight: 700, align: 'center' })
  } else if (!s.selectedKey) {
    txt(ctx, '点一颗亮点选中它 →', cx, cy - 4, { fs: 7.2, color: 'rgba(255,224,130,0.7)', weight: 700, align: 'center' })
  }
  ctx.restore()

  /* 视场底部小字 */
  txt(ctx, '显微镜视场（示意放大）· 左侧标尺每小格 0.1 mm · 虚线 A / B 间距 l = 1.00 mm', cx, MAT.y1 + 9, { fs: fitFs(ctx, '显微镜视场（示意放大）· 左侧标尺每小格 0.1 mm · 虚线 A / B 间距 l = 1.00 mm', 180, 6.2, 600), color: 'rgba(160,190,215,0.55)', weight: 600, align: 'center' })
}

/* ============================================================
 * 侧视图：被选中的油滴 + 受力箭头 + 状态
 * ============================================================ */
function drawSideDrop(ctx, s) {
  const d = selectedDrop(s)
  if (!d) return
  const measuring = s.meas && !s.meas.done && s.meas.key === d.key
  const U = measuring ? 0 : s.U
  const x = SIDE_DROP_X
  const y = d.yMm * SIDE_PX_MM
  const balanced = !measuring && isBalanced(d.r, d.n, s.U)
  const ratio = U / d.uBal

  /* 受力箭头（画在油滴后面） */
  const drawArrow = (y0, y1, col, halo = true) => {
    if (Math.abs(y1 - y0) < 1.2) return
    const dir = Math.sign(y1 - y0)
    ctx.save()
    ctx.lineCap = 'round'
    if (halo) {
      ctx.strokeStyle = 'rgba(8,16,24,0.75)'
      ctx.lineWidth = 4.6
      ctx.beginPath()
      ctx.moveTo(x, y0)
      ctx.lineTo(x, y1 - dir * 4)
      ctx.stroke()
    }
    ctx.strokeStyle = col
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(x, y0)
    ctx.lineTo(x, y1 - dir * 4.5)
    ctx.stroke()
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.moveTo(x, y1)
    ctx.lineTo(x - 4, y1 - dir * 6.5)
    ctx.lineTo(x + 4, y1 - dir * 6.5)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  const Lg = 19
  drawArrow(y + 5.5, y + 5.5 + Lg, '#FF5252')
  txt(ctx, 'mg', x + 7.5, y + 5.5 + Lg - 3, { fs: 7.4, color: '#FF8A80', weight: 800 })
  if (measuring) {
    // 断电匀速下落：黏滞阻力向上 = mg
    drawArrow(y - 5.5, y - 5.5 - Lg, '#4DD0E1')
    txt(ctx, '6πηr·v_f', x + 7.5, y - 5.5 - Lg + 2, { fs: 7.0, color: '#80DEEA', weight: 800 })
  } else {
    const Le = Math.min(40, Lg * ratio)
    if (Le >= 2) {
      drawArrow(y - 5.5, y - 5.5 - Le, '#64B5F6')
      txt(ctx, 'qE', x + 7.5, y - 5.5 - Le + 2, { fs: 7.4, color: '#90CAF9', weight: 800 })
    }
  }

  /* 油滴本体（琥珀色小球，带负电） */
  if (balanced) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, 15)
    g.addColorStop(0, 'rgba(124,255,178,0.55)')
    g.addColorStop(1, 'rgba(124,255,178,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, 15, 0, Math.PI * 2)
    ctx.fill()
  }
  const dg = ctx.createRadialGradient(x - 1.6, y - 1.6, 0.4, x, y, 5.4)
  dg.addColorStop(0, '#FFF3C4')
  dg.addColorStop(0.5, '#FFC94D')
  dg.addColorStop(1, '#D98A12')
  ctx.beginPath()
  ctx.arc(x, y, 5.0, 0, Math.PI * 2)
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = balanced ? '#7CFFB2' : 'rgba(90,50,6,0.9)'
  ctx.lineWidth = balanced ? 1.4 : 1
  ctx.stroke()
  txt(ctx, '−', x, y + 0.4, { fs: 8.6, color: '#5D3A00', weight: 900, align: 'center' })

  /* 状态胶囊（油滴右上；油滴靠近上极板时改放下方，避免压住极板） */
  const below = y < -12 // 靠近上极板时改放到油滴下方，避免胶囊压住极板
  const tagX = x + (below ? 58 : 42)
  const tagY = below ? y + 26 : y - 24
  if (balanced) {
    miniChip(ctx, 'mg = qE ✓ 静止', tagX, tagY, { fs: 6.8, color: '#7CFFB2', bg: 'rgba(6,22,14,0.92)', stroke: 'rgba(124,255,178,0.55)' })
  } else if (measuring) {
    miniChip(ctx, '断电：匀速下落', tagX, tagY, { fs: 6.8, color: '#FFD180', bg: 'rgba(26,18,6,0.92)', stroke: 'rgba(255,183,77,0.5)' })
  } else {
    const v = terminalVelocity(d.r, d.n, s.U)
    const edge = (d.yMm >= VIEW_BOTTOM_MM - 1e-6 && v < 0) || (d.yMm <= VIEW_TOP_MM + 1e-6 && v > 0)
    if (!edge) miniChip(ctx, v > 0 ? 'qE > mg ↑ 上升' : 'qE < mg ↓ 下落', tagX, tagY, { fs: 6.8, color: v > 0 ? '#81D4FA' : '#FFAB91', bg: 'rgba(10,18,26,0.92)', stroke: 'rgba(120,160,185,0.45)' })
  }
  // 油滴名称小标
  txt(ctx, `油滴 ${d.key}`, x - 9, tagY + 2.5, { fs: 7.0, color: '#FFE0B2', weight: 800, align: 'right' })
}

/* ============================================================
 * 装配虚线提示框
 * ============================================================ */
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

/* ============================================================
 * 整帧绘制
 * ============================================================ */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)
  drawVoltCard(ctx, s)
  drawInfoCard(ctx, s)

  const inst = s.installed
  if (inst.chamber) drawChamberBack(ctx)
  if (inst.chamber && inst.hv) drawWires(ctx)
  if (inst.chamber) drawPlates(ctx)
  if (inst.chamber && inst.hv) drawFieldLines(ctx, s)
  if (inst.hv) drawHVBox(ctx, s)
  if (inst.spray) drawSprayer(ctx, s, clock)
  if (inst.scope) {
    drawMicroscope(ctx)
    drawFieldCircle(ctx, s, clock)
  }
  if (inst.chamber && s.phase === 'run') drawSideDrop(ctx, s)

  if (s.phase === 'build') {
    const next = ORDER.find(k => !inst[k])
    if (next) drawGhostBox(ctx, GHOST_RECT[next], GHOST_TXT[next], clock, GHOST_COLOR)
  }
}

/* ============================================================
 * 器材台缩略图（96×44）
 * ============================================================ */
function drawThumb(ctx, kind) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (kind === 'spray') {
    // 橡胶球
    const g = ctx.createRadialGradient(-31, -4, 1, -27, 0, 12)
    g.addColorStop(0, '#D9785E')
    g.addColorStop(1, '#6B2A1E')
    ctx.beginPath()
    ctx.ellipse(-27, 0, 9, 11, 0, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    // 喷嘴管
    ctx.fillStyle = '#9AAEBE'
    rr(ctx, -18, -3, 22, 6, 2)
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(4, -3.5)
    ctx.lineTo(11, -1.5)
    ctx.lineTo(11, 1.5)
    ctx.lineTo(4, 3.5)
    ctx.closePath()
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.stroke()
    // 油壶
    rr(ctx, -15, 2, 13, 17, 3)
    ctx.fillStyle = '#E3A93F'
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,205,225,0.75)'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -16, 0, 15, 3.4, 1.5)
    ctx.fillStyle = '#455A64'
    ctx.fill()
    // 雾点
    for (const [px, py] of [[16, -6], [22, -2], [17, 4], [25, -7], [27, 3], [21, 7]]) {
      ctx.beginPath()
      ctx.arc(px, py, 1.25, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,193,7,0.9)'
      ctx.fill()
    }
  } else if (kind === 'chamber') {
    // 上极板 +
    rr(ctx, -27, -11, 54, 6, 1.5)
    ctx.fillStyle = '#9FB2BF'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.fillStyle = '#FF5252'
    ctx.fillRect(-25, -10.4, 50, 1.2)
    // 下极板 −
    rr(ctx, -27, 5, 54, 6, 1.5)
    ctx.fillStyle = '#9FB2BF'
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#448AFF'
    ctx.fillRect(-25, 9.4, 50, 1.2)
    // 电场线
    ctx.strokeStyle = 'rgba(100,181,246,0.6)'
    ctx.lineWidth = 0.8
    for (const px of [-18, -9, 0, 9, 18]) {
      ctx.beginPath()
      ctx.moveTo(px, -4.5)
      ctx.lineTo(px, 4.5)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(px, 4.2)
      ctx.lineTo(px - 1.8, 1.5)
      ctx.lineTo(px + 1.8, 1.5)
      ctx.closePath()
      ctx.fillStyle = 'rgba(100,181,246,0.7)'
      ctx.fill()
    }
    // 油滴
    ctx.beginPath()
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#FFD54F'
    ctx.fill()
    ctx.strokeStyle = '#B26A00'
    ctx.lineWidth = 0.6
    ctx.stroke()
    ctx.font = '800 8px sans-serif'
    ctx.fillStyle = '#FF5252'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText('+', 34, -9)
    ctx.fillStyle = '#448AFF'
    ctx.fillText('−', 34, 8.5)
  } else if (kind === 'scope') {
    // 视场圆 + 亮点
    ctx.beginPath()
    ctx.arc(-27, 0, 12, 0, Math.PI * 2)
    ctx.fillStyle = '#0E1A18'
    ctx.fill()
    ctx.strokeStyle = '#5E7686'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,183,77,0.65)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(-35, -4)
    ctx.lineTo(-19, -4)
    ctx.moveTo(-35, 4)
    ctx.lineTo(-19, 4)
    ctx.stroke()
    for (const [px, py] of [[-30, -4], [-24, 4], [-28, 7]]) {
      ctx.beginPath()
      ctx.arc(px, py, 1.3, 0, Math.PI * 2)
      ctx.fillStyle = '#FFE082'
      ctx.fill()
    }
    // 镜筒
    const g = ctx.createLinearGradient(0, -6, 0, 6)
    g.addColorStop(0, '#C9D6DF')
    g.addColorStop(1, '#546E7A')
    rr(ctx, -11, -6, 16, 12, 2.5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#24343F'
    ctx.lineWidth = 0.8
    ctx.stroke()
    rr(ctx, 3, -4.5, 12, 9, 2)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    ctx.fillStyle = '#12191F'
    rr(ctx, 15, -5.5, 5, 11, 2)
    ctx.fill()
    // 连接虚线
    ctx.setLineDash([2, 2])
    ctx.strokeStyle = 'rgba(255,205,110,0.55)'
    ctx.beginPath()
    ctx.moveTo(-14, -5)
    ctx.lineTo(-11, -5)
    ctx.moveTo(-14, 5)
    ctx.lineTo(-11, 5)
    ctx.stroke()
  } else if (kind === 'hv') {
    const g = ctx.createLinearGradient(0, -12, 0, 12)
    g.addColorStop(0, '#3E4F5C')
    g.addColorStop(1, '#18222A')
    rr(ctx, -28, -13, 56, 26, 4)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#4E6474'
    ctx.lineWidth = 1
    ctx.stroke()
    // 数码屏
    rr(ctx, -24, -6, 24, 12, 2)
    ctx.fillStyle = '#05140E'
    ctx.fill()
    ctx.strokeStyle = 'rgba(124,255,178,0.4)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    ctx.font = '800 6.4px monospace'
    ctx.fillStyle = '#7CFFB2'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('240.0', -22.4, 0.4)
    // 旋钮
    ctx.beginPath()
    ctx.arc(8, 0, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'
    ctx.fill()
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(8, 0)
    ctx.lineTo(11, -3.4)
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1
    ctx.stroke()
    // 指示灯
    ctx.beginPath()
    ctx.arc(20, -4, 1.9, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    // 接线柱
    ctx.beginPath()
    ctx.arc(-18, -13.5, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-10, -13.5, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  ctx.restore()
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 2, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, 96, 44)
    ctx.translate(48, 24)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ============================================================
 * 实验台主组件
 * ============================================================ */
export default function NbMillikanLab() {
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

  function toDesign(e) {
    const c = canvasRef.current
    const rect = c.getBoundingClientRect()
    const { k } = R_.current
    return {
      x: (e.clientX - rect.left - rect.width / 2) / k,
      y: (e.clientY - rect.top - rect.height / 2) / k,
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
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
      if (s.phase === 'run') stepRun(s, dt)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---- 运行一步：喷油动画 / 断电下落计时 / 选中油滴自由运动 ---- */
  function stepRun(s, dt) {
    // 喷油雾团动画
    if (s.sprayAnim > 0) {
      s.sprayAnim += dt / 0.95
      if (s.sprayAnim >= 1) s.sprayAnim = 0
    }
    // 正在断电测下落：油滴从 A 线匀速下落到 B 线（1.00 mm），实验计时 ×TIME_SCALE
    if (s.meas && !s.meas.done) {
      const m = s.meas
      const d = s.drops.find(x => x.key === m.key)
      if (!d) {
        s.meas = null
        return
      }
      const dtSim = dt * TIME_SCALE
      m.t = Math.min(m.tTotal, m.t + dtSim)
      d.yMm = m.y0Mm + (m.t / m.tTotal) * 1.0
      if (m.t >= m.tTotal - 1e-9) {
        m.t = m.tTotal
        d.yMm = m.y0Mm + 1.0
        const r = analyzeFall({ r: d.r, n: d.n, uBalance: m.uBalance, tFall: m.t })
        m.done = true
        m.result = r
        d.result = r
        s.records.push({
          key: d.key, uBalance: m.uBalance, tFall: r.tFall, vf: r.vf,
          rMeas: r.rMeasured, mMeas: r.massMeasured, charge: r.charge,
          ratio: r.ratio, nNearest: r.nNearest, element: r.elementMeasured,
        })
        s.msg = doneMsg(d, r, m.uBalance)
      }
      return
    }
    // 自由状态：只追踪选中的那一颗油滴（其余油滴冻结作背景）
    const d = selectedDrop(s)
    if (!d) return
    const v = terminalVelocity(d.r, d.n, s.U) // m/s，向上为正
    if (v === 0) return
    d.yMm += -v * 1000 * dt * TIME_SCALE
    if (d.yMm <= VIEW_TOP_MM) d.yMm = VIEW_TOP_MM
    if (d.yMm >= VIEW_BOTTOM_MM) d.yMm = VIEW_BOTTOM_MM
  }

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
      s.msg = READY_MSG
    } else {
      s.msg = INSTALL_MSG[key] || READY_MSG
    }
    bump()
  }

  function spray() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.meas && !s.meas.done) return
    s.drops = OIL_DROPS.map(d => ({
      key: d.key, n: d.n, r: d.r, m: d.m, vf: d.vf, tFall: d.tFall, uBal: d.uBal, gravity: d.gravity,
      xMm: d.xMm, yMm: d.yMm, alive: true, result: null,
    }))
    s.selectedKey = null
    s.meas = null
    s.U = U_DEFAULT
    s.sprayAnim = 0.001
    s.msg = SPRAY_MSG
    bump()
  }

  function selectDrop(key) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.meas && !s.meas.done) return
    const d = s.drops.find(x => x.key === key)
    if (!d) return
    if (s.selectedKey === key) return
    s.selectedKey = key
    s.meas = null // 换油滴：清掉上一次的下落计时显示（记录表保留）
    s.msg = `已选中油滴 ${d.key}（带负电）：现在 U = ${s.U.toFixed(1)} V。${isBalanced(d.r, d.n, s.U) ? '它已静止 ✓ —— 点「▶ 断电测下落」。' : '拖「极板电压 U」滑块让它停住不动：电压偏低会继续下落，偏高会向上飘；接近平衡时用「−0.5 V / ＋0.5 V」细调，平衡（✓）后「▶ 断电测下落」才会亮起。'}`
    bump()
  }

  function pickNext() {
    const s = S_.current
    if (s.phase !== 'run' || !s.drops.length) return
    if (s.meas && !s.meas.done) return
    const cur = s.drops.findIndex(d => d.key === s.selectedKey)
    const nextD = s.drops[(cur + 1) % s.drops.length]
    selectDrop(nextD.key)
  }

  function setU(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.meas && !s.meas.done) return
    const raw = Number(v) || 0
    const u = Math.max(U_MIN, Math.min(U_MAX, Math.round(raw / U_STEP) * U_STEP))
    if (u === s.U) return
    s.U = u
    if (s.meas && s.meas.done) s.meas = null // 调压即开始新一轮观察（本次测量结果仍保留在记录表）
    s.msg = uMsg(s, u)
    bump()
  }

  function measure() {
    const s = S_.current
    const d = selectedDrop(s)
    if (!d) return
    if (s.meas && !s.meas.done) return
    if (!isBalanced(d.r, d.n, s.U)) {
      s.msg = '还不能测下落：先把油滴调到平衡（静止，mg = qE），记下平衡电压 U，再点「▶ 断电测下落」。'
      bump()
      return
    }
    if (d.yMm + 1.0 > VIEW_BOTTOM_MM - 0.005) {
      s.msg = '油滴已低于刻度线 A：现在断电下落 1.00 mm 会超出视场底边。把电压调高，让它升回刻度线 A 附近（或换一颗油滴）再测。'
      bump()
      return
    }
    s.meas = { key: d.key, uBalance: s.U, t: 0, tTotal: d.tFall, y0Mm: d.yMm, done: false, result: null }
    s.msg = `已断开电场（U = 0）：油滴 ${d.key} 在重力与空气黏滞阻力作用下匀速下落，从刻度线 A 落到 B（l = 1.00 mm）开始计时……（示意 ×${TIME_SCALE} 快进）`
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run' || !s.meas) return
    if (!s.meas.done) {
      const d = s.drops.find(x => x.key === s.meas.key)
      if (d) d.yMm = s.meas.y0Mm
    }
    s.meas = null
    s.msg = '已清空本次下落计时（测量记录保留）。回到平衡电压，可点「▶ 断电测下落」重新测量，或换一颗油滴继续。'
    bump()
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function onClick(e) {
    const s = S_.current
    const p = toDesign(e)
    if (s.phase === 'build') {
      const next = ORDER.find(k => !s.installed[k])
      if (next && inGhost(GHOST_RECT[next], p)) installPart(next)
      return
    }
    if (!s.drops.length) return
    if (s.meas && !s.meas.done) return
    const dx = p.x - FIELD.cx
    const dy = p.y - FIELD.cy
    if (dx * dx + dy * dy > FIELD.r * FIELD.r) return
    let best = null
    let bestD = 15 // 命中半径（设计 px）
    for (const d of s.drops) {
      const px = FIELD.cx + d.xMm * PX_MM
      const py = FIELD.cy + d.yMm * PX_MM
      const dist = Math.hypot(p.x - px, p.y - py)
      if (dist < bestD) {
        bestD = dist
        best = d
      }
    }
    if (best) selectDrop(best.key)
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    let hand = false
    if (s.phase === 'build') {
      const next = ORDER.find(k => !s.installed[k])
      if (next) hand = inGhost(GHOST_RECT[next], toDesign(e))
    } else if (s.drops.length && !(s.meas && !s.meas.done)) {
      const p = toDesign(e)
      if (Math.hypot(p.x - FIELD.cx, p.y - FIELD.cy) <= FIELD.r) {
        hand = s.drops.some(d => Math.hypot(p.x - (FIELD.cx + d.xMm * PX_MM), p.y - (FIELD.cy + d.yMm * PX_MM)) < 15)
      }
    }
    c.style.cursor = hand ? 'pointer' : 'default'
  }

  /* ---- 渲染数据 ---- */
  const s = S_.current
  const next = ORDER.find(k => !s.installed[k])
  const x = selectedDrop(s)
  const measuring = !!(s.meas && !s.meas.done)
  const measDone = !!(s.meas && s.meas.done)
  const balanced = !!x && isBalanced(x.r, x.n, s.U)
  const canFall = !!x && (x.yMm + 1.0 <= VIEW_BOTTOM_MM - 0.005)
  const canMeasure = s.phase === 'run' && !!x && !measuring && balanced && canFall
  const stColor = s.phase === 'build' ? '#E65100' : s.meas && !s.meas.done ? '#1565C0' : measDone ? '#2E7D32' : '#37474F'
  const heading = statusHeading(s)
  const res = x ? (s.meas && s.meas.key === x.key && s.meas.done ? s.meas.result : x.result) : null
  const recs = s.records.slice(-6)
  const fit = fitElement(s.records.map(r => ({ charge: r.charge, n: r.nNearest })))
  let measureWhy = ''
  if (s.phase === 'run' && x && !measuring) {
    if (!balanced) measureWhy = compact ? '先调压使油滴平衡，再用 ±0.5 V 细调，平衡后才能测下落' : '先拖电压滑块使油滴平衡（静止，mg = qE），接近平衡时用「−0.5 V / ＋0.5 V」细调，平衡后才能断电测下落'
    else if (!canFall) measureWhy = compact ? '油滴低于 A 线：调高电压升回再测' : '油滴已低于刻度线 A：调高电压使它升回 A 线附近（或换一颗）再测'
  }
  const driveLabel = measuring
    ? `⏳ 下落计时 ${s.meas.t.toFixed(1)} s`
    : canMeasure
      ? '▶ 断电测下落'
      : !x
        ? '先选一颗油滴'
        : !balanced
          ? '先调压使油滴平衡'
          : '调高电压升回 A 线'
  const balHint = measuring
    ? '⏱ 断电中：U = 0 V，匀速下落'
    : !x
      ? '选一颗油滴后拖滑块找平衡'
      : balanced
        ? `● 平衡 ✓ mg = qE（|U − U平衡| ≤ ${U_BALANCE_TOL} V）`
        : netForce(x.r, x.n, s.U) > 0
          ? '↑ 电场力偏大：把电压调低一点'
          : '↓ 电场力偏小：把电压调高一点'

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} onClick={onClick} onMouseMove={onMove} />
        </div>
      </div>

      <aside className={`res-bench${compactSide ? ' is-compact' : ''}`} style={{ ...styles.bench, ...(compactSide ? styles.benchCompact : null), ...(compact && portrait ? styles.benchStack : null) }}>
        <div style={styles.benchHead}>
          <span style={styles.benchTitle}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { display: 'none' } : null) }}>{s.phase === 'build' ? '点橙色「▶」开始' : '喷油滴 → 选油滴 → 调平衡 → 测下落'}</span>
        </div>

        <div style={styles.palGrid}>
          {ORDER.map((k, idx) => {
            const pinfo = PART_INFO[k]
            const on = s.installed[k]
            const showIsNext = s.phase === 'build' && k === next
            const base = compactSide ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={k}
                type="button"
                data-part={k}
                className={`res-part${on ? ' is-on' : ''}${showIsNext ? ' is-next' : ''}`}
                style={{ ...base, ...(showIsNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${pinfo.name}：${pinfo.desc}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{compactSide ? `${idx + 1} ${pinfo.short}` : pinfo.short}{on ? ' ✓' : ''}</span>
                {showIsNext && <em style={styles.palBadge}>点我</em>}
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
            ▶ {NEXT_BTN[next || 'spray']}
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
            {/* 喷入油滴 / 选油滴 */}
            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-spray"
                data-act="spray"
                style={{ ...styles.sprayBtn, ...(measuring ? styles.busy : null), ...(compact ? { padding: '6px 3px', fontSize: 10.2 } : null) }}
                disabled={measuring}
                onClick={spray}
              >
                💨 {s.drops.length ? '重新喷入油滴' : '喷入油滴'}
              </button>
              <button
                type="button"
                className="res-pick"
                data-act="pick"
                style={{ ...styles.pickBtn, ...(!s.drops.length || measuring ? styles.busy : null), ...(compact ? { padding: '6px 3px', fontSize: 10 } : null) }}
                disabled={!s.drops.length || measuring}
                onClick={pickNext}
              >
                🎯 {x ? '换一颗油滴' : '选一颗油滴'}
              </button>
            </div>

            {/* 极板电压 U 滑块 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>⚡ {compact ? '电压 U' : '极板电压 U'}</span>
                <b style={{ ...styles.ctlVal, color: measuring ? '#C62828' : '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{measuring ? 'U = 0 V（断电）' : `U = ${s.U.toFixed(1)} V`}</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="u"
                min={U_MIN}
                max={U_MAX}
                step={U_STEP}
                value={s.U}
                disabled={measuring}
                onChange={e => setU(parseFloat(e.target.value))}
                style={{ ...styles.slider, ...(measuring ? styles.sliderOff : null), background: 'linear-gradient(90deg, #B3E5FC 0%, #FFE082 55%, #FF7043 100%)' }}
              />
              <div style={styles.sliderScale}>
                <span>0 V</span>
                <span>平衡：mg = qE = qU/d</span>
                <span>600 V</span>
              </div>
              <div style={{ ...styles.balHint, color: measuring ? '#C62828' : balanced ? '#2E7D32' : x ? '#E65100' : '#90A4AE' }}>{balHint}</div>
              {/* 微调电压：拖滑块精度约 ±3 V/像素，靠 ±0.5 V 细调才能命中 ±1 V 的平衡窗口 */}
              <div style={styles.fineRow}>
                <button
                  type="button"
                  className="res-fine"
                  data-act="u-down"
                  disabled={measuring || s.U <= U_MIN}
                  onClick={() => setU(s.U - U_STEP)}
                  style={{ ...styles.fineBtn, ...(compact ? { padding: '3px 2px', fontSize: 9.4 } : null), ...(measuring || s.U <= U_MIN ? styles.busy : null) }}
                >
                  − 0.5 V
                </button>
                <button
                  type="button"
                  className="res-fine"
                  data-act="u-up"
                  disabled={measuring || s.U >= U_MAX}
                  onClick={() => setU(s.U + U_STEP)}
                  style={{ ...styles.fineBtn, ...(compact ? { padding: '3px 2px', fontSize: 9.4 } : null), ...(measuring || s.U >= U_MAX ? styles.busy : null) }}
                >
                  ＋ 0.5 V
                </button>
              </div>
            </div>

            {/* 断电测下落 / 清空本次 */}
            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(measuring ? styles.driveBtnOn : null),
                  ...(!canMeasure && !measuring ? styles.busy : null),
                  ...(compact ? { padding: '6px 3px', fontSize: 10.2 } : null),
                }}
                disabled={!canMeasure && !measuring}
                onClick={measure}
              >
                {driveLabel}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(!s.meas ? styles.busy : null), ...(compact ? { padding: '6px 3px', fontSize: 10 } : null) }}
                disabled={!s.meas}
                onClick={rewind}
              >
                ↺ 清空重来
              </button>
            </div>
            {measureWhy && !measuring && (
              <div style={{ ...styles.whyNote, ...(compact ? { fontSize: 8.6, lineHeight: 1.4 } : null) }}>ℹ {measureWhy}</div>
            )}

            {/* 读数三格：本次（选中油滴的）测量结果 */}
            <div style={styles.readRow}>
              {[
                { label: '下落速度 v_f', value: res ? `${(res.vf * 1e6).toFixed(1)} μm/s` : '—', color: '#E65100' },
                { label: '半径 r', value: res ? `${(res.rMeasured * 1e6).toFixed(3)} μm` : '—', color: '#6A1B9A' },
                { label: '电荷 q', value: res ? `${(res.charge * 1e19).toFixed(2)}×10⁻¹⁹ C` : '—', color: '#00838F' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 3px', fontSize: 8.0 } : null) }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ color: c.color, fontSize: c.value.length > 9 ? (compact ? 8.2 : 9.4) : compact ? 10 : 12, whiteSpace: 'nowrap' }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 测量记录</span>
                <b style={{ color: s.records.length ? '#2E7D32' : '#90A4AE' }}>{s.records.length ? `已测 ${fit.n} 颗` : '未测'}</b>
              </div>
              {s.records.length === 0 ? (
                <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 给一颗油滴找到平衡电压后点「▶ 断电测下落」，跑完自动记入下表（q = mgd/U，看 q/e 是不是整数）</span>
              ) : (
                <>
                  <div style={styles.recTable}>
                    <div style={{ ...styles.recTr, ...styles.recTh }}>
                      <span>油滴</span><span>U/V</span><span>t_f/s</span><span>q/(e)</span><span>n</span>
                    </div>
                    {recs.map((row, i) => (
                      <div key={`${row.key}-${i}`} style={styles.recTr}>
                        <span style={{ color: '#455A64' }}>{row.key}</span>
                        <span style={{ color: '#E65100' }}>{row.uBalance.toFixed(1)}</span>
                        <span style={{ color: '#6A1B9A' }}>{row.tFall.toFixed(2)}</span>
                        <span style={{ color: '#00838F' }}>{row.ratio.toFixed(2)}</span>
                        <span style={{ color: '#2E7D32', fontWeight: 800 }}>{row.nNearest}</span>
                      </div>
                    ))}
                  </div>
                  <div style={styles.fitLine}>
                    平均：e = <b>{fit.n ? (fit.mean * 1e19).toFixed(3) : '—'}×10⁻¹⁹ C</b>
                    {fit.n >= 1 && fit.n < 6 ? `（${fit.n}/6 颗，继续测）` : fit.n >= 6 ? '（6 颗）' : ''}
                  </div>
                </>
              )}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>静态（平衡）法</b>：加电压使油滴静止 <b>mg = qE = qU/d</b> → q = mgd/U；再断电让它匀速下落 <b>mg = 6πηr·v_f</b>，由 v_f = l/t 求 r、m（l = 1.00 mm，t 为 A→B 计时）。示意简化：只追踪选中的那一颗油滴；未计坎宁安滑移修正；油滴到视场上下边缘即停在边缘；电压步进 0.5 V，误差 ≤ 1 V 判为平衡。
              </div>
            )}

            {res && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>{conclusionText(x, res, res.uBalance)}
              </div>
            )}

            {fit.n >= 2 && !compact && (
              <div style={styles.fitBox}>
                ✅ 已测 {fit.n} 颗：q/e = {s.records.map(r => r.nNearest).join('、')} 全是整数 → q = ne；
                逐颗 e_i = q_i/n_i 平均 <b>ē = {(fit.mean * 1e19).toFixed(3)}×10⁻¹⁹ C</b>（相对误差 {Math.abs(fit.relErr * 100).toFixed(2)}%，现代值 1.602176634×10⁻¹⁹ C）。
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
  benchSub: { fontSize: 10, color: '#90A4AE', whiteSpace: 'nowrap' },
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
    display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 5px', flexShrink: 0,
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 8, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '5px 0 2px', cursor: 'pointer', accentColor: '#FB8C00', border: '1px solid rgba(120,144,156,0.35)' },
  sliderOff: { opacity: 0.5, cursor: 'default' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.0, color: '#90A4AE', gap: 3, whiteSpace: 'nowrap' },
  balHint: { fontSize: 9.4, fontWeight: 800, lineHeight: 1.4 },
  fineRow: { display: 'flex', gap: 5 },
  fineBtn: {
    flex: '1 1 0', border: '1px solid #FFB74D', background: '#FFF8EF', color: '#E65100',
    borderRadius: 6, padding: '3px 4px', fontSize: 9.8, fontWeight: 800, cursor: 'pointer',
    fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  btnRow: { display: 'flex', gap: 5, flexShrink: 0 },
  sprayBtn: {
    flex: '1.15 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#0288D1', background: '#E1F5FE', color: '#01579B',
    borderRadius: 8, padding: '8px 4px', fontSize: 11.6, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  pickBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11.2, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828', opacity: 0.85, cursor: 'default' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  whyNote: { fontSize: 9.2, color: '#8D6E63', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 6, padding: '3px 6px', lineHeight: 1.45 },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  recBox: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4 },
  recHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, fontSize: 9.5, color: '#546E7A', fontWeight: 700, whiteSpace: 'nowrap' },
  recTable: { display: 'flex', flexDirection: 'column', fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontSize: 9.0 },
  recTr: { display: 'grid', gridTemplateColumns: '0.55fr 0.95fr 0.95fr 0.9fr 0.42fr', alignItems: 'center', padding: '1.5px 1px', color: '#37474F', fontWeight: 700, borderTop: '1px solid #EEF2F6' },
  recTh: { color: '#90A4AE', fontSize: 8.0, fontWeight: 700, borderTop: 'none' },
  fitLine: { fontSize: 9.0, color: '#37474F', borderTop: '1px dashed #CFD8DC', paddingTop: 3, lineHeight: 1.4 },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  fitBox: {
    background: '#E8F5E9', border: '1px solid #81C784', borderRadius: 8, padding: '5px 8px',
    fontSize: 9.8, color: '#1B5E20', lineHeight: 1.55,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}