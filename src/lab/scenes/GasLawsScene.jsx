import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbGasLawLab from './NbGasLawLab'
import { chip } from './brownianRig'
import {
  BOYLE, BOYLE_C, BOYLE_ROWS, CHARLES, CHARLES_ROWS, CHARTS, GAYLUSSAC, GAYLUSSAC_ROWS,
  ROOM_T_C, cToK, charlesPT, gayVT,
} from './gasLawModel'

/**
 * GasLawsScene — 气体实验定律（人教版选择性必修三 第二章）
 *
 * Tab1 实验演示（手绘墨线，三步，每步一段动画 + 侧栏读数 + 坐标图）：
 *   ① 玻意耳定律（等温）：刻度管 S = 1 cm²，缓慢推活塞 4.0 → 2.0 cm，压力表 1.00 → 2.00×10⁵ Pa，
 *       p–V 图是双曲线的一支 → pV = 4.00×10⁵ Pa·mL 恒量（p₁V₁ = p₂V₂）。
 *   ② 查理定律（等容）：带塞试管浸在水浴中，压强传感器测压强，水浴 27 → 87 ℃（不沸腾），
 *       p 由 1.00 → 1.20×10⁵ Pa，p/T = 333 Pa/K 恒量，p–T 图是过原点的直线。
 *   ③ 盖-吕萨克定律（等压）：竖直玻璃筒（S = 2 cm²）浸在水浴中，轻活塞自由滑动（p = p₀ 不变），
 *       水浴 27 → 87 ℃，空气柱 5.0 → 6.0 cm（V 10.0 → 12.0 mL），V/T = 0.0333 mL/K 恒量，V–T 图过原点。
 *
 * Tab2 自己动手：NbGasLawLab（NB AirTempExp 实物素材 1:1 复刻，探究 p 与 V 的关系，记录 6 组 → 作图）。
 * 三定律的数据口径统一在 gasLawModel.js，Tab1 / Tab2 / 侧栏 / 单测同一套数。
 */

const DESIGN_W = 620
const DESIGN_H = 380

/* ---------- 时间线 ----------
 * ① 玻意耳：6 个停靠位，每段 SEG 秒（前 MOVE 秒缓慢推、后段读数稳定并落点），最后 0.6 s 连线
 * ② 查理 / ③ 盖-吕萨克：水浴 27→87 ℃ 匀速升温 HEAT 秒，越过 6 个温度点钟落点，最后 0.7 s 连线 + 虚线延到原点
 */
const BSEG = 0.95
const BMOVE = 0.5
const BCURVE = 0.6
const A0 = 0.25
const B_ARRIVE = k => (k === 0 ? A0 : k * BSEG + BMOVE)
const B_CURVE0 = (BOYLE.stops.length - 1) * BSEG + BMOVE + 0.45       // 5.70
const DUR_BOYLE = B_CURVE0 + BCURVE                                    // 6.30

const HEAT = 6.0
const HEAT_T0 = 0.25
const HCURVE = 0.7
const H_CURVE0 = HEAT_T0 + HEAT + 0.15                                 // 6.40
const DUR_HEAT = H_CURVE0 + HCURVE                                     // 7.10

const DUR = [DUR_BOYLE, DUR_HEAT, DUR_HEAT]

const STEPS = [
  { short: '① 玻意耳', name: '等温变化 pV = C' },
  { short: '② 查理', name: '等容变化 p/T = C' },
  { short: '③ 盖-吕萨克', name: '等压变化 V/T = C' },
]

const STEP_GUIDE = {
  0: [
    '一定质量的气体封闭在刻度管里（S = 1 cm²），上端接压力表，下端活塞可以推动。',
    '缓慢推活塞：空气柱从 4.0 cm 缩到 2.0 cm，体积 V = L×1 cm² 由 4.0 mL 变为 2.0 mL（等温）。',
    '每到一个位置等指针稳定，读出压强 p 与体积 V，算出 pV。',
    `6 组读数：p 由 1.00 增到 2.00×10⁵ Pa，pV 都是 ${BOYLE_C.toFixed(2)}×10⁵ Pa·mL → 恒量，p 与 V 成反比。`,
  ],
  1: [
    `带塞试管里封闭一定质量的空气（体积 V 不变），浸在盛水烧杯里做成水浴；插入温度计，管口接压强传感器。`,
    `27 ℃ 时管内压强等于大气压 1.00×10⁵ Pa；点燃酒精灯隔石棉网缓慢加热水浴，温度由 27 ℃ 升到 87 ℃（水不沸腾）。`,
    '每升高 12 ℃ 记一组：T = t + 273（K），读出压强 p，算出 p/T。',
    '6 组读数 p 由 1.00 增到 1.20×10⁵ Pa，p/T 都是 333 Pa/K；p–T 图是过原点的直线 → p 与 T 成正比。',
  ],
  2: [
    '竖直玻璃筒（S = 2 cm²）下端封闭、上端开口，筒内轻活塞可自由滑动，上方与大气相通 → 气体压强 p 始终等于大气压 p₀（等压）。',
    '把玻璃筒浸在水浴里：27 ℃ 时空气柱长 5.0 cm，V = 10.0 mL。',
    '点燃酒精灯缓慢加热水浴，温度由 27 ℃ 升到 87 ℃（不沸腾），活塞随气体膨胀缓慢上移，空气柱变长。',
    '6 组读数 V 由 10.0 增到 12.0 mL，V/T 都是 0.0333 mL/K；V–T 图是过原点的直线 → V 与 T 成正比。',
  ],
}

const STEP_NOTES = {
  0: [
    '气体质量一定、不漏气；推拉活塞要缓慢，让气体与外界充分热交换，温度保持不变。',
    '待压力表指针稳定后再读数；压强读数都在压力表量程 0~2.0×10⁵ Pa 内（压到 2.0 cm 正好满偏，不能再压）。',
    'p–V 图像是双曲线的一支，不能直接看出“成反比”；改画 p–1/V 图像是过原点的直线，才说明 p ∝ 1/V。',
  ],
  1: [
    '试管要密封不漏气，体积 V 保持不变；温度计玻璃泡全浸入水中，不碰杯壁和杯底。',
    '水浴慢慢加热（上限 87 ℃ ＜ 100 ℃，不会沸腾），让管内空气温度与水温一致、压强稳定后再读数。',
    '公式里的 T 必须用热力学温度（T = t + 273 K），不能把摄氏温度代进去。',
  ],
  2: [
    '活塞与筒壁间摩擦要小、能自由滑动，气体压强才始终等于外界大气压；气体质量一定、不漏气。',
    '水浴缓慢加热（上限 87 ℃ ＜ 100 ℃）；活塞移动时筒内气体始终浸在水浴中，温度与水温一致。',
    'V–T 图像是一条过原点的直线（T 用 K）；若用摄氏温度 t 作横轴，直线不经过原点，与横轴交于 −273 ℃。',
  ],
}

const CONCLUSION = {
  0: `温度不变时，一定质量的气体的压强与体积成反比：pV = ${BOYLE_C.toFixed(2)}×10⁵ Pa·mL（恒量），即 p₁V₁ = p₂V₂ —— 玻意耳定律。`,
  1: `体积不变时，一定质量的气体的压强与热力学温度成正比：p/T = 333 Pa/K（恒量），即 p₁/T₁ = p₂/T₂ —— 查理定律。`,
  2: `压强不变时，一定质量的气体的体积与热力学温度成正比：V/T = 0.0333 mL/K（恒量），即 V₁/T₁ = V₂/T₂ —— 盖-吕萨克定律。`,
}

const LESSON = THERMAL_LESSONS.gasLaws
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#37474F'
const FLOOR_Y = 148

const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const clamp01 = v => Math.max(0, Math.min(1, v))

/* 气体分子（示意）：固定散布，按体积映射进气柱区域 */
const MOLS = Array.from({ length: 10 }, (_, i) => {
  const h1 = Math.sin(i * 12.9898 + 0.7) * 43758.5453
  const h2 = Math.sin(i * 78.233 + 2.9) * 12543.123
  return [h1 - Math.floor(h1), h2 - Math.floor(h2), i * 1.7]
})

/* ---------- 步骤状态（纯函数：喂时间 t 出当前状态，Tab1 画布 / 侧栏读数共用） ---------- */
function boyleState(t) {
  const stops = BOYLE.stops
  let k = 0
  for (let i = 0; i < stops.length; i++) if (t >= B_ARRIVE(i)) k = i
  let L = stops[k]
  if (k < stops.length - 1) {
    const dep = B_ARRIVE(k + 1) - BMOVE
    if (t > dep) L = stops[k] + (stops[k + 1] - stops[k]) * e(clamp01((t - dep) / BMOVE))
  }
  const pts = stops.filter((_, i) => t >= B_ARRIVE(i)).length
  const curve = clamp01((t - B_CURVE0) / BCURVE)
  return { L, pts, curve, done: t >= DUR_BOYLE }
}

function heatState(t) {
  const u = clamp01((t - HEAT_T0) / HEAT)
  const tc = CHARLES.t0 + (CHARLES.tempsC[CHARLES.tempsC.length - 1] - CHARLES.t0) * u
  const pts = CHARLES.tempsC.filter(x => tc >= x - 1e-9).length
  const curve = clamp01((t - H_CURVE0) / HCURVE)
  return { tc, pts, curve, done: t >= DUR_HEAT }
}

/* ---------- 坐标图 ---------- */
const PLOT = { x: 112, y: -140, w: 184, h: 210 }

function drawChart(ctx, cfg, pts, ptCount, curveP, color) {
  const { x, y, w, h } = PLOT
  const toX = v => x + (v / cfg.xMax) * w
  const toY = v => y + h - (v / cfg.yMax) * h

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x - 16, y - 26, w + 32, h + 64, 8)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(207,216,220,0.95)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#37474F'
  ctx.font = `800 9.8px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillText(cfg.title, x - 6, y - 9)

  /* 网格 */
  ctx.strokeStyle = 'rgba(176,190,197,0.36)'
  ctx.lineWidth = 0.7
  for (const tx of cfg.xTicks) {
    if (tx <= 0) continue
    ctx.beginPath()
    ctx.moveTo(toX(tx), y)
    ctx.lineTo(toX(tx), y + h)
    ctx.stroke()
  }
  for (const ty of cfg.yTicks) {
    if (ty <= 0) continue
    ctx.beginPath()
    ctx.moveTo(x, toY(ty))
    ctx.lineTo(x + w, toY(ty))
    ctx.stroke()
  }
  /* 坐标轴 */
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(x, y - 4)
  ctx.lineTo(x, y + h)
  ctx.lineTo(x + w + 5, y + h)
  ctx.stroke()

  /* 刻度 & 轴名 */
  ctx.fillStyle = '#546E7A'
  ctx.font = `600 8px ${FONT}`
  ctx.textAlign = 'center'
  for (const tx of cfg.xTicks) ctx.fillText(String(tx), toX(tx), y + h + 11)
  ctx.textAlign = 'right'
  for (const ty of cfg.yTicks) ctx.fillText(String(ty), x - 4, toY(ty) + 2.8)
  ctx.fillStyle = '#37474F'
  ctx.font = `700 8.6px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(cfg.xLabel, x + w / 2, y + h + 23)
  ctx.save()
  ctx.translate(x - 30, y + h / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillText(cfg.yLabel, 0, 0)
  ctx.restore()

  /* 连线：双曲线按解析曲线画；p–T / V–T 是“过原点的直线”，实线连第 1→最后一点，虚线从原点延到第 1 点 */
  if (curveP > 0) {
    if (cfg.originExt && pts.length) {
      const p0 = pts[0]
      const p1 = pts[pts.length - 1]
      const ex = p0.x + (p1.x - p0.x) * curveP
      const ey = p0.y + (p1.y - p0.y) * curveP
      ctx.beginPath()
      ctx.moveTo(toX(p0.x), toY(p0.y))
      ctx.lineTo(toX(ex), toY(ey))
      ctx.strokeStyle = color
      ctx.lineWidth = 2.1
      ctx.stroke()
      if (curveP >= 1) {
        ctx.save()
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(toX(0), toY(0))
        ctx.lineTo(toX(p0.x), toY(p0.y))
        ctx.strokeStyle = color
        ctx.globalAlpha = 0.75
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.restore()
        /* 标出原点 */
        ctx.beginPath()
        ctx.arc(toX(0), toY(0), 2.2, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
        ctx.font = `700 7.8px ${FONT}`
        ctx.textAlign = 'left'
        ctx.fillText('O', toX(0) + 3, toY(0) + 9)
      }
    } else {
      const [d0, d1] = cfg.domain
      const end = d0 + (d1 - d0) * curveP
      ctx.beginPath()
      let started = false
      const N = 48
      for (let i = 0; i <= N; i++) {
        const u = d0 + (end - d0) * (i / N)
        const vy = cfg.curve(u)
        if (!Number.isFinite(vy) || vy < 0 || vy > cfg.yMax) continue
        if (!started) { ctx.moveTo(toX(u), toY(vy)); started = true } else ctx.lineTo(toX(u), toY(vy))
      }
      ctx.strokeStyle = color
      ctx.lineWidth = 2.1
      ctx.stroke()
    }
  }

  /* 数据点：随动画逐个出现 */
  for (let i = 0; i < Math.min(ptCount, pts.length); i++) {
    ctx.beginPath()
    ctx.arc(toX(pts[i].x), toY(pts[i].y), 3.1, 0, Math.PI * 2)
    ctx.fillStyle = '#E65100'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
}

/* ---------- 共用小件 ---------- */
function drawReadout(ctx, rows) {
  const x = -308
  const y = -152
  const w = 120
  const h = 12 + rows.length * 19
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 8)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(207,216,220,0.95)'
  ctx.lineWidth = 1
  ctx.stroke()
  rows.forEach(([k, v, color], i) => {
    const yy = y + 20 + i * 19
    ctx.textAlign = 'left'
    ctx.font = `800 9px ${FONT}`
    ctx.fillStyle = '#78909C'
    ctx.fillText(k, x + 7, yy)
    ctx.textAlign = 'right'
    ctx.font = `800 9.8px ${FONT}`
    ctx.fillStyle = color
    ctx.fillText(v, x + w - 7, yy)
  })
  ctx.restore()
}

/* 压力表（墨线写实：0 ~ pmax，表心在 (cx,cy)，半径 r；0 在左下 150°，经正上方到右下 30°） */
function drawGauge(ctx, cx, cy, r, p, pmax) {
  ctx.save()
  /* 表壳 */
  ctx.beginPath()
  ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2)
  const shell = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  shell.addColorStop(0, '#78909C')
  shell.addColorStop(0.5, '#455A64')
  shell.addColorStop(1, '#37474F')
  ctx.fillStyle = shell
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#FBFDFE'
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1
  ctx.stroke()

  const ang = v => ((150 + (240 * v) / pmax) * Math.PI) / 180
  /* 刻度 */
  for (let i = 0; i <= Math.round(pmax * 10); i++) {
    const v = i / 10
    const major = i % 5 === 0
    const a = ang(v)
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    ctx.beginPath()
    ctx.moveTo(cx + ca * (r - 3), cy + sa * (r - 3))
    ctx.lineTo(cx + ca * (r - (major ? 11 : 6.5)), cy + sa * (r - (major ? 11 : 6.5)))
    ctx.strokeStyle = major ? '#263238' : '#607D8B'
    ctx.lineWidth = major ? 1.4 : 0.9
    ctx.stroke()
    if (major) {
      ctx.font = `700 7.4px ${FONT}`
      ctx.fillStyle = '#37474F'
      ctx.textAlign = 'center'
      const lr = r - 17
      ctx.fillText(v === 0 ? '0' : v.toFixed(1), cx + ca * lr, cy + sa * lr + 2.6)
    }
  }
  ctx.font = `700 6.8px ${FONT}`
  ctx.fillStyle = '#607D8B'
  ctx.textAlign = 'center'
  ctx.fillText('×10⁵ Pa', cx, cy + r * 0.56)

  /* 指针（针尖停在刻度数字内侧） */
  const a = ang(Math.max(0, Math.min(pmax, p)))
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  ctx.beginPath()
  ctx.moveTo(cx - ca * 8, cy - sa * 8)
  ctx.lineTo(cx + ca * (r - 22), cy + sa * (r - 22))
  ctx.strokeStyle = '#D32F2F'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.restore()
}

/* 数字传感器小屏（压强传感器 0~700 kPa / 读数） */
function drawSensorBox(ctx, cx, cy, title, value) {
  const w = 96
  const h = 50
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 9)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(cx - w / 2 + 8, cy - h / 2 + 22, w - 16, 22, 4)
  ctx.fillStyle = '#DCEBF7'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,144,156,0.6)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = '#546E7A'
  ctx.font = `700 7.6px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(title, cx, cy - h / 2 + 14)
  ctx.fillStyle = '#0D47A1'
  ctx.font = `800 11px ${FONT}`
  ctx.fillText(value, cx, cy - h / 2 + 37)
  ctx.restore()
}

/* ---------- 水浴基础装置（② ③ 共用）：铁架台 + 酒精灯 + 石棉网 + 250 mL 烧杯（Ø70×95 mm → 92×124） ---------- */
const BATH = {
  poleX: -250,
  bx0: -200, bx1: -108, rimY: -63, botY: 61, rimRy: 6,
  gauzeY: 61, gauzeX0: -216, gauzeX1: -92,
  lampCx: -154, lampBase: 146,
}

function lerpC(a, b, k) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`
}

function drawFlame(ctx, cx, baseY, h) {
  const w = 19
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx - w / 2, baseY)
  ctx.bezierCurveTo(cx - w / 2 - 1, baseY - h * 0.42, cx - w * 0.2, baseY - h * 0.62, cx, baseY - h)
  ctx.bezierCurveTo(cx + w * 0.2, baseY - h * 0.62, cx + w / 2 + 1, baseY - h * 0.42, cx + w / 2, baseY)
  ctx.quadraticCurveTo(cx, baseY + 4, cx - w / 2, baseY)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, baseY, 0, baseY - h)
  g.addColorStop(0, 'rgba(255,152,0,0.95)')
  g.addColorStop(0.7, 'rgba(255,111,0,0.92)')
  g.addColorStop(1, 'rgba(255,183,77,0.85)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.26, baseY)
  ctx.quadraticCurveTo(cx - w * 0.3, baseY - h * 0.36, cx, baseY - h * 0.56)
  ctx.quadraticCurveTo(cx + w * 0.3, baseY - h * 0.36, cx + w * 0.26, baseY)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255,238,140,0.95)'
  ctx.fill()
  ctx.restore()
}

function drawAlcoholLamp(ctx, cx, baseY, lit) {
  ctx.save()
  /* 灯身：扁圆玻璃壶 + 颈 */
  ctx.beginPath()
  ctx.moveTo(cx - 13, baseY - 46)
  ctx.bezierCurveTo(cx - 30, baseY - 40, cx - 29, baseY - 6, cx - 22, baseY - 2)
  ctx.lineTo(cx + 22, baseY - 2)
  ctx.bezierCurveTo(cx + 29, baseY - 6, cx + 30, baseY - 40, cx + 13, baseY - 46)
  ctx.closePath()
  const g = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0)
  g.addColorStop(0, 'rgba(190,214,230,0.75)')
  g.addColorStop(0.4, 'rgba(244,251,255,0.85)')
  g.addColorStop(1, 'rgba(168,198,218,0.8)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 灯内酒精液面 */
  ctx.beginPath()
  ctx.moveTo(cx - 25, baseY - 22)
  ctx.quadraticCurveTo(cx, baseY - 16, cx + 25, baseY - 22)
  ctx.lineTo(cx + 22, baseY - 4)
  ctx.lineTo(cx - 22, baseY - 4)
  ctx.closePath()
  ctx.fillStyle = 'rgba(178,216,240,0.75)'
  ctx.fill()
  /* 灯口颈 + 灯芯管 */
  ctx.beginPath()
  ctx.roundRect(cx - 11, baseY - 56, 22, 12, 2)
  ctx.fillStyle = 'rgba(226,240,250,0.9)'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(cx - 6.5, baseY - 62, 13, 7, 1.5)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.stroke()
  /* 灯芯 */
  ctx.beginPath()
  ctx.moveTo(cx, baseY - 62)
  ctx.lineTo(cx, baseY - 68)
  ctx.strokeStyle = '#6D4C41'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.restore()
  if (lit) drawFlame(ctx, cx, baseY - 66, 30)
}

function drawBathBack(ctx) {
  const { poleX, bx0, bx1, rimY, botY, rimRy, gauzeY, gauzeX0, gauzeX1 } = BATH
  ctx.save()
  /* 铁架台底座 + 立杆 */
  ctx.beginPath()
  ctx.roundRect(poleX - 28, 138, 56, 11, 4)
  const bg = ctx.createLinearGradient(0, 138, 0, 149)
  bg.addColorStop(0, '#607D8B')
  bg.addColorStop(1, '#37474F')
  ctx.fillStyle = bg
  ctx.fill()
  const pg = ctx.createLinearGradient(poleX - 4, 0, poleX + 4, 0)
  pg.addColorStop(0, '#78909C')
  pg.addColorStop(0.45, '#ECEFF1')
  pg.addColorStop(1, '#607D8B')
  ctx.fillStyle = pg
  ctx.fillRect(poleX - 4, -158, 8, 297)
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 0.8
  ctx.strokeRect(poleX - 4, -158, 8, 297)
  /* 铁圈托住石棉网（在石棉网下方） */
  ctx.beginPath()
  ctx.roundRect(poleX + 4, gauzeY + 4, gauzeX0 - poleX + 4, 4, 2)
  ctx.fillStyle = '#78909C'
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(poleX - 12, gauzeY - 2, 12, 16, 3)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.restore()
  /* 石棉网 */
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(gauzeX0, gauzeY, gauzeX1 - gauzeX0, 5, 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  for (let x = gauzeX0 + 6; x < gauzeX1 - 3; x += 7) {
    ctx.beginPath()
    ctx.moveTo(x, gauzeY + 0.8)
    ctx.lineTo(x + 3, gauzeY + 4.2)
    ctx.strokeStyle = 'rgba(69,90,100,0.5)'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
  /* 烧杯后壁（极淡） */
  ctx.beginPath()
  ctx.ellipse((bx0 + bx1) / 2, rimY, (bx1 - bx0) / 2 - 1.5, rimRy, 0, Math.PI, Math.PI * 2)
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 桌面接触阴影 */
  ctx.beginPath()
  ctx.ellipse(BATH.lampCx, 150, 40, 4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(38,50,56,0.14)'
  ctx.fill()
  void botY
  ctx.restore()
}

/**
 * 水浴其余部分：烧杯里的水 → inside() 画浸在水里的器材 → 压水色 → 烧杯前壁 → 温度计 → 白气
 */
function drawBathFront(ctx, { tC, waterY, clock }, inside) {
  const { bx0, bx1, rimY, botY, rimRy } = BATH
  const cx = (bx0 + bx1) / 2
  const halfW = (bx1 - bx0) / 2
  const warm = clamp01((tC - 27) / 60)
  const innerL = bx0 + 3
  const innerR = bx1 - 3
  const iw = innerR - innerL

  ctx.save()
  /* 杯身玻璃底衬 */
  ctx.beginPath()
  ctx.moveTo(bx0, rimY)
  ctx.lineTo(bx0, botY - 9)
  ctx.quadraticCurveTo(bx0 + 2, botY + 3, cx, botY + 3)
  ctx.quadraticCurveTo(bx1 - 2, botY + 3, bx1, botY - 9)
  ctx.lineTo(bx1, rimY)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  ctx.fill()

  /* 水 */
  ctx.beginPath()
  ctx.moveTo(innerL, waterY)
  ctx.lineTo(innerL, botY - 12)
  ctx.quadraticCurveTo(innerL + 2, botY - 1, cx, botY - 1)
  ctx.quadraticCurveTo(innerR - 2, botY - 1, innerR, botY - 12)
  ctx.lineTo(innerR, waterY)
  ctx.ellipse(cx, waterY, iw / 2, 5, 0, 0, Math.PI, true)
  ctx.closePath()
  const wg = ctx.createLinearGradient(0, waterY, 0, botY)
  wg.addColorStop(0, lerpC([206, 233, 246], [255, 232, 208], warm))
  wg.addColorStop(1, lerpC([140, 198, 228], [236, 178, 140], warm))
  ctx.fillStyle = wg
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, waterY, iw / 2, 5, 0, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(232,246,255,${0.55 * (1 - warm * 0.5)})`
  ctx.fill()
  ctx.strokeStyle = 'rgba(96,150,182,0.8)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()

  /* 浸在水里的器材（试管 / 玻璃筒） */
  if (inside) inside(ctx)

  /* 压一层水色：只压在杯内的水体轮廓里，让浸入部分像“泡在水里” */
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(innerL, waterY)
  ctx.lineTo(innerL, botY - 12)
  ctx.quadraticCurveTo(innerL + 2, botY - 1, cx, botY - 1)
  ctx.quadraticCurveTo(innerR - 2, botY - 1, innerR, botY - 12)
  ctx.lineTo(innerR, waterY)
  ctx.closePath()
  ctx.fillStyle = 'rgba(110,180,216,0.20)'
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, waterY, iw / 2, 5, 0, 0, Math.PI)
  ctx.strokeStyle = 'rgba(96,150,182,0.85)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()

  /* 烧杯前壁 + 杯口 + 倾倒嘴 + 玻璃高光 */
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(bx0, rimY)
  ctx.lineTo(bx0, botY - 9)
  ctx.quadraticCurveTo(bx0 + 2, botY + 3, cx, botY + 3)
  ctx.quadraticCurveTo(bx1 - 2, botY + 3, bx1, botY - 9)
  ctx.lineTo(bx1, rimY)
  ctx.strokeStyle = INK
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(cx, rimY, halfW, rimRy, 0, 0, Math.PI * 2)
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.stroke()
  /* 倾倒嘴 */
  ctx.beginPath()
  ctx.moveTo(bx0 - 3.5, rimY - 1)
  ctx.lineTo(bx0 + 9, rimY + 2.5)
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 高光 */
  ctx.beginPath()
  ctx.moveTo(bx0 + 8, rimY + 14)
  ctx.lineTo(bx0 + 8, botY - 24)
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.restore()

  /* 玻璃温度计（插在水浴里，玻璃泡全浸入、不碰杯壁杯底）—— 0~100 ℃，0.62 px/℃ */
  drawBathThermometer(ctx, -124, tC)

  /* 白气：只有水温高于 60 ℃ 才明显（水蒸气遇冷液化成小水珠） */
  if (tC > 60) {
    const a = ((tC - 60) / 27) * 0.85
    ctx.save()
    ctx.lineCap = 'round'
    for (const [wx, ph] of [[-190, 0], [-148, 1.9], [-138, 3.4]]) {
      const path = () => {
        ctx.beginPath()
        for (let i = 0; i <= 14; i++) {
          const q = i / 14
          const X = wx + Math.sin(q * 7 + clock * 2.2 + ph) * 3.2
          const Y = waterY - 4 - q * 30
          if (i === 0) ctx.moveTo(X, Y)
          else ctx.lineTo(X, Y)
        }
      }
      /* 先描一层淡蓝灰轮廓、再描白芯，白气在浅色背景上也看得清 */
      path()
      ctx.strokeStyle = `rgba(150,186,208,${a * 0.55})`
      ctx.lineWidth = 5
      ctx.stroke()
      path()
      ctx.strokeStyle = `rgba(255,255,255,${a})`
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.restore()
  }
}

function drawBathThermometer(ctx, x, tC) {
  ctx.save()
  /* 玻璃管 */
  ctx.beginPath()
  ctx.roundRect(x - 3.2, -88, 6.4, 136, 3.2)
  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 玻璃泡 */
  ctx.beginPath()
  ctx.arc(x, 52, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 红液柱：0 ℃ 在 y=44，0.62 px/℃ */
  const yCol = 44 - 0.62 * Math.max(0, Math.min(100, tC))
  ctx.beginPath()
  ctx.roundRect(x - 1.4, yCol, 2.8, 46 - yCol, 1.4)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  /* 刻度：20/40/60/80/100 */
  ctx.font = `600 6.6px ${FONT}`
  ctx.fillStyle = '#455A64'
  ctx.textAlign = 'right'
  for (let tv = 20; tv <= 100; tv += 20) {
    const ty = 44 - 0.62 * tv
    ctx.beginPath()
    ctx.moveTo(x - 3.2, ty)
    ctx.lineTo(x - 8, ty)
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.fillText(String(tv), x - 9.5, ty + 2.3)
  }
  ctx.restore()
}

export default function GasLawsScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    t: 0,
    run: false,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  /* Tab2 顶部「重置」：换 key 让 NbGasLawLab 整块重挂载（它自己的状态在组件内部） */
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => {
      setPortrait(window.matchMedia('(orientation: portrait)').matches)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 0, H: 0, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      render(ctx, R)
      /* 读数与画面同帧：把侧栏里显示的读数按显示精度拼进 key，变了才刷新 */
      const runTag = s.run ? (s.t >= DUR[s.step] ? 'd' : 'r') : 'i'
      let live
      if (s.step === 0) {
        const st = boyleState(s.t)
        const p = BOYLE_C / (st.L * BOYLE.S)
        live = `${st.L.toFixed(1)}|${p.toFixed(2)}|${(p * st.L).toFixed(2)}|${st.pts}|${st.curve >= 1 ? 1 : 0}`
      } else {
        const st = heatState(s.t)
        const TK = Math.round(cToK(st.tc))
        if (s.step === 1) {
          const p = (CHARLES.p0 * cToK(st.tc)) / CHARLES.T0
          live = `${TK}|${p.toFixed(2)}|${charlesPT(st.tc)}|${st.pts}|${st.curve >= 1 ? 1 : 0}`
        } else {
          const V = (GAYLUSSAC.V0 * cToK(st.tc)) / GAYLUSSAC.T0
          live = `${TK}|${V.toFixed(1)}|${gayVT(st.tc).toFixed(4)}|${st.pts}|${st.curve >= 1 ? 1 : 0}`
        }
      }
      const key = `${s.step}|${live}|${runTag}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  /* ---------------- 绘制 ---------------- */
  function render(ctx, R) {
    const W = R.W
    const H = R.H
    const s = S.current
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)

    const lx = -Math.max(330, W * 0.5 + 30)
    const rx = Math.max(330, W * 0.5 + 30)
    const top = -Math.max(200, H * 0.5 + 20)
    const bot = Math.max(200, H * 0.5 + 20)
    const wall = ctx.createLinearGradient(0, top, 0, FLOOR_Y)
    wall.addColorStop(0, '#FBFDFE')
    wall.addColorStop(1, '#EEF4F8')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, FLOOR_Y - top)
    const table = ctx.createLinearGradient(0, FLOOR_Y, 0, bot)
    table.addColorStop(0, '#E2EEF4')
    table.addColorStop(1, '#D2E4ED')
    ctx.fillStyle = table
    ctx.fillRect(lx, FLOOR_Y, rx - lx, bot - FLOOR_Y)
    ctx.beginPath()
    ctx.moveTo(lx, FLOOR_Y)
    ctx.lineTo(rx, FLOOR_Y)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    if (s.step === 0) drawStep0(ctx, s)
    else if (s.step === 1) drawStep1(ctx, s)
    else drawStep2(ctx, s)
    ctx.restore()
  }

  /* ① 玻意耳定律（等温）：推活塞 4.0 → 2.0 cm，压力表 1.00 → 2.00×10⁵ Pa，p–V 双曲线 */
  function drawStep0(ctx, s) {
    const st = boyleState(s.t)
    const L = st.L
    const p = BOYLE_C / (L * BOYLE.S)
    const POLE = -130
    const TUBE_CX = -55
    const TW = 14
    const TUBE_TOP = -146
    const TUBE_BOT = 14
    const PXCM = 40
    const faceY = TUBE_TOP + (BOYLE.L0 - L) * PXCM
    const push = (BOYLE.L0 - L) * PXCM

    /* 铁架台 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(POLE - 34, 120, 68, 11, 4)
    const bg = ctx.createLinearGradient(0, 120, 0, 131)
    bg.addColorStop(0, '#607D8B')
    bg.addColorStop(1, '#37474F')
    ctx.fillStyle = bg
    ctx.fill()
    const pg = ctx.createLinearGradient(POLE - 4, 0, POLE + 4, 0)
    pg.addColorStop(0, '#78909C')
    pg.addColorStop(0.45, '#ECEFF1')
    pg.addColorStop(1, '#607D8B')
    ctx.fillStyle = pg
    ctx.fillRect(POLE - 4, -166, 8, 288)
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 0.8
    ctx.strokeRect(POLE - 4, -166, 8, 288)
    /* 夹具横臂（蓝色） */
    ctx.beginPath()
    ctx.roundRect(POLE + 4, TUBE_TOP - 5, TUBE_CX - TW - 6 - (POLE + 4), 11, 3)
    ctx.fillStyle = '#5C9BD6'
    ctx.fill()
    ctx.strokeStyle = '#2E6DA4'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()

    /* 导管：刻度管顶 → 上折 → 压力表顶 */
    ctx.save()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 5
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(TUBE_CX, TUBE_TOP - 8)
    ctx.lineTo(TUBE_CX, -164)
    ctx.lineTo(POLE, -164)
    ctx.lineTo(POLE, -135)
    ctx.stroke()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.restore()

    /* 压力表：量程 0~2.5×10⁵ Pa，读数最大 2.00（留余量） */
    drawGauge(ctx, POLE, -92, 41, p, 2.5)

    /* 刻度管 */
    ctx.save()
    /* 管身玻璃 */
    ctx.beginPath()
    ctx.roundRect(TUBE_CX - TW - 3, TUBE_TOP - 4, (TW + 3) * 2, TUBE_BOT - TUBE_TOP + 4, [0, 0, 12, 12])
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.stroke()
    /* 管内：空气柱 + 分子 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(TUBE_CX - TW, TUBE_TOP, TW * 2, TUBE_BOT - TUBE_TOP, [0, 0, 10, 10])
    ctx.clip()
    const gg = ctx.createLinearGradient(TUBE_CX - TW, 0, TUBE_CX + TW, 0)
    gg.addColorStop(0, 'rgba(120,176,226,0.42)')
    gg.addColorStop(0.45, 'rgba(176,214,244,0.30)')
    gg.addColorStop(1, 'rgba(108,162,214,0.42)')
    ctx.fillStyle = gg
    ctx.fillRect(TUBE_CX - TW, TUBE_TOP, TW * 2, faceY - TUBE_TOP)
    const gh = faceY - TUBE_TOP - 8
    for (let i = 0; i < MOLS.length; i++) {
      const m = MOLS[i]
      ctx.beginPath()
      ctx.arc(TUBE_CX - TW + 4 + m[0] * (TW * 2 - 8), TUBE_TOP + 4 + m[1] * gh, 1.7, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(25,90,150,0.55)'
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255,255,255,0.36)'
    ctx.fillRect(TUBE_CX - TW + 5, TUBE_TOP, 4, faceY - TUBE_TOP)
    ctx.restore()
    /* 管顶封盖 + 夹具环 */
    ctx.beginPath()
    ctx.roundRect(TUBE_CX - 9, TUBE_TOP - 9, 18, 8, 2)
    ctx.fillStyle = '#78909C'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(TUBE_CX - TW - 5, TUBE_TOP - 6, (TW + 5) * 2, 15, 3)
    ctx.fillStyle = '#5C9BD6'
    ctx.fill()
    ctx.strokeStyle = '#2E6DA4'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()

    /* 刻度：0 在管底（y=14），4 cm 在管顶（y=-146），每 0.25 cm 一格、每 1 cm 标数 */
    ctx.save()
    for (let i = 0; i <= 16; i++) {
      const cm = i * 0.25
      const y = TUBE_BOT - cm * PXCM
      const major = i % 4 === 0
      ctx.beginPath()
      ctx.moveTo(TUBE_CX + TW + 3, y)
      ctx.lineTo(TUBE_CX + TW + 3 + (major ? 8 : 4.5), y)
      ctx.strokeStyle = major ? '#263238' : '#546E7A'
      ctx.lineWidth = major ? 1.3 : 0.8
      ctx.stroke()
      if (major) {
        ctx.font = `700 8.4px ${FONT}`
        ctx.fillStyle = '#37474F'
        ctx.textAlign = 'left'
        ctx.fillText(String(cm), TUBE_CX + TW + 14, y + 3)
      }
    }
    ctx.font = `600 7.4px ${FONT}`
    ctx.fillStyle = '#607D8B'
    ctx.textAlign = 'left'
    ctx.fillText('cm', TUBE_CX + TW + 14, TUBE_BOT + 11)
    /* S = 1 cm² 标注（刻度管左下，避开压力表） */
    ctx.textAlign = 'right'
    ctx.font = `700 8.6px ${FONT}`
    ctx.fillStyle = '#1565C0'
    ctx.fillText('S = 1 cm²', TUBE_CX - TW - 4, TUBE_BOT + 12)
    ctx.restore()

    /* 活塞（金属头 + 连杆 + T 形手柄） */
    ctx.save()
    const rodBot = TUBE_BOT + push + 14
    ctx.fillStyle = '#90A4AE'
    ctx.fillRect(TUBE_CX - 3, faceY + 4, 6, rodBot - faceY - 4)
    ctx.strokeStyle = 'rgba(55,71,79,0.6)'
    ctx.lineWidth = 0.8
    ctx.strokeRect(TUBE_CX - 3, faceY + 4, 6, rodBot - faceY - 4)
    ctx.beginPath()
    ctx.roundRect(TUBE_CX - 16, rodBot, 32, 6, 3)
    ctx.fillStyle = '#607D8B'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const hg = ctx.createLinearGradient(0, faceY - 5, 0, faceY + 5)
    hg.addColorStop(0, '#F4F7F9')
    hg.addColorStop(0.5, '#C3CCD3')
    hg.addColorStop(1, '#8A959D')
    ctx.beginPath()
    ctx.roundRect(TUBE_CX - TW, faceY - 5, TW * 2, 10, 2.5)
    ctx.fillStyle = hg
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.restore()

    /* 读数卡 + 图 + 标题/结论 */
    drawReadout(ctx, [
      ['V', `${L.toFixed(1)} mL`, '#1565C0'],
      ['p', `${p.toFixed(2)}×10⁵ Pa`, '#E65100'],
      ['pV', `${(p * L).toFixed(2)} ×10⁵ Pa·mL`, '#2E7D32'],
    ])
    drawChart(ctx, CHARTS.boylePV, BOYLE_ROWS.map(r => ({ x: r.V, y: r.p })), st.pts, st.curve, '#1565C0')

    chip(ctx, 0, -172, 600, 24, '① 玻意耳定律：一定质量的气体，温度不变时，压强 p 与体积 V 成反比（等温过程）', { fs: 10.1 })
    const done = st.done
    chip(ctx, 0, 165, 590, 24,
      done
        ? `pV = ${BOYLE_C.toFixed(2)}×10⁵ Pa·mL 保持不变 → 双曲线的一支 → 玻意耳定律 p₁V₁ = p₂V₂`
        : st.pts === 0
          ? `初始：L = 4.0 cm → V = 4.0 mL，p = 1.00×10⁵ Pa；缓慢推活塞（等温）`
          : `缓慢推活塞（等温）：V = ${L.toFixed(1)} mL，p = ${p.toFixed(2)}×10⁵ Pa，pV = ${(p * L).toFixed(2)}（恒量）`,
      {
        fill: done ? '#FFF8E1' : 'rgba(255,255,255,0.96)',
        stroke: 'rgba(226,161,0,0.6)',
        color: '#7A4E00',
        fs: 10.1,
      })
  }

  /* ② 查理定律（等容）：水浴 27 → 87 ℃，试管里的空气体积不变，p 随 T 成正比增大 */
  function drawStep1(ctx, s) {
    const st = heatState(s.t)
    const tC = st.tc
    const TK = cToK(tC)
    const p = (CHARLES.p0 * TK) / CHARLES.T0
    const heating = s.run && s.t < DUR[1]
    const clock = typeof performance !== 'undefined' ? performance.now() / 1000 : 0

    drawBathBack(ctx)
    drawAlcoholLamp(ctx, BATH.lampCx, BATH.lampBase, heating)

    /* 试管（带塞，内封空气）：中心 x=-170，内径 19，管口 -82、管底 45.5 */
    const tx = -170
    const thw = 9.5
    drawBathFront(ctx, { tC, waterY: -22, clock }, (c) => {
      c.save()
      /* 玻璃管身 */
      c.beginPath()
      c.moveTo(tx - thw, -82)
      c.lineTo(tx - thw, 36)
      c.arc(tx, 36, thw, Math.PI, 0, true)
      c.lineTo(tx + thw, -82)
      c.closePath()
      c.fillStyle = 'rgba(255,255,255,0.55)'
      c.fill()
      /* 管内空气：体积不变 —— 分子数、密度不变；温度越高抖动越快 */
      c.save()
      c.clip()
      c.fillStyle = 'rgba(140,196,240,0.30)'
      c.fillRect(tx - thw, -82, thw * 2, 130)
      const sp = Math.sqrt(TK / 300)
      for (let i = 0; i < MOLS.length; i++) {
        const m = MOLS[i]
        const X = tx + (m[0] - 0.5) * 12 + Math.sin(clock * 3.1 * sp + m[2]) * 1.6
        const Y = -70 + m[1] * 104 + Math.cos(clock * 2.7 * sp + m[2] * 1.3) * 1.6
        c.beginPath()
        c.arc(X, Y, 1.55, 0, Math.PI * 2)
        c.fillStyle = 'rgba(25,90,150,0.55)'
        c.fill()
      }
      c.fillStyle = 'rgba(255,255,255,0.34)'
      c.fillRect(tx - thw + 2.2, -82, 3, 130)
      c.restore()
      c.strokeStyle = INK
      c.lineWidth = 1.9
      c.stroke()
      /* 橡胶塞 */
      c.beginPath()
      c.moveTo(tx - 13, -98)
      c.lineTo(tx + 13, -98)
      c.lineTo(tx + 11, -82)
      c.lineTo(tx - 11, -82)
      c.closePath()
      c.fillStyle = '#8D6E63'
      c.fill()
      c.strokeStyle = '#4E342E'
      c.lineWidth = 1.4
      c.stroke()
      /* 标注：封闭气体·体积不变（标在烧杯左侧） */
      c.fillStyle = '#1565C0'
      c.font = `700 8.4px ${FONT}`
      c.textAlign = 'right'
      c.fillText('V 不变', -206, 4)
      c.restore()
    })

    /* 导管：塞子顶 → 压强传感器 */
    ctx.save()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 4.6
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tx, -98)
    ctx.lineTo(tx, -156)
    ctx.lineTo(30, -156)
    ctx.lineTo(30, -131)
    ctx.stroke()
    ctx.strokeStyle = '#ECEFF1'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.restore()

    /* 压强传感器（NB SensorTempAndPascal：0~700 kPa） */
    drawSensorBox(ctx, 30, -105, '压强传感器 0~700 kPa', `${p.toFixed(2)}×10⁵ Pa`)

    drawReadout(ctx, [
      ['T', `${Math.round(TK)} K / ${tC.toFixed(0)} ℃`, '#1565C0'],
      ['p', `${p.toFixed(2)}×10⁵ Pa`, '#E65100'],
      ['p/T', `${charlesPT(tC)} Pa/K`, '#2E7D32'],
    ])
    drawChart(ctx, CHARTS.charlesPT, CHARLES_ROWS.map(r => ({ x: r.T, y: r.p })), st.pts, st.curve, '#C62828')

    chip(ctx, 0, -172, 600, 24, '② 查理定律：一定质量的气体，体积不变时，压强 p 与热力学温度 T 成正比（等容过程）', { fs: 10.1 })
    const done = st.done
    chip(ctx, 0, 165, 590, 24,
      done
        ? `p/T = ${charlesPT(tC)} Pa/K 保持不变 → p–T 图是过原点的直线 → 查理定律 p₁/T₁ = p₂/T₂`
        : heating
          ? `水浴加热（等容）：T = ${Math.round(TK)} K（${tC.toFixed(0)} ℃），p = ${p.toFixed(2)}×10⁵ Pa，p/T = ${charlesPT(tC)} Pa/K`
          : st.pts === 0
            ? `初始：水浴 27 ℃（300 K），管内压强 p = 1.00×10⁵ Pa；点燃酒精灯缓慢加热`
            : `加热暂停：T = ${Math.round(TK)} K（${tC.toFixed(0)} ℃），p = ${p.toFixed(2)}×10⁵ Pa`,
      {
        fill: done ? '#FFF8E1' : 'rgba(255,255,255,0.96)',
        stroke: 'rgba(226,161,0,0.6)',
        color: '#7A4E00',
        fs: 10.1,
      })
  }

  /* ③ 盖-吕萨克定律（等压）：竖直玻璃筒（S = 2 cm²）浸在水浴中，轻活塞自由滑动，p = p₀ 不变 */
  function drawStep2(ctx, s) {
    const st = heatState(s.t)
    const tC = st.tc
    const TK = cToK(tC)
    const V = (GAYLUSSAC.V0 * TK) / GAYLUSSAC.T0
    const L = (GAYLUSSAC.L0 * TK) / GAYLUSSAC.T0
    const heating = s.run && s.t < DUR[2]
    const clock = typeof performance !== 'undefined' ? performance.now() / 1000 : 0

    drawBathBack(ctx)
    drawAlcoholLamp(ctx, BATH.lampCx, BATH.lampBase, heating)

    /* 玻璃筒：中心 x=-154（= 烧杯轴），内腔半宽 15.5（S=2 cm² → 15.5 px/cm），0 刻线 y=46 */
    const cx = -154
    const hw = 15.5
    const Y0 = 46
    const PXCM = 15.5
    const faceY = Y0 - L * PXCM
    const topY = -68
    drawBathFront(ctx, { tC, waterY: -52, clock }, (c) => {
      c.save()
      /* 筒身玻璃 */
      c.beginPath()
      c.roundRect(cx - hw - 3.5, topY, (hw + 3.5) * 2, Y0 + 4 - topY, [0, 0, 10, 10])
      c.fillStyle = 'rgba(255,255,255,0.5)'
      c.fill()
      /* 管内气体 */
      c.save()
      c.beginPath()
      c.roundRect(cx - hw, topY, hw * 2, Y0 - topY, [0, 0, 8, 8])
      c.clip()
      const gg = c.createLinearGradient(cx - hw, 0, cx + hw, 0)
      gg.addColorStop(0, 'rgba(120,176,226,0.42)')
      gg.addColorStop(0.45, 'rgba(176,214,244,0.30)')
      gg.addColorStop(1, 'rgba(108,162,214,0.42)')
      c.fillStyle = gg
      c.fillRect(cx - hw, faceY, hw * 2, Y0 - faceY)
      const gh = Y0 - faceY - 8
      for (let i = 0; i < MOLS.length; i++) {
        const m = MOLS[i]
        c.beginPath()
        c.arc(cx - hw + 4 + m[0] * (hw * 2 - 8), faceY + 4 + m[1] * gh, 1.6, 0, Math.PI * 2)
        c.fillStyle = 'rgba(25,90,150,0.55)'
        c.fill()
      }
      c.restore()
      c.strokeStyle = INK
      c.lineWidth = 2
      c.stroke()
      /* 刻度（右侧）：0~7 cm，每 1 cm 一格、每 2 cm 标数 */
      for (let cm = 0; cm <= 7; cm++) {
        const y = Y0 - cm * PXCM
        const major = cm % 2 === 0
        c.beginPath()
        c.moveTo(cx + hw + 3.5, y)
        c.lineTo(cx + hw + 3.5 + (major ? 7 : 4), y)
        c.strokeStyle = major ? '#263238' : '#546E7A'
        c.lineWidth = major ? 1.25 : 0.8
        c.stroke()
        if (major) {
          c.font = `700 7.8px ${FONT}`
          c.fillStyle = '#37474F'
          c.textAlign = 'left'
          c.fillText(String(cm), cx + hw + 12.5, y + 2.8)
        }
      }
      c.font = `600 7px ${FONT}`
      c.fillStyle = '#607D8B'
      c.textAlign = 'left'
      c.fillText('cm', cx + hw + 12.5, Y0 + 11)
      /* 活塞：金属头 + 细杆 + 手柄（随气体膨胀整体上移） */
      const rodTop = faceY - 44
      c.fillStyle = '#90A4AE'
      c.fillRect(cx - 2.6, rodTop, 5.2, faceY - 4 - rodTop)
      c.strokeStyle = 'rgba(55,71,79,0.6)'
      c.lineWidth = 0.8
      c.strokeRect(cx - 2.6, rodTop, 5.2, faceY - 4 - rodTop)
      c.beginPath()
      c.roundRect(cx - 15, rodTop - 6, 30, 6, 3)
      c.fillStyle = '#607D8B'
      c.fill()
      c.strokeStyle = '#37474F'
      c.lineWidth = 1.1
      c.stroke()
      const hg = c.createLinearGradient(0, faceY - 4.5, 0, faceY + 4.5)
      hg.addColorStop(0, '#F4F7F9')
      hg.addColorStop(0.5, '#C3CCD3')
      hg.addColorStop(1, '#8A959D')
      c.beginPath()
      c.roundRect(cx - hw, faceY - 4.5, hw * 2, 9, 2.2)
      c.fillStyle = hg
      c.fill()
      c.strokeStyle = '#455A64'
      c.lineWidth = 1.2
      c.stroke()
      c.restore()
    })

    /* 等压标注 */
    ctx.save()
    ctx.fillStyle = '#C62828'
    ctx.font = `700 9px ${FONT}`
    ctx.textAlign = 'left'
    ctx.fillText('轻活塞自由滑动（上方与大气相通）', -128, -100)
    ctx.fillStyle = '#E65100'
    ctx.fillText('→ 气体压强 p = p₀ = 1.00×10⁵ Pa 不变', -128, -86)
    ctx.restore()

    drawReadout(ctx, [
      ['T', `${Math.round(TK)} K / ${tC.toFixed(0)} ℃`, '#1565C0'],
      ['V', `${V.toFixed(1)} mL`, '#E65100'],
      ['V/T', `${(V / TK).toFixed(4)} mL/K`, '#2E7D32'],
    ])
    drawChart(ctx, CHARTS.gayVT, GAYLUSSAC_ROWS.map(r => ({ x: r.T, y: r.V })), st.pts, st.curve, '#2E7D32')

    chip(ctx, 0, -172, 600, 24, '③ 盖-吕萨克定律：一定质量的气体，压强不变时，体积 V 与热力学温度 T 成正比（等压过程）', { fs: 10.1 })
    const done = st.done
    chip(ctx, 0, 165, 590, 24,
      done
        ? `V/T = ${(V / TK).toFixed(4)} mL/K 保持不变 → V–T 图是过原点的直线 → 盖-吕萨克定律 V₁/T₁ = V₂/T₂`
        : heating
          ? `水浴加热（等压）：T = ${Math.round(TK)} K（${tC.toFixed(0)} ℃），V = ${V.toFixed(1)} mL（空气柱 ${L.toFixed(1)} cm），V/T = ${(V / TK).toFixed(4)} mL/K`
          : st.pts === 0
            ? `初始：水浴 27 ℃（300 K），空气柱 5.0 cm → V = 10.0 mL，p = p₀ 不变`
            : `加热暂停：T = ${Math.round(TK)} K（${tC.toFixed(0)} ℃），V = ${V.toFixed(1)} mL`,
      {
        fill: done ? '#FFF8E1' : 'rgba(255,255,255,0.96)',
        stroke: 'rgba(226,161,0,0.6)',
        color: '#7A4E00',
        fs: 10.1,
      })
  }

  /* ---------------- 交互 ---------------- */
  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      /* Tab2 的实验状态在 NbGasLawLab 内部：换 key 重新挂载，顶部「重置」才真的清零 */
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const dur = DUR[step]
  const running = s.run && s.t < dur

  function primaryFn() {
    const st = S.current
    const d = DUR[st.step]
    if (!st.run || st.t >= d) {
      st.t = 0
      st.run = true
    }
    bump()
  }

  const primaryLabel = step === 0
    ? (!s.run ? '🔽 推活塞压缩，测 6 组数据' : s.t >= dur ? '↺ 再测一次' : '推活塞中…')
    : (!s.run ? '🔥 水浴加热，测 6 组数据' : s.t >= dur ? '↺ 再测一次' : '加热中…')

  const footNote = step === 0
    ? `等温：缓慢推拉，气体与外界充分热交换，温度保持 ${ROOM_T_C} ℃（300 K）`
    : step === 1
      ? '等容：试管密封，体积 V 不变；水浴上限 87 ℃ ＜ 100 ℃，不会沸腾'
      : '等压：轻活塞自由滑动，气体压强始终等于大气压 p₀'

  /* 侧栏读数（与画布同步：都由同一 t 现算） */
  let live
  if (step === 0) {
    const st = boyleState(s.t)
    const p = BOYLE_C / (st.L * BOYLE.S)
    live = {
      items: [
        ['体积 V', `${st.L.toFixed(1)} mL`, '#1565C0'],
        ['压强 p', `${p.toFixed(2)}×10⁵ Pa`, '#E65100'],
        ['pV', `${(p * st.L).toFixed(2)} ×10⁵ Pa·mL`, '#2E7D32'],
      ],
    }
  } else if (step === 1) {
    const st = heatState(s.t)
    const TK = Math.round(cToK(st.tc))
    const p = (CHARLES.p0 * cToK(st.tc)) / CHARLES.T0
    live = {
      items: [
        ['温度 T', `${TK} K（${st.tc.toFixed(0)} ℃）`, '#1565C0'],
        ['压强 p', `${p.toFixed(2)}×10⁵ Pa`, '#E65100'],
        ['p/T', `${charlesPT(st.tc)} Pa/K`, '#2E7D32'],
      ],
    }
  } else {
    const st = heatState(s.t)
    const TK = Math.round(cToK(st.tc))
    const V = (GAYLUSSAC.V0 * cToK(st.tc)) / GAYLUSSAC.T0
    live = {
      items: [
        ['温度 T', `${TK} K（${st.tc.toFixed(0)} ℃）`, '#1565C0'],
        ['体积 V', `${V.toFixed(1)} mL`, '#E65100'],
        ['V/T', `${(V / TK).toFixed(4)} mL/K`, '#2E7D32'],
      ],
    }
  }
  void gayVT

  if (tab === 2) {
    return (
      <SceneShell
        title="气体实验定律"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.gasLaws}
      >
        <NbGasLawLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="气体实验定律"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🌡 气体实验定律</div>
                <div style={styles.panelSub}>等温 pV=C · 等容 p/T=C · 等压 V/T=C</div>
              </div>
              <span style={styles.badge}>选择性必修三</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
            </div>

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {live.items.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 4px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 30%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 4px', fontSize: 11, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.15fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveCardCompact: { gridTemplateColumns: '1.1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}