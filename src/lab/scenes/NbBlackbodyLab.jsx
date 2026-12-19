/**
 * NbBlackbodyLab.jsx — 「黑体辐射光谱」Tab2 自己动手 · 黑体辐射实验台
 *
 * 设计：720 × 480（与 NbBohrLab / NbRadioactiveLab 一致）。左侧写实实验场景，右侧器材台（4 件器材按顺序装配）。
 *
 * 实验台（从左到右）：
 *   ① 黑体辐射源（电加热小孔空腔炉：炉体 + 准直孔；小孔颜色随温度 T 由暗红→橙黄→白→蓝白，炉体同时升温发光）
 *   ② 分光三棱镜（玻璃三棱镜 + 立柱，白光经棱镜色散成按波长展开的彩色光带：紫偏折最大、红最小）
 *   ③ 光谱屏 + 光强传感器（竖直白屏：380–780 nm 可见光谱带，亮度 ∝ 该波长的相对谱强度；传感器对准 λ_m）
 *   ④ 数据采集仪（温控 + 显示：T、λ_m、M/M☉；旋钮随温度转动，屏幕下方色块显示当前辐射颜色）
 * 顶部：左「M_λ–λ 光谱曲线」卡（峰值归一，可见光带 380–780 nm 淡彩），右「读数」卡（T / λ_m / M/M☉ / λ_m·T）与辐射颜色。
 *
 * 物理（模型见 blackbodyModel.js）：
 *   普朗克公式、维恩位移定律 λ_m·T = 2.898×10⁶ nm·K、M = σT⁴。
 *   点「▶ 开始升温测量」：黑体 T 由 1000 K 线性升到 8000 K（慢动示意 10.5 s），在 2000 / 4000 / 6000 / 8000 K
 *   自动记录一组 {T, λ_m, λ_m·T, M/M☉}：λ_m 左移（1449→362 nm）、λ_m·T 恒为 2.898×10⁶ nm·K（维恩位移）；
 *   相对总功率 (T/5800)⁴：0.014 → 0.226 → 1.15 → 3.62，温度翻倍功率 ×16（M = σT⁴）。
 *   空闲时可拖温度滑块 / 点预设温度，实时看曲线形状、峰值位置、颜色与读数变化。
 *
 * 交互与 DOM 约定（QA 用）：
 *   .res-canvas canvas；.res-bench；[data-role="status"|"records"|"conclusion"]；.res-part[data-part="source"|"prism"|"screen"|"host"]
 *   .res-primary.res-start[data-act="build"]；[data-act="drive"]；[data-act="rewind"]；.res-reset
 *   .res-slider[data-role="temperature"]（range 1000..8000, step 100）；[data-t="1000"|"3000"|"5800"|"8000"]
 *   画布热区：build 阶段点亮的虚线框可装对应器材；run 阶段不做画布交互（调参用右侧器材台）。
 */
import { useEffect, useRef, useState } from 'react'
import {
  T_MIN,
  T_MAX,
  T_DEFAULT,
  T_STEP,
  T_PRESETS,
  RECORD_TS,
  SWEEP_DUR,
  LAM_MAX,
  VIS_MIN,
  VIS_MAX,
  blackbodyRGB,
  rgbStr,
  spectralRGB,
  colorLabel,
  wienPeakNm,
  wienProduct,
  relativePower,
  fmtPower,
  planckRel,
} from './blackbodyModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'

const ORDER = ['source', 'prism', 'screen', 'host']
const CHART = { x: -344, y: -180, w: 392, h: 84 }
const READ = { x: 58, y: -180, w: 286, h: 84 }
const CHART_BOX = { x0: CHART.x + 36, x1: CHART.x + CHART.w - 10, y0: CHART.y + 23, y1: CHART.y + CHART.h - 17 }
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 }

const APERTURE = { x: -200, y: 10 } // 小孔 / 出射点
const BEAM_IN = { x: -142.8, y: 10 } // 光束进入棱镜左面的位置
const PRISM_VERT = { apex: [-122, -24], bl: [-144, 12], br: [-100, 12] }
const PRISM_OUT = { x: -101.2, y: 10.4 } // 色散后从右面射出的位置
const SCREEN = { x: 12, w: 12, top: -62, bot: 82 }
const HOST = { x: 150, y: -48, w: 178, h: 140 }

const HINT_TEXT = '💡 纵轴为相对强度（峰值归一）· λ_m·T = 2.898×10⁶ nm·K · M = σT⁴（σ = 5.67×10⁻⁸ W/(m²·K⁴)）· T = 1000–8000 K 为理想黑体模型示意'

const PART_INFO = {
  source: { name: '黑体辐射源（电加热小孔空腔）', short: '黑体辐射源', desc: '带小孔的空腔近似黑体：小孔射入的光在腔内几乎全部被吸收；加热后小孔射出的辐射只由温度 T 决定。' },
  prism: { name: '分光三棱镜', short: '三棱镜', desc: '把黑体射出的复色光按波长展开：紫光偏折最大、红光最小，形成 380–780 nm 的可见光谱带。' },
  screen: { name: '光谱屏（带光强传感器）', short: '光谱屏', desc: '竖直白屏承接色散后的光谱；光强传感器沿屏测量各波长光的强弱，把数据送给采集仪。' },
  host: { name: '数据采集仪（温控电源）', short: '数据采集仪', desc: '控制黑体炉温度并显示 T、λ_m、相对总辐射功率 M/M☉，同时绘制 M_λ–λ 光谱曲线。' },
}
const ORDER_TEXT = '① 黑体辐射源 → ② 分光三棱镜 → ③ 光谱屏 → ④ 数据采集仪'
const NEXT_BTN = { source: '装「黑体辐射源」', prism: '装「分光三棱镜」', screen: '装「光谱屏」', host: '装「数据采集仪」' }
const INSTALL_MSG = {
  source: '✓ 黑体辐射源装好了 —— 电加热小孔空腔炉：小孔射出的辐射只由炉温 T 决定（近似黑体）。它现在设成 5800 K（太阳表面温度），小孔发暖白光。',
  prism: '✓ 分光三棱镜装好了 —— 放在出射光正前方：复色光进入棱镜后按波长展开，紫光偏折最大、红光最小。',
  screen: '✓ 光谱屏装好了 —— 竖直白屏承接色散后的光谱，光强传感器对准峰值波长 λ_m，把各波长的强弱送入采集仪。',
  host: '✓ 数据采集仪装好了！温控电源已经连到黑体炉和光强传感器。',
}
const READY_MSG = '✓ 四件器材全部装好！先保持默认 T = 5800 K（太阳表面温度）拖一拖温度滑块看曲线怎样变；再点「▶ 开始升温测量」自动把黑体从 1000 K 升到 8000 K，记录各温度下的峰值波长 λ_m 和相对总辐射功率 M/M☉。'
const INIT_MSG = '按顺序装配：① 黑体辐射源 → ② 分光三棱镜 → ③ 光谱屏 → ④ 数据采集仪（点右侧橙色「▶」按钮，或点画布上亮着的虚线框）。装好后研究黑体辐射光谱随温度的变化。'
const RUN_MSG = '正在升温测量：黑体从 1000 K 升到 8000 K（慢动示意 10.5 s）—— 盯住曲线：温度升高时整条曲线抬高、峰值向短波（左）移动；升到 2000 / 4000 / 6000 / 8000 K 时自动记录一组数据。'

const GHOST_RECT = {
  source: [-254, 14, 124, 124],
  prism: [-122, 4, 76, 110],
  screen: [16, 12, 70, 160],
  host: [239, 22, 190, 152],
}
const GHOST_TXT = {
  source: ['黑体辐射源', '点这里安装 ①'],
  prism: ['分光三棱镜', '点这里安装 ②'],
  screen: ['光谱屏', '光强传感器 · 点这里装 ③'],
  host: ['数据采集仪', '点这里安装 ④'],
}
const GHOST_COL = { source: '#FFB74D', prism: '#FFB74D', screen: '#FFB74D', host: '#FFB74D' }

const clamp01 = v => Math.max(0, Math.min(1, v))
const clampT = v => Math.max(T_MIN, Math.min(T_MAX, Math.round(v / T_STEP) * T_STEP))
const fmtPeak = T => String(Math.round(wienPeakNm(T)))
const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`

/* 光谱屏上的位置：波长越短偏折越大 → 越靠下（屏上端红、下端紫） */
function screenY(lam) {
  const l = Math.max(VIS_MIN, Math.min(VIS_MAX, lam))
  return SCREEN.top + ((VIS_MAX - l) / (VIS_MAX - VIS_MIN)) * (SCREEN.bot - SCREEN.top)
}

/* ============================================================
 * 状态与文案
 * ============================================================ */
function makeRecord(T) {
  return { T, lam: wienPeakNm(T), prod: wienProduct(T), rel: relativePower(T) }
}

function makeState() {
  return {
    phase: 'build',
    installed: { source: false, prism: false, screen: false, host: false },
    T: T_DEFAULT, // 当前温度（升温过程中实时变化）
    running: false,
    completed: false,
    t: 0, // 升温演示计时（0..SWEEP_DUR）
    clock: 0,
    records: [], // 已记录的 {T, lam, prod, rel}
    pending: [], // 尚未到达的记录温度点
    msg: INIT_MSG,
  }
}

/** 复位运行态：keepT=true 保留当前 T（手动调温 / 回到起点），否则 T 从 1000 K 重新升温并安排四个记录点 */
function resetRun(s, keepT) {
  s.running = false
  s.completed = false
  s.t = 0
  s.records = []
  s.pending = keepT ? [] : RECORD_TS.slice()
  if (!keepT) s.T = T_MIN
}

function conclusionText(s) {
  const r = s.records
  if (r.length < 2) return ''
  const a = r[0]
  const b = r[r.length - 1]
  const b2 = r[1]
  return `① 升温使光谱曲线整体抬高、峰值向短波（左）移动：λ_m 由 ${a.T} K 的 ${a.lam.toFixed(0)} nm 移到 ${b.T} K 的 ${b.lam.toFixed(0)} nm；② ${r.length} 组数据的 λ_m·T 都等于 2.898×10⁶ nm·K —— 维恩位移定律 λ_m·T = b；③ 相对总功率 M/M☉ 由 ${fmtPower(a.rel)} 增至 ${fmtPower(b.rel)}：${a.T}→${b2.T} K 温度×2，功率 ${fmtPower(a.rel)}→${fmtPower(b2.rel)}（×16 = 2⁴）—— 斯特藩–玻尔兹曼定律 M = σT⁴；④ 温度越高，辐射总功率越大、峰值越靠短波 —— 所以加热的铁块先暗红、再橙黄、最后白亮。`
}

function doneMsg(s) {
  const r = s.records
  if (r.length < 2) return '测量完成。'
  const a = r[0]
  const b = r[r.length - 1]
  return `测量完成：黑体从 1000 K 升到 8000 K（慢动示意 ${SWEEP_DUR} s），自动记录 ${r.length} 组数据（${r.map(x => x.T).join(' / ')} K）。${a.T}→${b.T} K：峰值波长 λ_m 由 ${a.lam.toFixed(0)} nm 左移到 ${b.lam.toFixed(0)} nm，λ_m·T 始终 ≈ 2.898×10⁶ nm·K（维恩位移定律）；相对总辐射功率由 ${fmtPower(a.rel)} 增大到 ${fmtPower(b.rel)}（温度每翻一倍功率变为 16 倍，M = σT⁴）。见结论。`
}

function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「黑体辐射源」' : `🔧 装配中（${n}/4）`
  }
  if (s.running) return '⏱ 正在升温测量…'
  if (s.completed) return '✓ 测量完成 · 4 组数据'
  if (s.t > 0) return '⏸ 已暂停升温'
  return '✓ 已装好 · 待测量'
}

function summaryText(s) {
  if (s.phase === 'build') return `按顺序装配 4 件器材：${ORDER_TEXT}（点橙色按钮，或点画布上亮着的虚线框）`
  const T = Math.round(s.T)
  const lam = fmtPeak(s.T)
  const rel = relativePower(s.T)
  if (s.running) return `升温中 T = ${T} K：λ_m = ${lam} nm，相对总功率 ${fmtPower(rel)} —— 峰向左移、曲线变高变尖`
  if (s.completed) return '测量完成：2000→8000 K，λ_m 1449→362 nm（峰值向短波移动），λ_m·T 恒为 2.898×10⁶ nm·K；T 翻倍总功率 ×16 —— 维恩位移定律 + M = σT⁴'
  if (s.t > 0) return `已暂停在 T = ${T} K（${colorLabel(s.T)}）：λ_m = ${lam} nm，M/M☉ = ${fmtPower(rel)} —— 点「▶ 继续升温」接着升到 8000 K`
  return `T = ${T} K（${colorLabel(s.T)}）：λ_m = ${lam} nm，M/M☉ = ${fmtPower(rel)} —— 拖温度滑块看曲线怎样变；点「▶ 开始升温测量」记录数据`
}

/* ---------------- 画布小工具 ---------------- */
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

/* ---------------- 场景底板 ---------------- */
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
  txt(ctx, '黑体辐射实验台 · 侧视示意（1 px ≈ 1.8 mm：黑体炉约 19×17 cm、光谱屏高约 26 cm；三棱镜为看清画大了一些）· 温度 1000–8000 K 为理想黑体模型设定', MAT.x1 - 10, MAT.y1 + 30, { fs: 7.8, color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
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
 * 顶部两张卡：光谱曲线 + 读数
 * ============================================================ */
function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  const T = s.T
  const rgb = blackbodyRGB(T)
  txt(ctx, '黑体辐射光谱 M_λ(λ)：纵轴相对强度（峰值 = 1），彩色带为可见光 380–780 nm', c.x + 10, c.y + 11, { fs: fitFs(ctx, '黑体辐射光谱 M_λ(λ)：纵轴相对强度（峰值 = 1），彩色带为可见光 380–780 nm', c.w - 100, 7.4, 700), color: '#DCE8F0', weight: 700 })
  txt(ctx, `T = ${Math.round(T)} K`, c.x + c.w - 10, c.y + 11, { fs: 8.4, color: rgbStr(rgb, 0.25), weight: 800, align: 'right' })
  const B = CHART_BOX
  const X = lam => B.x0 + (Math.max(0, Math.min(LAM_MAX, lam)) / LAM_MAX) * (B.x1 - B.x0)
  const Y = v => B.y1 - clamp01(v) * (B.y1 - B.y0)

  // 可见光带：淡彩竖条（380–780 nm）+ 轴线上方的彩色条
  ctx.save()
  for (let lam = VIS_MIN; lam < VIS_MAX; lam += 10) {
    const [r, g, b] = spectralRGB(lam + 5)
    ctx.fillStyle = `rgba(${r},${g},${b},0.13)`
    const x0 = X(lam)
    const x1 = X(lam + 10)
    ctx.fillRect(x0, B.y0 - 3, Math.max(1, x1 - x0 + 0.5), B.y1 - B.y0 + 3)
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(x0, B.y1 - 1, Math.max(1, x1 - x0 + 0.5), 3)
  }
  ctx.restore()

  // 坐标轴 + 刻度
  ctx.strokeStyle = 'rgba(150,180,200,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 3)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  for (const [v, l] of [[0, '0'], [0.5, '0.5'], [1, '1']]) {
    const y = Y(v)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,180,200,0.28)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    txt(ctx, l, B.x0 - 4, y, { fs: 6.4, color: 'rgba(160,185,200,0.85)', align: 'right' })
  }
  for (let lam = 0; lam <= LAM_MAX; lam += 500) {
    const x = X(lam)
    ctx.strokeStyle = 'rgba(150,180,200,0.5)'
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 2.5)
    ctx.stroke()
    txt(ctx, String(lam), x, B.y1 + 9, { fs: 6.2, color: 'rgba(160,185,200,0.85)', align: lam === 0 ? 'left' : lam === LAM_MAX ? 'right' : 'center' })
  }

  // 普朗克曲线（峰值归一）：填充 + 外发光 + 主线
  const lams = []
  for (let lam = 30; lam <= 1200; lam += 6) lams.push(lam)
  for (let lam = 1230; lam <= LAM_MAX; lam += 25) lams.push(lam)
  const trace = () => {
    ctx.beginPath()
    lams.forEach((lam, i) => {
      const x = X(lam)
      const y = Y(planckRel(lam, T))
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
  }
  // 填充（曲线下方面积）
  trace()
  ctx.lineTo(X(LAM_MAX), B.y1)
  ctx.lineTo(X(30), B.y1)
  ctx.closePath()
  const grad = ctx.createLinearGradient(0, B.y0, 0, B.y1)
  grad.addColorStop(0, rgba(rgb, 0.42))
  grad.addColorStop(1, rgba(rgb, 0.03))
  ctx.fillStyle = grad
  ctx.fill()
  // 发光 + 主线
  trace()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.save()
  ctx.globalAlpha = 0.28
  ctx.strokeStyle = rgbStr(rgb, 0.1)
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.restore()
  trace()
  ctx.strokeStyle = rgbStr(rgb, 0.18)
  ctx.lineWidth = 1.8
  ctx.stroke()

  // 峰值标记：竖虚线 + 圆点 + 标签
  const lm = wienPeakNm(T)
  const px = X(Math.min(lm, LAM_MAX))
  const py = Y(1)
  ctx.save()
  ctx.setLineDash([3, 2.5])
  ctx.strokeStyle = 'rgba(255,224,130,0.6)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px, py + 3)
  ctx.lineTo(px, B.y1)
  ctx.stroke()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(px, py, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = rgbStr(rgb, 0.1)
  ctx.lineWidth = 1.3
  ctx.stroke()
  const mid = (B.x0 + B.x1) / 2
  const chipX = px < mid ? px + 56 : px - 56
  miniChip(ctx, `λ_m = ${fmtPeak(T)} nm`, Math.max(B.x0 + 42, Math.min(B.x1 - 42, chipX)), B.y1 - 7.5, { fs: 6.8, color: '#FFE082', bg: 'rgba(8,18,27,0.92)', stroke: 'rgba(255,213,79,0.45)', pad: 5 })
}

function drawReadCard(ctx, s) {
  const c = READ
  drawDarkCard(ctx, c)
  const T = s.T
  const rgb = blackbodyRGB(T)
  const rel = relativePower(T)
  const cells = [
    { label: '温度 T', value: `${Math.round(T)} K`, color: '#FF8A65' },
    { label: '峰值波长 λ_m', value: `${fmtPeak(T)} nm`, color: '#FFD54F' },
    { label: '相对总功率 M/M☉', value: fmtPower(rel), color: '#81C784' },
    { label: 'λ_m·T (nm·K)', value: `2.898×10⁶`, color: '#4DD0E1' },
  ]
  const gap = 5
  const cw = (c.w - 20 - gap * 3) / 4
  cells.forEach((cell, i) => {
    const x = c.x + 10 + i * (cw + gap)
    const y = c.y + 8
    rr(ctx, x, y, cw, 46, 6)
    ctx.fillStyle = 'rgba(22,38,52,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,150,180,0.28)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, cell.label, x + cw / 2, y + 11, { fs: 6.8, color: 'rgba(160,190,210,0.9)', align: 'center', weight: 700 })
    const fs = cell.value.length > 7 ? 9.2 : 11
    txt(ctx, cell.value, x + cw / 2, y + 31, { fs, color: cell.color, align: 'center', weight: 800 })
  })
  // 底部：颜色色块 + 描述 + 恒定乘积提示
  const by = c.y + c.h - 15
  ctx.beginPath()
  ctx.arc(c.x + 18, by, 5, 0, Math.PI * 2)
  ctx.fillStyle = rgbStr(rgb)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, `辐射颜色：${colorLabel(T)}`, c.x + 29, by, { fs: 8, color: '#E6EEF2', weight: 700 })
  txt(ctx, 'M/M☉：相对 5800 K 的总功率', c.x + c.w - 10, by, { fs: 6.6, color: 'rgba(160,190,210,0.8)', align: 'right', weight: 600 })
}

/* ============================================================
 * 器材 ① 黑体辐射源
 * ============================================================ */
function drawSource(ctx, s, clock) {
  const T = s.T
  const rgb = blackbodyRGB(T)
  const heat = clamp01((T - T_MIN) / (T_MAX - T_MIN))
  txt(ctx, '① 黑体辐射源（电加热小孔空腔）', -308, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })

  // 底座
  const base = ctx.createLinearGradient(0, 54, 0, 64)
  base.addColorStop(0, '#8B9AA5')
  base.addColorStop(1, '#3E4C56')
  rr(ctx, -310, 54, 114, 9, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()

  // 炉体
  const body = ctx.createLinearGradient(-306, 0, -214, 0)
  body.addColorStop(0, '#5F6E79')
  body.addColorStop(0.32, '#93A2AD')
  body.addColorStop(0.62, '#6C7B86')
  body.addColorStop(1, '#3C4953')
  rr(ctx, -306, -30, 92, 86, 7)
  ctx.fillStyle = body
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 炉体顶部散热条
  rr(ctx, -298, -25, 76, 4, 2)
  ctx.fillStyle = 'rgba(30,42,52,0.55)'
  ctx.fill()

  // 炉体前面的观察窗（内部加热腔发光，随温度变亮变白）
  rr(ctx, -298, -16, 22, 42, 4)
  ctx.fillStyle = '#120C09'
  ctx.fill()
  ctx.save()
  rr(ctx, -298, -16, 22, 42, 4)
  ctx.clip()
  const win = ctx.createRadialGradient(-287, 5, 1, -287, 5, 20)
  win.addColorStop(0, rgba(rgb, 0.30 + 0.65 * heat))
  win.addColorStop(1, rgba(rgb, 0.05))
  ctx.fillStyle = win
  ctx.fillRect(-298, -16, 22, 42)
  ctx.restore()
  ctx.strokeStyle = 'rgba(160,180,195,0.45)'
  ctx.lineWidth = 1
  rr(ctx, -298, -16, 22, 42, 4)
  ctx.stroke()

  // 炉体上的文字：标题 + 深色显示窗（T 与辐射颜色）
  txt(ctx, '黑体炉', -246, -19, { fs: 7.4, color: '#23313B', weight: 800, align: 'center' })
  rr(ctx, -272, -11, 52, 30, 3.5)
  ctx.fillStyle = 'rgba(10,19,26,0.86)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(170,190,205,0.35)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, `T = ${Math.round(T)} K`, -246, 0, { fs: 7.4, color: rgbStr(rgb, 0.4), weight: 800, align: 'center' })
  txt(ctx, colorLabel(T), -246, 12, { fs: 6.2, color: '#DCE6EC', weight: 700, align: 'center' })

  // 准直出射管
  const snout = ctx.createLinearGradient(0, 3, 0, 17)
  snout.addColorStop(0, '#9AA8B2')
  snout.addColorStop(0.5, '#6B7A85')
  snout.addColorStop(1, '#3A4751')
  rr(ctx, -214, 3, 16, 14, 3)
  ctx.fillStyle = snout
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()

  // 小孔发光：光晕 + 小孔（炉内壁黑体颜色）
  const { x: ax, y: ay } = APERTURE
  const pulse = s.running ? 0.05 * Math.sin(clock * 6) : 0
  const glowR = 26 + 20 * heat + pulse * 20
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const glow = ctx.createRadialGradient(ax, ay, 1, ax, ay, glowR)
  glow.addColorStop(0, rgba(rgb, 0.22 + 0.5 * heat))
  glow.addColorStop(0.45, rgba(rgb, 0.10 + 0.22 * heat))
  glow.addColorStop(1, rgba(rgb, 0))
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(ax, ay, glowR, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(ax, ay, 6.4, 0, Math.PI * 2)
  ctx.fillStyle = '#141C22'
  ctx.fill()
  ctx.strokeStyle = '#7C8B96'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(ax, ay, 4.5, 0, Math.PI * 2)
  ctx.fillStyle = rgbStr(rgb, 0.08)
  ctx.fill()
  if (heat > 0.35) {
    ctx.beginPath()
    ctx.arc(ax, ay, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * heat})`
    ctx.fill()
  }
}

/* ============================================================
 * 器材 ② 分光三棱镜
 * ============================================================ */
function drawPrism(ctx, _s, _clock) {
  txt(ctx, '② 分光三棱镜', -146, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  // 底座 + 立柱 + 托盘
  const base = ctx.createLinearGradient(0, 54, 0, 64)
  base.addColorStop(0, '#8B9AA5')
  base.addColorStop(1, '#3E4C56')
  rr(ctx, -146, 54, 52, 9, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()
  const rod = ctx.createLinearGradient(-123, 0, -117, 0)
  rod.addColorStop(0, '#4E5D68')
  rod.addColorStop(0.45, '#B0BEC5')
  rod.addColorStop(1, '#3E4B55')
  rr(ctx, -123.5, 19, 5.5, 36, 2)
  ctx.fillStyle = rod
  ctx.fill()
  rr(ctx, -144, 13, 48, 6.5, 2)
  ctx.fillStyle = '#6B7A85'
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()

  // 玻璃三棱镜（等边三角形，顶点朝上）
  const { apex, bl, br } = PRISM_VERT
  ctx.beginPath()
  ctx.moveTo(apex[0], apex[1])
  ctx.lineTo(bl[0], bl[1])
  ctx.lineTo(br[0], br[1])
  ctx.closePath()
  const glass = ctx.createLinearGradient(-142, 10, -102, -22)
  glass.addColorStop(0, 'rgba(214,240,255,0.62)')
  glass.addColorStop(0.45, 'rgba(150,205,245,0.34)')
  glass.addColorStop(1, 'rgba(240,250,255,0.70)')
  ctx.fillStyle = glass
  ctx.fill()
  ctx.strokeStyle = 'rgba(200,235,255,0.92)'
  ctx.lineWidth = 1.3
  ctx.lineJoin = 'round'
  ctx.stroke()
  // 玻璃高光
  ctx.beginPath()
  ctx.moveTo(-130, -11)
  ctx.lineTo(-138.5, 5)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.4
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-112, -10)
  ctx.lineTo(-105.5, 4)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 棱镜在托盘上的淡淡倒影
  ctx.beginPath()
  ctx.moveTo(-142, 13.4)
  ctx.lineTo(-102, 13.4)
  ctx.strokeStyle = 'rgba(200,235,255,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
}

/* ============================================================
 * 器材 ③ 光谱屏 + 光强传感器
 * ============================================================ */
function drawScreen(ctx, s, _clock) {
  txt(ctx, '③ 光谱屏 + 光强传感器', 0, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  // 支架
  const base = ctx.createLinearGradient(0, 90, 0, 97)
  base.addColorStop(0, '#8B9AA5')
  base.addColorStop(1, '#3E4C56')
  rr(ctx, 0, 90, 36, 7, 2.5)
  ctx.fillStyle = base
  ctx.fill()
  const rod = ctx.createLinearGradient(14, 0, 20, 0)
  rod.addColorStop(0, '#4E5D68')
  rod.addColorStop(0.45, '#B0BEC5')
  rod.addColorStop(1, '#3E4B55')
  rr(ctx, 15, 84, 5, 7, 1.5)
  ctx.fillStyle = rod
  ctx.fill()
  // 背板 + 白色屏面
  rr(ctx, 7, SCREEN.top - 3, 22, SCREEN.bot - SCREEN.top + 6, 2.5)
  ctx.fillStyle = '#22303B'
  ctx.fill()
  ctx.strokeStyle = 'rgba(130,160,180,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  const panel = ctx.createLinearGradient(SCREEN.x, 0, SCREEN.x + SCREEN.w, 0)
  panel.addColorStop(0, '#DCE6EC')
  panel.addColorStop(0.5, '#B4C2CC')
  panel.addColorStop(1, '#8496A2')
  rr(ctx, SCREEN.x, SCREEN.top, SCREEN.w, SCREEN.bot - SCREEN.top, 1.5)
  ctx.fillStyle = panel
  ctx.fill()

  // 光强传感器（对准峰值波长 λ_m 在屏上的位置；不可见时停在相应一端）
  const lm = wienPeakNm(s.T)
  const ys = screenY(lm)
  const sx = 28
  const sy = Math.max(SCREEN.top + 8, Math.min(SCREEN.bot - 8, ys))
  rr(ctx, sx, sy - 5.5, 17, 11, 2.5)
  const sb = ctx.createLinearGradient(0, sy - 5.5, 0, sy + 5.5)
  sb.addColorStop(0, '#465866')
  sb.addColorStop(1, '#1F2B35')
  ctx.fillStyle = sb
  ctx.fill()
  ctx.strokeStyle = '#8FA8B8'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(sx + 1.2, sy, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#FFD54F'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(sx + 12.5, sy, 1.3, 0, Math.PI * 2)
  ctx.fillStyle = '#69F0AE'
  ctx.fill()
}

/* ============================================================
 * 器材 ④ 数据采集仪（温控电源）
 * ============================================================ */
function drawHost(ctx, s, _clock) {
  const h = HOST
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  rr(ctx, h.x, h.y, h.w, h.h, 8)
  const shell = ctx.createLinearGradient(h.x, h.y, h.x + h.w, h.y + h.h)
  shell.addColorStop(0, '#E3E8EC')
  shell.addColorStop(0.5, '#B4C0C8')
  shell.addColorStop(1, '#7D8B96')
  ctx.fillStyle = shell
  ctx.fill()
  ctx.restore()
  rr(ctx, h.x, h.y, h.w, h.h, 8)
  ctx.strokeStyle = '#46545F'
  ctx.lineWidth = 1.2
  ctx.stroke()

  const pn = { x: h.x + 7, y: h.y + 7, w: h.w - 14, h: h.h - 14 }
  rr(ctx, pn.x, pn.y, pn.w, pn.h, 5)
  const pg = ctx.createLinearGradient(0, pn.y, 0, pn.y + pn.h)
  pg.addColorStop(0, '#1C2A36')
  pg.addColorStop(1, '#0E161D')
  ctx.fillStyle = pg
  ctx.fill()

  // 标题 + 电源指示灯
  txt(ctx, 'BB-01 黑体辐射实验仪', pn.x + 8, pn.y + 11, { fs: 7.2, color: '#B0BEC5', weight: 700 })
  ctx.beginPath()
  ctx.arc(pn.x + pn.w - 12, pn.y + 11, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = '#69F0AE'
  ctx.fill()

  // 数码显示窗
  const T = s.T
  const rel = relativePower(T)
  const dsp = { x: pn.x + 7, y: pn.y + 21, w: 104, h: 68 }
  rr(ctx, dsp.x, dsp.y, dsp.w, dsp.h, 3)
  ctx.fillStyle = '#04100C'
  ctx.fill()
  ctx.strokeStyle = '#1B3A2E'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, `T = ${Math.round(T)} K`, dsp.x + 6, dsp.y + 14, { fs: 12.5, color: '#69F0AE', weight: 800 })
  txt(ctx, `λ_m = ${fmtPeak(T)} nm`, dsp.x + 6, dsp.y + 33, { fs: 9.4, color: '#FFD54F', weight: 700 })
  txt(ctx, `M/M☉ = ${fmtPower(rel)}`, dsp.x + 6, dsp.y + 48, { fs: 9.4, color: '#81C784', weight: 700 })
  txt(ctx, '温控 1000–8000 K（示意）', dsp.x + 6, dsp.y + 61, { fs: 6.0, color: 'rgba(150,180,195,0.8)', weight: 600 })

  // 电源开关
  const pwr = { x: dsp.x + dsp.w + 7, y: dsp.y + 2, w: 34, h: 17 }
  const pwg = ctx.createLinearGradient(0, pwr.y, 0, pwr.y + pwr.h)
  pwg.addColorStop(0, '#FF6F60')
  pwg.addColorStop(0.5, '#E53935')
  pwg.addColorStop(1, '#9E1C18')
  rr(ctx, pwr.x, pwr.y, pwr.w, pwr.h, 3)
  ctx.fillStyle = pwg
  ctx.fill()
  ctx.strokeStyle = '#5E100D'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, 'POWER', pwr.x + pwr.w / 2, pwr.y + pwr.h / 2 + 0.5, { fs: 5.6, color: '#FFFFFF', weight: 800, align: 'center' })

  // 温度旋钮（随 T 旋转：1000 K → −135°，8000 K → +135°）
  const kx = pwr.x + pwr.w / 2
  const ky = pwr.y + 42
  const ang = (-135 + (clamp01((T - T_MIN) / (T_MAX - T_MIN)) * 270)) * (Math.PI / 180)
  const kr = 10.5
  const kn = ctx.createRadialGradient(kx - 3, ky - 3, 1, kx, ky, kr)
  kn.addColorStop(0, '#6C7D8B')
  kn.addColorStop(0.6, '#33424E')
  kn.addColorStop(1, '#141C23')
  ctx.beginPath()
  ctx.arc(kx, ky, kr, 0, Math.PI * 2)
  ctx.fillStyle = kn
  ctx.fill()
  ctx.strokeStyle = '#0A1116'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(kx + Math.sin(ang) * 3, ky - Math.cos(ang) * 3)
  ctx.lineTo(kx + Math.sin(ang) * (kr - 1.6), ky - Math.cos(ang) * (kr - 1.6))
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.stroke()
  txt(ctx, '温度旋钮', kx, ky + 17, { fs: 6.0, color: 'rgba(160,190,205,0.85)', align: 'center', weight: 600 })

  // 底部：辐射颜色色块 + 描述 + 说明
  const rgb = blackbodyRGB(T)
  rr(ctx, pn.x + 8, pn.y + 95, 26, 13, 3)
  ctx.fillStyle = rgbStr(rgb)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, `辐射颜色：${colorLabel(T)}`, pn.x + 40, pn.y + 101.5, { fs: 7.8, color: '#E6EEF2', weight: 700 })
  txt(ctx, '温控电源 → 加热丝 → 小孔空腔升温', pn.x + 8, pn.y + 115, { fs: 6.2, color: 'rgba(176,196,208,0.82)', weight: 600 })
}

/* ============================================================
 * 光路：入射光束 → 棱镜色散 → 光谱屏上的彩带
 * ============================================================ */
function drawOptics(ctx, s) {
  const T = s.T
  const heat = clamp01((T - T_MIN) / (T_MAX - T_MIN))
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // 入射光（小孔 → 棱镜左面）：颜色 = 炉色（偏白以可见）
  const bc = blackbodyRGB(T)
  const beamA = 0.32 + 0.4 * heat
  ctx.strokeStyle = rgba(bc, beamA * 0.55)
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(APERTURE.x + 3, APERTURE.y)
  ctx.lineTo(BEAM_IN.x, BEAM_IN.y)
  ctx.stroke()
  ctx.strokeStyle = rgba([255, 246, 232].map((v, i) => Math.round(v * 0.75 + bc[i] * 0.25)), beamA + 0.25)
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(APERTURE.x + 3, APERTURE.y)
  ctx.lineTo(BEAM_IN.x, BEAM_IN.y)
  ctx.stroke()

  // 棱镜内部光程（很淡的白光）
  ctx.strokeStyle = 'rgba(255,250,240,0.22)'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(BEAM_IN.x, BEAM_IN.y)
  ctx.lineTo(PRISM_OUT.x, PRISM_OUT.y)
  ctx.stroke()

  // 色散光束（可见光 410–690 nm）：亮度 ∝ 该波长的相对谱强度 planckRel(λ, T)
  for (let lam = 410; lam <= 690; lam += 10) {
    const b = planckRel(lam, T)
    const a = 0.02 + 0.62 * Math.pow(b, 0.75)
    const [r, g, bl] = spectralRGB(lam)
    const yEnd = screenY(lam)
    ctx.strokeStyle = `rgba(${r},${g},${bl},${a * 0.5})`
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(PRISM_OUT.x, PRISM_OUT.y)
    ctx.lineTo(SCREEN.x + 1, yEnd)
    ctx.stroke()
    ctx.strokeStyle = `rgba(${r},${g},${bl},${Math.min(1, a + 0.12)})`
    ctx.lineWidth = 1.0
    ctx.beginPath()
    ctx.moveTo(PRISM_OUT.x, PRISM_OUT.y)
    ctx.lineTo(SCREEN.x + 1, yEnd)
    ctx.stroke()
  }

  // 光谱屏上的彩带：从红（上）到紫（下），亮度 ∝ 相对谱强度
  for (let lam = VIS_MIN + 2; lam <= VIS_MAX - 2; lam += 4) {
    const b = clamp01(planckRel(lam, T))
    const a = 0.03 + 0.9 * b
    const [r, g, bl] = spectralRGB(lam)
    const y1 = screenY(lam - 2)
    const y2 = screenY(lam + 2)
    const top = Math.min(y1, y2)
    const hh = Math.abs(y2 - y1) + 0.6
    ctx.fillStyle = `rgba(${r},${g},${bl},${a})`
    ctx.fillRect(SCREEN.x + 1, top, SCREEN.w - 2, hh)
  }
  ctx.restore()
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
  // ① 黑体辐射源
  if (s.installed.source) drawSource(ctx, s, clock)
  else if (showGhost('source')) drawGhostBox(ctx, GHOST_RECT.source, GHOST_TXT.source, clock, GHOST_COL.source)
  // ② 分光三棱镜
  if (s.installed.prism) drawPrism(ctx, s, clock)
  else if (showGhost('prism')) drawGhostBox(ctx, GHOST_RECT.prism, GHOST_TXT.prism, clock, GHOST_COL.prism)
  // ③ 光谱屏 + 光强传感器
  if (s.installed.screen) drawScreen(ctx, s, clock)
  else if (showGhost('screen')) drawGhostBox(ctx, GHOST_RECT.screen, GHOST_TXT.screen, clock, GHOST_COL.screen)
  // ④ 数据采集仪
  if (s.installed.host) drawHost(ctx, s, clock)
  else if (showGhost('host')) drawGhostBox(ctx, GHOST_RECT.host, GHOST_TXT.host, clock, GHOST_COL.host)
  // 运行态：光路与色散光谱（画在器材之上：屏上彩带、棱镜出射光）
  if (s.phase === 'run') drawOptics(ctx, s)
  drawFooter(ctx, s)
}

/* ---- 侧栏器材缩略图（96×44 设计尺寸） ---- */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'source') {
    const g = ctx.createLinearGradient(-26, -14, -26, 14)
    g.addColorStop(0, '#93A2AD')
    g.addColorStop(0.6, '#5F6E79')
    g.addColorStop(1, '#3C4953')
    rr(ctx, -28, -15, 36, 28, 4)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#232F38'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -25, -10, 10, 16, 2)
    ctx.fillStyle = '#FF7043'
    ctx.fill()
    rr(ctx, 8, -4, 8, 8, 2)
    ctx.fillStyle = '#6B7A85'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(18, 0, 7, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,236,200,0.35)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(18, 0, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = '#FFF3E0'
    ctx.fill()
  } else if (kind === 'prism') {
    rr(ctx, -16, 14, 32, 4, 1.5)
    ctx.fillStyle = '#7C8B96'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(0, -17)
    ctx.lineTo(-15, 12)
    ctx.lineTo(15, 12)
    ctx.closePath()
    const gg = ctx.createLinearGradient(-14, 10, 12, -14)
    gg.addColorStop(0, 'rgba(150,205,245,0.75)')
    gg.addColorStop(1, 'rgba(240,250,255,0.9)')
    ctx.fillStyle = gg
    ctx.fill()
    ctx.strokeStyle = '#B3E5FC'
    ctx.lineWidth = 1.2
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-9, -8)
    ctx.lineTo(-12, 3)
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 1.2
    ctx.stroke()
  } else if (kind === 'screen') {
    rr(ctx, -18, -17, 20, 34, 2.5)
    ctx.fillStyle = '#22303B'
    ctx.fill()
    const sg = ctx.createLinearGradient(0, -14, 0, 14)
    sg.addColorStop(0, '#FF5252')
    sg.addColorStop(0.25, '#FFD740')
    sg.addColorStop(0.5, '#69F0AE')
    sg.addColorStop(0.75, '#40C4FF')
    sg.addColorStop(1, '#B388FF')
    rr(ctx, -15, -14, 14, 28, 1.5)
    ctx.fillStyle = sg
    ctx.fill()
    rr(ctx, 6, -4, 14, 8, 2)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(7, 0, 1.8, 0, Math.PI * 2)
    ctx.fillStyle = '#FFD54F'
    ctx.fill()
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
    ctx.fillStyle = '#16232E'
    ctx.fill()
    rr(ctx, -21, -10, 27, 15, 2)
    ctx.fillStyle = '#04100C'
    ctx.fill()
    txt(ctx, '5800', -7.5, -2.5, { fs: 7.6, color: '#69F0AE', weight: 800, align: 'center' })
    rr(ctx, 9, -10, 12, 6, 1.5)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(15, 2, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = '#33424E'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(15, 2)
    ctx.lineTo(17.5, -0.5)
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
    ctx.translate(48, 22)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ============================================================
 * 实验台主组件
 * ============================================================ */
export default function NbBlackbodyLab() {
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

  /* ---- 运行一步：升温 1000→8000 K，到记录点自动记一组数据 ---- */
  function stepRun(s, dt) {
    s.t = Math.min(s.t + dt, SWEEP_DUR)
    s.T = T_MIN + ((T_MAX - T_MIN) * s.t) / SWEEP_DUR
    while (s.pending.length && s.T >= s.pending[0] - 1e-6) {
      const tr = s.pending.shift()
      s.records.push(makeRecord(tr))
    }
    if (s.t >= SWEEP_DUR) {
      s.T = T_MAX
      while (s.pending.length) s.records.push(makeRecord(s.pending.shift()))
      s.running = false
      s.completed = true
      s.msg = doneMsg(s)
    }
  }

  function buildKey(s) {
    return [
      s.phase,
      ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
      s.running ? 1 : 0, s.completed ? 1 : 0,
      Math.round(s.T / 50),
      s.records.length,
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
      s.T = T_DEFAULT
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
      s.msg = `已暂停升温：停在 T = ${Math.round(s.T)} K（λ_m = ${fmtPeak(s.T)} nm，${colorLabel(s.T)}）。点「▶ 继续升温」接着升到 8000 K，或「↺ 回到起点」从 1000 K 重来。`
      bump()
      return
    }
    if (s.completed) {
      resetRun(s, false)
      s.running = true
      s.msg = RUN_MSG
      bump()
      return
    }
    if (s.t === 0) resetRun(s, false) // 从 1000 K 重新开始升温并安排记录点
    s.running = true
    s.msg = RUN_MSG
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s, true)
    s.T = T_MIN
    s.msg = '已回到起点：T = 1000 K（暗红），记录清空（器材与参数区不变）。点「▶ 开始升温测量」重新从 1000 K 升到 8000 K。'
    bump()
  }

  function setT(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const tv = clampT(v)
    if (s.running && Math.abs(tv - s.T) < T_STEP / 2) return // 自动升温时滑块跟随，不打断
    resetRun(s, true)
    s.T = tv
    s.msg = `温度设为 T = ${tv} K（${colorLabel(tv)}）：光谱峰移到 λ_m = ${fmtPeak(tv)} nm，相对总功率 M/M☉ = ${fmtPower(relativePower(tv))}。继续拖滑块看曲线形状怎样变；点「▶ 开始升温测量」自动记录 4 组数据。`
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
  const ck = s.completed
  const conclusion = ck ? conclusionText(s) : ''
  const T = Math.round(s.T)
  const rel = relativePower(s.T)
  const atRest = !s.running && !ck && s.t === 0 && s.records.length === 0 && Math.abs(s.T - T_MIN) < 1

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
            {/* 温度滑块 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>🌡 {compact ? '温度 T' : '温度 T（拖滑块看光谱变化）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{T} K</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="temperature"
                min={T_MIN}
                max={T_MAX}
                step={T_STEP}
                value={T}
                onChange={e => setT(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: 'linear-gradient(90deg, #7f0000 0%, #d84315 16%, #ff8f00 34%, #ffd54f 48%, #fff8e1 62%, #bbdefb 82%, #90caf9 100%)' }}
              />
              <div style={styles.sliderScale}>
                <span>1000 K 暗红</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>{colorLabel(T)}</span>
                <span>8000 K 蓝白</span>
              </div>
            </div>

            {/* 预设温度 */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>⚡ 预设温度（点一下直接看）</div>
              <div style={styles.chipRow}>
                {T_PRESETS.map(t => {
                  const on = !s.running && Math.abs(s.T - t) < 1
                  return (
                    <button
                      key={t}
                      type="button"
                      data-t={t}
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 9.2 } : null) }}
                      onClick={() => setT(t)}
                      title={t === 5800 ? '太阳表面约 5800 K' : `${colorLabel(t)}`}
                    >
                      {t === 5800 ? '5800 ☀' : t}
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
                  ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null),
                }}
                onClick={toggleDrive}
              >
                {s.running ? '■ 暂停升温' : ck ? '↺ 再测一次' : s.t > 0 ? '▶ 继续升温' : '▶ 开始升温测量'}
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
                { label: '温度 T', value: `${T} K`, color: '#E65100' },
                { label: '峰值 λ_m', value: `${fmtPeak(s.T)} nm`, color: '#F9A825' },
                { label: 'M / M☉', value: fmtPower(rel), color: '#2E7D32' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ color: c.color, fontSize: c.value.length > 6 ? (compact ? 9 : 10.5) : compact ? 10 : 12, whiteSpace: 'nowrap' }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 实测记录</span>
                <b style={{ color: ck ? '#2E7D32' : '#90A4AE' }}>{ck ? `${s.records.length}/4 组 ✓` : `已记录 ${s.records.length}/4 组`}</b>
              </div>
              {s.records.length === 0 ? (
                <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 点「▶ 开始升温测量」自动记录 2000 / 4000 / 6000 / 8000 K</span>
              ) : (
                <div style={styles.recTable}>
                  <div style={{ ...styles.recTr, ...styles.recTh }}>
                    <span>T/K</span><span>λ_m/nm</span><span>λ_m·T</span><span>M/M☉</span>
                  </div>
                  {s.records.map(r => (
                    <div key={r.T} style={styles.recTr}>
                      <span style={{ color: '#E65100' }}>{r.T}</span>
                      <span style={{ color: '#B26A00' }}>{r.lam.toFixed(0)}</span>
                      <span style={{ color: '#00838F' }}>{r.prod.toFixed(3)}</span>
                      <span style={{ color: '#2E7D32' }}>{fmtPower(r.rel)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>维恩位移定律</b>：λ_m·T = 2.898×10⁶ nm·K —— 温度越高峰值波长越短。<b>斯特藩–玻尔兹曼定律</b>：M = σT⁴（σ = 5.67×10⁻⁸ W/(m²·K⁴)）—— 温度翻倍总辐射功率变 16 倍。表中 λ_m·T 的单位是 10⁶ nm·K，M/M☉ 是相对 5800 K 的总功率。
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
  slider: { width: '100%', height: 8, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '6px 0 3px', cursor: 'pointer', accentColor: '#FB8C00', border: '1px solid rgba(120,144,156,0.35)' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.6, color: '#90A4AE', gap: 3 },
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
  recTable: { display: 'flex', flexDirection: 'column', fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontSize: 9.2 },
  recTr: { display: 'grid', gridTemplateColumns: '0.85fr 1.05fr 1fr 1.1fr', alignItems: 'center', padding: '1.5px 2px', color: '#37474F', fontWeight: 700, borderTop: '1px solid #EEF2F6' },
  recTh: { color: '#90A4AE', fontSize: 8.2, fontWeight: 700, borderTop: 'none' },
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