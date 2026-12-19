/**
 * NbRadioactiveLab.jsx — 「放射性衰变与半衰期模拟」Tab2 自己动手 · 放射源衰变与盖革计数实验台
 *
 * 设计：720 × 480（与 NbBohrLab / NbRutherfordLab / NbPhotoelectricLab 一致）。左侧为写实实验场景
 * （侧视实物示意，1 px ≈ 1.8 mm：铅屏蔽罐约 11×13 cm、准直孔 Ø≈1 cm、G-M 计数管长约 11 cm、
 *  计数主机 32×25 cm、吸收片 一张纸 / 3 mm 铝板 / 5 cm 铅板），右侧为器材台（4 件器材按顺序装配）。
 *
 * 实验台（从左到右）：
 *   ① 放射源（铅屏蔽罐 + 准直孔，源芯可选 α 源 ²¹⁰Po / β 源 ⁹⁰Sr / γ 源 ⁶⁰Co）
 *   ② 吸收片架（插片：不放 / 一张纸 / 3 mm 铝板 / 5 cm 铅板）
 *   ③ G-M 计数管（云母窗朝左，支架 + 信号线接计数主机）
 *   ④ 计数主机（数字显示计数 + 计数率、电源开关、扬声器“滴”声）
 *   下方为「样品内原子核（微观放大示意）」：N₀ 个核按抽样衰变时刻逐个衰变（实心=未衰变，空心=已衰变）。
 *
 * 物理（模型见 decayModel.js）：
 *   N(t) = N₀·(1/2)^(t/T½)；剩一半用时 t₁ = T½，剩 1/4 用时 t₂ = 2T½；单个样品有统计涨落，N₀ 越大越接近理论值；
 *   每次衰变放出的粒子能否穿过吸收片由透过率决定（同一批随机数 us[i] < 透过率 → 到达 G-M 管被计数），
 *   α：纸即完全挡住；β：纸后剩 80%、3 mm 铝板几乎全挡（2%）；γ：纸/铝只少量减弱，5 cm 铅板明显减弱（18%）。
 *   自动计时到「剩余 1/4（衰变掉 3/4）」停止，给出实测 t₁、t₂ 与半衰期结论。
 *
 * 交互与 DOM 约定（QA 用）：
 *   .res-canvas canvas；.res-bench 侧栏；[data-role="status"|"records"|"conclusion"]；.res-part[data-part="source"|"holder"|"gm"|"host"]
 *   .res-primary.res-start[data-act="build"]；[data-act="drive"]；[data-act="rewind"]；.res-reset
 *   .res-slider[data-role="halfLife"]（range 5..20, step 1）；[data-src="alpha"|"beta"|"gamma"]；[data-abs="none"|"paper"|"al"|"lead"]；[data-n0="100"|"200"|"400"]
 *   画布热区：build 阶段点亮虚线框装对应器材；run 阶段不做拖动。
 */
import { useEffect, useRef, useState } from 'react'
import {
  ABSORBERS,
  ABSORBER_ORDER,
  DECAY_TARGET_FRACTION,
  DEMO_SEED,
  N0_DEFAULT,
  N0_OPTIONS,
  RAY_ORDER,
  RAY_TYPES,
  T_HALF_DEFAULT,
  T_HALF_MAX,
  T_HALF_MIN,
  T_HALF_STEP,
  absorberVerdict,
  fitHalfLifeFromCurve,
  mulberry32,
  sampleDecayTimes,
  sampleUniforms,
  theoryCurve,
  transmission,
} from './decayModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'
const MONO = 'ui-monospace,"Cascadia Mono",Consolas,monospace'

/* ---------------- 布局常量（设计坐标 720×480，中心为原点） ---------------- */
const ORDER = ['source', 'holder', 'gm', 'host']
const CHART = { x: -344, y: -180, w: 392, h: 84 }
const READ = { x: 58, y: -180, w: 286, h: 84 }
const CHART_BOX = { x0: CHART.x + 36, x1: CHART.x + CHART.w - 10, y0: CHART.y + 23, y1: CHART.y + CHART.h - 17 }
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 }
const AXIS_Y = 6
const SRC_X = -266
const APERTURE = { x: -212, y: AXIS_Y }
const ABS_X = -112
const WIN_X = 18
const GM_X = 52
const HOST = { x: 150, y: -48, w: 178, h: 140 }
const NUC = { x: -332, y: 46, w: 466, h: 50 }
const NUC_COLS = 20
const LABEL_Y = -60
const SPEED_PX = { alpha: 150, beta: 330, gamma: 560 } // 画面粒子速度（示意，非真实速度比例）
const HINT_TEXT = '💡 单次测量有统计涨落：换 N₀ 或再测一次对比；换源芯 / 吸收片看计数变化 → 鉴别 α、β、γ 射线的穿透能力'

const PART_INFO = {
  source: { name: '放射源（铅屏蔽罐）', short: '放射源', desc: '铅罐 + 准直孔，源芯可选 α 源 ²¹⁰Po / β 源 ⁹⁰Sr / γ 源 ⁶⁰Co', tip: '装在最左边：铅屏蔽罐里放着放射源，只有正对右侧的准直孔射出射线；铅罐屏蔽其他方向的辐射' },
  holder: { name: '吸收片架（插槽）', short: '吸收片架', desc: '插槽可插 一张纸 / 3 mm 铝板 / 5 cm 铅板，比较 α、β、γ 穿透能力', tip: '装在放射源右侧：射线先穿过插槽里的吸收片，再射向 G-M 计数管' },
  gm: { name: 'G-M 计数管', short: 'G-M 计数管', desc: '盖革–米勒计数管：左端薄云母窗，每进来一个粒子输出一个电脉冲', tip: '装在吸收片架右侧：云母窗正对射线，射线射入管内使气体电离，输出电脉冲' },
  host: { name: '计数主机', short: '计数主机', desc: '数字显示计数与计数率，电源开关 + 扬声器（每计数一次“滴”一声）', tip: '放在最右边：信号线接 G-M 计数管，计数显示屏实时显示计数、计数率与时间' },
}
const ORDER_TEXT = '① 放射源 → ② 吸收片架 → ③ G-M 计数管 → ④ 计数主机'
const NEXT_BTN = { source: '装「放射源」', holder: '装「吸收片架」', gm: '装「G-M 计数管」', host: '装「计数主机」' }
const INSTALL_MSG = {
  source: '✓ 放射源装好了 —— 铅屏蔽罐里放着放射源（默认 α 源 ²¹⁰Po），只有正对右侧的准直孔射出射线；铅罐屏蔽其他方向的辐射。',
  holder: '✓ 吸收片架装好了 —— 插槽在放射源右侧：可以插一张纸 / 3 mm 铝板 / 5 cm 铅板，用来比较 α、β、γ 射线的穿透能力。',
  gm: '✓ G-M 计数管装好了 —— 盖革–米勒计数管左端是薄云母窗：射线射入管内使气体电离，每进来一个粒子就输出一个电脉冲。',
}
const READY_MSG = '✓ 四件器材全部装好！信号线已接好：每计数一次，计数主机 +1 并“滴”一声。先保持默认（α 源 · 不放吸收片 · T½ = 10 s · N₀ = 200），点「▶ 开始计时衰变」观察剩余核数 N 随时间的变化。'
const INIT_MSG = '按顺序装配：① 放射源 → ② 吸收片架 → ③ G-M 计数管 → ④ 计数主机（点右侧橙色「▶」按钮，或点画布上亮着的虚线框）。装好后用 G-M 计数管测量放射源的衰变与射线穿透。'
const GHOST_RECT = {
  source: [-266, 0, 96, 100],
  holder: [-112, 0, 64, 128],
  gm: [52, 8, 90, 96],
  host: [239, 22, 194, 152],
}
const GHOST_TXT = {
  source: ['① 放射源', '点此安装'],
  holder: ['② 吸收片架', '点此安装'],
  gm: ['③ G-M 计数管', '点此安装'],
  host: ['④ 计数主机', '点此安装'],
}
const GHOST_COL = { source: '#FFB74D', holder: '#FFB74D', gm: '#FFB74D', host: '#FFB74D' }

/* ---------------- 状态 ---------------- */
function makeState() {
  const s = {
    phase: 'build', // 'build' 装配 4 件器材 → 'run' 测量衰变与射线穿透
    installed: { source: false, holder: false, gm: false, host: false },
    src: 'alpha',
    abs: 'none',
    N0: N0_DEFAULT,
    T: T_HALF_DEFAULT,
    seed: DEMO_SEED,
    times: [],
    us: [],
    t: 0,
    running: false,
    completed: false,
    nextIdx: 0,
    decayed: 0,
    remaining: N0_DEFAULT,
    counts: 0,
    curve: [{ t: 0, N: N0_DEFAULT }],
    lastPush: 0,
    tHalf: null,
    tQuarter: null,
    fit: null,
    ticks: [],
    particles: [],
    sparks: [],
    pulseClock: -9,
    msg: INIT_MSG,
    clock: 0,
  }
  return s
}

function sampleSeed(s) {
  return (s.seed + s.N0 * 17 + s.T * 101) >>> 0
}

/** 生成（或重新生成）一个样品的衰变时刻表与对应的均匀随机数序列 */
function prepareSample(s) {
  const rng = mulberry32(sampleSeed(s))
  s.times = sampleDecayTimes(s.N0, s.T, rng)
  s.us = sampleUniforms(s.N0, rng)
  resetRun(s)
}

/** 回到起点：t = 0，保留参数与样品（同一批核、同一批随机数 → 换吸收片可直接对比） */
function resetRun(s) {
  s.t = 0
  s.running = false
  s.completed = false
  s.nextIdx = 0
  s.decayed = 0
  s.remaining = s.N0
  s.counts = 0
  s.curve = [{ t: 0, N: s.N0 }]
  s.lastPush = 0
  s.tHalf = null
  s.tQuarter = null
  s.fit = null
  s.ticks = []
  s.particles = []
  s.sparks = []
  s.pulseClock = -9
}

const targetDecayed = s => Math.ceil(s.N0 * DECAY_TARGET_FRACTION) // 衰变掉 3/4（剩余 1/4）

/** 计数率（次/分，取最近 min(2 s, 已计时长) 的窗口，最短 0.6 s） */
function countRate(s) {
  if (s.t < 0.6) return null
  const win = Math.min(2, s.t)
  let n = 0
  for (const tk of s.ticks) if (tk > s.t - win) n++
  return (n / win) * 60
}

function conclusionText(s) {
  const ray = RAY_TYPES[s.src]
  const ab = ABSORBERS[s.abs]
  const pct = s.decayed ? (s.counts / s.decayed) * 100 : 0
  const ratio = s.tHalf > 0 ? s.tQuarter / s.tHalf : NaN
  const dev = ((s.tHalf - s.T) / s.T) * 100
  const fitTxt = s.fit ? `；对 N–t 实测曲线最小二乘拟合得 T½ ≈ ${s.fit.T.toFixed(1)} s` : ''
  const devTxt = Math.abs(dev) < 3
    ? `与设定值 ${s.T} s 很接近`
    : `${dev > 0 ? '偏大' : '偏小'} ${Math.abs(dev).toFixed(0)}%（单个样品的统计涨落，增大 N₀ 或再测几次会减小偏差）`
  return `N(t) = N₀·(1/2)^(t/T½)：剩一半用时 t₁ = ${s.tHalf.toFixed(1)} s，剩 1/4 用时 t₂ = ${s.tQuarter.toFixed(1)} s（t₂/t₁ = ${ratio.toFixed(2)} ≈ 2）→ 实测半衰期 T½ ≈ ${s.tHalf.toFixed(1)} s${devTxt}${fitTxt}；${ray.name}（${ray.radiation}）在「${ab.name}」下计数 ${s.counts}/${s.decayed}（透过率 ${pct.toFixed(0)}%）→ ${absorberVerdict(s.src, s.abs)}。`
}

function doneMsg(s) {
  const ray = RAY_TYPES[s.src]
  const ab = ABSORBERS[s.abs]
  const pct = s.decayed ? (s.counts / s.decayed) * 100 : 0
  return `计时完成（剩余 ${s.remaining}/${s.N0}，已衰变 ${s.decayed} 个）：剩一半用时 t₁ = ${s.tHalf.toFixed(1)} s，剩 1/4 用时 t₂ = ${s.tQuarter.toFixed(1)} s（t₂/t₁ = ${(s.tQuarter / s.tHalf).toFixed(2)}）→ 实测半衰期 T½ ≈ t₁ = ${s.tHalf.toFixed(1)} s（设定 ${s.T} s）。${ray.name}在「${ab.name}」下计数 ${s.counts}/${s.decayed}（透过率 ${pct.toFixed(0)}%）—— 见结论。`
}

function statusHeading(s) {
  if (s.phase === 'build') {
    const done = ORDER.filter(k => s.installed[k]).length
    return done === 0 ? `🔧 先装「${PART_INFO[ORDER[0]].name}」` : `🔧 装配中（${done}/4）`
  }
  if (s.running) return '⏱ 正在计时衰变…'
  if (s.completed) return '✓ 已测完（剩余 1/4）'
  return s.t > 0 ? '⏸ 已暂停计时' : '✓ 已装好 · 待测量'
}

function summaryText(s) {
  if (s.phase === 'build') {
    const done = ORDER.filter(k => s.installed[k]).length
    const nextKey = ORDER.find(k => !s.installed[k])
    return done === 0
      ? '先装配实验台：四件器材按顺序装好，才能开始计时衰变与射线穿透测量'
      : `还差 ${4 - done} 件器材：下一件「${PART_INFO[nextKey].name}」—— 点右侧橙色按钮或画布上的亮虚线框安装`
  }
  const ray = RAY_TYPES[s.src]
  const ab = ABSORBERS[s.abs]
  if (s.completed) {
    const pct = s.decayed ? (s.counts / s.decayed) * 100 : 0
    return `结论：剩一半用时 t₁ = ${s.tHalf.toFixed(1)} s，剩 1/4 用时 t₂ = ${s.tQuarter.toFixed(1)} s（≈ 2t₁）→ 半衰期 T½ ≈ ${s.tHalf.toFixed(1)} s（设定 ${s.T} s）；${ray.name}经「${ab.name}」计数 ${s.counts}/${s.decayed}（${pct.toFixed(0)}%）→ ${absorberVerdict(s.src, s.abs)}`
  }
  if (s.running) {
    return `计时中 t = ${s.t.toFixed(1)} s：剩余 ${s.remaining}/${s.N0} 个核（已衰变 ${s.decayed} 个），G-M 计数 ${s.counts} 次，计数率 ${countRate(s) == null ? '—' : Math.round(countRate(s)) + ' /min'}`
  }
  if (s.t > 0) return `已暂停在 t = ${s.t.toFixed(1)} s：剩余 ${s.remaining}/${s.N0}，计数 ${s.counts} 次 —— 点「▶ 继续计时」接着测，或「↺ 回到起点」重来`
  return `四件器材已就位（${ray.name} · ${ab.name} · T½ = ${s.T} s · N₀ = ${s.N0}）：点「▶ 开始计时衰变」，看 N 随时间如何减少、G-M 管如何计数`
}

/* ---------------- 画布小工具 ---------------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function hexA(hex, a) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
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
  const rg = ctx.createRadialGradient(-60, -190, 10, -60, -190, 420)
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
  txt(ctx, '放射源衰变与盖革计数实验台 · 侧视实物示意（1 px ≈ 1.8 mm：铅罐约 11×13 cm、G-M 管长约 11 cm、铝板 3 mm、铅板 50 mm）', MAT.x1 - 10, MAT.y1 + 30, { fs: 8.0, color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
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
 * 顶部卡片：N–t 衰变曲线 + 计数主机实时读数
 * ============================================================ */
function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  txt(ctx, '📈 剩余原子核 N–t 曲线（实测 vs 理论）', c.x + 12, c.y + 11, { fs: 8.6, color: '#B3E5FC', weight: 800 })
  txt(ctx, 'N = N₀·(1/2)^(t/T½)', c.x + c.w - 10, c.y + 11, { fs: 7.0, color: '#FFD54F', align: 'right', weight: 700 })
  const B = CHART_BOX
  const tMax = 3 * s.T
  const X = t => B.x0 + (Math.min(Math.max(t, 0), tMax) / tMax) * (B.x1 - B.x0)
  const Y = frac => B.y1 - frac * (B.y1 - B.y0)
  // 网格（N₀/2、N₀/4）与横轴刻度
  ctx.save()
  ctx.lineWidth = 0.8
  for (const f of [0.5, 0.25]) {
    ctx.strokeStyle = 'rgba(129,199,132,0.28)'
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(B.x0, Y(f))
    ctx.lineTo(B.x1, Y(f))
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(150,188,214,0.16)'
  for (const k of [1, 2]) {
    ctx.beginPath()
    ctx.moveTo(X(k * s.T), B.y0)
    ctx.lineTo(X(k * s.T), B.y1)
    ctx.stroke()
  }
  ctx.restore()
  // 纵轴标注
  txt(ctx, 'N₀', B.x0 - 4, B.y0, { fs: 6.0, color: 'rgba(170,200,218,0.85)', align: 'right' })
  txt(ctx, 'N₀/2', B.x0 - 4, Y(0.5), { fs: 6.0, color: 'rgba(165,214,167,0.9)', align: 'right' })
  txt(ctx, 'N₀/4', B.x0 - 4, Y(0.25), { fs: 6.0, color: 'rgba(165,214,167,0.9)', align: 'right' })
  txt(ctx, '0', B.x0 - 4, B.y1, { fs: 6.0, color: 'rgba(170,200,218,0.85)', align: 'right' })
  // 横轴
  ctx.save()
  ctx.strokeStyle = 'rgba(150,188,214,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  const xl = [['0', 0], ['T½', 1], ['2T½', 2], ['3T½', 3]]
  for (const [lab, k] of xl) {
    const x = X(k * s.T)
    txt(ctx, lab, x, B.y1 + 7, { fs: 6.0, color: 'rgba(160,192,212,0.9)', align: k === 0 ? 'left' : k === 3 ? 'right' : 'center' })
  }
  // 理论曲线（虚线）
  const th = theoryCurve(s.N0, s.T, tMax, 48)
  ctx.save()
  ctx.strokeStyle = 'rgba(129,212,250,0.85)'
  ctx.lineWidth = 1.2
  ctx.setLineDash([3.2, 2.6])
  ctx.beginPath()
  th.forEach((p, i) => {
    const x = X(p.t)
    const y = Y(p.N / s.N0)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()
  ctx.restore()
  // 实测曲线（阶梯折线）
  const cur = s.curve
  if (cur.length > 1) {
    ctx.save()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.7
    ctx.lineJoin = 'round'
    ctx.beginPath()
    cur.forEach((p, i) => {
      const x = X(p.t)
      const y = Y(p.N / s.N0)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    ctx.restore()
  }
  // 实测点（半衰期 t₁ / 1/4 t₂ 标记）
  if (s.tHalf != null) {
    ctx.save()
    ctx.fillStyle = '#A5D6A7'
    ctx.strokeStyle = '#0B141C'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(X(s.tHalf), Y(0.5), 2.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    txt(ctx, 't₁', X(s.tHalf) + 4, Y(0.5) - 5, { fs: 6.2, color: '#A5D6A7', weight: 800 })
  }
  if (s.tQuarter != null) {
    ctx.save()
    ctx.fillStyle = '#FF8A65'
    ctx.strokeStyle = '#0B141C'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(X(s.tQuarter), Y(0.25), 2.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    txt(ctx, 't₂', X(s.tQuarter) + 4, Y(0.25) - 5, { fs: 6.2, color: '#FF8A65', weight: 800 })
  }
  // 当前点
  if (s.phase === 'run') {
    const cx = X(s.t)
    const cy = Y(s.remaining / s.N0)
    ctx.save()
    ctx.fillStyle = s.running ? '#FF7043' : '#B0BEC5'
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  // 图例
  txt(ctx, '┄ 理论 N₀(1/2)^(t/T½)', B.x1, B.y0 + 2, { fs: 6.0, color: 'rgba(129,212,250,0.9)', align: 'right' })
  txt(ctx, '— 实测', B.x1, B.y0 + 10, { fs: 6.0, color: '#FFD54F', align: 'right' })
}

function drawReadCard(ctx, s) {
  const c = READ
  drawDarkCard(ctx, c)
  txt(ctx, '📟 计数主机 · 实时读数', c.x + 12, c.y + 11, { fs: 8.6, color: '#B3E5FC', weight: 800 })
  txt(ctx, `T½ 设定 ${s.T} s · N₀ = ${s.N0}`, c.x + c.w - 10, c.y + 11, { fs: 6.6, color: '#FFD54F', align: 'right', weight: 700 })
  const pct = s.decayed ? Math.round((s.counts / s.decayed) * 100) : null
  const rate = countRate(s)
  const cells = [
    { label: '剩余核 N', value: `${s.remaining}`, sub: `初始 ${s.N0}`, color: '#FFD54F' },
    { label: '已衰变', value: `${s.decayed}`, sub: `目标 ${targetDecayed(s)}`, color: '#FF8A65' },
    { label: '计数（G-M）', value: `${s.counts}`, sub: pct == null ? '透过率 —' : `透过率 ${pct}%`, color: '#80DEEA' },
    { label: '计时 t', value: `${s.t.toFixed(1)} s`, sub: s.T ? `2T½ ≈ ${(2 * s.T).toFixed(0)} s 完成` : '', color: '#A5D6A7' },
  ]
  const gap = 5
  const cw = (c.w - 20 - gap * 3) / 4
  cells.forEach((cell, i) => {
    const x = c.x + 10 + i * (cw + gap)
    const y = c.y + 23
    rr(ctx, x, y, cw, 53, 5)
    ctx.fillStyle = 'rgba(20,36,48,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,165,205,0.22)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, cell.label, x + 5, y + 9, { fs: 6.2, color: 'rgba(160,192,212,0.9)' })
    txt(ctx, cell.value, x + 5, y + 26, { fs: 12.4, color: cell.color, weight: 800, font: MONO })
    const sub = cell.sub
    const sfs = fitFs(ctx, sub, cw - 10, 6.4, 600)
    txt(ctx, sub, x + 5, y + 43, { fs: sfs, color: 'rgba(160,192,212,0.82)' })
  })
  // 计数率小行
  txt(ctx, `计数率 ≈ ${rate == null ? '—' : Math.round(rate) + ' /min'}（最近 ${Math.min(2, Math.max(s.t, 0)).toFixed(1)} s 窗口）`, c.x + 12, c.y + 80.5, { fs: 6.0, color: rate == null ? 'rgba(144,164,174,0.8)' : '#69F0AE' })
}

/* ============================================================
 * 实验台器材（写实画法）
 * ============================================================ */
function drawSource(ctx, s, clock) {
  const col = RAY_TYPES[s.src].color
  // 底座
  const base = ctx.createLinearGradient(0, 34, 0, 45)
  base.addColorStop(0, '#A7B4BD')
  base.addColorStop(1, '#5C6B76')
  rr(ctx, -304, 34, 76, 11, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 铅罐主体
  const body = ctx.createLinearGradient(-296, 0, -236, 0)
  body.addColorStop(0, '#909FA9')
  body.addColorStop(0.35, '#C2CCD3')
  body.addColorStop(0.62, '#7B8A95')
  body.addColorStop(1, '#46545F')
  rr(ctx, -296, -40, 60, 74, 4)
  ctx.fillStyle = body
  ctx.fill()
  ctx.strokeStyle = '#2F3B44'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 顶盖
  rr(ctx, -298, -44, 64, 8, 3)
  ctx.fillStyle = '#6D7C87'
  ctx.fill()
  ctx.strokeStyle = '#2F3B44'
  ctx.lineWidth = 1
  ctx.stroke()
  // 核素识别色带
  rr(ctx, -294, -33, 56, 9, 2)
  ctx.fillStyle = hexA(col, 0.92)
  ctx.fill()
  // 铅罐正面：☢ 标志 + 名称
  ctx.save()
  ctx.fillStyle = '#FFE082'
  ctx.font = `800 21px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('☢', -266, -5)
  ctx.restore()
  txt(ctx, '放射源', -266, 12, { fs: 7.0, color: '#ECEFF1', weight: 800, align: 'center' })
  txt(ctx, RAY_TYPES[s.src].sourceLabel, -266, 23, { fs: 6.4, color: '#FFE082', weight: 800, align: 'center' })
  // 准直管
  const col1 = ctx.createLinearGradient(0, 1, 0, 11)
  col1.addColorStop(0, '#B8C4CC')
  col1.addColorStop(0.5, '#7C8B96')
  col1.addColorStop(1, '#3E4B55')
  rr(ctx, -236, 1, 24, 10, 2)
  ctx.fillStyle = col1
  ctx.fill()
  ctx.strokeStyle = '#2F3B44'
  ctx.lineWidth = 1
  ctx.stroke()
  // 准直孔
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(APERTURE.x, AXIS_Y, 2.6, 4.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#1B262E'
  ctx.fill()
  if (s.phase === 'run') {
    const pulse = 0.65 + 0.35 * Math.sin(clock * 7)
    const g = ctx.createRadialGradient(APERTURE.x, AXIS_Y, 0.5, APERTURE.x, AXIS_Y, 14)
    g.addColorStop(0, hexA(col, 0.85 * pulse))
    g.addColorStop(1, hexA(col, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(APERTURE.x, AXIS_Y, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(APERTURE.x, AXIS_Y, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = hexA(col, 0.95)
    ctx.fill()
  }
  ctx.restore()
  // 顶部标注
  txt(ctx, '① 铅屏蔽罐（放射源）', SRC_X, LABEL_Y, { fs: 7.6, color: '#B0BEC5', weight: 700, align: 'center' })
}

function drawAbsorber(ctx, s, clock) {
  const key = s.abs
  const ab = ABSORBERS[key]
  // 底座 + 立柱
  const base = ctx.createLinearGradient(0, 35, 0, 45)
  base.addColorStop(0, '#A7B4BD')
  base.addColorStop(1, '#5C6B76')
  rr(ctx, -130, 35, 36, 10, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  const rod = ctx.createLinearGradient(-116, 0, -108, 0)
  rod.addColorStop(0, '#546E7A')
  rod.addColorStop(0.45, '#CFD8DC')
  rod.addColorStop(1, '#546E7A')
  rr(ctx, -115, -50, 6, 86, 2)
  ctx.fillStyle = rod
  ctx.fill()
  ctx.beginPath()
  ctx.arc(ABS_X, -51.5, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 插槽上下夹臂
  for (const jy of [-33, 30]) {
    const jaw = ctx.createLinearGradient(0, jy, 0, jy + 8)
    jaw.addColorStop(0, '#8C9AA5')
    jaw.addColorStop(1, '#4E5D68')
    rr(ctx, -130, jy, 36, 8, 2)
    ctx.fillStyle = jaw
    ctx.fill()
    ctx.strokeStyle = '#2F3B44'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(-124, jy + 4, 1.3, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-100, jy + 4, 1.3, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
  }
  // 吸收片（板高 54 px ≈ 9.7 cm，宽度按实物厚度折算）
  const top = -25
  const bot = 30
  const hh = bot - top
  if (key === 'none') {
    ctx.save()
    ctx.setLineDash([3.5, 3])
    ctx.strokeStyle = 'rgba(176,190,197,0.5)'
    ctx.lineWidth = 1
    rr(ctx, -123, top, 22, hh, 2)
    ctx.stroke()
    ctx.restore()
    txt(ctx, '空', ABS_X, 2, { fs: 7.5, color: 'rgba(176,190,197,0.65)', align: 'center', weight: 700 })
  } else if (key === 'paper') {
    const g = ctx.createLinearGradient(-114, 0, -110, 0)
    g.addColorStop(0, '#FFFDE7')
    g.addColorStop(0.5, '#FFF9C4')
    g.addColorStop(1, '#E6D9A8')
    rr(ctx, -114, top, 4, hh, 1.2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#B8A76A'
    ctx.lineWidth = 0.8
    ctx.stroke()
  } else if (key === 'al') {
    const g = ctx.createLinearGradient(-116, 0, -108, 0)
    g.addColorStop(0, '#ECEFF1')
    g.addColorStop(0.35, '#B0BEC5')
    g.addColorStop(0.7, '#90A4AE')
    g.addColorStop(1, '#607D8B')
    rr(ctx, -116, top, 8, hh, 1.5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 0.9
    ctx.stroke()
  } else {
    const g = ctx.createLinearGradient(-126, 0, -98, 0)
    g.addColorStop(0, '#78909C')
    g.addColorStop(0.3, '#546E7A')
    g.addColorStop(0.65, '#37474F')
    g.addColorStop(1, '#263238')
    rr(ctx, -126, top, 28, hh, 2.2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#1C262C'
    ctx.lineWidth = 1.1
    ctx.stroke()
    // 铅板高光与铆点
    ctx.save()
    ctx.globalAlpha = 0.35
    rr(ctx, -122, top + 3, 2.4, hh - 6, 1)
    ctx.fillStyle = '#CFD8DC'
    ctx.fill()
    ctx.restore()
  }
  // 吸收片标签（夹臂上方）
  if (key !== 'none') {
    miniChip(ctx, ab.name, ABS_X, -41, { fs: 6.4, color: '#FFE082', bg: 'rgba(24,32,40,0.92)', stroke: hexA(ab.color, 0.55) })
  }
  // 顶部标注
  const topLab = key === 'none' ? '② 吸收片架（未放片）' : `② 吸收片架 · ${ab.name}`
  txt(ctx, topLab, ABS_X, LABEL_Y, { fs: 7.4, color: '#B0BEC5', weight: 700, align: 'center' })
  void clock
}

function drawGM(ctx, s, clock) {
  // 底座与立柱
  const base = ctx.createLinearGradient(0, 35, 0, 45)
  base.addColorStop(0, '#A7B4BD')
  base.addColorStop(1, '#5C6B76')
  rr(ctx, 54, 35, 36, 10, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  const rod = ctx.createLinearGradient(70, 0, 76, 0)
  rod.addColorStop(0, '#546E7A')
  rod.addColorStop(0.45, '#CFD8DC')
  rod.addColorStop(1, '#546E7A')
  rr(ctx, 70, 10, 6, 26, 2)
  ctx.fillStyle = rod
  ctx.fill()
  // 信号线（G-M 管右端 → 计数主机左侧）
  ctx.save()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(90, 8)
  ctx.bezierCurveTo(118, 14, 122, -8, HOST.x, 2)
  ctx.stroke()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(90, 6.6)
  ctx.bezierCurveTo(118, 12.6, 122, -9.4, HOST.x, 0.6)
  ctx.stroke()
  ctx.restore()
  // G-M 计数管（水平圆柱 Ø 13）
  const tg = ctx.createLinearGradient(0, -1, 0, 13)
  tg.addColorStop(0, '#F5F7F8')
  tg.addColorStop(0.28, '#CFD8DC')
  tg.addColorStop(0.62, '#90A4AE')
  tg.addColorStop(1, '#4E5D68')
  rr(ctx, 26, -0.5, 62, 14, 6)
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 右端帽
  rr(ctx, 83, 0.2, 5, 12.6, 2.4)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  // 左端云母窗
  const wg = ctx.createLinearGradient(19, 0, 28, 0)
  wg.addColorStop(0, '#FFF3E0')
  wg.addColorStop(1, '#E0C9A0')
  rr(ctx, 19, 0.2, 9, 12.6, 4)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#B08968'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 管身标识
  txt(ctx, 'G-M', 56, 6.6, { fs: 6.4, color: '#37474F', weight: 800, align: 'center' })
  // 夹具
  const cg = ctx.createLinearGradient(0, -3, 0, 15)
  cg.addColorStop(0, '#D4B483')
  cg.addColorStop(0.5, '#A8885A')
  cg.addColorStop(1, '#7A5E3A')
  rr(ctx, 64, -3, 15, 18, 3)
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#5D4526'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(78, 6, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#5D4526'
  ctx.fill()
  // 计数脉冲辉光
  const age = clock - s.pulseClock
  if (age >= 0 && age < 0.22) {
    ctx.save()
    const a = 1 - age / 0.22
    const g = ctx.createRadialGradient(22, 6, 1, 22, 6, 22)
    g.addColorStop(0, `rgba(128,222,234,${0.8 * a})`)
    g.addColorStop(1, 'rgba(128,222,234,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(22, 6, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  txt(ctx, '③ G-M 计数管', GM_X, LABEL_Y, { fs: 7.6, color: '#B0BEC5', weight: 700, align: 'center' })
}

function drawHost(ctx, s, clock) {
  const h = HOST
  // 机身阴影
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  rr(ctx, h.x, h.y, h.w, h.h, 7)
  ctx.fillStyle = '#8C9AA5'
  ctx.fill()
  ctx.restore()
  // 机壳
  const shell = ctx.createLinearGradient(h.x, h.y, h.x + h.w, h.y + h.h)
  shell.addColorStop(0, '#E3E8EC')
  shell.addColorStop(0.45, '#B4C0C8')
  shell.addColorStop(1, '#7D8B96')
  rr(ctx, h.x, h.y, h.w, h.h, 7)
  ctx.fillStyle = shell
  ctx.fill()
  ctx.strokeStyle = '#46545F'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 面板
  const pn = { x: h.x + 7, y: h.y + 7, w: h.w - 14, h: h.h - 14 }
  const pg = ctx.createLinearGradient(0, pn.y, 0, pn.y + pn.h)
  pg.addColorStop(0, '#273640')
  pg.addColorStop(1, '#141E26')
  rr(ctx, pn.x, pn.y, pn.w, pn.h, 5)
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,150,170,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 品牌行
  const on = true
  txt(ctx, 'GM-01 定标器 · 计数主机', pn.x + 8, pn.y + 10, { fs: 6.8, color: '#B0BEC5', weight: 700 })
  ctx.save()
  ctx.beginPath()
  ctx.arc(pn.x + pn.w - 12, pn.y + 10, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#69F0AE' : '#546E7A'
  ctx.fill()
  ctx.restore()
  // 数码显示屏
  const dsp = { x: pn.x + 7, y: pn.y + 17, w: 106, h: 42 }
  rr(ctx, dsp.x, dsp.y, dsp.w, dsp.h, 4)
  ctx.fillStyle = '#05100B'
  ctx.fill()
  ctx.strokeStyle = 'rgba(128,222,234,0.4)'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, '计数 N', dsp.x + 5, dsp.y + 8, { fs: 6.2, color: '#80CBC4', weight: 700 })
  const pulse = clock - s.pulseClock < 0.22
  if (pulse) txt(ctx, '滴!', dsp.x + dsp.w - 5, dsp.y + 8, { fs: 7.2, color: '#69F0AE', weight: 800, align: 'right' })
  txt(ctx, String(s.counts).padStart(4, '0'), dsp.x + 5, dsp.y + 23, { fs: 16.5, color: '#69F0AE', weight: 800, font: FONT })
  const rate = countRate(s)
  txt(ctx, `计数率 ${rate == null ? '—' : Math.round(rate)} /min`, dsp.x + 5, dsp.y + 35.5, { fs: 6.2, color: '#B9F6CA', weight: 700 })
  // 电源键
  const pwr = { x: dsp.x + dsp.w + 6, y: dsp.y + 1, w: 34, h: 16 }
  const pwg = ctx.createLinearGradient(0, pwr.y, 0, pwr.y + pwr.h)
  pwg.addColorStop(0, '#EF5350')
  pwg.addColorStop(1, '#B71C1C')
  rr(ctx, pwr.x, pwr.y, pwr.w, pwr.h, 3)
  ctx.fillStyle = pwg
  ctx.fill()
  ctx.strokeStyle = '#7F0000'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, 'POWER', pwr.x + pwr.w / 2, pwr.y + pwr.h / 2 + 0.5, { fs: 5.4, color: '#FFFFFF', weight: 800, align: 'center' })
  txt(ctx, '电源 开', pwr.x + pwr.w / 2, pwr.y + pwr.h + 8, { fs: 5.8, color: '#90A4AE', align: 'center' })
  // 扬声器格栅
  const gr = { x: dsp.x + 2, y: dsp.y + dsp.h + 7, w: 76, h: 36 }
  rr(ctx, gr.x, gr.y, gr.w, gr.h, 3)
  ctx.fillStyle = '#0B141B'
  ctx.fill()
  ctx.save()
  ctx.fillStyle = '#31434F'
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 9; c++) {
      ctx.beginPath()
      ctx.arc(gr.x + 7 + c * 8, gr.y + 6 + r * 8, 1.15, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
  txt(ctx, '🔊 每计数一次', gr.x + gr.w + 8, gr.y + 11, { fs: 5.9, color: '#90A4AE' })
  txt(ctx, '“滴”一声', gr.x + gr.w + 8, gr.y + 21, { fs: 5.9, color: '#90A4AE' })
  txt(ctx, '④ 计数主机', h.x + h.w / 2, LABEL_Y, { fs: 7.6, color: '#B0BEC5', weight: 700, align: 'center' })
}

/* ---- 样品原子核（微观放大示意） ---- */
function drawNuclei(ctx, s) {
  ctx.save()
  rr(ctx, NUC.x, NUC.y, NUC.w, NUC.h, 6)
  ctx.fillStyle = 'rgba(8,18,27,0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,165,205,0.32)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, '🧬 样品内原子核（微观放大示意）', NUC.x + 8, NUC.y + 6.5, { fs: 6.8, color: '#B0BEC5', weight: 700 })
  txt(ctx, `● 未衰变 ${s.remaining}　○ 已衰变 ${s.decayed}　共 ${s.N0}`, NUC.x + NUC.w - 8, NUC.y + 6.5, { fs: 6.6, color: '#FFD54F', weight: 700, align: 'right' })
  const gx0 = NUC.x + 6
  const gw = NUC.w - 12
  const gy0 = NUC.y + 12
  const gh = NUC.h - 15
  // 选择使格子尽量接近正方形的「列数 × 行数」（N₀ = 20c 整除 100 / 200 / 400）
  let cols = NUC_COLS
  let rows = Math.max(1, Math.round(s.N0 / NUC_COLS))
  let bestScore = Infinity
  for (let c = 8; c <= 100; c++) {
    if (s.N0 % c) continue
    const rw = s.N0 / c
    if (rw > 20) continue
    const score = Math.abs(Math.log(gw / c / (gh / rw)))
    if (score < bestScore) {
      bestScore = score
      cols = c
      rows = rw
    }
  }
  const cw = gw / cols
  const ch = gh / rows
  const r = Math.max(0.85, Math.min(3.0, Math.min(cw, ch) * 0.33))
  const col = RAY_TYPES[s.src].color
  ctx.save()
  for (let i = 0; i < s.N0; i++) {
    const c = i % cols
    const rw = Math.floor(i / cols)
    const x = gx0 + (c + 0.5) * cw
    const y = gy0 + (rw + 0.5) * ch
    const decayed = s.times.length ? s.times[i] <= s.t : false
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    if (decayed) {
      ctx.strokeStyle = 'rgba(144,164,174,0.42)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    } else {
      ctx.fillStyle = hexA(col, 0.92)
      ctx.fill()
    }
  }
  ctx.restore()
}

/* ---- 粒子、被挡火花、粒子图例 ---- */
function drawParticles(ctx, s) {
  for (const p of s.particles) {
    const ray = RAY_TYPES[p.kind]
    const col = ray.color
    ctx.save()
    if (p.kind === 'alpha') {
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 9)
      g.addColorStop(0, hexA(col, 0.4))
      g.addColorStop(1, hexA(col, 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2)
      ctx.fill()
      // 2 个质子（红）+ 2 个中子（灰）
      const pts = [[-1.5, -1.5, '#E53935'], [1.5, -1.5, '#B0BEC5'], [-1.5, 1.5, '#B0BEC5'], [1.5, 1.5, '#E53935']]
      for (const [dx, dy, c] of pts) {
        ctx.beginPath()
        ctx.arc(p.x + dx, p.y + dy, 1.6, 0, Math.PI * 2)
        ctx.fillStyle = c
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(255,138,128,0.35)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(p.x - 14, p.y)
      ctx.lineTo(p.x - 4, p.y)
      ctx.stroke()
    } else if (p.kind === 'beta') {
      const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 9)
      g.addColorStop(0, hexA('#42A5F5', 0.55))
      g.addColorStop(1, hexA('#42A5F5', 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2)
      ctx.fill()
      const tr = ctx.createLinearGradient(p.x - 20, 0, p.x, 0)
      tr.addColorStop(0, 'rgba(66,165,245,0)')
      tr.addColorStop(1, 'rgba(66,165,245,0.75)')
      ctx.strokeStyle = tr
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(p.x - 20, p.y)
      ctx.lineTo(p.x - 2, p.y)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2)
      ctx.fillStyle = '#E3F2FD'
      ctx.fill()
      ctx.strokeStyle = '#1E88E5'
      ctx.lineWidth = 1.2
      ctx.stroke()
    } else {
      const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, 10)
      g.addColorStop(0, hexA('#BA68C8', 0.35))
      g.addColorStop(1, hexA('#BA68C8', 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#E1BEE7'
      ctx.lineWidth = 1.7
      ctx.lineCap = 'round'
      ctx.shadowColor = '#AB47BC'
      ctx.shadowBlur = 5
      ctx.beginPath()
      for (let i = 0; i <= 16; i++) {
        const u = i / 16
        const x = p.x - 16 + u * 16
        const y = p.y + Math.sin(u * Math.PI * 2.5) * 2.8
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.beginPath()
      ctx.moveTo(p.x + 5, p.y)
      ctx.lineTo(p.x - 2, p.y - 3)
      ctx.lineTo(p.x - 2, p.y + 3)
      ctx.closePath()
      ctx.fillStyle = '#E1BEE7'
      ctx.fill()
    }
    ctx.restore()
  }
  // 被吸收片挡住的火花
  for (const sp of s.sparks) {
    const age = (s.clock - sp.t0) / 0.32
    if (age >= 1) continue
    ctx.save()
    ctx.globalAlpha = 1 - age
    const g = ctx.createRadialGradient(sp.x, sp.y, 0.5, sp.x, sp.y, 6 + age * 8)
    g.addColorStop(0, sp.color)
    g.addColorStop(1, hexA(sp.color, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(sp.x, sp.y, 6 + age * 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

/* ---- 底部说明 ---- */
function drawFooter(ctx, s) {
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.4, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  rr(ctx, -sumW / 2, 178, sumW, 24, 12)
  ctx.fillStyle = s.completed ? 'rgba(232,245,233,0.96)' : 'rgba(255,255,255,0.95)'
  ctx.fill()
  ctx.strokeStyle = s.completed ? 'rgba(102,187,106,0.85)' : 'rgba(120,144,156,0.45)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, sum, 0, 190.5, { fs: sumFs, color: s.completed ? '#1B5E20' : '#37474F', weight: 700, align: 'center' })
  const hint = s.phase === 'build' ? `装配顺序：${ORDER_TEXT}（点橙色按钮或画布上的亮虚线框）` : HINT_TEXT
  txt(ctx, hint, 0, 212, { fs: 7.8, color: 'rgba(176,190,197,0.8)', align: 'center', weight: 600 })
}

function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)
  drawChartCard(ctx, s)
  drawReadCard(ctx, s)
  const nextKey = ORDER.find(k => !s.installed[k])
  const showGhost = k => s.phase === 'build' && k === nextKey
  // ① 放射源
  if (s.installed.source) drawSource(ctx, s, clock)
  else if (showGhost('source')) drawGhostBox(ctx, GHOST_RECT.source, GHOST_TXT.source, clock, GHOST_COL.source)
  // ② 吸收片架
  if (s.installed.holder) drawAbsorber(ctx, s, clock)
  else if (showGhost('holder')) drawGhostBox(ctx, GHOST_RECT.holder, GHOST_TXT.holder, clock, GHOST_COL.holder)
  // ③ G-M 计数管
  if (s.installed.gm) drawGM(ctx, s, clock)
  else if (showGhost('gm')) drawGhostBox(ctx, GHOST_RECT.gm, GHOST_TXT.gm, clock, GHOST_COL.gm)
  // ④ 计数主机
  if (s.installed.host) drawHost(ctx, s, clock)
  else if (showGhost('host')) drawGhostBox(ctx, GHOST_RECT.host, GHOST_TXT.host, clock, GHOST_COL.host)
  // 运行态：粒子 + 原子核网格 + 射线说明
  if (s.phase === 'run') {
    drawParticles(ctx, s)
    drawNuclei(ctx, s)
  }
  drawFooter(ctx, s)
}

/* ---- 侧栏器材缩略图（96×44 设计尺寸） ---- */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'source') {
    const g = ctx.createLinearGradient(-26, 0, 12, 0)
    g.addColorStop(0, '#909FA9')
    g.addColorStop(0.4, '#C2CCD3')
    g.addColorStop(1, '#46545F')
    rr(ctx, -26, -15, 30, 30, 4)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#2F3B44'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -25, -13, 28, 5, 1.5)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    txt(ctx, '☢', -11, 3, { fs: 12, color: '#FFE082', weight: 800, align: 'center' })
    const cg = ctx.createLinearGradient(0, -4, 0, 4)
    cg.addColorStop(0, '#B8C4CC')
    cg.addColorStop(1, '#3E4B55')
    rr(ctx, 4, -4, 14, 8, 2)
    ctx.fillStyle = cg
    ctx.fill()
    ctx.strokeStyle = '#2F3B44'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(20, 0, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(239,83,80,0.85)'
    ctx.fill()
  } else if (kind === 'holder') {
    rr(ctx, -30, 12, 22, 5, 2)
    ctx.fillStyle = '#7C8B96'
    ctx.fill()
    rr(ctx, -21, -18, 4, 30, 1.5)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    for (const jy of [-10, 6]) {
      rr(ctx, -29, jy, 20, 4.5, 1.5)
      ctx.fillStyle = '#546E7A'
      ctx.fill()
    }
    const pg = ctx.createLinearGradient(0, -8, 0, 8)
    pg.addColorStop(0, '#FFF9C4')
    pg.addColorStop(1, '#E6D9A8')
    rr(ctx, -1, -9, 2.6, 19, 1)
    ctx.fillStyle = pg
    ctx.fill()
    const ag = ctx.createLinearGradient(0, -8, 0, 10)
    ag.addColorStop(0, '#ECEFF1')
    ag.addColorStop(1, '#78909C')
    rr(ctx, 6, -9, 5, 19, 1.2)
    ctx.fillStyle = ag
    ctx.fill()
    const lg = ctx.createLinearGradient(0, -8, 0, 10)
    lg.addColorStop(0, '#607D8B')
    lg.addColorStop(1, '#263238')
    rr(ctx, 16, -9, 13, 19, 2)
    ctx.fillStyle = lg
    ctx.fill()
  } else if (kind === 'gm') {
    const tg = ctx.createLinearGradient(0, -5, 0, 5)
    tg.addColorStop(0, '#F5F7F8')
    tg.addColorStop(0.5, '#B0BEC5')
    tg.addColorStop(1, '#4E5D68')
    rr(ctx, -28, -4.5, 44, 9, 4)
    ctx.fillStyle = tg
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -31, -4.2, 6, 8.4, 2.5)
    ctx.fillStyle = '#FFE0B2'
    ctx.fill()
    ctx.strokeStyle = '#B08968'
    ctx.lineWidth = 0.8
    ctx.stroke()
    rr(ctx, 2, -8, 7, 16, 2)
    ctx.fillStyle = '#A8885A'
    ctx.fill()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(16, 0)
    ctx.bezierCurveTo(26, 4, 28, -2, 40, 0)
    ctx.stroke()
  } else {
    const g = ctx.createLinearGradient(-26, -16, 26, 16)
    g.addColorStop(0, '#E3E8EC')
    g.addColorStop(0.5, '#B4C0C8')
    g.addColorStop(1, '#7D8B96')
    rr(ctx, -28, -17, 56, 34, 5)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#46545F'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -24, -13, 48, 26, 3)
    ctx.fillStyle = '#1E2B35'
    ctx.fill()
    rr(ctx, -21, -9, 30, 12, 2)
    ctx.fillStyle = '#05100B'
    ctx.fill()
    txt(ctx, '000', -6, -3, { fs: 8.5, color: '#69F0AE', weight: 800, font: MONO, align: 'center' })
    rr(ctx, 11, -10, 11, 6, 1.5)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(17, 2, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#69F0AE'
    ctx.fill()
    ctx.save()
    ctx.fillStyle = '#31434F'
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
      ctx.beginPath()
      ctx.arc(-18 + c * 5.4, 6 + r * 4, 0.9, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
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
    ctx.translate(48, 22)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ============================================================
 * 实验台主组件
 * ============================================================ */
export default function NbRadioactiveLab() {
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
      if (s.phase === 'run' && s.running) stepRun(s, dt)
      // 火花 / 辉光随时间淡出
      if (s.sparks.length) s.sparks = s.sparks.filter(sp => clock - sp.t0 < 0.36)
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

  /* ---- 运行一步 ---- */
  function stepRun(s, dt) {
    const ray = RAY_TYPES[s.src]
    const frac = transmission(s.src, s.abs)
    s.t += dt
    // 1) 衰变：到时刻的核逐个衰变，每个衰变放出 1 个粒子（是否被挡由 us[i] < 透过率 决定）
    while (s.nextIdx < s.times.length && s.times[s.nextIdx] <= s.t) {
      const idx = s.nextIdx
      s.nextIdx++
      s.decayed = idx + 1
      const pass = s.us[idx] < frac
      if (pass) {
        s.counts++
        s.ticks.push(s.t)
        s.pulseClock = s.clock
      }
      s.particles.push({
        kind: s.src,
        x: APERTURE.x + 3,
        y: AXIS_Y + (s.us[idx] - 0.5) * 9,
        pass,
      })
    }
    s.remaining = s.N0 - s.decayed
    // 2) 记录实测曲线点
    if (s.t - s.lastPush >= 0.08) {
      s.curve.push({ t: s.t, N: s.remaining })
      s.lastPush = s.t
      if (s.curve.length > 900) s.curve.splice(1, 20)
    }
    // 3) 粒子飞行（纯视觉；计数已在衰变时记入，与 transmittedCount 同源）
    if (s.particles.length) {
      const v = SPEED_PX[s.src] || 200
      for (const p of s.particles) {
        p.x += v * dt
        if (!p.pass) {
          const stopX = ABS_X + (s.abs === 'lead' ? -14 : s.abs === 'al' ? -4 : s.abs === 'paper' ? -1.5 : 0)
          if (p.x >= stopX) {
            p.dead = true
            if (s.abs !== 'none') s.sparks.push({ x: stopX, y: p.y, t0: s.clock, color: ray.color })
          }
        } else if (p.x >= WIN_X) {
          p.dead = true
        }
      }
      s.particles = s.particles.filter(p => !p.dead)
    }
    // 4) 半衰期读数与完成判定
    const kHalf = Math.floor(s.N0 / 2)
    const kTarget = targetDecayed(s)
    if (s.tHalf == null && s.decayed >= kHalf) s.tHalf = s.times[kHalf - 1]
    if (s.decayed >= kTarget) {
      s.tQuarter = s.times[kTarget - 1]
      s.running = false
      s.completed = true
      s.fit = fitHalfLifeFromCurve(s.curve)
      s.particles = []
      s.sparks = []
      s.msg = doneMsg(s)
    }
  }

  function buildKey(s) {
    return [
      s.phase,
      ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
      s.src, s.abs, s.N0, s.T,
      s.running ? 1 : 0, s.completed ? 1 : 0,
      s.decayed, s.counts,
      s.tHalf == null ? '-' : s.tHalf.toFixed(1),
      s.tQuarter == null ? '-' : s.tQuarter.toFixed(1),
      s.msg,
    ].join('|')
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
      prepareSample(s)
      s.msg = READY_MSG
    } else {
      s.msg = INSTALL_MSG[key] || READY_MSG
    }
    bump()
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) {
      s.running = false
      s.msg = `已暂停计时：停在 t = ${s.t.toFixed(1)} s，剩余 ${s.remaining}/${s.N0}，计数 ${s.counts} 次。点「▶ 继续计时」接着测，或「↺ 回到起点」重来。`
      bump()
      return
    }
    if (s.completed) {
      resetRun(s)
      s.running = true
      s.msg = `重新计时：用同一批样品（T½ = ${s.T} s，N₀ = ${s.N0}）从 t = 0 再测一次，看这一次的 t₁、t₂ 与上次差多少 —— 体会统计涨落。`
      bump()
      return
    }
    s.running = true
    s.msg = `正在计时衰变：${RAY_TYPES[s.src].name}（${RAY_TYPES[s.src].radiation}）· ${ABSORBERS[s.abs].name} —— 每衰变一个核放出 1 个粒子，${s.abs === 'none' ? '没有吸收片，全部射入 G-M 管被计数' : absorberVerdict(s.src, s.abs)}；剩余核数 N 按 N₀(1/2)^(t/T½) 减少，剩 1/4 时自动停止。`
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    s.msg = '已回到起点：t = 0，全部原子核未衰变，计数清零（样品与参数不变）。点「▶ 开始计时衰变」重新计时。'
    bump()
  }

  function changeParam(apply, msg) {
    const s = S_.current
    if (s.phase !== 'run') return
    apply(s)
    resetRun(s)
    s.msg = msg
    bump()
  }

  function setSrc(k) {
    if (!RAY_TYPES[k]) return
    const ray = RAY_TYPES[k]
    changeParam(s => { s.src = k }, `已换源芯：${ray.name} —— ${ray.nuclide}，放出${ray.particleText}（${ray.radiation}，${ray.charge}）。${ray.blockText}。计时已归零，点「▶ 开始计时衰变」看计数如何变化。`)
  }

  function setAbs(k) {
    if (!ABSORBERS[k]) return
    const s0 = S_.current
    if (s0.phase !== 'run') return
    const ray = RAY_TYPES[s0.src]
    const verdict = absorberVerdict(s0.src, k)
    changeParam(s => { s.abs = k }, `已换吸收片：${ABSORBERS[k].name}（${ABSORBERS[k].thickText || '无'}）—— ${ray.name} → ${verdict}。计时已归零（同一批样品），点「▶ 开始计时衰变」测计数。`)
  }

  function setN0(n) {
    if (!N0_OPTIONS.includes(n)) return
    const s0 = S_.current
    if (s0.phase !== 'run') return
    changeParam(s => { s.N0 = n; prepareSample(s) }, `初始核数改为 N₀ = ${n}，重新取了一批样品（T½ = ${s0.T} s 不变）。点「▶ 开始计时衰变」：看看 t₁ 是否仍接近 ${s0.T} s —— 半衰期与初始核数无关。`)
  }

  function setT(v) {
    const tv = Math.round(Math.max(T_HALF_MIN, Math.min(T_HALF_MAX, v)) / T_HALF_STEP) * T_HALF_STEP
    const s0 = S_.current
    if (s0.phase !== 'run' || tv === s0.T) return
    changeParam(s => { s.T = tv; prepareSample(s) }, `半衰期设定改为 T½ = ${tv} s（慢动示意）：换了一批核素。点「▶ 开始计时衰变」：剩一半用时应约为 ${tv} s，剩 1/4 用时约 ${2 * tv} s。`)
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function onClick(e) {
    const s = S_.current
    if (s.phase !== 'build') return
    const p = toDesign(e)
    for (const k of ORDER) {
      if (s.installed[k]) continue
      if (inGhost(GHOST_RECT[k], p)) {
        installPart(k)
        return
      }
    }
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    let hand = false
    if (s.phase === 'build') {
      const p = toDesign(e)
      for (const k of ORDER) if (!s.installed[k] && inGhost(GHOST_RECT[k], p)) hand = true
    }
    c.style.cursor = hand ? 'pointer' : 'default'
  }

  /* ---- 渲染数据 ---- */
  const s = S_.current
  const next = ORDER.find(k => !s.installed[k])
  const stColor = s.phase === 'build' ? '#E65100' : s.running ? '#1565C0' : s.completed ? '#2E7D32' : '#37474F'
  const heading = statusHeading(s)
  const pct = s.decayed ? Math.round((s.counts / s.decayed) * 100) : null
  const ck = s.completed
  const conclusion = ck ? conclusionText(s) : ''
  const tPct = ((s.T - T_HALF_MIN) / (T_HALF_MAX - T_HALF_MIN)) * 100
  const atRest = s.t === 0 && !s.running && !s.completed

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
          <span style={{ ...styles.benchSub, ...(compact ? { display: 'none' } : null) }}>{s.phase === 'build' ? '点橙色「▶」开始' : '点器材 / 换参数'}</span>
        </div>

        <div style={styles.palGrid}>
          {ORDER.map((k, idx) => {
            const info = PART_INFO[k]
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
                title={`${info.name}：${info.desc}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{compactSide ? `${idx + 1} ${info.short}` : info.short}{on ? ' ✓' : ''}</span>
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
            ▶ {NEXT_BTN[next || 'source']}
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
            {/* 源芯 */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>☢ 源芯（放射源类型）</div>
              <div style={styles.chipRow}>
                {RAY_ORDER.map(k => {
                  const on = s.src === k
                  const ray = RAY_TYPES[k]
                  return (
                    <button
                      key={k}
                      type="button"
                      data-src={k}
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(on ? { borderColor: ray.color, color: ray.color, background: hexA(ray.color, 0.09) } : null), ...(compact ? { padding: '2px 1px', fontSize: 9.4 } : null) }}
                      onClick={() => setSrc(k)}
                      title={`${ray.name}：${ray.nuclide}，放出${ray.particleText}`}
                    >
                      {ray.symbol} 源
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 吸收片 */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>🧱 吸收片（插槽内）</div>
              <div style={styles.chipRow}>
                {ABSORBER_ORDER.map(k => {
                  const on = s.abs === k
                  const ab = ABSORBERS[k]
                  return (
                    <button
                      key={k}
                      type="button"
                      data-abs={k}
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 9.2 } : null) }}
                      onClick={() => setAbs(k)}
                      title={`${ab.name}${ab.thickText ? '（' + ab.thickText + '）' : ''}`}
                    >
                      {ab.short}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 半衰期滑块 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>⏳ {compact ? 'T½ 设定' : '半衰期设定 T½（慢动）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{s.T} s</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="halfLife"
                min={T_HALF_MIN}
                max={T_HALF_MAX}
                step={T_HALF_STEP}
                value={s.T}
                onChange={e => setT(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: `linear-gradient(90deg, #FB8C00 0%, #FB8C00 ${tPct}%, #DDE5ED ${tPct}%, #DDE5ED 100%)` }}
              />
              <div style={styles.sliderScale}>
                <span>{T_HALF_MIN} s</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>剩一半 → {s.T} s</span>
                <span>{T_HALF_MAX} s</span>
              </div>
            </div>

            {/* 初始核数 */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>🧬 初始核数 N₀</div>
              <div style={styles.chipRow}>
                {N0_OPTIONS.map(n => {
                  const on = s.N0 === n
                  return (
                    <button
                      key={n}
                      type="button"
                      data-n0={n}
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 9.4 } : null) }}
                      onClick={() => setN0(n)}
                    >
                      {n} 个
                    </button>
                  )
                })}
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
                {s.running ? '■ 暂停计时' : s.completed ? '↺ 再测一次' : s.t > 0 ? '▶ 继续计时' : '▶ 开始计时衰变'}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(atRest ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10 } : null) }}
                disabled={atRest && !s.completed}
                onClick={rewind}
              >
                ↺ 回到起点
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '剩余 N', value: `${s.remaining}`, color: '#E65100' },
                { label: pct == null ? '计数' : `计数 ${pct}%`, value: `${s.counts}`, color: '#00838F' },
                { label: '计时 t', value: `${s.t.toFixed(1)} s`, color: '#2E7D32' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 实测记录</span>
                <b style={{ color: ck ? '#2E7D32' : '#90A4AE' }}>{ck ? '半衰期已测出 ✓' : `目标剩 1/4（衰变 ${targetDecayed(s)} 个）`}</b>
              </div>
              <div style={styles.recChips}>
                {s.tHalf == null && s.tQuarter == null && <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 点「▶ 开始计时衰变」</span>}
                {s.tHalf != null && (
                  <span style={{ ...styles.recChip, borderColor: '#66BB6A' }}>t₁（剩 N₀/2）= {s.tHalf.toFixed(1)} s</span>
                )}
                {s.tQuarter != null && (
                  <span style={{ ...styles.recChip, borderColor: '#FF7043' }}>t₂（剩 N₀/4）= {s.tQuarter.toFixed(1)} s</span>
                )}
                {ck && s.fit && (
                  <span style={{ ...styles.recChip, borderColor: '#42A5F5' }}>拟合 T½ = {s.fit.T.toFixed(1)} s</span>
                )}
                {s.decayed > 0 && (
                  <span style={{ ...styles.recChip, borderColor: '#26A69A' }}>
                    {RAY_TYPES[s.src].symbol}：{s.counts}/{s.decayed} 计数{pct == null ? '' : `（${pct}%）`}
                  </span>
                )}
              </div>
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>规律</b>：N(t) = N₀·(1/2)^(t/T½) —— 剩一半用时 T½、剩 1/4 用时 2T½，与 N₀ 无关。<b>射线鉴别</b>：α 源 + 纸 → 计数 0；β 源 + 纸 → 计数略减、换铝板 → 几乎为 0；γ 源 + 纸/铝 → 计数几乎不变、换铅板 → 明显减少。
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
  optBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px' },
  optLabel: { fontSize: 9.8, fontWeight: 800, color: '#37474F' },
  chipRow: { display: 'flex', gap: 4 },
  optChip: {
    flex: '1 1 0', minWidth: 0, border: '1px solid #CFD8DC', background: '#FFFFFF', color: '#546E7A',
    borderRadius: 7, padding: '4px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  optChipOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 5px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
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