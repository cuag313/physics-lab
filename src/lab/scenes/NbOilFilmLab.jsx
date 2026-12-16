import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  TRAY_W, TRAY_H, CONC_RATIO, DROPS_PER_ML, DROP_VOL_ML, V_PURE_ML, V_PURE_M3,
  GRID_COLS, GRID_ROWS, FILM_RESULT, filmPolygon, sci,
} from './oilFilmModel'

/* 器材库实物素材：NB「用油膜法估测分子大小 / Oilslick」图集逐帧裁剪（与 NB 原实验同一套图） */
import trayWaterPng from '../../assets/nb/oil/tray_water.png'
import trayPowderPng from '../../assets/nb/oil/tray_powder.png'
import reagentPng from '../../assets/nb/oil/reagent_1000.png'
import syringePng from '../../assets/nb/oil/syringe.png'
import plungerPng from '../../assets/nb/oil/plunger.png'
import powderPng from '../../assets/nb/oil/powder.png'
import penPng from '../../assets/nb/oil/pen.png'

/**
 * NbOilFilmLab — 「用油膜法估测油酸分子的大小」自己动手（定量实验）
 *
 * 按 NB Oilslick 实验的顺序：撒痱子粉 → 注射器滴一滴 1:1000 油酸酒精溶液 →
 * 油膜扩散稳定 → 盖玻璃板用彩笔描轮廓 → 铺 1 cm 坐标纸数格子（超过半格算 1 格）→ d = V / S。
 *
 * 1:1 口径（px/cm）：
 *   · 浅盘素材 720×356 px 表示 24.5 cm × 20.0 cm 的实物浅盘 → 设计画布 440 px 宽 → 17.96 设计px/cm
 *   · 坐标纸视图：1 cm 方格统一 18 设计px（与浅盘同一量级，整格误差 <1%）
 *   · 油膜轮廓在两种视图里共用同一套 cm 坐标（oilFilmModel.filmPolygon），面积/格数完全一致
 */

const DESIGN_W = 720
const DESIGN_H = 480

/* ---------- 浅盘视图几何（设计坐标，原点在画布中心） ---------- */
const TRAY_DW = 440
const TRAY_DH = (TRAY_DW * 356) / 720       // 浅盘素材 720×356 等比
const TRAY_L = -345
const TRAY_T = -40
const PX2D = 720 / TRAY_DW                   // 素材像素 → 设计单位

/* 浅盘素材里水面四角（素材像素坐标：左上/右上/右下/左下） */
const WATER_QUAD = [[96, 46], [628, 46], [696, 246], [26, 246]]

function cmToDesign(xcm, ycm) {
  const u = Math.max(0, Math.min(1, (xcm + TRAY_W / 2) / TRAY_W))
  const v = Math.max(0, Math.min(1, (ycm + TRAY_H / 2) / TRAY_H))
  const [tl, tr, br, bl] = WATER_QUAD
  const sx = (1 - v) * ((1 - u) * tl[0] + u * tr[0]) + v * ((1 - u) * bl[0] + u * br[0])
  const sy = (1 - v) * ((1 - u) * tl[1] + u * tr[1]) + v * ((1 - u) * bl[1] + u * br[1])
  return [TRAY_L + sx / PX2D, TRAY_T + sy / PX2D]
}

const FILM_C = cmToDesign(0, 0)   // 油膜中心在浅盘视图里的位置

/* 注射器：素材 55×207、活塞 32×143，缩放 0.5 */
const SYR_K = 0.5
const SYR_W = 55 * SYR_K
const SYR_H = 207 * SYR_K
const PLG_W = 32 * SYR_K
const PLG_H = 143 * SYR_K
const SYR_PARK_X = 215
const SYR_PARK_T = -140
const SYR_LIFT_X = FILM_C[0] - SYR_W / 2
const SYR_LIFT_T = -28 - SYR_H

/* ---------- 坐标纸俯视图几何 ---------- */
const GV_CELL = 18                            // 1 cm 方格 = 18 设计px
const GV_W = GRID_COLS * GV_CELL
const GV_H = GRID_ROWS * GV_CELL
const GV_X0 = -GV_W / 2
const GV_Y0 = -176
const GV_CX = 0
const GV_CY = GV_Y0 + GV_H / 2

const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

const PHASE_TIP = {
  water: '浅盘盛水约 2 cm 深，水面保持平静',
  powdering: '把痱子粉薄而均匀地撒在水面上',
  powdered: '痱子粉已浮在水面 → 下一步用注射器滴 1 滴溶液',
  dropping: '注射器移到浅盘上方，滴 1 滴油酸酒精溶液',
  spreading: '酒精溶于水并挥发，油酸在水面展开成单分子油膜',
  spread: '油膜形状稳定：轮廓清晰、不再扩大',
  tracing: '盖上玻璃板，用彩笔沿油膜边缘描出轮廓',
  traced: '轮廓已描在玻璃板上 → 下一步铺 1 cm 坐标纸数格子',
  counting: `铺坐标纸：超过半格算 1 格，不足半格舍去（共 ${FILM_RESULT.count} 格）`,
  counted: `数出 ${FILM_RESULT.count} 格 → S = ${FILM_RESULT.count} cm²`,
  done: `d = V / S ≈ ${sci(FILM_RESULT.d_m, 1)} m（数量级 10⁻¹⁰ m）`,
}

const BUSY = { powdering: 1, dropping: 1, spreading: 1, tracing: 1, counting: 1 }

export default function NbOilFilmLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const imgRef = useRef({})
  const [imgsReady, setImgsReady] = useState(0)
  const S_ = useRef({
    phase: 'water',   // water | powdering | powdered | dropping | spreading | spread | tracing | traced | counting | counted | done
    t: 0,
    clock: 0,
    powder: 0,
    lift: 0,
    dropT: 0,
    spread: 0,
    plate: 0,
    trace: 0,
    count: 0,
  })

  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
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

  /* 载入 NB 实物素材 */
  useEffect(() => {
    const srcs = {
      trayWater: trayWaterPng, trayPowder: trayPowderPng, reagent: reagentPng,
      syringe: syringePng, plunger: plungerPng, powder: powderPng, pen: penPng,
    }
    let alive = true
    let loaded = 0
    Object.entries(srcs).forEach(([key, src]) => {
      const img = new Image()
      img.onload = () => {
        if (!alive) return
        imgRef.current[key] = img
        loaded += 1
        setImgsReady(loaded)
      }
      img.onerror = () => {
        if (!alive) return
        loaded += 1
        setImgsReady(loaded)
      }
      img.src = src
    })
    return () => { alive = false }
  }, [])

  useEffect(() => {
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
      S_.current.clock = now / 1000
      step(dt)
      draw(ctx, R)
      /* 相位一变立刻刷新侧栏（当前提示/按钮文案/读数卡），与画布同帧，不再等 300 ms 轮询 */
      if (S_.current.phase !== lastKey.current) {
        lastKey.current = S_.current.phase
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
  }, [])

  /* ---------------- 时间线 ---------------- */
  function step(dt) {
    const s = S_.current
    s.t += dt
    if (s.phase === 'powdering') {
      s.powder = e(Math.min(1, s.t / 1.4))
      if (s.t >= 1.4) { s.powder = 1; s.phase = 'powdered'; s.t = 0 }
    } else if (s.phase === 'dropping') {
      s.lift = e(Math.min(1, s.t / 0.55))
      s.dropT = Math.max(0, Math.min(1, (s.t - 0.6) / 0.4))
      if (s.t >= 1.0) { s.phase = 'spreading'; s.t = 0; s.lift = 1; s.dropT = 0 }
    } else if (s.phase === 'spreading') {
      s.lift = 1 - e(Math.min(1, s.t / 0.7))
      s.spread = e(Math.min(1, s.t / 2.2))
      if (s.t >= 2.2) { s.spread = 1; s.lift = 0; s.phase = 'spread'; s.t = 0 }
    } else if (s.phase === 'tracing') {
      s.plate = e(Math.min(1, s.t / 0.45))
      s.trace = Math.max(0, Math.min(1, (s.t - 0.3) / 1.5))
      if (s.trace >= 1) { s.trace = 1; s.phase = 'traced'; s.t = 0 }
    } else if (s.phase === 'counting') {
      const p = e(Math.min(1, Math.max(0, (s.t - 0.15) / 2.2)))
      s.count = Math.round(p * FILM_RESULT.count)
      if (s.t >= 2.35) { s.count = FILM_RESULT.count; s.phase = 'counted'; s.t = 0 }
    }
  }

  /* ---------------- 绘制 ---------------- */
  function drawDroplet(ctx, x, y, r) {
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(x, y, r * 0.78, r, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(244,206,110,0.95)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(196,146,36,0.85)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.restore()
  }

  function tracePoly(ctx, pts) {
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.closePath()
  }

  function drawSyringe(ctx, s, img) {
    if (!img.syringe) return
    const bx = SYR_PARK_X + (SYR_LIFT_X - SYR_PARK_X) * s.lift
    const by = SYR_PARK_T + (SYR_LIFT_T - SYR_PARK_T) * s.lift
    const press = s.phase === 'dropping' && s.t > 0.5 ? Math.min(1, (s.t - 0.5) / 0.12) : 0
    if (img.plunger) {
      ctx.drawImage(img.plunger, bx + (SYR_W - PLG_W) / 2, by - PLG_H + 22 + press * 7, PLG_W, PLG_H)
    }
    ctx.drawImage(img.syringe, bx, by, SYR_W, SYR_H)
    if (s.phase === 'dropping' && s.dropT > 0) {
      const tipY = SYR_LIFT_T + SYR_H
      const q = s.dropT * s.dropT
      drawDroplet(ctx, bx + SYR_W / 2, tipY + (FILM_C[1] - tipY) * q, 3.4)
    }
  }

  function drawTrayView(ctx, s, img) {
    /* 盘影 */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(-132, 166, 238, 22, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(28,58,78,0.10)'
    ctx.fill()
    ctx.restore()

    if (img.trayWater) ctx.drawImage(img.trayWater, TRAY_L, TRAY_T, TRAY_DW, TRAY_DH)

    const polyD = s.spread > 0
      ? filmPolygon(s.spread).map(([x, y]) => cmToDesign(x, y))
      : null

    /* 痱子粉层：油膜外才有粉（evenodd 把膜内挖空） */
    if (s.powder > 0 && img.trayPowder) {
      ctx.save()
      if (polyD) {
        ctx.beginPath()
        ctx.rect(TRAY_L - 20, TRAY_T - 20, TRAY_DW + 40, TRAY_DH + 40)
        tracePoly(ctx, polyD)
        ctx.clip('evenodd')
      }
      ctx.globalAlpha = s.powder
      ctx.drawImage(img.trayPowder, TRAY_L, TRAY_T, TRAY_DW, TRAY_DH)
      ctx.restore()
    }

    /* 撒粉动画：粉粒下落 */
    if (s.phase === 'powdering') {
      const p = Math.min(1, s.t / 1.4)
      ctx.save()
      ctx.fillStyle = '#FFFFFF'
      for (let i = 0; i < 46; i++) {
        const h1 = Math.sin(i * 12.9898) * 43758.5453
        const f1 = h1 - Math.floor(h1)
        const h2 = Math.sin(i * 78.233) * 12543.123
        const f2 = h2 - Math.floor(h2)
        const q = Math.max(0, Math.min(1, (p - f2 * 0.45) / 0.55))
        if (q <= 0) continue
        const x = -300 + f1 * 372
        const y = -150 + (4 + f2 * 92 + 150) * q * q
        ctx.globalAlpha = 0.85 * (1 - q * q * 0.9)
        ctx.beginPath()
        ctx.arc(x, y, 1 + f1 * 1.2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    /* 油膜本体 */
    if (polyD) {
      ctx.save()
      ctx.beginPath()
      tracePoly(ctx, polyD)
      ctx.fillStyle = 'rgba(255,207,74,0.20)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(232,168,0,0.55)'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
    }

    /* 描轮廓（逐段出现） */
    if (s.trace > 0 && polyD) {
      const n = Math.max(2, Math.floor(polyD.length * Math.min(1, s.trace)))
      ctx.save()
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const p = polyD[i]
        if (i) ctx.lineTo(p[0], p[1])
        else ctx.moveTo(p[0], p[1])
      }
      ctx.strokeStyle = '#E2A100'
      ctx.lineWidth = 2.6
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }

    /* 玻璃板 */
    if (s.plate > 0) {
      ctx.save()
      ctx.globalAlpha = s.plate
      ctx.beginPath()
      ctx.moveTo(-300, -22)
      ctx.lineTo(52, -22)
      ctx.lineTo(94, 120)
      ctx.lineTo(-342, 120)
      ctx.closePath()
      ctx.fillStyle = 'rgba(206,233,247,0.22)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(110,160,190,0.65)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-262, -10)
      ctx.lineTo(-224, -10)
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
    }

    /* 液滴激起的水纹 */
    if (s.phase === 'spreading' && s.t < 0.55) {
      const q = s.t / 0.55
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(FILM_C[0], FILM_C[1], 6 + q * 30, (6 + q * 30) * 0.42, 0, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(255,214,102,${(1 - q) * 0.75})`
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
    }

    drawSyringe(ctx, s, img)

    /* 试剂瓶、痱子粉罐、彩笔 + 标注 */
    if (img.reagent) ctx.drawImage(img.reagent, 112, -155, 61, 108)
    if (img.powder) ctx.drawImage(img.powder, 282, -104, 49, 74)
    if (img.pen) ctx.drawImage(img.pen, 330, -34, 14, 112)
    ctx.font = '600 8.6px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#546E7A'
    ctx.textAlign = 'center'
    ctx.fillText('油酸酒精溶液 1:1000', 142, -30)
    ctx.fillText('注射器', 229, -18)
    ctx.fillText('痱子粉', 306, -2)

    chip(ctx, -20, -216, 600, 24, PHASE_TIP[s.phase] || '', { fs: 10.5 })
    chip(ctx, -132, 210, 470, 22,
      `浅盘 ${TRAY_W} cm × ${TRAY_H} cm（1:1）· 水深约 2 cm · 溶液浓度 1:${CONC_RATIO}`,
      { fs: 9.2, fill: 'rgba(255,255,255,0.86)', stroke: 'rgba(150,170,185,0.45)', color: '#546E7A' })
  }

  function drawGridView(ctx, s) {
    const R = FILM_RESULT
    const cell = GV_CELL
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(GV_X0 - 16, GV_Y0 - 16, GV_W + 32, GV_H + 32, 10)
    ctx.fillStyle = '#FFFDF8'
    ctx.fill()
    ctx.strokeStyle = '#DDD2BC'
    ctx.lineWidth = 1.2
    ctx.stroke()

    /* 1 cm 网格 */
    ctx.beginPath()
    for (let c = 0; c <= R.cols; c++) {
      ctx.moveTo(GV_X0 + c * cell, GV_Y0)
      ctx.lineTo(GV_X0 + c * cell, GV_Y0 + GV_H)
    }
    for (let r = 0; r <= R.rows; r++) {
      ctx.moveTo(GV_X0, GV_Y0 + r * cell)
      ctx.lineTo(GV_X0 + GV_W, GV_Y0 + r * cell)
    }
    ctx.strokeStyle = 'rgba(212,96,84,0.52)'
    ctx.lineWidth = 0.9
    ctx.stroke()

    /* 已数过的格子（按行优先逐个点亮） */
    const shown = Math.min(R.count, s.count || 0)
    let k = 0
    ctx.fillStyle = 'rgba(255,193,7,0.42)'
    for (let rr = 0; rr < R.rows && k < shown; rr++) {
      for (let cc = 0; cc < R.cols && k < shown; cc++) {
        if (!R.cells[rr][cc]) continue
        k++
        ctx.fillRect(GV_X0 + cc * cell + 1.2, GV_Y0 + rr * cell + 1.2, cell - 2.4, cell - 2.4)
      }
    }

    /* 油膜轮廓 */
    ctx.beginPath()
    R.poly.forEach(([x, y], i) => {
      const X = GV_CX + x * cell
      const Y = GV_CY + y * cell
      if (i) ctx.lineTo(X, Y)
      else ctx.moveTo(X, Y)
    })
    ctx.closePath()
    ctx.strokeStyle = '#E2A100'
    ctx.lineWidth = 2.6
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()

    chip(ctx, 0, -214, 520, 24, '坐标纸：1 格 = 1 cm²，超过半格算 1 格，不足半格舍去', { fs: 10.5 })
    const bottomText = s.phase === 'counting'
      ? `正在数格子… ${shown} / ${R.count} 格`
      : s.phase === 'counted'
        ? `共数出 ${R.count} 格 → S = ${R.count} cm² = ${sci(R.S_m2, 2)} m²`
        : `d = V / S = ${sci(V_PURE_M3, 1)} m³ ÷ ${sci(R.S_m2, 2)} m² ≈ ${sci(R.d_m, 1)} m`
    chip(ctx, 0, 216, 560, 26, bottomText, {
      fill: s.phase === 'done' ? '#FFF8E1' : 'rgba(255,255,255,0.96)',
      stroke: 'rgba(226,161,0,0.6)',
      color: '#7A4E00',
      fs: 10.5,
    })
  }

  function draw(ctx, RR) {
    const W = RR.W
    const H = RR.H
    const s = S_.current
    const img = imgRef.current
    ctx.fillStyle = '#F6FAFC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)

    const lx = -Math.max(370, W * 0.5 + 40)
    const rx = Math.max(370, W * 0.5 + 40)
    const top = -Math.max(250, H * 0.5 + 40)
    const bot = Math.max(250, H * 0.5 + 40)
    const BENCH_Y = 152

    const wall = ctx.createLinearGradient(0, top, 0, BENCH_Y)
    wall.addColorStop(0, '#F8FBFD')
    wall.addColorStop(1, '#E9F2F6')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, BENCH_Y - top)
    const tbl = ctx.createLinearGradient(0, BENCH_Y, 0, bot)
    tbl.addColorStop(0, '#D3E7EF')
    tbl.addColorStop(1, '#C0DCE8')
    ctx.fillStyle = tbl
    ctx.fillRect(lx, BENCH_Y, rx - lx, bot - BENCH_Y)
    ctx.beginPath()
    ctx.moveTo(lx, BENCH_Y)
    ctx.lineTo(rx, BENCH_Y)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 2
    ctx.stroke()

    if (s.phase === 'counting' || s.phase === 'counted' || s.phase === 'done') drawGridView(ctx, s)
    else drawTrayView(ctx, s, img)

    ctx.restore()
  }

  /* ---------------- 交互 ---------------- */
  function reset() {
    const s = S_.current
    s.phase = 'water'
    s.t = 0
    s.powder = 0
    s.lift = 0
    s.dropT = 0
    s.spread = 0
    s.plate = 0
    s.trace = 0
    s.count = 0
    bump()
  }

  function act() {
    const s = S_.current
    if (s.phase === 'water') { s.phase = 'powdering'; s.t = 0 }
    else if (s.phase === 'powdered') { s.phase = 'dropping'; s.t = 0; s.lift = 0; s.dropT = 0 }
    else if (s.phase === 'spread') { s.phase = 'tracing'; s.t = 0 }
    else if (s.phase === 'traced') { s.phase = 'counting'; s.t = 0; s.count = 0 }
    else if (s.phase === 'counted') { s.phase = 'done'; s.t = 0 }
    else if (s.phase === 'done') { reset(); return }
    bump()
  }

  const s = S_.current
  const R = FILM_RESULT
  const counted = s.phase === 'counted' || s.phase === 'done'
  const done = s.phase === 'done'
  const busy = !!BUSY[s.phase]
  const primaryLabel = {
    water: '🧂 ① 撒痱子粉',
    powdered: '💧 ② 滴一滴油酸酒精溶液',
    spread: '🖊 ③ 盖玻璃板、描轮廓',
    traced: '📐 ④ 铺坐标纸、数格子',
    counted: '🧮 ⑤ 计算分子直径 d = V/S',
    done: '↺ 重新做一次',
  }[s.phase] || '进行中…'

  return (
    <div className="nbof" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbof-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} data-imgs={imgsReady} />
        </div>
      </div>

      <aside style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
        <div style={styles.sideScroll}>
          <div style={styles.head}>
            <div>
              <div style={styles.title}>🧫 油膜法 · 自己动手</div>
              <div style={styles.sub}>一滴油酸散成单分子膜，数格子估分子直径</div>
            </div>
            <span style={styles.badge}>选择性必修三</span>
          </div>

          <div style={styles.readRow}>
            <div style={styles.readCard}>
              <span>纯油酸 V</span>
              <b style={{ color: '#1565C0', fontSize: 11 }}>{sci(V_PURE_M3, 1)} m³</b>
            </div>
            <div style={styles.readCard}>
              <span>油膜 S</span>
              <b style={{ color: '#E65100', fontSize: 11 }}>{counted ? `${R.count} cm²` : '—'}</b>
            </div>
            <div style={styles.readCard}>
              <span>直径 d</span>
              <b style={{ color: '#2E7D32', fontSize: 11 }}>{done ? `${sci(R.d_m, 1)} m` : '—'}</b>
            </div>
          </div>

          <div style={styles.btnCol}>
            <button
              type="button"
              style={{ ...styles.primary, ...(busy ? styles.primaryBusy : null) }}
              disabled={busy}
              onClick={act}
            >
              {primaryLabel}
            </button>
            <button type="button" style={styles.ghost} onClick={reset}>↺ 重新开始</button>
          </div>

          <div style={styles.tip}>
            <b>当前：</b>{PHASE_TIP[s.phase]}<br />
            溶液浓度 1:{CONC_RATIO}，1 mL ≈ {DROPS_PER_ML} 滴：一滴溶液只含纯油酸
            {' '}{DROP_VOL_ML.toFixed(2)} mL ÷ {CONC_RATIO} = {sci(V_PURE_ML, 1)} mL，直接量不出来；
            把它摊成单分子油膜，测出面积 S，就能用 d = V/S 估算分子直径。
          </div>

          <Section title="观察要点" color="#2E7D32">
            <ul style={styles.ul}>
              <li>痱子粉要薄而均匀，油膜推开它才显出清晰轮廓。</li>
              <li>只能滴 <b>一滴</b>：多滴会叠成多层膜，或把油膜顶到盘壁。</li>
              <li>酒精溶于水并挥发，水面上留下的是纯油酸的<b>单分子层</b>，厚度 = 分子直径。</li>
              <li>数格子：超过半格算 1 格，不足半格舍去；1 cm² = 10⁻⁴ m²。</li>
              <li>算出 d 的数量级为 10⁻¹⁰ m，与分子直径的公认数量级一致。</li>
            </ul>
          </Section>

          <Section title="数据记录" color="#1565C0">
            <table style={styles.table}>
              <tbody>
                <tr><td style={styles.td}>溶液浓度</td><td style={styles.td}>1:{CONC_RATIO}</td></tr>
                <tr><td style={styles.td}>1 mL 溶液滴数</td><td style={styles.td}>{DROPS_PER_ML} 滴</td></tr>
                <tr><td style={styles.td}>一滴溶液体积</td><td style={styles.td}>{DROP_VOL_ML.toFixed(2)} mL</td></tr>
                <tr><td style={styles.td}>纯油酸体积 V</td><td style={styles.td}>{sci(V_PURE_ML, 1)} mL = {sci(V_PURE_M3, 1)} m³</td></tr>
                <tr><td style={styles.td}>油膜格数</td><td style={styles.td}>{counted ? `${R.count} 格` : '—'}</td></tr>
                <tr><td style={styles.td}>油膜面积 S</td><td style={styles.td}>{counted ? `${R.count} cm² = ${sci(R.S_m2, 2)} m²` : '—'}</td></tr>
                <tr>
                  <td style={styles.td}>分子直径 d = V/S</td>
                  <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{done ? `${sci(R.d_m, 1)} m` : '—'}</td>
                </tr>
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#78909C' }}>
              {done
                ? `d = V/S ≈ ${sci(R.d_m, 1)} m：油膜法把“看不见的分子直径”变成了“量得出的体积和面积”。`
                : derivedTip(s.phase)}
            </div>
          </Section>
        </div>
      </aside>
    </div>
  )
}

function derivedTip(phase) {
  if (phase === 'water' || phase === 'powdering' || phase === 'powdered') return '先在水面撒一层薄痱子粉，再滴一滴油酸酒精溶液。'
  if (phase === 'dropping' || phase === 'spreading' || phase === 'spread') return '等油膜充分展开、形状稳定后再描轮廓。'
  if (phase === 'tracing' || phase === 'traced') return '玻璃板要放平，描出的轮廓才和油膜一样大。'
  return '数格子完成后再算：先把格数换成 m²，再代 d = V/S。'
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
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F6FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '44vh', minHeight: 260 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F6FAFC', touchAction: 'none' },
  side: {
    width: 330,
    flex: '0 0 330px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 268, flex: '0 0 268px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 12px', boxSizing: 'border-box' },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: 800, color: '#263238' },
  sub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  readRow: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 8 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10, color: '#78909C' },
  btnCol: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' },
  primaryBusy: { opacity: 0.62, cursor: 'default' },
  ghost: { width: '100%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '8px', fontSize: 11.5, cursor: 'pointer' },
  tip: { marginTop: 10, fontSize: 11.5, lineHeight: 1.65, color: '#455A64', background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '8px 10px' },
  section: { borderTop: '1px solid #EEF2F6', padding: '8px 0 4px', marginTop: 6 },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 5 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ul: { margin: 0, paddingLeft: 16 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10.5 },
  td: { borderBottom: '1px solid #F1F5F9', padding: '5px 3px', color: '#37474F' },
}