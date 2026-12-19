/**
 * NbRutherfordLab.jsx — 「卢瑟福 α 粒子散射实验」Tab2「自己动手」：写实 α 粒子散射实验台（俯视）
 *
 * 画面：720×480 设计坐标（中心 0,0），夜间实验室 + 木桌面 + 防滑实验垫（−338..338 × −94..98）。
 *   左：α 放射源（铅屏蔽盒）+ 黄铜准直管，沿 y = cy 向右射出 α 粒子束
 *   中：真空容器（圆形玻璃视窗，外径 r=76，圆心 CH），内有 0°–180° 角度刻度（自入射方向逆时针量）；中央支架上夹着金箔
 *   右：定标计数器（绿色数码显示 N，60 s 计数窗口），经电缆与真空容器相连
 *   探测器：荧光屏 + 显微镜，可绕金箔转动 θ ∈ [10°, 150°]，α 粒子打到荧光屏上就闪一下
 *   顶部两卡：左「N–θ 计数率曲线（纵轴对数）」（理论 1/sin⁴ 曲线 + 已测点 + 当前角度），右「实时读数」
 *   底部：状态摘要、公式提示、完成结论胶囊
 * 物理口径（rutherfordModel.js）：
 *   α 粒子 +2e、5 MeV；金核 Z = 79；对心最近距离 D = 2kZe²/E_k ≈ 45.5 fm；tan(θ/2) = D/(2b)；dσ/dΩ ∝ 1/sin⁴(θ/2)
 *   固定探测屏时 N(θ) ∝ 1/sin⁴(θ/2)（以 θ=10° 处 120000 次/60 s 归一化的相对标度）；计数服从泊松统计
 *   自动计数：5 s 慢放代表 60 s 计数窗口；画布粒子按卢瑟福角分布抽样（θmin = 2°），绝大多数几乎直穿，少数大角度偏转
 *   音效：本实验无声，不加载音频模块。
 *
 * 装配顺序：① α 粒子源 → ② 金箔 → ③ 真空容器 → ④ 荧光屏+显微镜（橙色大按钮 / 亮虚线框 + 「点我」徽标）。
 * 铅挡板（装在准直管上，x≈−134，可上下滑动）：
 *   装好 α 粒子源后即可点击画布上的铅挡板（或侧栏 [data-act="shutter"] 按钮）开/合；初始合着（安全惯例，先挡住束流）。
 *   合上：放射源照常发射 α 粒子，粒子飞进准直管、打在铅板正面（x = SHUTTER.x）被吸收并产生微小黄光（sparks），不会穿过挡板；荧光屏不闪光（stepCount 直接返回）、正在进行的计数自动暂停（已计数保留）；
 *   打开：挡板上提让出通道，粒子束穿过准直管打到金箔；若已暂停，点「▶ 继续计数」从已计 N 接着计。注意：它是“铅吸收 α 粒子”的遮挡件，不是电源开关 —— α 衰变是自发的，放射源不会“关机”。
 * QA DOM 约定：
 *   .res-bench [data-role="status"|"conclusion"|"records"]、.res-bench [data-act="build"|"drive"|"rewind"|"shutter"]、
 *   .res-bench .res-slider[data-role="theta"]、.res-bench .res-part[data-part="source"|"foil"|"chamber"|"detector"]、
 *   .res-bench .res-reset、.res-canvas canvas
 */
import { useEffect, useRef, useState } from 'react'
import {
  THETA_MIN, THETA_MAX, THETA_STEP, THETA_DEFAULT, RUN_DURATION, COUNT_WINDOW_S,
  ALPHA_ENERGY_MEV, GOLD_Z,
  closestApproachFm, countRate, sin4Const, sin4Check, poissonSample, SIN4_CONST,
} from './rutherfordModel'

const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

/* 实验台几何（设计坐标，中心为 0,0） */
const MAT = { x0: -338, x1: 338, y0: -94, y1: 98 }
const CHART = { x: -344, y: -180, w: 330, h: 82 }
const READ = { x: -6, y: -180, w: 350, h: 82 }
const CH = { cx: -14, cy: 10, r: 76 }
const SRC = { x: -266, y: -10, w: 100, h: 40 }
const COLL_X0 = -166
const COLL_X1 = CH.cx - CH.r // −90
/* 铅挡板：跨在准直管上（x = −134），合上时盖住管口，打开时上提 lift (=30) 让出束流通道；hit 是点击热区（设计坐标 [x,y,w,h]） */
const SHUTTER = { x: -134, w: 16, h: 36, lift: 30, hit: [-152, CH.cy - 64, 36, 86] }
const CNT = { x: 148, y: -52, w: 184, h: 86 }
const SCREEN_R = 66 // 荧光屏到金箔的距离（设计 px）
const LOG_MAX = 5.3 // 纵轴 10⁰ … 10^5.3
const FLASH_LIFE = 0.22
const SPARK_LIFE = 0.3 // 铅挡板合上时 α 粒子打在铅板上的微小闪光寿命（s）
const PARTICLE_SPEED = 300 // px/s
const SPAWN_RATE = 64 // 个/秒
const SCATTER_THMIN = 2.0 // 可视化粒子抽样的最小散射角（°）

const D_FM = closestApproachFm(GOLD_Z, ALPHA_ENERGY_MEV)

const ORDER = ['source', 'foil', 'chamber', 'detector']
const PART_INFO = {
  source: { name: 'α 粒子源', tip: '铅屏蔽盒内的放射源经准直孔射出一束 α 粒子（氦原子核，带 +2e），动能约 5 MeV' },
  foil: { name: '金箔', tip: '厚约 1 μm 的金箔（Z = 79），夹在真空室中央的支架上' },
  chamber: { name: '真空容器', tip: '抽成真空的圆形玻璃容器，α 粒子才能不受空气阻挡地打到金箔上；内有 0°–180° 角度刻度' },
  detector: { name: '荧光屏+显微镜', tip: '带 ZnS 荧光屏的显微镜，可绕金箔转动；α 粒子打到屏上就闪一下，由计数器记数' },
}
const GHOST_RECT = {
  source: [-216, 10, 130, 64],
  foil: [CH.cx, CH.cy, 64, 64],
  chamber: [CH.cx, CH.cy, 170, 170],
  detector: [CH.cx + 86 * Math.cos(Math.PI / 4), CH.cy - 86 * Math.sin(Math.PI / 4), 84, 74],
}
const GHOST_TXT = { source: '① α 粒子源', foil: '② 金箔', chamber: '③ 真空容器', detector: '④ 荧光屏' }
const NEXT_BTN = { source: '装「α 粒子源」', foil: '装「金箔」', chamber: '装「真空容器」', detector: '装「荧光屏+显微镜」' }
const INSTALL_MSG = {
  source: '✓ α 粒子源装好了 —— 铅盒里的放射源沿黄铜准直孔射出 α 粒子（+2e，约 5 MeV）；准直管前的铅挡板初始合着，α 粒子射到铅板上被吸收。',
  foil: '✓ 金箔装好了 —— 夹在中央支架上，厚约 1 μm（约 3500 层金原子）。',
  chamber: '✓ 真空容器装好了 —— 抽成真空后 α 粒子才不会被空气挡住；刻度环以入射方向为 0°。',
}
const READY_MSG = '✓ 四件器材全部装好！先拖「探测角 θ」选一个角度，再点「▶ 开始计数」；换 3 个以上不同角度计数，比较 N·sin⁴(θ/2) 是否近似为常数。'
const INIT_MSG = '按顺序装配：① α 粒子源 → ② 金箔 → ③ 真空容器 → ④ 荧光屏+显微镜。点橙色按钮，或直接点画布上亮着的虚线框（铅挡板初始合着，装好后要手动打开）。'
const ORDER_TEXT = 'α 粒子源 → 金箔 → 真空容器 → 荧光屏+显微镜'

/** 计数率写法：大数取整，小数按有效位 */
function fmtRate(v) {
  if (v >= 10000) return String(Math.round(v))
  if (v >= 100) return v.toFixed(0)
  if (v >= 10) return v.toFixed(1)
  return v.toFixed(2)
}
/** N·sin⁴(θ/2) 常数写法（理论 ≈ 6.92） */
function fmtC(v) {
  if (v >= 100) return v.toFixed(0)
  if (v >= 10) return v.toFixed(1)
  return v.toFixed(2)
}

function makeState() {
  return {
    phase: 'build',
    installed: { source: false, foil: false, chamber: false, detector: false },
    theta: THETA_DEFAULT,
    running: false,
    completed: false,
    runT: 0,
    count: 0,
    records: [],
    parts: [],
    spawnAcc: 0,
    flashes: [],
    sparks: [], // 铅挡板合上时 α 粒子打在铅板上的微小闪光 { x, y, t }
    shutterOpen: false, // 铅挡板：初始合上（安全惯例：先挡住束流，需要时手动打开）
    shutK: 0, // 挡板位置动画：1 = 完全提起（开），0 = 落下盖住准直管（关）
    msg: INIT_MSG,
    clock: 0,
  }
}

/* ================= 画布小工具 ================= */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function txt(ctx, text, x, y, color, fs, align = 'left', weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function fitFs(ctx, text, maxW, fs, minFs, weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width
  ctx.restore()
  return w > maxW ? Math.max(minFs, (fs * maxW) / w) : fs
}
function tag(ctx, x, y, text, { bg = 'rgba(255,248,231,0.96)', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9, weight = 800 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}
function tagRight(ctx, rightX, y, text, opts = {}) {
  ctx.save()
  ctx.font = `800 ${opts.fs || 10.5}px ${FONT}`
  const w = ctx.measureText(text).width + (opts.padX || 9) * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}
/** 居中胶囊小标签（用于画布上器材旁的标注） */
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CDE3F2', bg = 'rgba(10,18,24,0.82)', stroke = 'rgba(120,160,185,0.4)', weight = 800, padX = 5 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.78, w, fs * 1.56, fs * 0.78)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
function drawGhostBox(ctx, x, y, w, h, text, clock, sub) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(255,170,60,${Math.min(1, a + 0.2).toFixed(3)})`
  ctx.fillStyle = 'rgba(40,28,10,0.34)'
  ctx.lineWidth = 2.6
  rr(ctx, x - w / 2, y - h / 2, w, h, 8)
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 12.5px ${FONT}`
  const mw = ctx.measureText(text).width
  const tfs = mw > w - 14 ? Math.max(8.5, (12.5 * (w - 14)) / mw) : 12.5
  ctx.font = `800 ${tfs}px ${FONT}`
  ctx.fillStyle = `rgba(255,224,170,${Math.min(1, a + 0.3).toFixed(3)})`
  ctx.fillText(text, x, y - 12)
  const bob = Math.sin(clock * 4.2) * 2.4
  ctx.font = `800 17px ${FONT}`
  ctx.fillStyle = '#FFB74D'
  ctx.fillText('👆', x, y + 8 + bob)
  ctx.font = `800 11px ${FONT}`
  const sw = ctx.measureText(sub).width
  const sfs = sw > w - 10 ? Math.max(8, (11 * (w - 10)) / sw) : 11
  ctx.font = `800 ${sfs}px ${FONT}`
  ctx.fillStyle = '#FFE0B2'
  ctx.fillText(sub, x, y + 27)
  ctx.restore()
}
function inGhost(r, p) {
  return Math.abs(p.x - r[0]) <= r[2] / 2 && Math.abs(p.y - r[1]) <= r[3] / 2
}

/* ================= 背景：夜间实验室 + 木桌面 + 防滑实验垫 ================= */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#1E2A35')
  g.addColorStop(0.5, '#141D26')
  g.addColorStop(1, '#0C1218')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-60, -190, 10, -60, -190, 380)
  rg.addColorStop(0, 'rgba(255,236,200,0.10)')
  rg.addColorStop(1, 'rgba(255,236,200,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}
function drawDeskAndMat(ctx) {
  const dx0 = -352
  const dy0 = -100
  const dw = 704
  const dh = 268
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  rr(ctx, dx0 + 4, dy0 + 8, dw, dh, 16)
  ctx.fill()
  const wg = ctx.createLinearGradient(0, dy0, 0, dy0 + dh)
  wg.addColorStop(0, '#6B4A33')
  wg.addColorStop(0.35, '#553A27')
  wg.addColorStop(1, '#33221A')
  rr(ctx, dx0, dy0, dw, dh, 15)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#1E130D'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.save()
  rr(ctx, dx0, dy0, dw, dh, 15)
  ctx.clip()
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const y = dy0 + 16 + i * 29
    ctx.beginPath()
    for (let xx = dx0; xx <= dx0 + dw; xx += 40) {
      const yy = y + Math.sin((xx + i * 37) * 0.02) * 2.2
      if (xx === dx0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()
  /* 防滑实验垫 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, MAT.x0 + 2, MAT.y0 + 4, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.fill()
  const mg = ctx.createLinearGradient(0, MAT.y0, 0, MAT.y1)
  mg.addColorStop(0, '#182631')
  mg.addColorStop(1, '#0F1921')
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.42)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 淡网格 */
  ctx.save()
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 10)
  ctx.clip()
  ctx.strokeStyle = 'rgba(130,170,195,0.07)'
  ctx.lineWidth = 0.9
  for (let gx = MAT.x0 + 46; gx < MAT.x1; gx += 46) {
    ctx.beginPath()
    ctx.moveTo(gx, MAT.y0)
    ctx.lineTo(gx, MAT.y1)
    ctx.stroke()
  }
  for (let gy = MAT.y0 + 48; gy < MAT.y1; gy += 48) {
    ctx.beginPath()
    ctx.moveTo(MAT.x0, gy)
    ctx.lineTo(MAT.x1, gy)
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, 'α 粒子散射实验台 · 俯视实物示意（非真实比例尺）', 340, 140, 'rgba(255,224,178,0.55)', 7.6, 'right', 700)
  ctx.restore()
}

/* ================= 器材绘制 ================= */
function drawSource(ctx) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  rr(ctx, SRC.x + 3, SRC.y + 5, SRC.w, SRC.h, 7)
  ctx.fill()
  const g = ctx.createLinearGradient(0, SRC.y, 0, SRC.y + SRC.h)
  g.addColorStop(0, '#8B98A3')
  g.addColorStop(0.45, '#5D6B76')
  g.addColorStop(1, '#39434B')
  rr(ctx, SRC.x, SRC.y, SRC.w, SRC.h, 7)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#1B2228'
  ctx.lineWidth = 1.6
  ctx.stroke()
  rr(ctx, SRC.x + 4, SRC.y + 3, SRC.w - 8, 6, 3)
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fill()
  /* 四角铆钉 */
  for (const [dx, dy] of [[10, 10], [SRC.w - 10, 10], [10, SRC.h - 10], [SRC.w - 10, SRC.h - 10]]) {
    ctx.beginPath()
    ctx.arc(SRC.x + dx, SRC.y + dy, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#2B343B'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(SRC.x + dx - 0.6, SRC.y + dy - 0.6, 0.9, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(220,230,240,0.5)'
    ctx.fill()
  }
  /* 黄色警示牌 */
  rr(ctx, SRC.x + 10, SRC.y + 10, 54, 20, 3)
  ctx.fillStyle = '#FFD54F'
  ctx.fill()
  ctx.strokeStyle = '#5D4037'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, 'α 放射源', SRC.x + 37, SRC.y + 20.5, '#3E2723', 8.4, 'center', 800)
  /* 右侧铭牌 */
  txt(ctx, '铅屏蔽盒', SRC.x + 82, SRC.y + 16, 'rgba(225,238,248,0.9)', 7.4, 'center', 800)
  txt(ctx, '准直孔 →', SRC.x + 82, SRC.y + 27, 'rgba(190,212,228,0.8)', 6.6, 'center', 700)
  ctx.restore()
}

function drawCollimator(ctx) {
  const y = CH.cy
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, COLL_X0, y - 5, COLL_X1 - COLL_X0 + 2, 16, 3)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y - 8, 0, y + 8)
  g.addColorStop(0, '#E3C06A')
  g.addColorStop(0.5, '#B58B3A')
  g.addColorStop(1, '#6E5220')
  rr(ctx, COLL_X0, y - 8, COLL_X1 - COLL_X0, 16, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#3A2A0E'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 准直细管 */
  rr(ctx, COLL_X0 + 2, y - 5, COLL_X1 - COLL_X0 - 3, 10, 2)
  ctx.fillStyle = '#241B0E'
  ctx.fill()
  rr(ctx, COLL_X0 + 2, y - 3.2, COLL_X1 - COLL_X0 - 4, 6.4, 1.5)
  ctx.strokeStyle = 'rgba(255,224,130,0.35)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 法兰 */
  rr(ctx, COLL_X0 - 2, y - 10, 8, 20, 2)
  ctx.fillStyle = '#7A8791'
  ctx.fill()
  ctx.strokeStyle = '#1B2228'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

/** 铅挡板：跨在准直管上的滑动铅板（不是电源开关：只靠铅吸收 α 粒子遮挡束流） */
function drawShutter(ctx, s) {
  const { x, w, h, lift } = SHUTTER
  const cy = CH.cy
  const rawK = s.shutK === undefined ? (s.shutterOpen ? 1 : 0) : s.shutK
  const t = Math.max(0, Math.min(1, rawK))
  const py = cy - lift * t // 挡板中心
  ctx.save()
  /* 导轨 */
  ctx.strokeStyle = 'rgba(180,200,215,0.32)'
  ctx.lineWidth = 1.4
  for (const rx of [x - 1.5, x + w + 1.5]) {
    ctx.beginPath()
    ctx.moveTo(rx, cy - lift - h / 2 - 6)
    ctx.lineTo(rx, cy + h / 2 + 8)
    ctx.stroke()
  }
  /* 投影 */
  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  rr(ctx, x + 2, py - h / 2 + 3, w, h, 3)
  ctx.fill()
  /* 铅板本体 */
  const g = ctx.createLinearGradient(0, py - h / 2, 0, py + h / 2)
  g.addColorStop(0, '#C5D0DA')
  g.addColorStop(0.45, '#8B98A3')
  g.addColorStop(1, '#414D57')
  rr(ctx, x, py - h / 2, w, h, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#141B21'
  ctx.lineWidth = 1.3
  ctx.stroke()
  rr(ctx, x + 2.5, py - h / 2 + 2.5, 2.6, h - 5, 1.2)
  ctx.fillStyle = 'rgba(255,255,255,0.3)'
  ctx.fill()
  /* 顶部提手 + 状态灯（绿 = 开 / 红 = 关） */
  rr(ctx, x + w / 2 - 3, py - h / 2 - 9, 6, 9, 1.5)
  ctx.fillStyle = '#7C8A95'
  ctx.fill()
  ctx.strokeStyle = '#141B21'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x + w / 2, py - h / 2 - 13, 4.2, 0, Math.PI * 2)
  ctx.fillStyle = s.shutterOpen ? '#66BB6A' : '#EF5350'
  ctx.fill()
  ctx.strokeStyle = '#10201A'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  /* 状态标签（铅盒下方） */
  const open = s.shutterOpen
  const label = open
    ? (s.phase === 'run' ? '铅挡板：开（点此合上）' : '铅挡板：开')
    : (s.phase === 'run' ? '铅挡板：关 · 吸收 α 粒子（点此打开）' : '铅挡板：关 · 吸收 α 粒子')
  miniChip(ctx, label, SRC.x + SRC.w / 2, SRC.y + SRC.h + 17, {
    fs: 7.2,
    color: open ? '#C8E6C9' : '#FFCCBC',
    bg: 'rgba(10,18,24,0.88)',
    stroke: open ? 'rgba(129,199,132,0.6)' : 'rgba(255,138,101,0.7)',
  })
}

function drawChamber(ctx) {
  const { cx, cy, r } = CH
  ctx.save()
  /* 投影 */
  ctx.beginPath()
  ctx.ellipse(cx, cy + r - 2, r * 0.96, 12, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fill()
  /* 外圈金属法兰 */
  const og = ctx.createRadialGradient(cx - 22, cy - 28, 10, cx, cy, r)
  og.addColorStop(0, '#93A3AF')
  og.addColorStop(0.7, '#4E5D68')
  og.addColorStop(1, '#2A353D')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = og
  ctx.fill()
  ctx.strokeStyle = '#131A1F'
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 玻璃视窗（真空室内部） */
  const ig = ctx.createRadialGradient(cx - 18, cy - 24, 6, cx, cy, r - 6)
  ig.addColorStop(0, 'rgba(48,92,108,0.95)')
  ig.addColorStop(0.55, 'rgba(18,48,60,0.96)')
  ig.addColorStop(1, 'rgba(7,22,30,0.98)')
  ctx.beginPath()
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2)
  ctx.fillStyle = ig
  ctx.fill()
  ctx.strokeStyle = 'rgba(140,190,210,0.55)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 法兰螺栓 */
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2
    const bx = cx + Math.cos(a) * (r - 3)
    const by = cy + Math.sin(a) * (r - 3)
    ctx.beginPath()
    ctx.arc(bx, by, 1.7, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(20,28,34,0.75)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(bx - 0.5, by - 0.5, 0.7, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(230,240,248,0.45)'
    ctx.fill()
  }
  /* 玻璃反光 */
  ctx.beginPath()
  ctx.arc(cx, cy, r - 17, -2.55, -1.8)
  ctx.strokeStyle = 'rgba(210,240,255,0.15)'
  ctx.lineWidth = 4.5
  ctx.lineCap = 'round'
  ctx.stroke()
  /* 内部角度刻度：θ 自 +x 轴（入射方向）逆时针向上量 */
  const tickR = r - 10
  for (let a = 0; a <= 180; a += 5) {
    const rad = (a * Math.PI) / 180
    const major = a % 30 === 0
    const mid = a % 10 === 0
    const r0 = tickR - (major ? 7 : mid ? 5 : 3)
    const ca = Math.cos(rad)
    const sa = Math.sin(rad)
    ctx.beginPath()
    ctx.moveTo(cx + ca * r0, cy - sa * r0)
    ctx.lineTo(cx + ca * tickR, cy - sa * tickR)
    ctx.strokeStyle = major ? 'rgba(190,225,240,0.85)' : 'rgba(150,190,210,0.5)'
    ctx.lineWidth = major ? 1.3 : 0.8
    ctx.stroke()
    if (major && a > 0) {
      txt(ctx, `${a}°`, cx + ca * (tickR - 15), cy - sa * (tickR - 15), 'rgba(200,228,242,0.85)', 6.4, 'center', 700, MONO)
    }
  }
  /* 入射窗（左侧准直管接口） */
  rr(ctx, cx - r - 5, cy - 9, 12, 18, 3)
  ctx.fillStyle = '#2F3A42'
  ctx.fill()
  ctx.strokeStyle = '#10161B'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

function drawFoil(ctx) {
  const { cx, cy } = CH
  ctx.save()
  /* 支架底座 */
  ctx.beginPath()
  ctx.ellipse(cx, cy + 23, 13, 4.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, cy + 22, 12, 4.2, 0, 0, Math.PI * 2)
  const bg = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0)
  bg.addColorStop(0, '#C7A14E')
  bg.addColorStop(0.5, '#8A6A2A')
  bg.addColorStop(1, '#5B4418')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#2B1E08'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 金箔 */
  const fg = ctx.createLinearGradient(cx - 2, 0, cx + 2, 0)
  fg.addColorStop(0, '#FFE082')
  fg.addColorStop(0.5, '#FFC94D')
  fg.addColorStop(1, '#B8860B')
  rr(ctx, cx - 2, cy - 16, 4, 32, 1.5)
  ctx.fillStyle = fg
  ctx.fill()
  rr(ctx, cx - 4.5, cy - 18, 9, 36, 2)
  ctx.strokeStyle = 'rgba(255,236,170,0.6)'
  ctx.lineWidth = 0.6
  ctx.stroke()
  /* 上下夹具 */
  for (const yy of [cy - 20, cy + 17]) {
    rr(ctx, cx - 6, yy, 12, 4, 1.2)
    ctx.fillStyle = '#AEB9C2'
    ctx.fill()
    ctx.strokeStyle = '#28323A'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  txt(ctx, '金箔', cx + 9, cy + 25, 'rgba(255,224,130,0.95)', 7.4, 'left', 800)
  ctx.restore()
}

/** 0° 参考线与 θ 圆弧 + 角度标签 */
function drawAngleArc(ctx, s) {
  const { cx, cy, r } = CH
  const rad = (s.theta * Math.PI) / 180
  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(255,213,79,0.32)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx + 8, cy)
  ctx.lineTo(cx + r - 12, cy)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.arc(cx, cy, 40, 0, -rad, true)
  ctx.strokeStyle = 'rgba(255,183,77,0.9)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx + 40 * Math.cos(rad), cy - 40 * Math.sin(rad), 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#FFB74D'
  ctx.fill()
  ctx.restore()
  const lr = s.theta < 20 ? 28 : 36
  const mid = rad / 2
  miniChip(ctx, `${s.theta}°`, cx + lr * Math.cos(mid), cy - lr * Math.sin(mid), {
    fs: 7.4, color: '#FFE0B2', bg: 'rgba(10,18,24,0.88)', stroke: 'rgba(255,183,77,0.6)',
  })
}

/** 荧光屏 + 显微镜（局部 +x 指向探测方向） */
function drawDetector(ctx, s) {
  const { cx, cy } = CH
  const th = (s.theta * Math.PI) / 180
  /* 当前荧光屏闪烁强度 0..1 */
  let fl = 0
  for (const t0 of s.flashes) fl = Math.max(fl, 1 - (s.clock - t0) / FLASH_LIFE)
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-th)
  /* 投影 */
  rr(ctx, 70 + 2, -7 + 4, 26, 16, 4)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fill()
  /* 荧光屏（ZnS） */
  rr(ctx, SCREEN_R - 4, -9.5, 4, 19, 1.2)
  ctx.fillStyle = fl > 0 ? `rgba(${Math.round(190 + 65 * fl)},255,${Math.round(170 + 60 * fl)},1)` : '#BFD9CC'
  ctx.fill()
  ctx.strokeStyle = '#4F6B5E'
  ctx.lineWidth = 0.7
  ctx.stroke()
  if (fl > 0) {
    const gr = ctx.createRadialGradient(SCREEN_R - 2, 0, 0.5, SCREEN_R - 2, 0, 16)
    gr.addColorStop(0, `rgba(170,255,190,${(0.85 * fl).toFixed(3)})`)
    gr.addColorStop(1, 'rgba(120,255,170,0)')
    ctx.beginPath()
    ctx.arc(SCREEN_R - 2, 0, 16, 0, Math.PI * 2)
    ctx.fillStyle = gr
    ctx.fill()
  }
  /* 屏座连到镜筒 */
  rr(ctx, SCREEN_R, -3, 72 - SCREEN_R + 1, 6, 1.5)
  ctx.fillStyle = '#7C8B95'
  ctx.fill()
  ctx.strokeStyle = '#1D262D'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 物镜环 */
  rr(ctx, 70.5, -10, 5, 20, 1.6)
  ctx.fillStyle = '#2F3B44'
  ctx.fill()
  ctx.strokeStyle = '#0E1418'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 显微镜镜筒 */
  const tg = ctx.createLinearGradient(0, -8, 0, 8)
  tg.addColorStop(0, '#7D8F9B')
  tg.addColorStop(0.4, '#46545F')
  tg.addColorStop(1, '#232D35')
  rr(ctx, 75.5, -8, 15, 16, 3)
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#0E1418'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, 78, -5.5, 6, 2, 1)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fill()
  /* 目镜 */
  rr(ctx, 90, -5.5, 6.5, 11, 2.5)
  ctx.fillStyle = '#33414B'
  ctx.fill()
  ctx.strokeStyle = '#0E1418'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(96.5, 0, 1.9, 5, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#10181E'
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,200,220,0.5)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  /* 目镜旁的小手轮 */
  ctx.beginPath()
  ctx.arc(84, 0, 5.5, 0, Math.PI * 2)
  ctx.fillStyle = '#1F2830'
  ctx.fill()
  ctx.strokeStyle = 'rgba(170,200,215,0.45)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(84, 0, 2, 0, Math.PI * 2)
  ctx.fillStyle = '#8A9BA6'
  ctx.fill()
  ctx.restore()
}

/** 定标计数器（常驻器材台） */
function drawCounter(ctx, s) {
  const { x, y, w, h } = CNT
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  rr(ctx, x + 4, y + 6, w, h, 10)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#5A6873')
  g.addColorStop(0.5, '#3C4852')
  g.addColorStop(1, '#222B32')
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0E1418'
  ctx.lineWidth = 1.8
  ctx.stroke()
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 7)
  ctx.strokeStyle = 'rgba(170,195,210,0.16)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 标题 + 状态灯 */
  txt(ctx, '定标计数器', x + 16, y + 17, '#E3EDF3', 10.5, 'left', 800)
  const running = s.running
  const done = s.completed
  const ledCol = running ? '#7CFFB2' : done ? '#FFD54F' : '#78909C'
  const blink = running ? 0.5 + 0.5 * Math.abs(Math.sin(s.clock * 6)) : 0.9
  ctx.save()
  ctx.globalAlpha = blink
  ctx.beginPath()
  ctx.arc(x + w - 56, y + 17, 4, 0, Math.PI * 2)
  ctx.fillStyle = ledCol
  ctx.fill()
  ctx.restore()
  txt(ctx, running ? '计数中' : done ? '计数完成' : '待机', x + w - 47, y + 17.5, running ? '#7CFFB2' : done ? '#FFE082' : '#A8BCC9', 8.4, 'left', 700)
  /* 数码显示窗 */
  const bx = x + 14
  const by = y + 26
  const bw = w - 28
  const bh = 30
  rr(ctx, bx, by, bw, bh, 4)
  ctx.fillStyle = '#05130C'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,140,0.4)'
  ctx.lineWidth = 1
  ctx.stroke()
  const lit = running || done || s.count > 0
  const disp = String(Math.min(999999, Math.round(s.count))).padStart(5, '0')
  txt(ctx, 'N', bx + 9, by + bh / 2 + 0.5, lit ? '#4FA877' : '#2E5F45', 9.5, 'left', 800, MONO)
  txt(ctx, disp, bx + bw - 10, by + bh / 2 + 1, lit ? '#7CFFB2' : '#335F49', 20, 'right', 800, MONO)
  /* 下方说明 */
  txt(ctx, 'N = 60 s 内荧光屏闪烁次数', x + 16, y + 70, 'rgba(190,210,225,0.78)', 7.0, 'left', 600)
  txt(ctx, `${s.records.length} 组`, x + w - 14, y + 70, 'rgba(190,210,225,0.78)', 7.2, 'right', 700)
  /* 左侧接线端子 */
  ctx.beginPath()
  ctx.arc(x + 1, y + 44, 3.6, 0, Math.PI * 2)
  ctx.fillStyle = '#9FB3C0'
  ctx.fill()
  ctx.strokeStyle = '#1A242B'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
}

/** 计数器 → 真空容器 的固定电缆（画在容器之下） */
function drawCable(ctx) {
  const { cx, cy, r } = CH
  const a = (40 * Math.PI) / 180
  const ex = cx + r * Math.cos(a)
  const ey = cy + r * Math.sin(a)
  const sx = CNT.x
  const sy = CNT.y + 44
  ctx.save()
  ctx.lineCap = 'round'
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.bezierCurveTo(sx - 34, sy + 74, sx - 62, sy + 62, ex, ey)
  }
  path()
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'
  ctx.lineWidth = 3.6
  ctx.stroke()
  path()
  ctx.strokeStyle = '#2C3A44'
  ctx.lineWidth = 2.0
  ctx.stroke()
  path()
  ctx.strokeStyle = 'rgba(140,170,190,0.35)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.restore()
}

/* ================= 粒子（α 粒子束与卢瑟福散射） ================= */
function stepParticles(s, dt) {
  const { cx, cy, r } = CH
  const parts = s.parts
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]
    if (p.st === 0) {
      p.x += PARTICLE_SPEED * dt
      /* 铅挡板合上：α 粒子射到铅板正面（x = SHUTTER.x）被铅吸收，产生微小闪光，不会穿过挡板 */
      if (!s.shutterOpen && p.x >= SHUTTER.x - 0.5) {
        if (s.sparks.length < 28) s.sparks.push({ x: SHUTTER.x, y: p.y, t: s.clock })
        parts.splice(i, 1)
        continue
      }
      if (p.x >= cx) {
        /* 到达金箔：按卢瑟福角分布抽样 —— P(θ' > θ) = [tan(θmin/2)/tan(θ/2)]²，θ ∈ [θmin, 180°) */
        const u = Math.max(1e-9, Math.random())
        const half = Math.atan(Math.tan((SCATTER_THMIN * Math.PI) / 360) / Math.sqrt(u))
        p.a = 2 * half * (Math.random() < 0.5 ? 1 : -1)
        p.x = cx
        p.y = cy
        p.st = 1
      }
    } else {
      p.x += Math.cos(p.a) * PARTICLE_SPEED * dt
      p.y -= Math.sin(p.a) * PARTICLE_SPEED * dt
      const dx = p.x - cx
      const dy = p.y - cy
      if (dx * dx + dy * dy >= (r - 6) * (r - 6)) {
        parts.splice(i, 1)
        continue
      }
    }
    p.life += dt
    if (p.life > 3) parts.splice(i, 1)
  }
  /* α 衰变是自发的：放射源始终在发射 α 粒子（铅挡板合上时粒子射到铅板上被吸收，不会穿过挡板） */
  s.spawnAcc += dt * SPAWN_RATE
  while (s.spawnAcc >= 1) {
    s.spawnAcc -= 1
    if (parts.length < 90) parts.push({ x: COLL_X0 + 4, y: cy + (Math.random() - 0.5) * 5, st: 0, a: 0, life: 0 })
  }
}

function drawParticles(ctx, s) {
  ctx.save()
  for (const p of s.parts) {
    const dx = Math.cos(p.a || 0)
    const dy = -(Math.sin(p.a || 0))
    const tail = 9
    const tx = p.x - dx * tail
    const ty = p.y - dy * tail
    const g = ctx.createLinearGradient(tx, ty, p.x, p.y)
    g.addColorStop(0, 'rgba(120,200,255,0)')
    g.addColorStop(1, 'rgba(190,235,255,0.85)')
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(p.x, p.y)
    ctx.strokeStyle = g
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(129,212,250,0.22)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(p.x, p.y, 2.1, 0, Math.PI * 2)
    ctx.fillStyle = '#E1F5FE'
    ctx.fill()
  }
  /* 铅挡板合上时：α 粒子打在铅板正面的微小黄光（被铅吸收） */
  if (s.sparks && s.sparks.length) {
    for (const sp of s.sparks) {
      const age = (s.clock - sp.t) / SPARK_LIFE
      if (age < 0 || age > 1) continue
      const a = 1 - age
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, 1.6 + age * 6, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,224,130,${(0.55 * a).toFixed(3)})`
      ctx.fill()
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, 1.5, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,250,220,${(0.95 * a).toFixed(3)})`
      ctx.fill()
    }
  }
  ctx.restore()
}

/* ================= 顶部两张数据卡 ================= */
function drawDarkCard(ctx, c) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  rr(ctx, c.x + 2, c.y + 4, c.w, c.h, 10)
  ctx.fill()
  rr(ctx, c.x, c.y, c.w, c.h, 10)
  const g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h)
  g.addColorStop(0, 'rgba(20,36,48,0.96)')
  g.addColorStop(1, 'rgba(10,20,28,0.96)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,165,190,0.42)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  txt(ctx, '📈 N–θ 关系（纵轴对数）', c.x + 12, c.y + 11, '#B3E5FC', 9.2, 'left', 800)
  txt(ctx, 'N ∝ 1/sin⁴(θ/2)', c.x + c.w - 10, c.y + 11, '#FFD54F', 7.6, 'right', 700)
  const bx0 = c.x + 40
  const bx1 = c.x + c.w - 12
  const by0 = c.y + 22
  const by1 = c.y + c.h - 11
  const px = th => bx0 + ((th - THETA_MIN) / (THETA_MAX - THETA_MIN)) * (bx1 - bx0)
  const py = N => by1 - ((Math.log10(Math.max(1e-3, N)) - 0) / LOG_MAX) * (by1 - by0)
  /* 网格与纵轴（对数刻度） */
  const sup = ['', '', '²', '³', '⁴', '⁵']
  for (let k = 1; k <= 5; k++) {
    const yy = py(Math.pow(10, k))
    ctx.save()
    ctx.strokeStyle = 'rgba(120,160,185,0.16)'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.moveTo(bx0, yy)
    ctx.lineTo(bx1, yy)
    ctx.stroke()
    ctx.restore()
    txt(ctx, `10${sup[k]}`, bx0 - 4, yy, 'rgba(160,192,212,0.85)', 5.8, 'right', 700, MONO)
  }
  /* 横轴刻度 */
  for (const th of [10, 30, 60, 90, 120, 150]) {
    const xx = px(th)
    ctx.save()
    ctx.strokeStyle = 'rgba(120,160,185,0.13)'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.moveTo(xx, by0)
    ctx.lineTo(xx, by1)
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.moveTo(xx, by1)
    ctx.lineTo(xx, by1 + 2.4)
    ctx.strokeStyle = 'rgba(160,192,212,0.8)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, `${th}°`, xx, by1 + 6.4, 'rgba(160,192,212,0.9)', 5.8, 'center', 700, MONO)
  }
  /* 坐标轴 */
  ctx.save()
  ctx.strokeStyle = 'rgba(150,185,205,0.55)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(bx0, by0 - 1)
  ctx.lineTo(bx0, by1)
  ctx.lineTo(bx1, by1)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'N', bx0 - 4, by0 - 4, 'rgba(190,215,230,0.9)', 6.2, 'right', 800, MONO)
  /* 理论曲线 N(θ) = RATE_REF·[sin(θ_ref/2)/sin(θ/2)]⁴ */
  ctx.save()
  ctx.beginPath()
  for (let th = THETA_MIN; th <= THETA_MAX; th += 1) {
    const yy = py(countRate(th))
    if (th === THETA_MIN) ctx.moveTo(px(th), yy)
    else ctx.lineTo(px(th), yy)
  }
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.5
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()
  /* 已测点 */
  for (const r of s.records) {
    if (r.count > 0) {
      const xx = px(r.theta)
      const yy = py(r.count)
      ctx.beginPath()
      ctx.arc(xx, yy, 2.8, 0, Math.PI * 2)
      ctx.fillStyle = '#4FC3F7'
      ctx.fill()
      ctx.strokeStyle = '#0D47A1'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
  }
  /* 当前角度竖线 + 理论点 */
  const cxp = px(s.theta)
  ctx.save()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(255,179,38,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cxp, by0)
  ctx.lineTo(cxp, by1)
  ctx.stroke()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(cxp, py(countRate(s.theta)), 3.1, 0, Math.PI * 2)
  ctx.fillStyle = '#FFB300'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 图例（左下空白区） */
  ctx.save()
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(bx0 + 5, by1 - 15)
  ctx.lineTo(bx0 + 15, by1 - 15)
  ctx.stroke()
  ctx.restore()
  txt(ctx, '理论曲线', bx0 + 18, by1 - 15, 'rgba(255,224,130,0.9)', 5.8, 'left', 700)
  ctx.beginPath()
  ctx.arc(bx0 + 9, by1 - 6, 2.5, 0, Math.PI * 2)
  ctx.fillStyle = '#4FC3F7'
  ctx.fill()
  ctx.strokeStyle = '#0D47A1'
  ctx.lineWidth = 0.6
  ctx.stroke()
  txt(ctx, '已测 N', bx0 + 18, by1 - 6, 'rgba(160,215,245,0.9)', 5.8, 'left', 700)
}

function drawReadCard(ctx, s) {
  const c = READ
  drawDarkCard(ctx, c)
  txt(ctx, '📟 实时读数', c.x + 12, c.y + 11, '#B3E5FC', 9.2, 'left', 800)
  txt(
    ctx,
    s.running ? '● 计数中…' : s.completed ? '✓ 计数完成' : '待计数',
    c.x + c.w - 10, c.y + 11,
    s.running ? '#7CFFB2' : s.completed ? '#FFD54F' : 'rgba(150,180,200,0.8)',
    8, 'right', 700,
  )
  const rate = countRate(s.theta)
  const measured = s.running || s.completed
  const cells = [
    { label: '探测角 θ', value: `${s.theta}°`, color: '#FFB300', sub: '10° – 150°', fs: 15 },
    {
      label: `计数 N（${COUNT_WINDOW_S} s）`,
      value: measured ? String(s.count) : '—',
      color: '#7CFFB2', sub: `期望 ≈ ${fmtRate(rate)}`, fs: 12.5, mono: true,
    },
    {
      label: 'N·sin⁴(θ/2)',
      value: s.completed && s.count > 0 ? fmtC(sin4Const(s.theta, s.count)) : '—',
      color: '#FFD54F', sub: `常数 ≈ ${SIN4_CONST.toFixed(2)}`, fs: 13, mono: true,
    },
    { label: '最近距离 D', value: `${D_FM.toFixed(1)} fm`, color: '#CE93D8', sub: 'D = 2kZe²/E_k', fs: 12.5 },
  ]
  const gap = 6
  const padX = 11
  const cw = (c.w - padX * 2 - gap * 3) / 4
  cells.forEach((cl, i) => {
    const x = c.x + padX + i * (cw + gap)
    const y = c.y + 21
    const h = 52
    rr(ctx, x, y, cw, h, 7)
    ctx.fillStyle = 'rgba(8,18,26,0.75)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,150,175,0.32)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, cl.label, x + cw / 2, y + 10, '#8FB3C7', 6.9, 'center', 700)
    txt(ctx, cl.value, x + cw / 2, y + 28, cl.color, cl.fs || 13, 'center', 800, cl.mono ? MONO : FONT)
    txt(ctx, cl.sub, x + cw / 2, y + 44, 'rgba(150,180,200,0.82)', 6.3, 'center', 600)
  })
}

/* ================= 主场景 ================= */
function drawScene(ctx, s, W, H, clock) {
  const inst = s.installed
  const run = s.phase === 'run'
  const next = ORDER.find(k => !inst[k])
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)

  /* 装配阶段：亮虚线框（探测器的框画在容器之上，其余先画、让已装好的器材压在框上） */
  if (s.phase === 'build' && next && next !== 'detector') {
    const r = GHOST_RECT[next]
    drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[next], clock, '点这里安装')
  }

  if (inst.chamber) drawCable(ctx)
  if (inst.source) {
    drawSource(ctx)
    drawCollimator(ctx)
    drawShutter(ctx, s)
  }
  if (inst.chamber) drawChamber(ctx)
  if (inst.foil) drawFoil(ctx)
  if (inst.chamber && inst.detector) drawAngleArc(ctx, s)
  if (run) drawParticles(ctx, s)
  if (inst.detector) drawDetector(ctx, s)
  if (s.phase === 'build' && next === 'detector') {
    const r = GHOST_RECT[next]
    drawGhostBox(ctx, r[0], r[1], r[2], r[3], GHOST_TXT[next], clock, '点这里安装')
  }
  drawCounter(ctx, s)

  /* 顶部卡片 */
  if (run) {
    drawChartCard(ctx, s)
    drawReadCard(ctx, s)
  }

  /* 顶部标题（手机横屏：SceneShell 的「动手任务」气泡浮在画布左上角，标题右移让开、副标题隐藏） */
  const kUi = Math.min(W / 720, H / 480)
  const landCompact = W / H > 1.72
  const ox = Math.max(100, 100 / kUi)
  txt(ctx, '卢瑟福 α 粒子散射实验 · 自己动手', -344 + ox, -214, '#F2F7FA', 15, 'left', 800)
  if (!landCompact) {
    txt(ctx, '按顺序装配 → 拖「探测角 θ」→ 点「▶ 开始计数」→ 换角度多测几组，检验 N·sin⁴(θ/2) 是否为常数', -344 + ox, -195, 'rgba(170,195,215,0.85)', 9.4, 'left', 600)
  }
  tagRight(ctx, 344, -217, run ? `高二提高 · θ=${s.theta}° · 已测 ${s.records.length} 组` : `高二提高 · 装配 ${ORDER.filter(k => inst[k]).length}/4`, {
    fs: 9, h: 18, padX: 8, bg: 'rgba(21,101,192,0.28)', stroke: 'rgba(100,181,246,0.6)', color: '#BBDEFB',
  })

  /* 底部：状态摘要 + 提示 + 结论胶囊 */
  const sum = summaryText(s)
  txt(ctx, sum, 0, 184, 'rgba(220,235,245,0.95)', fitFs(ctx, sum, 684, 10.2, 7.2, 700), 'center', 700)
  const hint = hintText(s)
  txt(ctx, hint, 0, 200, 'rgba(150,175,195,0.8)', fitFs(ctx, hint, 694, 7.6, 6.2, 600), 'center', 600)

  if (run) {
    const ck = sin4Check(s.records)
    if (ck) {
      const cTxt = canvasConclusion(ck)
      const cfs = fitFs(ctx, cTxt, 668, 8.8, 6.6, 800)
      ctx.save()
      ctx.font = `800 ${cfs}px ${FONT}`
      const cw = Math.min(704, ctx.measureText(cTxt).width + 26)
      ctx.restore()
      rr(ctx, -cw / 2, 209, cw, 22, 11)
      ctx.fillStyle = 'rgba(27,94,32,0.55)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(129,199,132,0.75)'
      ctx.lineWidth = 1.1
      ctx.stroke()
      txt(ctx, cTxt, 0, 220, '#DCEDC8', cfs, 'center', 800)
    }
  }
}

/* ================= 摘要 / 提示 / 结论文案 ================= */
function summaryText(s) {
  if (s.phase === 'build') return s.msg
  if (!s.shutterOpen) {
    return s.runT > 0 && !s.completed
      ? `铅挡板合上：α 粒子射到铅板上被吸收（已累计 N = ${s.count} 次）—— 打开铅挡板后可继续计数`
      : '铅挡板合上：α 粒子射到铅板上被铅吸收，到不了金箔，荧光屏不闪光 —— α 衰变是自发的，放射源没有“关机”，只是射线被铅挡住了'
  }
  const rate = countRate(s.theta)
  if (s.running) {
    return `计数中：θ = ${s.theta}°（5 s 慢放代表 ${COUNT_WINDOW_S} s）→ 已计 N = ${s.count} 次，荧光屏每闪一下记 1 次`
  }
  if (s.completed) {
    return `计数完成：θ = ${s.theta}°，${COUNT_WINDOW_S} s 内 N = ${s.count} 次，N·sin⁴(θ/2) = ${fmtC(sin4Const(s.theta, s.count))}（理论常数 ${SIN4_CONST.toFixed(2)}）`
  }
  if (s.runT > 0) {
    return `已暂停：θ = ${s.theta}°，已累计 N = ${s.count} 次 —— 点「▶ 继续计数」接着计，或拖「探测角 θ」换角度`
  }
  return `待计数：θ = ${s.theta}°，按 N ∝ 1/sin⁴(θ/2) 预期 ${COUNT_WINDOW_S} s 计数 ≈ ${fmtRate(rate)} 次 —— 点「▶ 开始计数」测一测`
}
function hintText(s) {
  if (s.phase !== 'run') {
    return '实验台按实物示意绘制：左侧 α 放射源（铅屏蔽盒 + 准直管 + 可开合的铅挡板，初始合着）→ 中部真空容器内的金箔 → 可绕金箔转动的荧光屏 + 显微镜 → 右侧定标计数器；点橙色按钮或亮虚线框安装下一件器材'
  }
  if (!s.shutterOpen) return '🚫 铅挡板合上：放射源仍在发射 α 粒子，打在铅板正面被吸收（板上的微光）→ 到不了金箔、荧光屏不闪、计数暂停；α 衰变是自发的，放射源没有“关机” —— 点铅挡板（或侧栏按钮）打开它'
  if (s.running) return '● α 粒子束穿过真空室打到金箔：绝大多数几乎沿原方向前进，少数发生大角度偏转；打到荧光屏就闪一下（5 s 慢放代表 60 s 计数窗口，计数服从泊松统计）'
  if (s.completed) return '✓ 已记录一组 (θ, N)：换一个角度再计数，得到 ≥3 组后比较 N·sin⁴(θ/2) 是否近似为常数'
  return '💡 卢瑟福散射：dσ/dΩ ∝ 1/sin⁴(θ/2) → 固定探测屏时 N(θ) ∝ 1/sin⁴(θ/2)；对心最近距离 D = 2kZe²/E_k ≈ 45.5 fm（E_k = 5 MeV）≪ 金原子半径 1.44×10⁻¹⁰ m；计数率按 10° 处 120000 次/60 s 归一化（相对标度）'
}
function canvasConclusion(ck) {
  return `结论：${ck.n} 组 N·sin⁴(θ/2) 平均 ${ck.mean.toFixed(2)}（理论 6.92，偏差 ${(Math.abs(ck.mean - SIN4_CONST) / SIN4_CONST * 100).toFixed(0)}%，大角度 N 少、泊松涨落大）→ N ∝ 1/sin⁴(θ/2)；大角度散射 → 正电荷和几乎全部质量集中在极小的原子核内（D ≈ ${D_FM.toFixed(1)} fm ≪ 原子半径）`
}

/* ================= Tab2 侧栏结论文案 ================= */
function conclusionText(ck) {
  const dev = Math.abs(ck.mean - SIN4_CONST) / SIN4_CONST
  const verdict = dev < 0.12 ? '与理论常数吻合' : '接近理论常数（大角度 N 少、涨落大，多测几次平均更准）'
  return `已测 ${ck.n} 组：N·sin⁴(θ/2) 平均 ${ck.mean.toFixed(2)}，理论常数 ${SIN4_CONST.toFixed(2)}（偏差 ${(dev * 100).toFixed(0)}%，${verdict}）。计数服从泊松统计，N 越少相对涨落越大（∝ 1/√N），各组 N·sin⁴(θ/2) 在误差范围内一致 → N(θ) ∝ 1/sin⁴(θ/2)，与卢瑟福散射公式相符；大角度散射只能用原子的正电荷和几乎全部质量集中在极小的原子核内来解释（对心最近距离 D ≈ ${D_FM.toFixed(1)} fm ≪ 金原子半径 1.44×10⁻¹⁰ m）。`
}

/* ================= 器材卡片缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  if (kind === 'source') {
    rr(ctx, 8, 11, 50, 22, 4)
    const g = ctx.createLinearGradient(0, 11, 0, 33)
    g.addColorStop(0, '#8B98A3')
    g.addColorStop(1, '#39434B')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#1B2228'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, 12, 16, 24, 12, 2)
    ctx.fillStyle = '#FFD54F'
    ctx.fill()
    txt(ctx, 'α', 24, 22.4, '#3E2723', 9, 'center', 800)
    rr(ctx, 58, 18, 30, 8, 2)
    const g2 = ctx.createLinearGradient(0, 18, 0, 26)
    g2.addColorStop(0, '#E3C06A')
    g2.addColorStop(1, '#6E5220')
    ctx.fillStyle = g2
    ctx.fill()
    ctx.strokeStyle = '#3A2A0E'
    ctx.lineWidth = 0.9
    ctx.stroke()
    rr(ctx, 60, 20.5, 27, 3, 1.2)
    ctx.fillStyle = '#241B0E'
    ctx.fill()
  } else if (kind === 'foil') {
    ctx.beginPath()
    ctx.ellipse(48, 36, 15, 4.2, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#8A6A2A'
    ctx.fill()
    ctx.strokeStyle = '#2B1E08'
    ctx.lineWidth = 0.9
    ctx.stroke()
    const fg = ctx.createLinearGradient(44, 0, 52, 0)
    fg.addColorStop(0, '#FFE082')
    fg.addColorStop(0.5, '#FFC94D')
    fg.addColorStop(1, '#B8860B')
    rr(ctx, 45, 5, 6, 28, 2)
    ctx.fillStyle = fg
    ctx.fill()
    for (const yy of [7, 27]) {
      rr(ctx, 41, yy, 14, 4.5, 1.2)
      ctx.fillStyle = '#AEB9C2'
      ctx.fill()
      ctx.strokeStyle = '#28323A'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
  } else if (kind === 'chamber') {
    const og = ctx.createRadialGradient(40, 14, 3, 48, 22, 18)
    og.addColorStop(0, '#93A3AF')
    og.addColorStop(1, '#3A4750')
    ctx.beginPath()
    ctx.arc(48, 22, 17, 0, Math.PI * 2)
    ctx.fillStyle = og
    ctx.fill()
    ctx.strokeStyle = '#131A1F'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const ig = ctx.createRadialGradient(42, 15, 2, 48, 22, 13)
    ig.addColorStop(0, 'rgba(56,104,120,0.98)')
    ig.addColorStop(1, 'rgba(8,26,34,0.98)')
    ctx.beginPath()
    ctx.arc(48, 22, 13, 0, Math.PI * 2)
    ctx.fillStyle = ig
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,200,220,0.6)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(48, 9)
    ctx.lineTo(48, 21)
    ctx.strokeStyle = 'rgba(200,230,245,0.7)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(48, 21)
    ctx.lineTo(60, 15)
    ctx.strokeStyle = 'rgba(255,183,77,0.95)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    rr(ctx, 47, 18, 2.4, 7, 1)
    ctx.fillStyle = '#FFD54F'
    ctx.fill()
  } else {
    ctx.save()
    ctx.translate(48, 22)
    ctx.rotate(-0.42)
    rr(ctx, -4, -2, 14, 4, 1)
    ctx.fillStyle = '#7C8B95'
    ctx.fill()
    const tg = ctx.createLinearGradient(0, -7, 0, 7)
    tg.addColorStop(0, '#7D8F9B')
    tg.addColorStop(1, '#232D35')
    rr(ctx, 8, -6.5, 26, 13, 3)
    ctx.fillStyle = tg
    ctx.fill()
    ctx.strokeStyle = '#0E1418'
    ctx.lineWidth = 0.9
    ctx.stroke()
    rr(ctx, 34, -4.5, 9, 9, 2.5)
    ctx.fillStyle = '#33414B'
    ctx.fill()
    ctx.stroke()
    rr(ctx, -9, -8.5, 4, 17, 1.2)
    ctx.fillStyle = '#CFF0DA'
    ctx.fill()
    ctx.strokeStyle = '#4F6B5E'
    ctx.lineWidth = 0.7
    ctx.stroke()
    const gr = ctx.createRadialGradient(-7, 0, 0.5, -7, 0, 12)
    gr.addColorStop(0, 'rgba(170,255,190,0.85)')
    gr.addColorStop(1, 'rgba(120,255,170,0)')
    ctx.beginPath()
    ctx.arc(-7, 0, 12, 0, Math.PI * 2)
    ctx.fillStyle = gr
    ctx.fill()
    ctx.restore()
  }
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

/* ================= 主组件 ================= */
export default function NbRutherfordLab() {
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

  /* ---------------- 画布循环 ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 720, H: 480, k: 1, dpr: 1 }
    R_.current = R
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

    let last = performance.now()
    let lastKey = ''
    let raf = 0
    const loop = now => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const s = S_.current
      const clock = (s.clock += dt)
      /* 铅挡板位置动画（开 = 上提，关 = 落下盖住准直管） */
      const shutTarget = s.installed.source && s.shutterOpen ? 1 : 0
      s.shutK += (shutTarget - s.shutK) * Math.min(1, dt * 14)
      if (s.phase === 'run') {
        stepCount(s, dt)
        stepParticles(s, dt)
      }
      if (s.flashes.length) s.flashes = s.flashes.filter(t => clock - t < FLASH_LIFE)
      if (s.sparks.length) s.sparks = s.sparks.filter(sp => clock - sp.t < SPARK_LIFE)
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
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  /* ---------------- 操作 ---------------- */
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
      s.theta = THETA_DEFAULT
      s.running = false
      s.completed = false
      s.runT = 0
      s.count = 0
      s.records = []
      s.parts = []
      s.flashes = []
      s.sparks = []
      s.msg = s.shutterOpen
        ? READY_MSG
        : '✓ 四件器材全部装好！不过铅挡板初始是合着的 —— α 粒子正射到铅板上被吸收（看铅板上的微光），到不了金箔。点铅盒前的铅挡板（或侧栏「铅挡板」按钮）把它打开，α 粒子束射出后荧光屏才会闪光。'
    } else {
      s.msg = INSTALL_MSG[key]
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (next) installPart(next)
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (!s.shutterOpen) {
      s.msg = '铅挡板还合着：放射源照常发射 α 粒子，但它们打到铅板上就被吸收了，到不了金箔，荧光屏不会闪光，计数不会开始。先点铅盒前的铅挡板（或侧栏「铅挡板」按钮）把它打开，再点「▶ 开始计数」。'
      bump()
      return
    }
    if (s.running) {
      s.running = false
      s.msg = `已暂停：θ = ${s.theta}°，已累计计数 N = ${s.count} 次。再点「▶ 继续计数」接着计，或拖「探测角 θ」换一个角度。`
      bump()
      return
    }
    if (!s.completed && s.runT > 0) {
      s.running = true
      s.msg = `继续计数：θ = ${s.theta}°，从 N = ${s.count} 次接着计（5 s 慢放代表 ${COUNT_WINDOW_S} s）。`
      bump()
      return
    }
    s.running = true
    s.completed = false
    s.runT = 0
    s.count = 0
    s.flashes = []
    s.msg = `开始计数：θ = ${s.theta}°，荧光屏每闪一下记 1 次（5 s 慢放代表 ${COUNT_WINDOW_S} s）。`
    bump()
  }

  function toggleShutter() {
    const s = S_.current
    if (!s.installed.source) return
    s.shutterOpen = !s.shutterOpen
    if (!s.shutterOpen) {
      /* 合上：束流被铅板截断 —— 仍在准直管里、尚未到达铅挡板的 α 粒子继续飞到铅板正面被吸收；
         已越过挡板的粒子照样飞完（已在真空室里的不会倒回去） */
      s.flashes = []
      if (s.running) {
        s.running = false
        s.msg = `铅挡板已合上：α 粒子射到铅板上被吸收，荧光屏不再闪光，计数已暂停（已累计 N = ${s.count} 次）。点铅挡板重新打开后可继续计数。`
      } else if (s.phase === 'run') {
        s.msg = `铅挡板已合上：α 粒子射到铅板上被吸收、到不了金箔，荧光屏不再闪光${s.runT > 0 && !s.completed ? `（已累计 N = ${s.count} 次，重新打开后可继续计数）` : ''}。α 衰变是自发的，放射源没有“关机”，只是射线被铅挡住了。`
      } else {
        s.msg = '铅挡板已合上：α 粒子射到铅板上被吸收。注意：α 衰变是自发的，放射源仍在发射，并没有“关机”，只是射线被铅挡住了。'
      }
    } else if (s.phase === 'run') {
      if (s.runT > 0 && !s.completed) {
        s.msg = `铅挡板已打开：α 粒子束重新射出，荧光屏恢复闪光。点「▶ 继续计数」从 N = ${s.count} 次接着计，或拖「探测角 θ」换角度。`
      } else if (s.completed) {
        s.msg = `铅挡板已打开：α 粒子束射出。点「↺ 再计一次」重新计数，或拖「探测角 θ」换一个角度。`
      } else {
        s.msg = `铅挡板已打开：α 粒子束射出，荧光屏每闪一下记 1 次（5 s 慢放代表 ${COUNT_WINDOW_S} s）。点「▶ 开始计数」测一测。`
      }
    } else {
      s.msg = '铅挡板已打开：准直管口让出通道，装上其余器材后 α 粒子就能射出打到金箔上。'
    }
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    s.running = false
    s.completed = false
    s.runT = 0
    s.count = 0
    s.flashes = []
    s.theta = THETA_DEFAULT
    s.msg = `已回到起点：θ = ${THETA_DEFAULT}°，计数清零。点「▶ 开始计数」，或拖「探测角 θ」选角度。`
    bump()
  }

  function setTheta(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const th = Math.max(THETA_MIN, Math.min(THETA_MAX, Math.round(v / THETA_STEP) * THETA_STEP))
    if (th === s.theta && !s.running) return
    s.running = false
    s.completed = false
    s.runT = 0
    s.count = 0
    s.flashes = []
    s.theta = th
    s.msg = `探测角 θ = ${th}°：按 N ∝ 1/sin⁴(θ/2)，${COUNT_WINDOW_S} s 计数期望 ≈ ${fmtRate(countRate(th))} 次。点「▶ 开始计数」测一测。`
    bump()
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }

  function onClick(e) {
    const s = S_.current
    const p = toDesign(e)
    /* 铅挡板：装好 α 粒子源后即可点（装配/运行阶段都能开合） */
    if (s.installed.source && inGhost(SHUTTER.hit, p)) {
      toggleShutter()
      return
    }
    if (s.phase !== 'build') return
    const next = ORDER.find(k => !s.installed[k])
    if (!next) return
    if (inGhost(GHOST_RECT[next], p)) installPart(next)
  }

  function onMove(e) {
    const c = canvasRef.current
    if (!c) return
    const s = S_.current
    const p = toDesign(e)
    if (s.installed.source && inGhost(SHUTTER.hit, p)) {
      c.style.cursor = 'pointer'
      return
    }
    if (s.phase !== 'build') {
      c.style.cursor = 'default'
      return
    }
    const next = ORDER.find(k => !s.installed[k])
    if (!next) {
      c.style.cursor = 'default'
      return
    }
    c.style.cursor = inGhost(GHOST_RECT[next], p) ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const ck = sin4Check(s.records)
  const measured = s.running || s.completed
  const dispN = measured ? String(s.count) : '—'
  const dispC = s.completed && s.count > 0 ? fmtC(sin4Const(s.theta, s.count)) : '—'
  const thetaPct = ((s.theta - THETA_MIN) / (THETA_MAX - THETA_MIN)) * 100
  const atRest = s.theta === THETA_DEFAULT && !s.running && !s.completed && s.runT === 0 && s.count === 0
  const nInst = ORDER.filter(k => inst[k]).length

  const statusHeading = s.phase === 'build'
    ? (nInst === 0 ? '🔧 先装「α 粒子源」' : `🔧 装配中（${nInst}/4）`)
    : !s.shutterOpen
      ? (s.runT > 0 && !s.completed ? '⏸ 铅挡板合上 · 计数暂停' : '🚫 铅挡板合上 · 束流被挡')
      : s.running
        ? '🔴 正在计数…'
        : s.completed
          ? '✓ 本次计数完成'
          : s.runT > 0
            ? '⏸ 已暂停计数'
            : s.records.length
              ? `✓ 已测 ${s.records.length} 组`
              : '✓ 已装好 · 待计数'
  const stColor = s.phase === 'build' ? '#EF6C00' : !s.shutterOpen ? '#6A1B9A' : s.running ? '#C62828' : s.completed ? '#2E7D32' : s.runT > 0 ? '#6A1B9A' : '#546E7A'
  const driveLabel = !s.shutterOpen ? '🚫 铅挡板关闭' : s.running ? '■ 暂停' : s.completed ? '↺ 再计一次' : s.runT > 0 ? '▶ 继续计数' : '▶ 开始计数'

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
            {s.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮开始') : (compact ? '调 θ · 计数 · 记录' : '调 θ · 计数 · 记录数据')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map(k => {
            const p = PART_INFO[k]
            const on = !!inst[k]
            const isNext = !on && k === nextPart && s.phase === 'build'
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
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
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
            onClick={installNext}
          >
            ▶ {NEXT_BTN[nextPart || 'source']}
          </button>
        )}

        <div
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: stColor, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {inst.source && (
          <button
            type="button"
            className="res-shutter"
            data-act="shutter"
            data-open={s.shutterOpen ? '1' : '0'}
            aria-pressed={!s.shutterOpen}
            style={{
              ...styles.shutterBtn,
              ...(s.shutterOpen ? styles.shutterBtnOpen : styles.shutterBtnClosed),
              ...(compact ? { padding: '5px 4px', fontSize: 9.6 } : null),
            }}
            onClick={toggleShutter}
            title="铅挡板不是电源开关：α 衰变是自发的；挡板靠铅吸收 α 粒子来遮挡束流"
          >
            {s.shutterOpen ? '🟢 铅挡板：开 · 束流射出（点此合上）' : '🔴 铅挡板：关 · 吸收 α 粒子（点此打开）'}
          </button>
        )}

        {s.phase === 'run' && (
          <>
            {/* 探测角 θ */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>
                  🧭 {compact ? '探测角 θ' : '探测角 θ（荧光屏位置）'}
                </span>
                <b style={{ ...styles.ctlVal, color: '#E65100', fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>θ = {s.theta}°</b>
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
                style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${thetaPct}%, #DDE5ED ${thetaPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{THETA_MIN}° 近前向</span>
                <span style={{ color: '#1565C0', fontWeight: 800 }}>90° 侧向</span>
                <span>{THETA_MAX}° 近背向</span>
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
                {driveLabel}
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
                { label: '探测角 θ', value: `${s.theta}°`, color: '#E65100' },
                { label: `计数 N（${COUNT_WINDOW_S} s）`, value: dispN, color: '#2E7D32' },
                { label: 'N·sin⁴(θ/2)', value: dispC, color: '#1565C0' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.recBox} data-role="records">
                <div style={styles.recHead}>
                  <span>📋 已测记录（{s.records.length} 组）</span>
                  <b style={{ color: ck ? '#2E7D32' : '#90A4AE' }}>
                    {ck ? `N·sin⁴ ≈ ${ck.mean.toFixed(2)} ✓` : `再测 ${Math.max(0, 3 - s.records.filter(r => r.count > 0).length)} 组可检验`}
                  </b>
                </div>
                <div style={styles.recChips}>
                  {s.records.map(r => (
                    <span key={r.theta} style={styles.recChip}>{r.theta}°→{r.count}</span>
                  ))}
                </div>
              </div>
            )}

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>公式</b>：tan(θ/2) = D/(2b)，D = 2kZe²/E_k ≈ {D_FM.toFixed(1)} fm（E_k = 5 MeV，Z = 79）；微分截面 dσ/dΩ ∝ 1/sin⁴(θ/2) → 固定探测屏时 N(θ) ∝ 1/sin⁴(θ/2)。本台计数率按 θ = 10° 处 120000 次 / 60 s 归一化（相对标度），每次计数服从泊松统计。测 ≥3 个不同角度，看 N·sin⁴(θ/2) 是否近似为常数（理论 {SIN4_CONST.toFixed(2)}）。
              </div>
            )}

            {ck && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>{conclusionText(ck)}
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 物理推进（60 s 计数窗口，5 s 慢放） ================= */
function pushFlash(s, n) {
  for (let i = 0; i < n; i++) s.flashes.push(s.clock)
  if (s.flashes.length > 40) s.flashes.splice(0, s.flashes.length - 40)
}
function stepCount(s, dt) {
  if (!s.shutterOpen) return // 铅挡板合上：束流被铅吸收，不计数也不闪光
  const rate = countRate(s.theta) // 次 / 60 s
  if (s.running) {
    const exp = rate * (dt / RUN_DURATION)
    const dN = poissonSample(exp)
    s.count += dN
    if (dN > 0) pushFlash(s, Math.min(2, dN))
    s.runT += dt
    if (s.runT >= RUN_DURATION) {
      s.runT = RUN_DURATION
      s.running = false
      s.completed = true
      s.records = s.records.filter(r => r.theta !== s.theta)
      s.records.push({ theta: s.theta, count: s.count })
      s.records.sort((a, b) => a.theta - b.theta)
      s.msg = `计数完成：θ = ${s.theta}°，${COUNT_WINDOW_S} s 内计数 N = ${s.count} 次（期望 ≈ ${fmtRate(rate)}），N·sin⁴(θ/2) = ${fmtC(sin4Const(s.theta, s.count))}。`
    }
  } else {
    /* 未计数时源仍在发射：荧光屏偶尔闪一下（按显示上限压缩） */
    const p = Math.min(rate / 60, 4) * dt
    if (Math.random() < p) pushFlash(s, 1)
  }
}

/* 画布刷新 key：任何会改变画面或侧栏读数的状态变化都要让 React 重渲染 */
function buildKey(s) {
  return [
    s.phase,
    ORDER.map(k => (s.installed[k] ? '1' : '0')).join(''),
    s.msg,
    s.running ? 1 : 0,
    s.completed ? 1 : 0,
    s.runT > 0 ? 1 : 0,
    s.shutterOpen ? 1 : 0,
    s.theta,
    s.count,
    s.records.length,
    s.records.length ? s.records.map(r => r.count).join(',') : '',
  ].join('|')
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
  shutterBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 8, padding: '6px 6px',
    fontSize: 10.6, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0, lineHeight: 1.35,
  },
  shutterBtnOpen: { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' },
  shutterBtnClosed: { borderColor: '#C62828', background: '#FFEBEE', color: '#B71C1C' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 6, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '4px 0 2px', cursor: 'pointer', accentColor: '#FB8C00' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.8, color: '#90A4AE', fontFamily: MONO, gap: 3 },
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
  recChip: { fontSize: 8.6, fontFamily: MONO, color: '#1565C0', background: '#E3F2FD', border: '1px solid #BBDEFB', borderRadius: 6, padding: '1px 4px', whiteSpace: 'nowrap' },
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