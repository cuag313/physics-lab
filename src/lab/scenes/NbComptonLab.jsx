/**
 * NbComptonLab.jsx — Tab2「自己动手」：康普顿散射实验台（康普顿散射 · 光的粒子性）
 *
 * 右侧器材台 4 件器材按顺序装配（1:1 实物还原示意）：
 *   ① 钼靶 X 射线管（Mo Kα，λ₀ = 71.08 pm，17.44 keV，带准直器）→ ② 石墨散射靶（碳，近似自由电子）
 *   → ③ 可旋转探测器臂（NaI(Tl) 闪烁探测器 + 测角仪，θ = 0°–180°）→ ④ 多道能谱仪 MCA（显示 I–λ 能谱）
 *
 * 物理口径（见 comptonModel.js）：
 *   Δλ = λ′ − λ₀ = λc(1 − cosθ)，λc = h/(mₑc) = 2.42631 pm；θ=90° → Δλ = λc，θ=180° → Δλ = 2λc（最大）。
 *   能谱双峰：λ₀ 未偏移峰（与整个碳原子碰撞的相干散射，原子质量 ≫ mₑ，频移可忽略）
 *            + λ′ 康普顿偏移峰（与近乎自由的电子碰撞，峰高按 Klein–Nishina 角分布随 θ 变化）。
 *   能量守恒：E₀ = hc/λ₀ = 17.44 keV → E′ = hc/λ′（变小）+ Eₖ（反冲电子动能）。
 */
import { useEffect, useRef, useState } from 'react'
import {
  LAMBDA0_MO_PM, THETA_MAX, THETA_DEFAULT, THETA_PRESETS, comptonScatter,
  kleinNishinaRatio, lambdaC,
} from './comptonModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"Consolas","Menlo","SFMono-Regular",monospace'

/* ---------------- 布局（设计坐标 720×480，原点居中） ---------------- */
const SPECT = { x: -344, y: -180, w: 392, h: 84 }
const SP = { x0: SPECT.x + 30, x1: SPECT.x + SPECT.w - 12, y0: SPECT.y + 21, y1: SPECT.y + SPECT.h - 17 }
const READC = { x: 58, y: -180, w: 286, h: 84 }
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 }
const MCA = { x: 166, y: -72, w: 166, h: 152 }

/* 散射几何：石墨靶 G 在测角仪圆心；探测器中心位于半径 RD 处、朝靶心 */
const GX = -134
const GY = 30
const RD = 80
const TUBE = { x: -338, y: 12, w: 74, h: 36 }
const BEAM_START = -246 // 准直器出口
const BEAM_Y = GY
const LAM_MIN = 66
const LAM_MAX = 80
const T_ACQ = 2.4 // 采集一次能谱（s）

/* ---------------- 器材 ---------------- */
const ORDER = ['tube', 'target', 'arm', 'mca']
const PART_INFO = {
  tube: { name: '钼靶 X 射线管', short: 'X 射线管', desc: '钼靶 X 射线管（Mo Kα，λ₀ = 71.08 pm，17.44 keV），经准直孔射出一束单色 X 射线' },
  target: { name: '石墨散射靶', short: '石墨靶', desc: '高纯石墨（碳）散射靶：碳原子最外层电子束缚很弱，可看作静止的“自由电子”' },
  arm: { name: '可旋转探测器臂', short: '探测器臂', desc: 'NaI(Tl) 闪烁探测器装在测角仪转臂上，散射角 θ 可在 0°–180° 连续调节' },
  mca: { name: '多道能谱仪', short: '能谱仪', desc: '多道脉冲幅度分析器（MCA）：按脉冲幅度（光子能量）分道计数，显示强度–波长能谱 I–λ' },
}
const ORDER_TEXT = '① 钼靶 X 射线管 → ② 石墨散射靶 → ③ 可旋转探测器臂 → ④ 多道能谱仪'
const NEXT_BTN = { tube: '安装 ① 钼靶 X 射线管', target: '安装 ② 石墨散射靶', arm: '安装 ③ 可旋转探测器臂', mca: '安装 ④ 多道能谱仪' }
/* 虚线框 [cx, cy, w, h]（设计坐标，y 向下为正） */
const GHOST_RECT = {
  tube: [-296, 30, 86, 56],
  target: [-134, 30, 68, 68],
  arm: [-134, -50, 92, 46],
  mca: [249, 4, 166, 152],
}
const GHOST_TXT = {
  tube: ['X 射线管', '点这里安装 ①'],
  target: ['石墨散射靶', '点这里安装 ②'],
  arm: ['探测器臂', '点这里安装 ③'],
  mca: ['多道能谱仪', '点这里安装 ④'],
}
const GHOST_COLOR = '#FFB74D'

/* ---------------- 文案 ---------------- */
const INIT_MSG = `按顺序装配：${ORDER_TEXT}。点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框。装好后拖动散射角 θ（或点角度预设），再点「▶ 采集能谱」，观察 λ₀ 峰旁边长出来的康普顿偏移峰 λ′。`
const INSTALL_MSG = {
  tube: '✓ 钼靶 X 射线管装好了 —— 钼阳极被高速电子轰击，发出单色 Mo Kα X 射线（λ₀ = 71.08 pm，E₀ = hc/λ₀ = 17.44 keV），经准直孔成为一束细平行光。',
  target: '✓ 石墨散射靶装好了 —— 高纯石墨（碳）放在测角仪圆心：碳原子最外层电子结合能只有几十 eV，远小于 17.4 keV 的 X 射线，碰撞时可近似看成静止的“自由电子”。',
  arm: '✓ 可旋转探测器臂装好了 —— NaI(Tl) 闪烁探测器可绕石墨靶在 0°–180° 转动：它面向靶心，接收与入射方向成 θ 角的散射光子，把每个光子变成一次电脉冲。',
  mca: '✓ 多道能谱仪装好了！MCA 按脉冲幅度给光子“按波长分道计数”，屏上画出强度–波长能谱 I–λ：λ₀ 处是未偏移峰，康普顿偏移峰 λ′ 出现在它右侧（波长更长、能量更小）。',
}
const READY_MSG = `✓ 四件器材全部装好！默认散射角 θ = ${THETA_DEFAULT}°：Δλ = λc(1−cosθ) = 2.43 pm，λ′ = λ₀ + Δλ = 73.51 pm，E′ = ${comptonScatter(THETA_DEFAULT).eOutKeV.toFixed(2)} keV，反冲电子获得 Eₖ = ${comptonScatter(THETA_DEFAULT).keKeV.toFixed(2)} keV。点「▶ 采集能谱」测一组：能谱里 λ₀ 峰不动，λ′ 峰随 θ 右移。`
const RUN_MSG = '正在采集能谱：X 射线管轰击阳极发出光子，一部分被石墨中的电子以 θ 角散射进 NaI 探测器，MCA 按波长分道计数。等能谱长满（约 2.4 s 示意）后自动记录数据。'
function thetaMsg(th) {
  const r = comptonScatter(th)
  return `散射角设为 θ = ${th}°：Δλ = λc(1−cosθ) = ${r.dLambdaPm.toFixed(2)} pm，λ′ = λ₀ + Δλ = ${r.lambdaPrimePm.toFixed(2)} pm（E′ = ${r.eOutKeV.toFixed(2)} keV），反冲电子 Eₖ = ${r.keKeV.toFixed(2)} keV、反冲角 φ = ${r.phiDeg.toFixed(1)}°。点「▶ 采集能谱」测一组。`
}
function doneMsg(s) {
  const r = comptonScatter(s.theta)
  const th = r.thetaDeg
  return `本次测量完成（θ = ${th}°）：未偏移峰 λ₀ = ${LAMBDA0_MO_PM.toFixed(2)} pm 不动，康普顿偏移峰 λ′ = ${r.lambdaPrimePm.toFixed(2)} pm，Δλ = λ′ − λ₀ = ${r.dLambdaPm.toFixed(2)} pm；理论值 λc(1−cosθ) = ${(lambdaC() * (1 - Math.cos((th * Math.PI) / 180))).toFixed(2)} pm，与测量一致 ✓。已记入记录表 —— 换一个 θ 再测一组，看 Δλ 是否随 (1−cosθ) 成正比。`
}
function conclusionText(s) {
  const r = comptonScatter(s.theta)
  const th = r.thetaDeg
  const theory = lambdaC() * (1 - Math.cos((th * Math.PI) / 180))
  return `θ = ${th}°：能谱在 λ₀ = ${LAMBDA0_MO_PM.toFixed(2)} pm（未偏移峰，与整体原子散射）右侧出现康普顿偏移峰 λ′ = ${r.lambdaPrimePm.toFixed(2)} pm，Δλ = λ′ − λ₀ = ${r.dLambdaPm.toFixed(2)} pm，与理论值 λc(1−cosθ) = ${theory.toFixed(2)} pm 一致（λc = ${lambdaC().toFixed(3)} pm）—— 散射光子波长变长、能量减小为 E′ = ${r.eOutKeV.toFixed(2)} keV，电子获得反冲动能 Eₖ = ${r.keKeV.toFixed(2)} keV（E₀ = ${r.eInKeV.toFixed(2)} keV）。再换一个 θ 测一组，比较 Δλ 与 (1−cosθ) 是否成正比。`
}
function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「① 钼靶 X 射线管」' : `🔧 装配中（${n}/4）`
  }
  if (s.running) return `📡 正在采集能谱 · ${Math.round(s.acq * 100)}%`
  if (s.completed) return `✓ 测量完成 · Δλ = ${comptonScatter(s.theta).dLambdaPm.toFixed(2)} pm（θ = ${s.theta}°）`
  return '✓ 已装好 · 待采集能谱'
}

/* ---------------- 状态 ---------------- */
function makeState() {
  return {
    phase: 'build',
    installed: { tube: false, target: false, arm: false, mca: false },
    theta: THETA_DEFAULT,
    running: false,
    completed: false,
    acq: 0,
    clock: 0,
    records: [],
    msg: INIT_MSG,
  }
}
function resetAcq(s, keepRecords = true) {
  s.running = false
  s.completed = false
  s.acq = 0
  if (!keepRecords) s.records = []
}
function buildKey(s) {
  return [
    s.phase,
    ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
    s.theta,
    s.running ? 1 : 0,
    s.completed ? 1 : 0,
    Math.round(s.acq * 40),
    s.records.length,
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
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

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
  const foot = '① 钼靶 X 射线管（Mo Kα λ₀ = 71.08 pm，17.44 keV）· ② 石墨散射靶（碳）· ③ 可旋转探测器臂（NaI(Tl) 闪烁探测器，θ = 0°–180°）· ④ 多道能谱仪 MCA —— 能谱：λ₀ 未偏移峰（与整体原子散射）+ λ′ 康普顿偏移峰（与近乎自由的电子散射），Δλ = λc(1−cosθ)'
  txt(ctx, foot, MAT.x1 - 10, MAT.y1 + 30, { fs: fitFs(ctx, foot, 664, 7.2, 700), color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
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
 * 顶部左卡：能谱 I–λ（双峰）
 * ============================================================ */
const pxLam = l => SP.x0 + ((l - LAM_MIN) / (LAM_MAX - LAM_MIN)) * (SP.x1 - SP.x0)
const pyInt = v => SP.y1 - Math.min(1, Math.max(0, v)) * (SP.y1 - SP.y0) * 0.94

function drawSpectrumCard(ctx, s) {
  const c = SPECT
  drawDarkCard(ctx, c)
  const r = comptonScatter(s.theta)
  const title = '能谱 I–λ：未偏移峰 λ₀（蓝）+ 康普顿偏移峰 λ′（橙）'
  txt(ctx, title, c.x + 8, c.y + 10, { fs: fitFs(ctx, title, c.w - 112, 8.4, 800), color: '#E3F2FD', weight: 800 })
  const right = s.running ? `θ=${s.theta}° · 采集 ${Math.round(s.acq * 100)}%` : `Mo Kα · θ = ${s.theta}°`
  txt(ctx, right, c.x + c.w - 8, c.y + 10, { fs: 7.2, color: '#FFE0B2', weight: 700, align: 'right' })

  // 网格与坐标轴
  ctx.save()
  ctx.strokeStyle = 'rgba(120,160,190,0.16)'
  ctx.lineWidth = 0.8
  for (const v of [0.5, 1]) {
    const y = pyInt(v)
    ctx.beginPath()
    ctx.moveTo(SP.x0, y)
    ctx.lineTo(SP.x1, y)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(180,205,225,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(SP.x0, SP.y1)
  ctx.lineTo(SP.x1, SP.y1)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'I', SP.x0 - 8, SP.y0 + 3, { fs: 6.4, color: '#78909C', weight: 700 })
  for (let l = LAM_MIN; l <= LAM_MAX; l += 2) {
    const x = pxLam(l)
    ctx.strokeStyle = 'rgba(180,205,225,0.45)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(x, SP.y1)
    ctx.lineTo(x, SP.y1 + 2.6)
    ctx.stroke()
    txt(ctx, l === LAM_MAX ? `${l} pm` : String(l), x, SP.y1 + 8.5, { fs: 5.8, color: '#78909C', align: l === LAM_MAX ? 'right' : 'center' })
  }

  // 双峰：未偏移峰固定 λ₀；康普顿偏移峰 λ′ 随 θ 右移，峰高按 Klein–Nishina 变化
  const lvl = s.completed ? 1 : s.running ? s.acq : 0
  const h0 = 0.6
  const h1 = 0.8 * Math.min(1.15, kleinNishinaRatio(s.theta)) * Math.min(1, s.theta / 15)
  const sig0 = 0.55
  const sig1 = 0.62
  const N = 180
  const drawPeak = (mu, sig, h, color, fillA, strokeA, dashed) => {
    if (h <= 1e-4) return
    ctx.save()
    ctx.beginPath()
    let started = false
    for (let i = 0; i <= N; i++) {
      const l = LAM_MIN + ((LAM_MAX - LAM_MIN) * i) / N
      const v = h * Math.exp(-0.5 * ((l - mu) / sig) ** 2)
      const x = pxLam(l)
      const y = pyInt(v)
      if (!started) { ctx.moveTo(x, y); started = true } else ctx.lineTo(x, y)
    }
    if (dashed) {
      ctx.setLineDash([3, 2.4])
      ctx.strokeStyle = hexA(color, strokeA)
      ctx.lineWidth = 1.1
      ctx.stroke()
    } else {
      ctx.lineTo(pxLam(LAM_MAX), SP.y1)
      ctx.lineTo(pxLam(LAM_MIN), SP.y1)
      ctx.closePath()
      ctx.fillStyle = hexA(color, fillA)
      ctx.fill()
      ctx.beginPath()
      started = false
      for (let i = 0; i <= N; i++) {
        const l = LAM_MIN + ((LAM_MAX - LAM_MIN) * i) / N
        const v = h * Math.exp(-0.5 * ((l - mu) / sig) ** 2)
        const x = pxLam(l)
        const y = pyInt(v)
        if (!started) { ctx.moveTo(x, y); started = true } else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = hexA(color, strokeA)
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    ctx.restore()
  }
  if (lvl < 0.02) {
    drawPeak(LAMBDA0_MO_PM, sig0, h0, '#82B1FF', 0, 0.5, true)
    drawPeak(r.lambdaPrimePm, sig1, h1, '#FFB74D', 0, 0.5, true)
    txt(ctx, s.phase === 'build' ? '装好器材后采集能谱' : '点「▶ 采集能谱」', (SP.x0 + SP.x1) / 2, SP.y0 + 12, { fs: 7.2, color: 'rgba(207,216,220,0.6)', align: 'center', weight: 700 })
  } else {
    drawPeak(LAMBDA0_MO_PM, sig0, h0 * lvl, '#82B1FF', 0.34 * lvl, 0.95, false)
    drawPeak(r.lambdaPrimePm, sig1, h1 * lvl, '#FFB74D', 0.4 * lvl, 0.98, false)
  }

  // 峰位虚线 + 标注
  const x0 = pxLam(LAMBDA0_MO_PM)
  const x1 = pxLam(r.lambdaPrimePm)
  ctx.save()
  ctx.setLineDash([2.5, 2.5])
  ctx.strokeStyle = 'rgba(130,177,255,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, SP.y1)
  ctx.lineTo(x0, SP.y0 + 3)
  ctx.stroke()
  if (r.dLambdaPm > 0.35) {
    ctx.strokeStyle = 'rgba(255,183,77,0.6)'
    ctx.beginPath()
    ctx.moveTo(x1, SP.y1)
    ctx.lineTo(x1, SP.y0 + 3)
    ctx.stroke()
  }
  ctx.restore()
  if (r.dLambdaPm > 0.9) {
    txt(ctx, 'λ₀', x0 - 12, SP.y0 + 8, { fs: 7.4, color: '#82B1FF', weight: 800, align: 'right' })
    if (x1 - x0 > 26) txt(ctx, 'λ′', x1 + 4, SP.y0 + 8, { fs: 7.4, color: '#FFB74D', weight: 800 })
  } else {
    txt(ctx, 'λ₀ ≈ λ′', x0 + 6, SP.y0 + 8, { fs: 7.0, color: '#B0BEC5', weight: 800 })
  }
  if (s.running) {
    txt(ctx, `采集中 ${Math.round(s.acq * 100)}%`, SP.x1 - 3, SP.y0 + 8, { fs: 6.8, color: '#FFD54F', weight: 800, align: 'right', font: MONO })
  }
}

/* ============================================================
 * 顶部右卡：读数（θ / Δλ / λ′ / E′ + Eₖ、pₑ、φ）
 * ============================================================ */
function drawReadCard(ctx, s) {
  const c = READC
  drawDarkCard(ctx, c)
  const r = comptonScatter(s.theta)
  const cells = [
    { k: '散射角 θ', v: `${s.theta}°`, col: '#4DD0E1' },
    { k: '波长偏移 Δλ', v: `${r.dLambdaPm.toFixed(2)} pm`, col: '#FFB74D' },
    { k: '散射波长 λ′', v: `${r.lambdaPrimePm.toFixed(2)} pm`, col: '#FFCC80' },
    { k: '光子能量 E′', v: `${r.eOutKeV.toFixed(2)} keV`, col: '#B39DDB' },
  ]
  const pad = 7
  const gap = 5
  const cw = (c.w - pad * 2 - gap * 3) / 4
  cells.forEach((cell, i) => {
    const x = c.x + pad + i * (cw + gap)
    rr(ctx, x, c.y + 6, cw, 42, 6)
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,160,190,0.28)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    txt(ctx, cell.k, x + cw / 2, c.y + 15, { fs: fitFs(ctx, cell.k, cw - 8, 6.6, 700), color: '#90A4AE', align: 'center', weight: 700 })
    txt(ctx, cell.v, x + cw / 2, c.y + 32, { fs: fitFs(ctx, cell.v, cw - 7, 11.2, 800, MONO), color: cell.col, align: 'center', weight: 800, font: MONO })
  })
  const l2 = `E₀ = ${r.eInKeV.toFixed(2)} keV ｜ 传给电子 Eₖ = ${r.keKeV.toFixed(2)} keV`
  const l3 = `反冲电子：pₑ = ${r.peKeVc.toFixed(2)} keV/c，φ = ${r.phiDeg.toFixed(1)}°`
  txt(ctx, l2, c.x + pad, c.y + 59, { fs: fitFs(ctx, l2, c.w - pad * 2, 7.4, 700), color: '#CFD8DC', weight: 700 })
  txt(ctx, l3, c.x + pad, c.y + 72, { fs: fitFs(ctx, l3, c.w - pad * 2, 7.4, 700), color: '#90A4AE', weight: 700 })
}

/* ============================================================
 * 散射几何：测角仪、转臂、光束、反冲电子、散射角
 * ============================================================ */
function drawGoniometer(ctx, s) {
  // 弧尺（0°→180° 上半圆）
  ctx.save()
  ctx.beginPath()
  ctx.arc(GX, GY, RD, Math.PI, 2 * Math.PI)
  ctx.strokeStyle = 'rgba(144,164,174,0.68)'
  ctx.lineWidth = 1.7
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(GX, GY, RD - 8, Math.PI, 2 * Math.PI)
  ctx.strokeStyle = 'rgba(144,164,174,0.22)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  for (let a = 0; a <= 180; a += 10) {
    const rad = (a * Math.PI) / 180
    const long = a % 30 === 0
    const r0 = RD - (long ? 7 : 4)
    const r1 = RD + (long ? 2 : 0)
    const ca = Math.cos(rad)
    const sa = Math.sin(rad)
    ctx.beginPath()
    ctx.moveTo(GX + r0 * ca, GY - r0 * sa)
    ctx.lineTo(GX + r1 * ca, GY - r1 * sa)
    ctx.strokeStyle = long ? 'rgba(200,220,235,0.78)' : 'rgba(144,164,174,0.5)'
    ctx.lineWidth = long ? 1.2 : 0.8
    ctx.stroke()
  }
  ctx.restore()
  for (let a = 0; a <= 180; a += 30) {
    const rad = (a * Math.PI) / 180
    const rl = RD - 16
    const lx = GX + rl * Math.cos(rad)
    const ly = GY - rl * Math.sin(rad) + (a === 0 || a === 180 ? 11 : 0)
    const on = Math.abs(a - s.theta) < 0.5
    txt(ctx, `${a}°`, lx, ly, { fs: 6.2, color: on ? '#FFD54F' : 'rgba(176,190,197,0.85)', align: 'center', weight: on ? 800 : 700 })
  }
}

function drawArmRod(ctx, s) {
  const rad = (s.theta * Math.PI) / 180
  const dx = GX + RD * Math.cos(rad)
  const dy = GY - RD * Math.sin(rad)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(84,110,125,0.9)'
  ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.moveTo(GX, GY)
  ctx.lineTo(dx, dy)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(176,190,197,0.75)'
  ctx.lineWidth = 1.0
  ctx.beginPath()
  ctx.moveTo(GX, GY)
  ctx.lineTo(dx, dy)
  ctx.stroke()
  ctx.restore()
}

function beamEnv(d, L) {
  return Math.min(1, d / 8, (L - d) / 8)
}
function drawWave(ctx, x0, y0, x1, y1, { color, lw = 1.8, amp = 2.1, period = 7.5, phase = 0, glow = 0 }) {
  const dx = x1 - x0
  const dy = y1 - y0
  const L = Math.hypot(dx, dy)
  if (L < 2) return
  const ux = dx / L
  const uy = dy / L
  const nx = -uy
  const ny = ux
  ctx.save()
  if (glow > 0) {
    ctx.shadowColor = color
    ctx.shadowBlur = glow
  }
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  const N = Math.max(12, Math.ceil(L / 1.4))
  for (let i = 0; i <= N; i++) {
    const d = (L * i) / N
    const w = Math.sin((d / period) * Math.PI * 2 - phase) * amp * beamEnv(d, L)
    const px = x0 + ux * d + nx * w
    const py = y0 + uy * d + ny * w
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}
function drawPhotons(ctx, x0, y0, x1, y1, color, clock, { speed = 120, n = 3, offset = 0 } = {}) {
  const dx = x1 - x0
  const dy = y1 - y0
  const L = Math.hypot(dx, dy)
  if (L < 10) return
  for (let i = 0; i < n; i++) {
    const d = ((((clock * speed + offset + (i * L) / n) % L) + L) % L)
    const a = beamEnv(d, L)
    const px = x0 + (dx * d) / L
    const py = y0 + (dy * d) / L
    ctx.save()
    ctx.globalAlpha = Math.min(1, a * 1.25)
    ctx.beginPath()
    ctx.arc(px, py, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = hexA(color, 0.22)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px, py, 2.8, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px - 0.8, py - 0.8, 1.0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.restore()
  }
}

function drawIncidentBeam(ctx, s, clock) {
  const r = comptonScatter(s.theta)
  const xEnd = GX - 10
  const glow = s.running ? 7 : 3
  drawWave(ctx, BEAM_START, BEAM_Y, xEnd, BEAM_Y, { color: '#90CAF9', lw: 1.8, amp: 2.1, period: 7.5, phase: s.running ? clock * 9 : 0, glow })
  if (s.running) drawPhotons(ctx, BEAM_START, BEAM_Y, xEnd, BEAM_Y, '#BBDEFB', clock, { speed: 120, n: 3 })
  // 散射光子波：波长按 λ′/λ₀ 稍拉长
  if (s.installed.arm) {
    const rad = (s.theta * Math.PI) / 180
    const ca = Math.cos(rad)
    const sa = Math.sin(rad)
    const sx = GX + 13 * ca
    const sy = GY - 13 * sa
    const ex = GX + (RD - 12) * ca
    const ey = GY - (RD - 12) * sa
    const period = 7.5 * (r.lambdaPrimePm / r.lambdaPm)
    drawWave(ctx, sx, sy, ex, ey, { color: '#FFB74D', lw: 1.8, amp: 2.0, period, phase: s.running ? clock * 8.4 : 0, glow: s.running ? 7 : 3 })
    if (s.running && r.dLambdaPm > 0.01) drawPhotons(ctx, sx, sy, ex, ey, '#FFE0B2', clock, { speed: 84, n: 2 })
  }
}

function drawRecoil(ctx, s) {
  const r = comptonScatter(s.theta)
  if (r.thetaDeg < 1 || r.peKeVc < 0.05) return
  const phi = (r.phiDeg * Math.PI) / 180
  const len = 10 + 54 * Math.min(1, r.peKeVc / 30)
  const ex = GX + Math.cos(phi) * len
  const ey = GY + Math.sin(phi) * len
  ctx.save()
  ctx.strokeStyle = '#4FC3F7'
  ctx.fillStyle = '#4FC3F7'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(79,195,247,0.6)'
  ctx.shadowBlur = 6
  ctx.beginPath()
  ctx.moveTo(GX + Math.cos(phi) * 6, GY + Math.sin(phi) * 6)
  ctx.lineTo(ex, ey)
  ctx.stroke()
  const a = Math.atan2(ey - GY, ex - GX)
  ctx.beginPath()
  ctx.moveTo(ex + Math.cos(a + 2.65) * 7, ey + Math.sin(a + 2.65) * 7)
  ctx.lineTo(ex, ey)
  ctx.lineTo(ex + Math.cos(a - 2.65) * 7, ey + Math.sin(a - 2.65) * 7)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  const label = `e⁻  pₑ = ${r.peKeVc.toFixed(1)} keV/c`
  const ly = Math.min(MAT.y1 - 8, ey + 10)
  txt(ctx, label, Math.max(MAT.x0 + 58, Math.min(150, ex)), ly, { fs: fitFs(ctx, label, 150, 6.4, 800), color: '#81D4FA', align: 'center', weight: 800 })
}

function drawThetaArc(ctx, s) {
  const rad = (s.theta * Math.PI) / 180
  ctx.save()
  if (s.theta > 0.5) {
    ctx.setLineDash([3, 2.2])
    ctx.strokeStyle = 'rgba(255,213,79,0.9)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(GX, GY, 24, 0, -rad, true)
    ctx.stroke()
    ctx.setLineDash([])
  }
  // 0° 参考线
  ctx.strokeStyle = 'rgba(255,213,79,0.35)'
  ctx.lineWidth = 0.9
  ctx.setLineDash([2, 2])
  ctx.beginPath()
  ctx.moveTo(GX + 10, GY)
  ctx.lineTo(GX + 46, GY)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
  let cx, cy
  if (s.theta < 12) {
    cx = GX + 48
    cy = GY - 11
  } else if (s.theta > 168) {
    cx = GX - 48
    cy = GY - 11
  } else {
    const half = rad / 2
    cx = GX + 38 * Math.cos(half)
    cy = GY - 38 * Math.sin(half)
  }
  miniChip(ctx, `θ = ${s.theta}°`, cx, cy, { fs: 6.4, color: '#FFE082', bg: 'rgba(24,16,6,0.86)', stroke: 'rgba(255,213,79,0.5)', pad: 5 })
}

/* ============================================================
 * 器材绘制
 * ============================================================ */
function drawTarget(ctx) {
  // 支座
  ctx.save()
  ctx.fillStyle = '#455A64'
  ctx.fillRect(GX - 3, GY + 8, 6, 22)
  rr(ctx, GX - 16, GY + 28, 32, 6, 2.5)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 石墨块
  rr(ctx, GX - 11, GY - 10, 22, 20, 3)
  const g = ctx.createLinearGradient(GX - 11, GY - 10, GX + 11, GY + 10)
  g.addColorStop(0, '#78909C')
  g.addColorStop(0.45, '#455A64')
  g.addColorStop(1, '#263238')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(207,216,220,0.28)'
  ctx.lineWidth = 0.8
  for (const dy of [-4, 4]) {
    ctx.beginPath()
    ctx.moveTo(GX - 8, GY + dy)
    ctx.lineTo(GX + 8, GY + dy)
    ctx.stroke()
  }
  ctx.restore()
  // 自由电子 e⁻（近似静止）
  ctx.save()
  ctx.beginPath()
  ctx.arc(GX, GY, 6.2, 0, Math.PI * 2)
  ctx.fillStyle = '#1E88E5'
  ctx.fill()
  ctx.strokeStyle = '#E3F2FD'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'e⁻', GX, GY + 0.4, { fs: 4.8, color: '#FFFFFF', weight: 800, align: 'center' })
  // 标签
  txt(ctx, '② 石墨靶 C', GX - 52, GY + 48, { fs: 6.4, color: '#FFE0B2', weight: 700, align: 'center' })
}

function drawTube(ctx, s, clock) {
  ctx.save()
  // 高压电缆
  ctx.strokeStyle = '#0B0F12'
  ctx.lineWidth = 3.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(TUBE.x + 12, TUBE.y + TUBE.h)
  ctx.bezierCurveTo(TUBE.x + 26, TUBE.y + TUBE.h + 34, TUBE.x - 6, TUBE.y + TUBE.h + 46, TUBE.x + 4, 92)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,144,156,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(TUBE.x + 12, TUBE.y + TUBE.h + 1)
  ctx.bezierCurveTo(TUBE.x + 26, TUBE.y + TUBE.h + 34, TUBE.x - 6, TUBE.y + TUBE.h + 46, TUBE.x + 4, 92)
  ctx.stroke()
  // 管体
  rr(ctx, TUBE.x, TUBE.y, TUBE.w, TUBE.h, 10)
  const g = ctx.createLinearGradient(0, TUBE.y, 0, TUBE.y + TUBE.h)
  g.addColorStop(0, '#ECEFF1')
  g.addColorStop(0.42, '#B0BEC5')
  g.addColorStop(1, '#546E7A')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 散热筋
  ctx.strokeStyle = 'rgba(55,71,79,0.45)'
  ctx.lineWidth = 1
  for (let i = 0; i < 4; i++) {
    const x = TUBE.x + 8 + i * 5
    ctx.beginPath()
    ctx.moveTo(x, TUBE.y + 6)
    ctx.lineTo(x, TUBE.y + TUBE.h - 6)
    ctx.stroke()
  }
  // 警示铭牌
  rr(ctx, TUBE.x + 30, TUBE.y + 10, 36, 15, 3)
  ctx.fillStyle = '#FFE082'
  ctx.fill()
  ctx.strokeStyle = '#B28704'
  ctx.lineWidth = 0.8
  ctx.stroke()
  txt(ctx, 'X-RAY', TUBE.x + 48, TUBE.y + 18, { fs: 5.6, color: '#4E342E', weight: 800, align: 'center' })
  // 状态灯
  const on = s.running
  ctx.beginPath()
  ctx.arc(TUBE.x + 14, TUBE.y + 18, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#FF5252' : '#2E7D32'
  ctx.fill()
  // 准直器喷嘴
  rr(ctx, TUBE.x + TUBE.w - 2, GY - 8, 22, 16, 3)
  const g2 = ctx.createLinearGradient(0, GY - 8, 0, GY + 8)
  g2.addColorStop(0, '#607D8B')
  g2.addColorStop(0.5, '#37474F')
  g2.addColorStop(1, '#1C262B')
  ctx.fillStyle = g2
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.fillStyle = on ? '#FFE082' : '#11181D'
  ctx.fillRect(TUBE.x + TUBE.w + 18, GY - 4.5, 2.4, 9)
  if (on) {
    const p = 0.55 + 0.45 * Math.sin(clock * 14)
    ctx.beginPath()
    ctx.arc(BEAM_START - 4, GY, 9, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(144,202,249,${(0.28 * p).toFixed(3)})`
    ctx.fill()
  }
  ctx.restore()
  const l1 = '① 钼靶 X 射线管 Mo Kα'
  txt(ctx, l1, TUBE.x + 1, 3, { fs: fitFs(ctx, l1, 124, 6.8, 700), color: '#FFE0B2', weight: 700 })
  txt(ctx, `λ₀ = ${LAMBDA0_MO_PM.toFixed(2)} pm · 17.44 keV`, TUBE.x + 1, 56, { fs: 6.0, color: '#90A4AE', weight: 700 })
}

function drawDetector(ctx, s, clock) {
  const rad = (s.theta * Math.PI) / 180
  const dx = GX + RD * Math.cos(rad)
  const dy = GY - RD * Math.sin(rad)
  ctx.save()
  ctx.translate(dx, dy)
  ctx.rotate(-rad)
  // NaI(Tl) 晶体 + 铝壳
  rr(ctx, -12, -11, 18, 22, 3)
  const g = ctx.createLinearGradient(0, -11, 0, 11)
  g.addColorStop(0, '#ECEFF1')
  g.addColorStop(0.5, '#B0BEC5')
  g.addColorStop(1, '#607D8B')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 前窗（闪烁体）
  ctx.fillStyle = s.running ? `rgba(255,213,79,${(0.55 + 0.4 * Math.sin(clock * 16)).toFixed(3)})` : 'rgba(255,213,79,0.75)'
  ctx.fillRect(-12.6, -8.5, 2.2, 17)
  txt(ctx, 'NaI', -1.6, 0.3, { fs: 4.3, color: '#263238', weight: 800, align: 'center' })
  // 光电倍增管 PMT
  rr(ctx, 6, -8, 16, 16, 4)
  const g2 = ctx.createLinearGradient(0, -8, 0, 8)
  g2.addColorStop(0, '#FAFAFA')
  g2.addColorStop(0.5, '#CFD8DC')
  g2.addColorStop(1, '#78909C')
  ctx.fillStyle = g2
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(69,90,100,0.5)'
  ctx.lineWidth = 0.8
  for (const x of [14.5, 17.5]) {
    ctx.beginPath()
    ctx.moveTo(x, -7)
    ctx.lineTo(x, 7)
    ctx.stroke()
  }
  txt(ctx, 'PMT', 11, 0.3, { fs: 3.9, color: '#37474F', weight: 800, align: 'center' })
  // 尾座
  rr(ctx, 22, -6, 5, 12, 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.restore()
  // 标签（沿半径向外；θ 接近 180° 时移到探测器上方，避免压住 X 射线管）
  const lab = '③ NaI 探测器'
  if (s.theta > 165) {
    txt(ctx, lab, dx, Math.min(dy - 24, 4), { fs: 6.3, color: '#FFE0B2', weight: 700, align: 'center' })
  } else {
    const lx = GX + (RD + 30) * Math.cos(rad)
    const ly = GY - (RD + 30) * Math.sin(rad)
    txt(ctx, lab, lx, ly, { fs: 6.3, color: '#FFE0B2', weight: 700, align: 'center' })
  }
}

function drawMCA(ctx, s, clock) {
  const c = MCA
  const r = comptonScatter(s.theta)
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  rr(ctx, c.x, c.y, c.w, c.h, 10)
  const g = ctx.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h)
  g.addColorStop(0, '#455A64')
  g.addColorStop(0.5, '#37474F')
  g.addColorStop(1, '#263238')
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  rr(ctx, c.x, c.y, c.w, c.h, 10)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 面板标题条
  rr(ctx, c.x + 7, c.y + 6, c.w - 14, 20, 5)
  ctx.fillStyle = 'rgba(12,20,26,0.75)'
  ctx.fill()
  txt(ctx, '多道能谱仪 MCA', c.x + 13, c.y + 16.5, { fs: 8.4, color: '#ECEFF1', weight: 800 })
  // 状态灯
  const stCol = s.running ? (Math.sin(clock * 16) > 0 ? '#FFB300' : '#FFE082') : s.completed ? '#4DD0E1' : '#66BB6A'
  ctx.beginPath()
  ctx.arc(c.x + c.w - 17, c.y + 16, 3.0, 0, Math.PI * 2)
  ctx.fillStyle = stCol
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 0.7
  ctx.stroke()
  // 屏幕
  rr(ctx, c.x + 9, c.y + 31, c.w - 18, 86, 5)
  ctx.fillStyle = '#06161C'
  ctx.fill()
  ctx.strokeStyle = '#415664'
  ctx.lineWidth = 1
  ctx.stroke()
  const sx = c.x + 16
  const vx = c.x + c.w - 16
  const lines = [
    ['θ', `${s.theta}°`, '#FFD54F'],
    ['Δλ', `${r.dLambdaPm.toFixed(2)} pm`, '#FFB74D'],
    ['λ′', `${r.lambdaPrimePm.toFixed(2)} pm`, '#FFCC80'],
    ['Eₖ', `${r.keKeV.toFixed(2)} keV`, '#4DD0E1'],
    ['φ', `${r.phiDeg.toFixed(1)}°`, '#B39DDB'],
  ]
  lines.forEach((ln, i) => {
    const y = c.y + 42 + i * 11.4
    txt(ctx, ln[0], sx, y, { fs: 7.0, color: '#78909C', weight: 700, font: MONO })
    txt(ctx, ln[1], vx, y, { fs: 8.0, color: ln[2], weight: 800, align: 'right', font: MONO })
  })
  // 采集进度条 + 状态
  const bx = c.x + 16
  const bw = c.w - 32
  const by = c.y + 99
  rr(ctx, bx, by, bw, 6, 3)
  ctx.fillStyle = '#12262E'
  ctx.fill()
  const lvl = s.completed ? 1 : s.acq
  if (lvl > 0.005) {
    rr(ctx, bx, by, Math.max(3, bw * lvl), 6, 3)
    ctx.fillStyle = s.completed ? '#4DD0E1' : '#FFB300'
    ctx.fill()
  }
  const stTxt = s.running ? `ACQ 采集中 ${Math.round(s.acq * 100)}%` : s.completed ? 'DONE 已采集 ✓' : 'READY 待采集'
  txt(ctx, stTxt, c.x + c.w / 2, c.y + 111 + 0.5, { fs: 6.4, color: s.running ? '#FFE082' : s.completed ? '#4DD0E1' : '#90A4AE', align: 'center', weight: 800 })
  // 旋钮
  for (const kx of [c.x + 24, c.x + 50]) {
    ctx.beginPath()
    ctx.arc(kx, c.y + 133, 6.4, 0, Math.PI * 2)
    const kg = ctx.createLinearGradient(0, c.y + 126, 0, c.y + 140)
    kg.addColorStop(0, '#90A4AE')
    kg.addColorStop(1, '#37474F')
    ctx.fillStyle = kg
    ctx.fill()
    ctx.strokeStyle = '#1C262B'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(kx, c.y + 133)
    ctx.lineTo(kx + 3.6, c.y + 128.6)
    ctx.stroke()
  }
  txt(ctx, 'GAIN', c.x + 24, c.y + 144.5, { fs: 4.8, color: '#90A4AE', align: 'center', font: MONO })
  txt(ctx, 'HV', c.x + 50, c.y + 144.5, { fs: 4.8, color: '#90A4AE', align: 'center', font: MONO })
  // 散热槽
  ctx.fillStyle = 'rgba(12,20,26,0.65)'
  for (let i = 0; i < 4; i++) ctx.fillRect(c.x + 76 + i * 5, c.y + 128, 2.6, 12)
  // BNC 信号输入
  const bnx = c.x + c.w - 22
  const bny = c.y + 133
  ctx.beginPath()
  ctx.arc(bnx, bny, 5.4, 0, Math.PI * 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(bnx, bny, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  txt(ctx, '信号输入', bnx, c.y + 144.5, { fs: 4.8, color: '#90A4AE', align: 'center' })
}

/* ============================================================
 * 整帧绘制
 * ============================================================ */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)
  drawSpectrumCard(ctx, s)
  drawReadCard(ctx, s)

  if (s.installed.target) drawGoniometer(ctx, s)
  if (s.installed.arm) drawArmRod(ctx, s)
  if (s.installed.tube && s.installed.target) drawIncidentBeam(ctx, s, clock)
  if (s.installed.target && s.installed.arm) {
    drawRecoil(ctx, s)
    drawThetaArc(ctx, s)
  }
  if (s.installed.target) drawTarget(ctx)
  if (s.installed.tube) drawTube(ctx, s, clock)
  if (s.installed.arm) drawDetector(ctx, s, clock)
  if (s.installed.mca) drawMCA(ctx, s, clock)

  // 装配阶段：下一件器材的虚线框
  if (s.phase === 'build') {
    const next = ORDER.find(k => !s.installed[k])
    if (next) drawGhostBox(ctx, GHOST_RECT[next], GHOST_TXT[next], clock, GHOST_COLOR)
  }
}

/* ============================================================
 * 器材缩略图（器材台卡片，96×44 画布）
 * ============================================================ */
function drawThumb(ctx, kind) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (kind === 'tube') {
    // X 射线管头 + 准直器 + 出射束
    ctx.strokeStyle = '#0B0F12'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(-30, 6)
    ctx.bezierCurveTo(-26, 16, -38, 18, -34, 12)
    ctx.stroke()
    rr(ctx, -32, -9, 50, 18, 5)
    const g = ctx.createLinearGradient(0, -9, 0, 9)
    g.addColorStop(0, '#ECEFF1')
    g.addColorStop(0.45, '#B0BEC5')
    g.addColorStop(1, '#546E7A')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -20, -4, 18, 8, 1.5)
    ctx.fillStyle = '#FFE082'
    ctx.fill()
    txt(ctx, 'X', -11, 0.5, { fs: 5.2, color: '#4E342E', weight: 800, align: 'center' })
    ctx.beginPath()
    ctx.arc(-26, -4, 1.5, 0, Math.PI * 2)
    ctx.fillStyle = '#FF5252'
    ctx.fill()
    rr(ctx, 17, -4.5, 10, 9, 2)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    // 出射波
    ctx.strokeStyle = '#90CAF9'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) {
      const x = 28 + i
      const y = Math.sin(i * 1.15) * 2.4
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  } else if (kind === 'target') {
    // 石墨靶块 + 支座 + 电子
    ctx.fillStyle = '#455A64'
    ctx.fillRect(-1.6, 6, 3.2, 9)
    rr(ctx, -9, 13.5, 18, 3.2, 1.5)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    rr(ctx, -12, -13, 24, 20, 3)
    const g = ctx.createLinearGradient(-12, -13, 12, 7)
    g.addColorStop(0, '#78909C')
    g.addColorStop(0.5, '#455A64')
    g.addColorStop(1, '#263238')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, -3, 4.6, 0, Math.PI * 2)
    ctx.fillStyle = '#1E88E5'
    ctx.fill()
    ctx.strokeStyle = '#E3F2FD'
    ctx.lineWidth = 0.9
    ctx.stroke()
    txt(ctx, 'e⁻', 0, -2.6, { fs: 4.0, color: '#fff', weight: 800, align: 'center' })
    // 入/出射线
    ctx.strokeStyle = '#90CAF9'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(-38, -3)
    ctx.lineTo(-13, -3)
    ctx.stroke()
    ctx.strokeStyle = '#FFB74D'
    ctx.beginPath()
    ctx.moveTo(10, -10)
    ctx.lineTo(34, -16)
    ctx.stroke()
  } else if (kind === 'arm') {
    // 测角仪半圆 + 转臂 + 探测器
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(-8, 12, 26, Math.PI, 2 * Math.PI)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(144,164,174,0.6)'
    ctx.lineWidth = 0.8
    for (let a = 0; a <= 180; a += 30) {
      const rad = (a * Math.PI) / 180
      ctx.beginPath()
      ctx.moveTo(-8 + 22 * Math.cos(rad), 12 - 22 * Math.sin(rad))
      ctx.lineTo(-8 + 27 * Math.cos(rad), 12 - 27 * Math.sin(rad))
      ctx.stroke()
    }
    // 转臂（指向 60°）
    const rad = (60 * Math.PI) / 180
    const dx = -8 + 26 * Math.cos(rad)
    const dy = 12 - 26 * Math.sin(rad)
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(-8, 12)
    ctx.lineTo(dx, dy)
    ctx.stroke()
    ctx.save()
    ctx.translate(dx, dy)
    ctx.rotate(-rad)
    rr(ctx, -7, -6, 10, 12, 2)
    ctx.fillStyle = '#CFD8DC'
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 0.9
    ctx.stroke()
    rr(ctx, 3, -5, 11, 10, 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#FFD54F'
    ctx.fillRect(-7.8, -4.5, 1.6, 9)
    ctx.restore()
    ctx.beginPath()
    ctx.arc(-8, 12, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
  } else {
    // 多道能谱仪：机身 + 屏幕（双峰）
    rr(ctx, -22, -17, 44, 34, 5)
    const g = ctx.createLinearGradient(-22, -17, 22, 17)
    g.addColorStop(0, '#546E7A')
    g.addColorStop(1, '#263238')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, -17, -12, 34, 17, 2.2)
    ctx.fillStyle = '#06161C'
    ctx.fill()
    ctx.strokeStyle = '#415664'
    ctx.lineWidth = 0.7
    ctx.stroke()
    // 双峰曲线
    ctx.strokeStyle = '#FFB74D'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    for (let i = 0; i <= 30; i++) {
      const t = i / 30
      const x = -15 + 30 * t
      const e1 = 0.85 * Math.exp(-0.5 * ((t - 0.32) / 0.07) ** 2)
      const e2 = 0.7 * Math.exp(-0.5 * ((t - 0.62) / 0.085) ** 2)
      const y = 3 - (e1 + e2) * 12
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    for (const kx of [-10, 4]) {
      ctx.beginPath()
      ctx.arc(kx, 10.5, 2.6, 0, Math.PI * 2)
      ctx.fillStyle = '#90A4AE'
      ctx.fill()
      ctx.strokeStyle = '#1C262B'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(15, 10.5, 2.3, 0, Math.PI * 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.stroke()
  }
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
export default function NbComptonLab() {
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

  /* ---- 运行一步：采集能谱 ---- */
  function stepRun(s, dt) {
    s.acq = Math.min(1, s.acq + dt / T_ACQ)
    if (s.acq >= 1 - 1e-9) {
      s.acq = 1
      s.running = false
      s.completed = true
      const r = comptonScatter(s.theta)
      s.records.push({
        theta: s.theta,
        dLambdaPm: r.dLambdaPm,
        lambdaPrimePm: r.lambdaPrimePm,
        eOutKeV: r.eOutKeV,
        keKeV: r.keKeV,
        phiDeg: r.phiDeg,
      })
      s.msg = doneMsg(s)
    }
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

  function toggleAcq() {
    const s = S_.current
    if (s.phase !== 'run' || s.running) return
    if (s.completed) resetAcq(s, true)
    s.running = true
    s.acq = 0
    s.msg = RUN_MSG
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetAcq(s, true)
    s.msg = '已清空本次采集：能谱与探测器计数归零（测量记录保留）。点「▶ 采集能谱」重新测量。'
    bump()
  }

  function setTheta(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    const th = Math.max(0, Math.min(THETA_MAX, Math.round(Number(v) || 0)))
    if (th === s.theta) return
    s.theta = th
    resetAcq(s, true)
    s.msg = thetaMsg(th)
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
    if (next && inGhost(GHOST_RECT[next], p)) installPart(next)
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    let hand = false
    if (s.phase === 'build') {
      const p = toDesign(e)
      const next = ORDER.find(k => !s.installed[k])
      if (next && inGhost(GHOST_RECT[next], p)) hand = true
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
  const r = comptonScatter(s.theta)
  const idle = !s.running && !ck && s.acq === 0
  const recs = s.records.slice(-6)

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
          <span style={{ ...styles.benchSub, ...(compact ? { display: 'none' } : null) }}>{s.phase === 'build' ? '点橙色「▶」开始' : '拖滑块 / 换角度 / 采能谱'}</span>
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
            {/* 散射角 θ */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>📐 {compact ? '散射角 θ' : '散射角 θ（转动探测器臂）'}</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>θ = {s.theta}°</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="theta"
                min={0}
                max={THETA_MAX}
                step={1}
                value={s.theta}
                onChange={e => setTheta(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: 'linear-gradient(90deg, #B3E5FC 0%, #FFD54F 50%, #FF7043 100%)' }}
              />
              <div style={styles.sliderScale}>
                <span>0°（原方向）</span>
                <span style={{ color: '#E65100', fontWeight: 800 }}>θ↑ → Δλ↑</span>
                <span>180°</span>
              </div>
              <div style={styles.chipRow}>
                {THETA_PRESETS.map(th => {
                  const on = s.theta === th
                  return (
                    <button
                      key={th}
                      type="button"
                      data-theta={String(th)}
                      className="res-theta-preset"
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 8.4 } : { fontSize: 9.6 }) }}
                      onClick={() => setTheta(th)}
                    >
                      {th}°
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
                disabled={s.running}
                onClick={toggleAcq}
              >
                {s.running ? `⏳ 采集中 ${Math.round(s.acq * 100)}%` : ck ? '↺ 再测一次' : s.acq > 0 ? '▶ 继续采集' : '▶ 采集能谱'}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(idle ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10 } : null) }}
                disabled={idle}
                onClick={rewind}
              >
                ↺ 清空重来
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: '波长偏移 Δλ', value: `${r.dLambdaPm.toFixed(2)} pm`, color: '#E65100' },
                { label: '散射波长 λ′', value: `${r.lambdaPrimePm.toFixed(2)} pm`, color: '#6A1B9A' },
                { label: '电子动能 Eₖ', value: `${r.keKeV.toFixed(2)} keV`, color: '#00838F' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ color: c.color, fontSize: c.value.length > 7 ? (compact ? 9 : 10.5) : compact ? 10 : 12, whiteSpace: 'nowrap' }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 测量记录</span>
                <b style={{ color: ck ? '#2E7D32' : '#90A4AE' }}>{s.records.length ? `已测 ${s.records.length} 组${ck ? ' ✓' : ''}` : '未测'}</b>
              </div>
              {s.records.length === 0 ? (
                <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 点「▶ 采集能谱」跑完一次测量，自动记入下表（Δλ = λ′ − λ₀ = λc(1−cosθ)）</span>
              ) : (
                <div style={styles.recTable}>
                  <div style={{ ...styles.recTr, ...styles.recTh }}>
                    <span>θ/°</span><span>Δλ/pm</span><span>λ′/pm</span><span>Eₖ/keV</span>
                  </div>
                  {recs.map((row, i) => (
                    <div key={`${row.theta}-${i}`} style={styles.recTr}>
                      <span style={{ color: '#455A64' }}>{row.theta}</span>
                      <span style={{ color: '#E65100' }}>{row.dLambdaPm.toFixed(2)}</span>
                      <span style={{ color: '#6A1B9A' }}>{row.lambdaPrimePm.toFixed(2)}</span>
                      <span style={{ color: '#00838F' }}>{row.keKeV.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>康普顿频移</b> Δλ = λ′ − λ₀ = λc(1−cosθ)，<b>λc</b> = h/(mₑc) = 2.426 pm；θ = 90° → Δλ = λc，θ = 180° → Δλ = 2λc（最大）。Δλ 只与 θ 有关、与入射波长无关。能谱中 λ₀ 峰（不动）来自与整个原子的相干散射，λ′ 峰来自与近乎自由电子的碰撞。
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
    borderRadius: 8, padding: '5px 7px 5px', flexShrink: 0,
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 8, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '5px 0 2px', cursor: 'pointer', accentColor: '#FB8C00', border: '1px solid rgba(120,144,156,0.35)' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.4, color: '#90A4AE', gap: 3 },
  btnRow: { display: 'flex', gap: 5, flexShrink: 0 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828', opacity: 0.8, cursor: 'default' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  recBox: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4 },
  recHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, fontSize: 9.5, color: '#546E7A', fontWeight: 700, whiteSpace: 'nowrap' },
  recTable: { display: 'flex', flexDirection: 'column', fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontSize: 9.0 },
  recTr: { display: 'grid', gridTemplateColumns: '0.7fr 1fr 1fr 1fr', alignItems: 'center', padding: '1.5px 1px', color: '#37474F', fontWeight: 700, borderTop: '1px solid #EEF2F6' },
  recTh: { color: '#90A4AE', fontSize: 8.0, fontWeight: 700, borderTop: 'none' },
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