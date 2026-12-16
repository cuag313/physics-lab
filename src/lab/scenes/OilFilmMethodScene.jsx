import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbOilFilmLab from './NbOilFilmLab'
import { chip } from './brownianRig'
import {
  TRAY_W, TRAY_H, CONC_RATIO, DROPS_PER_ML, DROP_VOL_ML, V_PURE_ML, V_PURE_M3,
  GRID_COLS, GRID_ROWS, FILM_RESULT, filmPolygon, pointInPolygon, sci,
} from './oilFilmModel'

/**
 * OilFilmMethodScene — 用油膜法估测油酸分子的大小
 *
 * 参考：人教版选择性必修三 第一章第 2 节「实验：用油膜法估测油酸分子的大小」+ NB「用油膜法估测分子大小」实验
 *   · 油酸酒精溶液 1:1000，1 mL ≈ 100 滴 → 一滴溶液 0.01 mL，纯油酸 V = 1×10⁻⁵ mL = 1×10⁻¹¹ m³
 *   · 浅盘 24.5 cm × 20 cm，水深约 2 cm；撒痱子粉 → 滴 1 滴溶液 → 散成单分子油膜
 *   · 描轮廓 → 1 cm 坐标纸数格子（超过半格算 1 格）→ S ≈ 209 cm² → d = V/S ≈ 4.8×10⁻¹⁰ m
 *
 * Tab1 实验演示（手绘墨线，三步）：
 *   ① 量一滴：注射器向量筒滴到 1 mL，数出 100 滴 → 算一滴溶液里纯油酸的体积 V
 *   ② 撒粉滴液成膜：痱子粉被油酸推开，油膜展开成单分子层
 *   ③ 数格子算直径：坐标纸 1 cm 方格数出格数 → S → d = V/S
 * Tab2 自己动手：NbOilFilmLab（NB Oilslick 实物素材 + 自己动手做完整定量实验）
 */

const DESIGN_W = 620
const DESIGN_H = 380

const DUR = [9.0, 4.3, 3.9]   // 三步演示各自的时长（秒）；③ = 描轮廓 1.3 s + 数格子 2.6 s
const TRACE_DUR = 1.3         // ③ 前段：盖玻璃板、彩笔描轮廓
const COUNT_DUR = 2.6         // ③ 后段：坐标纸数格子

const STEPS = [
  { short: '① 量一滴', name: '测一滴溶液的体积' },
  { short: '② 撒粉滴液', name: '水面成单分子油膜' },
  { short: '③ 数格算直径', name: '坐标纸数格子 → d = V/S' },
]

const STEP_GUIDE = {
  0: [
    `油酸酒精溶液的浓度是 1:${CONC_RATIO}（体积比）：1 mL 溶液里只有 1/${CONC_RATIO} mL 的纯油酸。`,
    `用注射器把溶液一滴一滴滴入量筒，数出 1 mL 时的滴数：约 ${DROPS_PER_ML} 滴。`,
    `一滴溶液的体积 = 1 mL ÷ ${DROPS_PER_ML} = ${DROP_VOL_ML.toFixed(2)} mL。`,
    `一滴溶液中纯油酸体积 V = ${DROP_VOL_ML.toFixed(2)} mL × 1/${CONC_RATIO} = ${sci(V_PURE_ML, 1)} mL = ${sci(V_PURE_M3, 1)} m³。`,
  ],
  1: [
    `浅盘（${TRAY_W} cm × ${TRAY_H} cm）里倒入约 2 cm 深的水，水面平静后，在水面上薄薄地、均匀地撒一层痱子粉。`,
    '用注射器在水面上方滴 1 滴油酸酒精溶液（只能滴一滴）。',
    '酒精溶于水并挥发，油酸在水面上散开，推开痱子粉，形成一层单分子油膜。',
    '等油膜形状稳定、不再扩大：这层膜的厚度就是油酸分子的直径。',
  ],
  2: [
    '把玻璃板放在浅盘上，用彩笔描下油膜的轮廓，再把玻璃板放到 1 cm 坐标纸上。',
    '数轮廓内的方格：超过半格的算 1 格，不足半格的舍去。',
    `油膜面积 S = 格数 × 1 cm²，再换算成 m²（1 cm² = 10⁻⁴ m²）。`,
    `代入 d = V/S：S ≈ ${FILM_RESULT.count} cm² → d ≈ ${sci(FILM_RESULT.d_m, 1)} m，数量级 10⁻¹⁰ m。`,
  ],
}

const STEP_NOTES = {
  0: [
    '浓度约 1:1000：太浓时一滴里纯油酸太多，油膜摊得过大甚至碰到盘壁、或叠成多层；太稀时油膜太小，测量误差大。',
    '滴数要一滴一滴地数，读到 1 mL 刚好的那一次，1 mL 约 100 滴。',
  ],
  1: [
    '痱子粉要薄而均匀：太厚看不清油膜轮廓，太少轮廓又不明显。',
    '只能滴一滴：多滴会叠成多层膜或顶到盘壁，不再是单分子层。',
  ],
  2: [
    '数格子按“超过半格算 1 格、不足半格舍去”的规则，边缘格逐个判断。',
    '单位必须先换成 m² 再代入 d = V/S；改变滴数多测几次取平均值可减小误差。',
  ],
}

const CONCLUSION = `油酸在水面形成单分子油膜，膜的厚度就是油酸分子的直径。由 d = V/S 估算：V = ${sci(V_PURE_M3, 1)} m³、S ≈ ${FILM_RESULT.count} cm² 时，d ≈ ${sci(FILM_RESULT.d_m, 1)} m，数量级为 10⁻¹⁰ m。`

const LESSON = THERMAL_LESSONS.oilFilmMethod
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#37474F'

const e = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const clamp01 = v => Math.max(0, Math.min(1, v))

/* 浅盘水面痱子粉：固定伪随机分布（[x, y, 出现延迟, 半径]） */
const SPECKS = (() => {
  const arr = []
  const topL = -172, topR = 172, botL = -232, botR = 232, ty = -66, by = 78
  for (let i = 0; i < 240; i++) {
    const h1 = Math.sin(i * 12.9898) * 43758.5453
    const u = h1 - Math.floor(h1)
    const h2 = Math.sin(i * 78.233) * 12543.123
    const v = h2 - Math.floor(h2)
    const y = ty + (by - ty) * v
    const l = topL + (botL - topL) * v
    const r = topR + (botR - topR) * v
    arr.push([l + (r - l) * u, y, ((i % 11) / 11) * 0.55, 0.9 + ((i * 7) % 5) * 0.32])
  }
  return arr
})()

/* 油膜轮廓：cm → 演示画布（1 cm = 10 px；水面梯形把 y 压缩到 7.2 px/cm，水面中心在 y = 6） */

export default function OilFilmMethodScene() {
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
  /* Tab2 顶部「重置」：换 key 让 NbOilFilmLab 整块重挂载（它自己的状态在组件内部） */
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
      /* 读数与画面同帧：滴数 / 阶段 / 已数格数一变才刷新侧栏，别再按固定节拍滞后；
         末尾的 d / r 表示「已播完 / 播放中」——数格子会在 t 到点前一帧就数满 N 格，靠它切到「↺ 重播」 */
      const runTag = s.run ? (s.t >= DUR[s.step] ? 'd' : 'r') : 'i'
      const key = s.step === 0
        ? `0|${Math.floor(Math.min(1, s.t / DUR[0]) * DROPS_PER_ML + 1e-6)}|${runTag}`
        : s.step === 1
          ? `1|${s.t < 1.3 ? 0 : s.t < 1.8 ? 1 : s.t < 4.3 ? 2 : 3}|${Math.round(clamp01(s.t / 1.2) * 100)}|${runTag}`
          : s.t < TRACE_DUR
            ? `2|trace|${runTag}`
            : `2|${Math.round(e(Math.min(1, (s.t - TRACE_DUR) / COUNT_DUR)) * FILM_RESULT.count)}|${runTag}`
      if (key !== lastKey.current) { lastKey.current = key; bump() }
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
    const top = -Math.max(205, H * 0.5 + 30)
    const bot = Math.max(205, H * 0.5 + 30)
    const floorY = 118

    const wall = ctx.createLinearGradient(0, top, 0, floorY)
    wall.addColorStop(0, '#FBFDFE')
    wall.addColorStop(1, '#EEF4F8')
    ctx.fillStyle = wall
    ctx.fillRect(lx, top, rx - lx, floorY - top)
    const table = ctx.createLinearGradient(0, floorY, 0, bot)
    table.addColorStop(0, '#E2EEF4')
    table.addColorStop(1, '#D2E4ED')
    ctx.fillStyle = table
    ctx.fillRect(lx, floorY, rx - lx, bot - floorY)
    ctx.beginPath()
    ctx.moveTo(lx, floorY)
    ctx.lineTo(rx, floorY)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    if (s.step === 0) drawStep0(ctx, s)
    else if (s.step === 1) drawStep1(ctx, s)
    else drawStep2(ctx, s)
    ctx.restore()
  }

  /* ① 量一滴：试剂瓶 1:1000 + 注射器 + 量筒，滴到 1 mL 数滴数 */
  function drawStep0(ctx, s) {
    const t = s.t
    const dropsF = Math.min(1, t / DUR[0]) * DROPS_PER_ML
    const drops = Math.floor(dropsF + 1e-6)
    const frac = drops >= DROPS_PER_ML ? 1 : dropsF - drops
    const full = drops >= DROPS_PER_ML
    const Y0 = 56          // 0 mL 刻度
    const PX_ML = 104      // 1 mL 对应 104 设计px
    /* 量筒读数只随「落进量筒的滴数」跳变：每落 1 滴 +0.01 mL（在途的那滴不算） */
    const level = Y0 - (drops / DROPS_PER_ML) * PX_ML

    /* 试剂瓶 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(-270, -56, 66, 100, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.beginPath()
    ctx.rect(-248, -74, 22, 18)
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-252, -86, 30, 12, 3)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.rect(-264, -16, 54, 56)
    ctx.fillStyle = 'rgba(196,224,240,0.85)'
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(-266, -26, 58, 48, 4)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,144,156,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.textAlign = 'center'
    ctx.font = `600 8.5px ${FONT}`
    ctx.fillText('油酸酒精溶液', -237, -8)
    ctx.font = `800 13px ${FONT}`
    ctx.fillStyle = '#1565C0'
    ctx.fillText('1:1000', -237, 11)
    ctx.restore()

    /* 量筒 */
    const cx0 = 20
    const half = 26
    const topY = -116
    const botY = 70
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(cx0 - half, topY, half * 2, botY - topY, [0, 0, 9, 9])
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(cx0 - half + 2, topY + 2, half * 2 - 4, botY - topY - 4, [0, 0, 7, 7])
    ctx.clip()
    ctx.fillStyle = 'rgba(178,218,240,0.88)'
    ctx.fillRect(cx0 - half, level, half * 2, botY - level)
    ctx.beginPath()
    ctx.moveTo(cx0 - half + 2, level)
    ctx.lineTo(cx0 + half - 2, level)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()

    /* 刻度：0 ~ 1.0 mL，每 0.1 mL 一格 */
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1.2
    for (let k = 0; k <= 10; k++) {
      const y = Y0 - (k / 10) * PX_ML
      const major = k % 5 === 0
      ctx.beginPath()
      ctx.moveTo(cx0 - half + (major ? 18 : 10), y)
      ctx.lineTo(cx0 - half, y)
      ctx.stroke()
      if (major) {
        ctx.font = `600 9.5px ${FONT}`
        ctx.fillStyle = '#455A64'
        ctx.textAlign = 'right'
        ctx.fillText(k === 0 ? '0' : k === 10 ? '1.0 mL' : '0.5', cx0 - half - 4, y + 3.2)
      }
    }
    ctx.restore()

    /* 注射器 */
    const sx = cx0
    ctx.save()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.roundRect(sx - 3, -160, 6, 18, 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(sx - 15, -144, 30, 4, 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(sx - 10, -142, 20, 38, 3)
    ctx.fillStyle = 'rgba(255,255,255,0.78)'
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1
    for (let k = 0; k < 4; k++) {
      ctx.beginPath()
      ctx.moveTo(sx + 2, -136 + k * 8)
      ctx.lineTo(sx + 7, -136 + k * 8)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(sx, -104)
    ctx.lineTo(sx, -90)
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()

    /* 下落的液滴 */
    if (s.run && !full) {
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(sx, -90 + (level + 90) * frac, 2.6, 3.5, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(178,218,240,0.95)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(90,140,170,0.8)'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.restore()
    }

    /* 右侧读数 */
    ctx.save()
    ctx.textAlign = 'left'
    ctx.fillStyle = '#1565C0'
    ctx.font = `800 20px ${FONT}`
    ctx.fillText(`${full ? DROPS_PER_ML : drops} 滴`, 96, -76)
    ctx.fillStyle = '#455A64'
    ctx.font = `600 12px ${FONT}`
    ctx.fillText(`量筒读数 ${(drops / DROPS_PER_ML).toFixed(2)} mL`, 96, -50)
    ctx.restore()

    chip(ctx, 0, -177, 460, 22,
      full
        ? `数出 ${DROPS_PER_ML} 滴正好 1 mL → 每滴溶液 ${DROP_VOL_ML.toFixed(2)} mL`
        : '用注射器把溶液逐滴滴入量筒，数到 1 mL 的滴数',
      { fs: 10.5 })
    if (full) {
      chip(ctx, 0, 112, 400, 22, `${DROPS_PER_ML} 滴 = 1 mL → 一滴溶液 ${DROP_VOL_ML.toFixed(2)} mL`, { fs: 10.5 })
      chip(ctx, 0, 144, 540, 25,
        `纯油酸 V = ${DROP_VOL_ML.toFixed(2)} mL × 1/${CONC_RATIO} = ${sci(V_PURE_ML, 1)} mL = ${sci(V_PURE_M3, 1)} m³`,
        { fill: '#FFF8E1', stroke: 'rgba(226,161,0,0.6)', color: '#7A4E00', fs: 10.5 })
    }
  }

  /* ② 撒痱子粉 → 滴 1 滴溶液 → 油酸展开成单分子油膜 */
  function drawStep1(ctx, s) {
    const t = s.t
    const powder = clamp01(t / 1.2)
    const spread = t < 1.8 ? 0 : e(clamp01((t - 1.8) / 2.5))
    const poly = spread > 0 ? filmPolygon(spread) : null

    /* 盘影 */
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(0, 106, 262, 16, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(40,70,90,0.08)'
    ctx.fill()
    ctx.restore()

    /* 浅盘（透视梯形） */
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-186, -86)
    ctx.lineTo(186, -86)
    ctx.lineTo(252, 96)
    ctx.lineTo(-252, 96)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,0.66)'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.stroke()

    /* 水面 */
    ctx.beginPath()
    ctx.moveTo(-172, -66)
    ctx.lineTo(172, -66)
    ctx.lineTo(232, 78)
    ctx.lineTo(-232, 78)
    ctx.closePath()
    ctx.fillStyle = '#DDEFF8'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,150,175,0.85)'
    ctx.lineWidth = 1.4
    ctx.stroke()

    /* 痱子粉（油膜内被推开 → 跳过） */
    if (powder > 0) {
      for (let i = 0; i < SPECKS.length; i++) {
        const sp = SPECKS[i]
        const q = clamp01(powder * 1.55 - sp[2])
        if (q <= 0) continue
        const X = sp[0]
        const Y = sp[1]
        if (poly) {
          const xcm = X / 10
          /* 与水面梯形同一套映射：ycm = −10 ↔ Y = −66（水面前沿），ycm = +10 ↔ Y = 78（后沿） */
          const ycm = (Y - 6) / 7.2
          if (pointInPolygon(poly, xcm, ycm)) continue
        }
        ctx.beginPath()
        ctx.arc(X, Y, sp[3], 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${0.92 * q})`
        ctx.fill()
        ctx.strokeStyle = `rgba(150,178,196,${0.45 * q})`
        ctx.lineWidth = 0.7
        ctx.stroke()
      }
    }

    /* 油膜 */
    if (poly) {
      ctx.save()
      ctx.beginPath()
      for (let i = 0; i < poly.length; i++) {
        const xcm = poly[i][0]
        const ycm = poly[i][1]
        const X = xcm * 10
        const Y = 6 + ycm * 7.2
        if (i) ctx.lineTo(X, Y)
        else ctx.moveTo(X, Y)
      }
      ctx.closePath()
      ctx.fillStyle = 'rgba(255,206,80,0.28)'
      ctx.fill()
      ctx.strokeStyle = '#E2A100'
      ctx.lineWidth = 2.4
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()

    /* 滴管（撒粉 + 滴液时出现，展开后淡出） */
    const dropA = t < 1.8 ? 1 : clamp01(1 - (t - 1.8) / 0.6)
    if (dropA > 0.01) {
      ctx.save()
      ctx.globalAlpha = dropA
      ctx.beginPath()
      ctx.roundRect(-9, -144, 18, 32, 3)
      ctx.fillStyle = 'rgba(255,255,255,0.8)'
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.beginPath()
      ctx.rect(-3, -160, 6, 16)
      ctx.fillStyle = '#ECEFF1'
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, -112)
      ctx.lineTo(0, -100)
      ctx.strokeStyle = '#607D8B'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
    }
    if (t >= 1.3 && t < 1.8) {
      const q = clamp01((t - 1.3) / 0.45)
      const y = -100 + 106 * q * q
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(0, y, 3, 4, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(240,200,90,0.95)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(190,140,30,0.85)'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.restore()
    }

    let tip
    if (t < 1.3) tip = '① 在水面上薄薄撒一层痱子粉'
    else if (t < 1.8) tip = `② 滴 1 滴油酸酒精溶液（1:${CONC_RATIO}）`
    else if (t < 4.3) tip = '③ 酒精溶于水并挥发，油酸展开成单分子油膜'
    else tip = '单分子油膜已稳定：厚度 = 油酸分子直径 d'
    chip(ctx, 0, -178, 540, 22, tip, { fs: 10.5 })
    chip(ctx, 0, 140, 520, 22,
      `浅盘 ${TRAY_W} cm × ${TRAY_H} cm，水深约 2 cm · 只能滴 1 滴`,
      { fs: 9.5, fill: 'rgba(255,255,255,0.86)', stroke: 'rgba(150,170,185,0.45)', color: '#546E7A' })
  }

  /* ③ 盖玻璃板描轮廓（前 TRACE_DUR 秒）→ 坐标纸 1 cm 方格数格子 → S → d = V/S */
  function drawStep2(ctx, s) {
    const N = FILM_RESULT.count

    /* —— 前段：俯视浅盘，盖玻璃板，彩笔沿油膜边缘描出轮廓 —— */
    if (s.t < TRACE_DUR) {
      const traceP = e(clamp01((s.t - 0.12) / (TRACE_DUR - 0.22)))
      const cx = -4
      const cy = -14
      ctx.save()
      /* 水面：俯视 10 px/cm，24.5 cm × 20 cm → 245 × 200 */
      ctx.beginPath()
      ctx.roundRect(cx - 122.5, cy - 100, 245, 200, 4)
      ctx.fillStyle = '#DDEFF8'
      ctx.fill()
      ctx.strokeStyle = 'rgba(110,150,175,0.85)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      /* 水面上没被推开的痱子粉（油膜外） */
      for (let i = 0; i < 150; i++) {
        const h1 = Math.sin(i * 12.9898) * 43758.5453
        const u = h1 - Math.floor(h1)
        const h2 = Math.sin(i * 78.233) * 12543.123
        const v = h2 - Math.floor(h2)
        const x = cx - 120 + u * 240
        const y = cy - 98 + v * 196
        if (pointInPolygon(FILM_RESULT.poly, (x - cx) / 10, (y - cy) / 10)) continue
        ctx.beginPath()
        ctx.arc(x, y, 1.1, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,0.92)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(150,178,196,0.5)'
        ctx.lineWidth = 0.6
        ctx.stroke()
      }
      /* 油膜（与 ② 同一套 cm 轮廓，1 cm = 10 px） */
      const P = FILM_RESULT.poly.map(([x, y]) => [cx + x * 10, cy + y * 10])
      ctx.beginPath()
      P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      ctx.fillStyle = 'rgba(255,206,80,0.28)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(226,161,0,0.5)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      /* 玻璃板（比水面略大：264 × 218，盖在浅盘上方） */
      ctx.globalAlpha = e(clamp01(s.t / 0.4))
      ctx.beginPath()
      ctx.roundRect(cx - 132, cy - 109, 264, 218, 6)
      ctx.fillStyle = 'rgba(206,233,247,0.20)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(110,160,190,0.85)'
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + 74, cy - 104)
      ctx.lineTo(cx + 114, cy - 104)
      ctx.moveTo(cx + 96, cy - 104)
      ctx.lineTo(cx + 128, cy - 44)
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.globalAlpha = 1
      /* 彩笔描出的轮廓（逐段出现） */
      const n = Math.max(2, Math.floor(P.length * traceP))
      if (traceP > 0) {
        ctx.beginPath()
        for (let i = 0; i < n; i++) {
          if (i) ctx.lineTo(P[i][0], P[i][1])
          else ctx.moveTo(P[i][0], P[i][1])
        }
        ctx.strokeStyle = '#E2A100'
        ctx.lineWidth = 2.8
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.stroke()
        /* 彩笔：笔尖压在轮廓前端，笔杆朝来向拖出；描完抬起（淡出） */
        const penA = clamp01((1 - traceP) / 0.06)
        if (penA > 0.01) {
          const tip = P[n - 1]
          const prev = P[(n - 1 - 5 + P.length) % P.length]
          const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0])
          ctx.save()
          ctx.globalAlpha = penA
          ctx.translate(tip[0], tip[1])
          ctx.rotate(ang)
          ctx.beginPath()
          ctx.roundRect(-48, -4.6, 40, 9.2, 3)
          ctx.fillStyle = '#1E88E5'
          ctx.fill()
          ctx.strokeStyle = '#0D47A1'
          ctx.lineWidth = 1
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(-8, -4.6)
          ctx.lineTo(0, -1.8)
          ctx.lineTo(0, 1.8)
          ctx.lineTo(-8, 4.6)
          ctx.closePath()
          ctx.fillStyle = '#BBDEFB'
          ctx.fill()
          ctx.beginPath()
          ctx.roundRect(-64, -4.2, 18, 8.4, 3)
          ctx.fillStyle = '#1565C0'
          ctx.fill()
          ctx.restore()
        }
      }
      ctx.restore()
      chip(ctx, 0, -176, 580, 22, '① 把玻璃板盖在浅盘上，用彩笔沿油膜边缘描出轮廓', { fs: 10.5 })
      chip(ctx, 0, 145, 560, 22, '轮廓已描在玻璃板上 → 下一步把玻璃板放到 1 cm 坐标纸上数格子',
        { fs: 9.5, fill: 'rgba(255,255,255,0.86)', stroke: 'rgba(150,170,185,0.45)', color: '#546E7A' })
      return
    }

    /* —— 后段：坐标纸 1 cm 方格数格子 → S → d —— */
    const tau = s.t - TRACE_DUR
    const p = e(Math.min(1, tau / COUNT_DUR))
    const shown = Math.round(p * N)
    const done2 = shown >= N
    const cell = 12
    const cols = GRID_COLS
    const rows = GRID_ROWS
    const gw = cols * cell
    const gh = rows * cell
    const gx0 = -148
    const gy0 = -132
    const gcx = gx0 + gw / 2
    const gcy = gy0 + gh / 2

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(gx0 - 8, gy0 - 8, gw + 16, gh + 16, 6)
    ctx.fillStyle = '#FFFDF8'
    ctx.fill()
    ctx.strokeStyle = '#DDD2BC'
    ctx.lineWidth = 1.2
    ctx.stroke()

    /* 1 cm 网格 */
    ctx.beginPath()
    for (let c = 0; c <= cols; c++) {
      ctx.moveTo(gx0 + c * cell, gy0)
      ctx.lineTo(gx0 + c * cell, gy0 + gh)
    }
    for (let r = 0; r <= rows; r++) {
      ctx.moveTo(gx0, gy0 + r * cell)
      ctx.lineTo(gx0 + gw, gy0 + r * cell)
    }
    ctx.strokeStyle = 'rgba(212,96,84,0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()

    /* 已数过的格子（按行优先逐个点亮） */
    let k = 0
    ctx.fillStyle = 'rgba(255,193,7,0.42)'
    for (let rr = 0; rr < rows && k < shown; rr++) {
      for (let cc = 0; cc < cols && k < shown; cc++) {
        if (!FILM_RESULT.cells[rr][cc]) continue
        k++
        ctx.fillRect(gx0 + cc * cell + 1, gy0 + rr * cell + 1, cell - 2, cell - 2)
      }
    }

    /* 油膜轮廓 */
    ctx.beginPath()
    FILM_RESULT.poly.forEach(([x, y], i) => {
      const X = gcx + x * cell
      const Y = gcy + y * cell
      if (i) ctx.lineTo(X, Y)
      else ctx.moveTo(X, Y)
    })
    ctx.closePath()
    ctx.strokeStyle = '#E2A100'
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()

    /* 右侧计算卡 */
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(160, -104, 142, 176, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.textAlign = 'left'
    ctx.fillStyle = '#37474F'
    ctx.font = `800 11px ${FONT}`
    ctx.fillText('代入公式 d = V / S', 170, -84)
    ctx.fillStyle = '#1565C0'
    ctx.font = `600 10.5px ${FONT}`
    ctx.fillText(`V = ${sci(V_PURE_M3, 1)} m³`, 170, -60)
    ctx.fillStyle = '#E65100'
    ctx.fillText(done2 ? `S = ${N} cm²` : 'S = ? cm²', 170, -36)
    ctx.fillText(done2 ? `  = ${sci(FILM_RESULT.S_m2, 2)} m²` : `已数 ${shown} / ${N} 格`, 170, -18)
    if (done2) {
      ctx.fillStyle = '#2E7D32'
      ctx.font = `700 10.5px ${FONT}`
      ctx.fillText('油酸分子直径', 170, 8)
      ctx.font = `800 14px ${FONT}`
      ctx.fillText(`d = ${sci(FILM_RESULT.d_m, 1)} m`, 170, 30)
      ctx.font = `600 9.5px ${FONT}`
      ctx.fillStyle = '#78909C'
      ctx.fillText('数量级 10⁻¹⁰ m', 170, 48)
    }
    ctx.restore()

    chip(ctx, 0, -176, 540, 22, '坐标纸 1 格 = 1 cm²：超过半格算 1 格，不足半格舍去', { fs: 10.5 })
    chip(ctx, 0, 151, 540, 24,
      done2
        ? `共数出 ${N} 格 → S = ${N} cm² = ${sci(FILM_RESULT.S_m2, 2)} m²`
        : `正在数格子… ${shown} / ${N} 格`,
      { fill: done2 ? '#FFF8E1' : 'rgba(255,255,255,0.96)', stroke: 'rgba(226,161,0,0.6)', color: '#7A4E00', fs: 10.5 })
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
      /* Tab2 的实验状态在 NbOilFilmLab 内部：换 key 重新挂载，顶部「重置」才真的清零 */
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
    ? (!s.run ? '💧 滴入溶液，数出 1 mL 的滴数' : s.t >= dur ? '↺ 再滴一次' : '滴液中…')
    : step === 1
      ? (!s.run ? '🧂 撒粉 → 滴液 → 成膜' : s.t >= dur ? '↺ 重做一次' : '演示中…')
      : (!s.run ? '📐 描轮廓 → 数格子算面积' : s.t >= dur ? '↺ 重新数格子' : s.t < TRACE_DUR ? '描轮廓中…' : '数格子中…')

  const footNote = step === 0
    ? '1 mL 约 100 滴：一滴溶液 0.01 mL，其中纯油酸只有 1×10⁻⁵ mL'
    : step === 1
      ? '只能滴一滴溶液；油膜稳定不再扩大，才是单分子层'
      : '数格子：超过半格算 1 格，不足半格舍去；S = 格数 × 1 cm²'

  const drops0 = Math.floor(Math.min(1, s.t / DUR[0]) * DROPS_PER_ML + 1e-6)
  const powderPct = Math.round(clamp01(s.t / 1.2) * 100)
  const ph1 = s.t < 1.3 ? '撒粉' : s.t < 1.8 ? '滴液' : s.t < 4.3 ? '展开中' : '已稳定'
  const N = FILM_RESULT.count
  const tracing2 = s.t < TRACE_DUR
  const shown2 = Math.round(e(Math.min(1, Math.max(0, s.t - TRACE_DUR) / COUNT_DUR)) * N)

  if (tab === 2) {
    return (
      <SceneShell
        title="用油膜法估测分子的大小"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.oilFilmMethod}
      >
        <NbOilFilmLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="用油膜法估测分子的大小"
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
                <div style={styles.panelTitle}>🫧 油膜法估测分子大小</div>
                <div style={styles.panelSub}>单分子油膜 · d = V / S</div>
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
              {step === 0 && (
                <>
                  <div style={styles.liveItem}><span>滴数</span><b style={{ color: '#1565C0' }}>{drops0} 滴</b></div>
                  <div style={styles.liveItem}><span>量筒读数</span><b style={{ color: '#37474F' }}>{(drops0 / DROPS_PER_ML).toFixed(2)} mL</b></div>
                  <div style={styles.liveItem}><span>纯油酸 V</span><b style={{ color: '#E65100' }}>{s.t >= DUR[0] ? `${sci(V_PURE_M3, 1)} m³` : '—'}</b></div>
                </>
              )}
              {step === 1 && (
                <>
                  <div style={styles.liveItem}><span>溶液滴数</span><b style={{ color: '#1565C0' }}>{s.t >= 1.3 ? 1 : 0} 滴</b></div>
                  <div style={styles.liveItem}><span>痱子粉</span><b style={{ color: '#37474F' }}>{powderPct >= 100 ? '已撒匀' : `${powderPct}%`}</b></div>
                  <div style={styles.liveItem}><span>油膜状态</span><b style={{ color: '#E65100' }}>{ph1}</b></div>
                </>
              )}
              {step === 2 && (
                <>
                  <div style={styles.liveItem}><span>已数格数</span><b style={{ color: '#37474F' }}>{tracing2 ? '—' : `${shown2} 格`}</b></div>
                  <div style={styles.liveItem}><span>面积 S</span><b style={{ color: '#E65100' }}>{shown2 >= N ? `${N} cm²` : '—'}</b></div>
                  <div style={styles.liveItem}><span>直径 d</span><b style={{ color: '#2E7D32' }}>{shown2 >= N ? `${sci(FILM_RESULT.d_m, 1)} m` : '—'}</b></div>
                </>
              )}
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
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION}</div></Section>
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
  stepBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 6px', fontSize: 11, cursor: 'pointer' },
  stepOn: { flex: '1 1 30%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '0.9fr 1fr 1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveCardCompact: { gridTemplateColumns: '0.8fr 0.95fr 1.3fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}