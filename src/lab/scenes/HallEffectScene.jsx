/**
 * HallEffectScene — 霍尔效应（人教版 选择性必修第二册 · 传感器）
 *
 * 设计参考（抖音）：
 *  ·《霍尔效应的原理》—— 教科书式三维示意图：矩形载流导体（厚 d、高 b）放在沿 z 的匀强磁场里，
 *    电流沿 x；载流子受洛伦兹力向一侧偏转、堆积，形成 E = U_H/b，与洛伦兹力平衡，
 *    推得 U_H = vBb = IB/(nqd) = R_H·IB/d，R_H = 1/(nq)。
 *  ·《原理动画：霍尔效应》—— 两块磁极板前后夹住导体薄片，电池 + 电压表接成回路，载流子在板内
 *    被磁场"吹"向一侧，两侧堆积异号电荷，电压表指针抬起；字幕点题
 *    "磁场使导体中的载流子产生偏转，进而在导体两端产生电势差"。
 *
 *   Tab1「🧭 霍尔效应的原理」：三维导体块 + ⊙ 磁场 + 洛伦兹力/电场力平衡 + 上下表面电势差 +
 *        电压表 + 定量推导链；可调 I / B / d / b / 材料（半导体·铜）/ 载流子（电子·空穴）。
 *   Tab2「🎬 原理动画」：磁极板 + 薄片 + 电池 + 电压表，四步讲解（只有电流 → 加磁场 → 偏转堆积
 *        → 两力平衡），载流子与电流光点实时流动，电压表指针随 U_H 平滑抬起。
 *
 * 物理口径：U_H = IB/(nqd)；载流子无论正负都向同一侧偏转，但堆积的电荷符号相反 → 霍尔电压反号，
 * 这正是用霍尔效应判别导电类型的依据。半导体 n 小，才有毫伏级的 U_H；金属 n 极大，只有微伏级。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'
import { drawRealMeter, drawRealBattery } from '../ui/circuitKit'
import {
  C, setFont, txt, arrow, poly, polyWalk, rrp, softCard, pill, readout, sceneLayout,
} from '../ui/canvasKit'

const TAU = Math.PI * 2
const QE = 1.6e-19
/* 等轴测：屏幕 x 向右、y 向下；+z（向里、远离观察者）投影到右上 */
const KX = 0.58
const KY = -0.42

const MATS = {
  semi: { key: 'semi', name: '半导体', n: 5e22, tag: '霍尔元件' },
  cu: { key: 'cu', name: '铜', n: 8.5e28, tag: '金属导体' },
}

/* ───────────── 通用小件 ───────────── */

function fillPoly(ctx, pts, color) {
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

/** 等轴测长方体：正面 rect + 向 +z 的厚度 d */
function isoBox(ctx, x, y, w, h, d, o = {}) {
  const { front = '#DDECF7', top = '#EAF3FA', side = '#C4D8E8', stroke = '#6E97B8', lw = 1.5 } = o
  const ox = KX * d, oy = KY * d
  const f = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
  const b = f.map(([px, py]) => [px + ox, py + oy])
  fillPoly(ctx, [f[0], b[0], b[1], f[1]], top)
  fillPoly(ctx, [f[1], b[1], b[2], f[2]], side)
  fillPoly(ctx, f, front)
  poly(ctx, [f[0], b[0], b[1], f[1]], stroke, lw)
  poly(ctx, [f[1], b[1], b[2], f[2]], stroke, lw)
  poly(ctx, f, stroke, lw + 0.2, true)
  return { ox, oy, b }
}

/** 磁极板：一块长方体的磁极面（N 红 / S 蓝），可半透明 */
function magnetPlate(ctx, cx, cy, w, h, d, o = {}) {
  const { pole = 'N', alpha = 1, dashed = false, labelAt = 'c' } = o
  const col = pole === 'N' ? C.red : C.blue
  const dk = pole === 'N' ? C.redD : C.blueD
  ctx.save()
  ctx.globalAlpha = alpha
  const x = cx - w / 2, y = cy - h / 2
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h)
  g.addColorStop(0, hexA(col, 0.55))
  g.addColorStop(1, hexA(dk, 0.85))
  const box = isoBox(ctx, x, y, w, h, d, {
    front: g, top: hexA(col, 0.32), side: hexA(dk, 0.68),
    stroke: hexA(dk, 0.9), lw: 1.3,
  })
  if (dashed) {
    ctx.save()
    ctx.setLineDash([7, 5])
    ctx.strokeStyle = hexA(dk, 0.95); ctx.lineWidth = 1.6
    rrp(ctx, x, y, w, h, 2); ctx.stroke()
    ctx.restore()
  }
  if (labelAt === 'tl') {
    txt(ctx, pole, x + 28, y + 32, '#FFFFFF', Math.min(26, h * 0.26), 'bold', 'center')
    txt(ctx, pole === 'N' ? 'N 极（远）' : 'S 极（近）', x + 62, y + 34, hexA(dk, 0.55), 11, 'bold')
  } else {
    txt(ctx, pole, x + w / 2, y + h / 2, '#FFFFFF', Math.min(30, h * 0.44), 'bold', 'center')
    txt(ctx, pole === 'N' ? 'N 极' : 'S 极', x + w / 2, y + h + 16, dk, 11.5, 'bold', 'center')
  }
  ctx.restore()
  return box
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** 霍尔电压的自动单位 */
function fmtU(v) {
  if (!(v > 1e-12)) return { v: '0', u: 'V' }
  if (v >= 1) return { v: v.toFixed(2), u: 'V' }
  if (v >= 1e-3) return { v: (v * 1e3).toFixed(v * 1e3 >= 99.5 ? 0 : 1), u: 'mV' }
  if (v >= 1e-6) return { v: (v * 1e6).toFixed(2), u: 'μV' }
  return { v: (v * 1e9).toFixed(1), u: 'nV' }
}

/** 漂移速度 */
function fmtV(v) {
  if (v >= 1) return `${v.toFixed(1)} m/s`
  if (v >= 1e-3) return `${(v * 1e3).toFixed(2)} mm/s`
  return `${(v * 1e6).toFixed(1)} μm/s`
}

/** n 的科学计数法标签（用于读数卡） */
function fmtN(n) {
  const e = Math.floor(Math.log10(n) + 1e-9)
  const m = n / 10 ** e
  const mm = m >= 9.95 ? m / 10 : m
  const ee = m >= 9.95 ? e + 1 : e
  const str = mm >= 10 ? mm.toFixed(0) : mm.toFixed(1).replace(/\.0$/, '')
  return `${str}×10${sup(ee)}`
}
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' }
function sup(n) { return String(n).split('').map((c) => SUP[c] || c).join('') }

function calcHall(s) {
  const mat = MATS[s.mat] || MATS.semi
  const n = mat.n
  const d = s.d * 1e-3
  const b = s.b * 1e-3
  const UH = (s.I * s.B) / (n * QE * d)
  const v = s.I / (n * QE * b * d)
  return { UH, v, RH: 1 / (n * QE), n, d, b, mat }
}

/* ───────────── 知识点 ───────────── */

const KNOW1 = [
  {
    t: '① 现象', c: '#B45309',
    items: [
      [['1879 年霍尔发现：把', ''], ['通电导体', '#B45309', 1], ['放进磁场，在', ''], ['垂直于电流又垂直于磁场', '#B45309', 1], ['的方向上会出现电势差']],
      [['这个横向电压叫', ''], ['霍尔电压 U_H', '#A32B26', 1]],
    ],
  },
  {
    t: '② 为什么会偏', c: '#1B4E80',
    items: [
      [['载流子随电流运动，在磁场中受', ''], ['洛伦兹力 F = qvB', '#1B4E80', 1]],
      [['力垂直于速度 → 载流子拐弯，被', ''], ['推到导体的一侧', '#1B4E80', 1], ['堆起来']],
    ],
  },
  {
    t: '③ 平衡（关键一步）', c: '#1E7A45',
    items: [
      [['电荷堆积 → 两侧出现电势差 → 内部建立电场 E = U_H / b', '']],
      [['电场力与洛伦兹力反向，平衡时 ', ''], ['qE = qvB', '#1E7A45', 1], [' → ', ''], ['U_H = vBb', '#1E7A45', 1]],
    ],
  },
  {
    t: '④ 定量关系', c: '#A32B26',
    items: [
      [['电流微观式 ', ''], ['I = nqSv = nq·bd·v', '#A32B26', 1], [' → v = I/(nqbd)']],
      [['代回：', ''], ['U_H = IB/(nqd) = R_H·IB/d', '#A32B26', 1]],
      [['R_H = 1/(nq) 叫', ''], ['霍尔系数', '#A32B26', 1], ['，反映材料霍尔效应的强弱']],
    ],
  },
  {
    t: '⑤ 三个结论', c: '#2C6FAF',
    items: [
      [['U_H 与 ', ''], ['I、B 成正比', '#2C6FAF', 1], ['，与 ', ''], ['厚度 d 成反比', '#2C6FAF', 1]],
      [['n 越小 U_H 越大 → 霍尔元件都用', ''], ['半导体', '#2C6FAF', 1], ['；金属 n 极大，只有微伏级']],
    ],
  },
  {
    t: '⑥ 判据与易错', c: '#B45309',
    items: [
      [['正、负载流子都向', ''], ['同一侧', '#B45309', 1], ['偏，但堆积的电荷符号相反 → ', ''], ['U_H 极性相反', '#B45309', 1]],
      [['所以测出 U_H 的正负，就能判断导电类型（电子还是空穴）', '']],
      [['易错：I = 0 或 B = 0 时 U_H 都是 0；磁场必须与电流垂直才有最大 U_H', '']],
    ],
  },
]

const KNOW2 = [
  {
    t: '① 动画在讲什么', c: '#1B4E80',
    items: [
      [['只有电流：载流子沿直线走，两侧电荷一样多 → ', ''], ['U_H = 0', '#1B4E80', 1]],
      [['加上磁场：载流子被洛伦兹力推向一侧 → ', ''], ['两侧开始堆积异号电荷', '#1B4E80', 1]],
      [['堆积到一定程度，电场力抵住洛伦兹力 → ', ''], ['U_H 稳定', '#1E7A45', 1]],
    ],
  },
  {
    t: '② 为什么能读到电压', c: '#1E7A45',
    items: [
      [['两侧相当于一个"电池"，电压表接在两侧就量到 U_H', '']],
      [['磁场越强、电流越大，指针偏得越多；', ''], ['U_H ∝ I·B', '#1E7A45', 1]],
    ],
  },
  {
    t: '③ 霍尔传感器', c: '#2C6FAF',
    items: [
      [['开关型：有磁场就输出低电平 → ', ''], ['测转速、计数、限位', '#2C6FAF', 1]],
      [['线性型：输出电压随 B 连续变化 → ', ''], ['油门踏板、角度/位置检测', '#2C6FAF', 1]],
      [['非接触、无磨损，寿命长，所以汽车、电机里到处都是它', '']],
    ],
  },
  {
    t: '④ 易错点', c: '#A32B26',
    items: [
      [['磁铁放反 → 偏转方向不变，但 ', ''], ['U_H 反号', '#A32B26', 1]],
      [['磁场方向与电流不垂直时，公式改成 B·sinθ', '']],
    ],
  },
]

/* ───────────── 主组件 ───────────── */

export default function HallEffectScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [tab, setTab] = useState(() => {
    if (typeof window === 'undefined') return 1
    const q = new URLSearchParams(window.location.search)
    const t = +(q.get('hl') || 1)
    return t === 2 ? 2 : 1
  })
  const [conclusionOpen, setConclusionOpen] = useState(false)

  const S = useRef({
    tab: 1,
    t: 0,
    I: 2, B: 0.6, d: 1.0, b: 8,
    mat: (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mat') === 'cu') ? 'cu' : 'semi',
    carrier: 'e',
    step: 0, stepT: 0, uShow: 0, auto: true,
    showForce: (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('force') === '1'),
    cardScroll: 0,
  })
  useEffect(() => { S.current.tab = tab }, [tab])

  const rerender = () => forceUpdate((n) => n + 1)
  const _r = calcHall(S.current)

  /* ── 画布主循环 ── */
  const renderRef = useRef(() => {})
  function render(R2) {
    const cvs = canvasRef.current
    if (!cvs || !R2.W) return
    const ctx = R2.ctx, W = R2.W, H = R2.H
    advance()
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, W, H)
    cvs._areas = []
    const A = sceneLayout(W, H)
    A.areas = cvs._areas
    if (s.tab === 1) drawTab1(ctx, A, s)
    else drawTab2(ctx, A, s)

    if (A.panel) {
      const know = s.tab === 1 ? KNOW1 : KNOW2
      const out = drawKnowledgeCard(ctx, A.panel, know, {
        title: s.tab === 1 ? '📖 霍尔效应' : '📖 动画与传感器',
        scroll: s.cardScroll,
        tip: (c, lx, ly) => {
          const rr2 = calcHall(s)
          const fu = fmtU(rr2.UH)
          txt(c, `U_H = IB/(nqd) = ${fu.v} ${fu.u}`, lx, ly, '#8A6A46', 11)
        },
      })
      cvs._cardBox = {
        x: A.panel.x, y: A.panel.y + 2, w: A.panel.w, h: out.cardH,
        maxScroll: out.maxScroll, scroll: out.scroll,
      }
    } else cvs._cardBox = null
  }
  renderRef.current = render

  const lastT = useRef(0)
  function advance() {
    const s = S.current
    const now = performance.now()
    const dt = lastT.current ? Math.min(0.05, (now - lastT.current) / 1000) : 0
    lastT.current = now
    s.t += dt
    if (s.tab !== 2) return
    s.stepT += dt
    if (s.auto && s.stepT > 4.6) { s.stepT = 0; s.step = (s.step + 1) % 4 }
    const full = calcHall({ ...s, I: s.I, B: s.B }).UH
    const target = s.step === 0 ? 0 : s.step === 1 ? full * 0.6 : full
    s.uShow += (target - s.uShow) * Math.min(1, dt * 3.4)
  }

  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    const resize = () => {
      /* 设计稿高度 560：手机横屏画布只有 300 上下高，按桌面尺寸排版会把器材推到屏幕外；
         整图按「实际高 / 560」等比缩小，桌面高度足够时 k=1，完全不变。 */
      const k = Math.min(1, cvs.clientHeight / 560) || 1
      R2.k = k
      const dpr = Math.min(devicePixelRatio || 1, 2)
      cvs.width = cvs.clientWidth * dpr
      cvs.height = cvs.clientHeight * dpr
      R2.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R2.W = cvs.clientWidth / k
      R2.H = cvs.clientHeight / k
    }
    resize()
    cvs._R = R2
    renderRef.current(R2)
    let raf = 0
    const loop = () => { renderRef.current(R2); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  /* 调试钩子 */
  useEffect(() => {
    window.__hall = {
      getState: () => {
        const c = calcHall(S.current)
        return {
          tab: S.current.tab, step: S.current.step,
          UH: c.UH, v: c.v, RH: c.RH, n: c.n,
          I: S.current.I, B: S.current.B, d: S.current.d, mat: S.current.mat,
          carrier: S.current.carrier,
        }
      },
    }
    return () => { delete window.__hall }
  }, [])

  /* ── 交互 ── */
  function handleDown(e) {
    if (e.button !== 0) return
    const cvs = canvasRef.current
    const raw = eventToCanvas(cvs, e)
    const kk = (cvs._R && cvs._R.k) || 1
    const x = raw.x / kk, y = raw.y / kk
    const box = cvs._cardBox
    if (box && box.maxScroll > 0 && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      S.current.cardDrag = { y0: y, s0: S.current.cardScroll }
      return
    }
    for (const a of cvs._areas || []) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
        if (a.onClick) { a.onClick(x, y); rerender(); return }
      }
    }
  }
  function handleMove(e) {
    const rawY = eventToCanvas(canvasRef.current, e).y
    const kk = (canvasRef.current._R && canvasRef.current._R.k) || 1
    const y = rawY / kk
    const s = S.current
    if (s.cardDrag) s.cardScroll = Math.max(0, s.cardDrag.s0 - (y - s.cardDrag.y0))
  }
  function handleUp() { S.current.cardDrag = null }
  function handleWheel(e) {
    const box = canvasRef.current._cardBox
    if (!box || box.maxScroll <= 0) return
    const kk0 = (canvasRef.current._R && canvasRef.current._R.k) || 1
    const { x: x0 } = eventToCanvas(canvasRef.current, e)
    const x = x0 / kk0
    if (x < box.x || x > box.x + box.w) return
    e.preventDefault()
    S.current.cardScroll = Math.max(0, Math.min(box.maxScroll, S.current.cardScroll + e.deltaY * 0.6))
  }

  function reset() {
    Object.assign(S.current, {
      I: 2, B: 0.6, d: 1.0, b: 8, mat: 'semi', carrier: 'e',
      step: 0, stepT: 0, uShow: 0, auto: true, t: 0, cardScroll: 0,
    })
    rerender()
  }

  /* ═══════════ Tab1：霍尔效应的原理 ═══════════ */
  function drawTab1(ctx, A, s) {
    const bx = A.stage.x + 8, by = A.stage.y + 8
    const bw = A.stage.w - 16, bh = A.stage.h - 16
    softCard(ctx, bx, by, bw, bh, { r: 14 })
    const c = calcHall(s)
    const fu = fmtU(c.UH)
    const isE = s.carrier === 'e'
    const col = isE ? C.blue : C.red

    /* 顶部读数 */
    const gap = 12, cells = 5
    const cw = (bw - 40 - gap * (cells - 1)) / cells
    const ry = by + 16
    const rx = (i) => bx + 20 + i * (cw + gap)
    readout(ctx, rx(0), ry, cw, 66, { title: '霍尔电压 U_H', value: fu.v, unit: fu.u, color: C.red })
    readout(ctx, rx(1), ry, cw, 66, { title: '电流 I', value: s.I.toFixed(1), unit: 'A', color: C.ink })
    readout(ctx, rx(2), ry, cw, 66, { title: '磁感应强度 B', value: s.B.toFixed(2), unit: 'T', color: C.blueD })
    readout(ctx, rx(3), ry, cw, 66, { title: '厚度 d', value: s.d.toFixed(1), unit: 'mm', color: C.ink })
    readout(ctx, rx(4), ry, cw, 66, { title: '载流子浓度 n', value: fmtN(c.n), unit: 'm⁻³', color: C.sub })

    /* 主图几何 */
    const cyc = by + Math.max(320, bh * 0.40)
    const Wb = Math.min(bw * 0.42, 500)
    const Hb = Math.round(Wb * 0.32)
    const Db = Math.round(Wb * 0.13)
    const x0 = bx + bw * 0.32 - Wb / 2
    const yT = cyc - Hb / 2, yB = yT + Hb
    const yC = yT + Hb / 2
    const xR = x0 + Wb
    const ox = KX * Db, oy = KY * Db

    /* 导体块 */
    isoBox(ctx, x0, yT, Wb, Hb, Db, {
      front: '#E4F0FA', top: '#EFF7FD', side: '#C8DCEB', stroke: '#6E97B8', lw: 1.7,
    })

    /* 磁场 ⊙（垂直纸面、指向读者） */
    for (let xx = x0 + 34; xx < xR - 26; xx += 70) {
      for (let yy = yT + 34; yy < yB - 26; yy += 44) {
        ctx.beginPath(); ctx.arc(xx, yy, 5.6, 0, TAU)
        ctx.strokeStyle = 'rgba(150,108,190,0.40)'; ctx.lineWidth = 1.1; ctx.stroke()
        ctx.beginPath(); ctx.arc(xx, yy, 1.9, 0, TAU)
        ctx.fillStyle = 'rgba(150,108,190,0.66)'; ctx.fill()
      }
    }
    txt(ctx, 'B 垂直纸面指向读者（沿 +z）', x0 + 2, yT - 30, '#7A54A8', 12, 'bold')

    /* 载流子：无论正负都向同一侧（下方）偏 */
    const dip = 46
    const rows = 4
    for (let k = 0; k < rows; k++) {
      const y0 = yT + 30 + (Hb - 104) * (k / (rows - 1))
      const pts = []
      for (let i = 0; i <= 20; i++) {
        const u = i / 20
        const xx = isE ? (xR - 16) - u * (Wb - 34) : (x0 + 16) + u * (Wb - 34)
        pts.push([xx, y0 + u * u * dip])
      }
      poly(ctx, pts, hexA(col, 0.34), 1.4, false, [5, 4])
      for (let d2 = 0; d2 < 3; d2++) {
        const u = ((s.t * 0.22 + k * 0.19 + d2 * 0.5) % 1)
        const xx = isE ? (xR - 16) - u * (Wb - 34) : (x0 + 16) + u * (Wb - 34)
        const yy = y0 + u * u * dip
        ctx.beginPath(); ctx.arc(xx, yy, 4, 0, TAU)
        ctx.fillStyle = col; ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1; ctx.stroke()
      }
    }

    /* 两侧堆积的电荷 */
    const nAcc = Math.max(4, Math.round((Wb - 36) / 30))
    for (let i = 0; i < nAcc; i++) {
      const xx = x0 + 18 + (Wb - 36) * (i / (nAcc - 1))
      txt(ctx, isE ? '−' : '+', xx, yB - 9, isE ? C.blueD : C.redD, 15, 'bold', 'center')
      txt(ctx, isE ? '+' : '−', xx, yT + 11, isE ? C.redD : C.blueD, 15, 'bold', 'center')
    }

    /* 电场 E：由正电侧指向负电侧 */
    const eX = x0 + Wb * 0.84
    if (isE) arrow(ctx, eX, yT + 26, eX, yB - 24, C.green, 1.8, 7)
    else arrow(ctx, eX, yB - 24, eX, yT + 26, C.green, 1.8, 7)
    txt(ctx, 'E', eX + 14, yC + 4, C.green, 13, 'bold')

    /* 电流 I（沿 +x）：入 → 出 */
    const yI = yC
    arrow(ctx, x0 - 86, yI, x0 + 4, yI, C.amber, 2.8, 9)
    txt(ctx, 'I', x0 - 102, yI - 2, C.amber, 15, 'bold', 'center')
    arrow(ctx, xR + ox / 2, yI + oy / 2, xR + ox / 2 + 56, yI + oy / 2, C.amber, 2.8, 9)
    txt(ctx, 'I', xR + ox / 2 + 70, yI + oy / 2 - 2, C.amber, 15, 'bold', 'center')

    /* 尺寸 b（高度，断口让电流箭头穿过） */
    const bxx = x0 - 30
    poly(ctx, [[bxx, yT], [bxx, yI - 28]], C.faint, 1.2)
    poly(ctx, [[bxx, yI + 28], [bxx, yB]], C.faint, 1.2)
    poly(ctx, [[bxx - 5, yT], [bxx + 5, yT]], C.faint, 1.2)
    poly(ctx, [[bxx - 5, yB], [bxx + 5, yB]], C.faint, 1.2)
    txt(ctx, `b = ${s.b} mm`, bxx - 10, yT - 12, C.sub, 11.5, 'bold', 'right')

    /* 尺寸 d（厚度，沿 z） */
    const dA = [xR, yT + 8], dB = [xR + ox, yT + oy + 8]
    poly(ctx, [dA, dB], C.faint, 1.2)
    txt(ctx, `d = ${s.d.toFixed(1)} mm`, dB[0] + 12, dB[1] + 26, C.sub, 11, 'bold')

    /* 右侧：霍尔电压引出卡 */
    const tapX = x0 + Wb * 0.44
    const px = xR + ox + 112
    const pw = 250, ph = 84
    const py = yC - ph / 2 - 6
    poly(ctx, [[tapX, yT], [tapX, yT - 34], [px, yT - 34], [px, py]], C.redD, 2.2)
    poly(ctx, [[tapX, yB], [tapX, yB + 34], [px, yB + 34], [px, py + ph]], C.blueD, 2.2)
    ;[[px, py, C.redD], [px, py + ph, C.blueD]].forEach(([pxx, pyy, cc]) => {
      ctx.beginPath(); ctx.arc(pxx, pyy, 5.5, 0, TAU)
      ctx.fillStyle = cc; ctx.fill(); ctx.strokeStyle = '#FFF'; ctx.lineWidth = 1.4; ctx.stroke()
    })
    softCard(ctx, px + 10, py, pw, ph, { r: 10, shadow: false, fill: '#FFFCF6', stroke: '#F2DCC0' })
    txt(ctx, '霍尔电压 U_H', px + 24, py + 22, '#8A6A46', 11, 'bold')
    txt(ctx, isE ? '上 + ／ 下 −' : '上 − ／ 下 +', px + pw - 18, py + 22, C.faint, 10.5, '', 'right')
    setFont(ctx, 26, 'bold')
    const numW = ctx.measureText(fu.v).width
    txt(ctx, fu.v, px + 24, py + 56, C.redD, 26, 'bold')
    txt(ctx, fu.u, px + 24 + numW + 8, py + 60, C.sub, 12.5, 'bold')

    /* 右侧：受力平衡（折叠气泡，默认收起，避免与底部面板挤在一起） */
    const fx = px + 10, fy = py + ph + 22
    if (s.showForce) {
      drawForceCard(ctx, fx, fy, pw, 196, isE, col)
      const bClose = pill(ctx, fx + pw - 74, fy + 8, 62, 22, '收起', { on: false })
      A.areas.push({ ...bClose, onClick: () => { s.showForce = false } })
    } else {
      const bOpen = pill(ctx, fx, fy, pw, 40, '⚖  两力平衡分析   ▸', { on: false, color: C.blue })
      A.areas.push({ ...bOpen, onClick: () => { s.showForce = true } })
    }

    /* 主图下方：说明 + 三个结论 */
    txt(ctx, isE
      ? '蓝点 = 电子：逆着电流向左漂，磁场把它压向下表面 → 下表面积负电'
      : '红点 = 空穴：顺着电流向右漂，磁场同样把它压向下表面 → 下面积正电',
      x0 - 6, yB + 84, C.faint, 11)
    const props = [
      ['U_H ∝ I', '电流越大，横向电压越大', C.amber],
      ['U_H ∝ B', '磁场越强，偏得越狠', C.blueD],
      ['U_H ∝ 1/d', '同种材料越薄，U_H 越大', C.greenD],
    ]
    props.forEach(([t, sub, cc], i) => {
      const cwid = Math.min((bw * 0.42) / 3 - 10, 168)
      const cxp = x0 - 6 + i * (cwid + 12)
      softCard(ctx, cxp, yB + 100, cwid, 62, { r: 10, fill: '#FBFCFF', shadow: false })
      poly(ctx, [[cxp, yB + 108], [cxp, yB + 154]], cc, 2.6)
      txt(ctx, t, cxp + 14, yB + 124, cc, 13, 'bold')
      txt(ctx, sub, cxp + 14, yB + 146, C.faint, 10)
    })

    /* 底部推导链（避开右侧卡片，必要时压缩高度） */
    const panelY = Math.max(by + bh - 196, fy + (s.showForce ? 210 : 52))
    const panelH = Math.min(180, by + bh - 12 - panelY)
    drawDerivation(ctx, bx + 20, panelY, bw - 40, panelH, s, c)
  }

  function drawForceCard(ctx, x, y, w, h, isE, col) {
    softCard(ctx, x, y, w, h, { r: 12, fill: '#F7FBFD', shadow: false })
    txt(ctx, '放大的载流子：两力平衡', x + 16, y + 20, C.ink, 11.5, 'bold')
    const cx = x + w / 2, cy = y + h * 0.52
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, TAU)
    ctx.fillStyle = col; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke()
    txt(ctx, isE ? '−' : '+', cx, cy + 1, '#FFFFFF', 12, 'bold', 'center')
    arrow(ctx, cx - 12, cy + 10, cx - 12, cy + 48, C.amber, 2.2, 7)
    arrow(ctx, cx + 12, cy - 10, cx + 12, cy - 48, C.green, 2.2, 7)
    txt(ctx, 'F洛 = qvB', cx + 24, cy + 40, C.amber, 10.5, 'bold')
    txt(ctx, 'F电 = qE', cx + 24, cy - 40, C.green, 10.5, 'bold')
    txt(ctx, 'qE = qvB  →  U_H = vBb', cx + w / 2 - 16, y + h - 22, C.sub, 11, 'bold', 'right')
  }

  function drawDerivation(ctx, x, y, w, h, s, c) {
    /* 左栏：四步推导（行距随面板高度自适应，保证四行都落在卡片内） */
    const wl = Math.round(w * 0.56)
    softCard(ctx, x, y, wl, h, { r: 12, fill: '#F7FBFD', shadow: false })
    txt(ctx, '为什么是 U_H = IB / (nqd)', x + 22, y + 26, C.ink, 13.5, 'bold')

    const rowGap = Math.min(34, Math.max(17, (h - 70) / 3))
    const rowY0 = y + 54

    const rows = [
      ['①', '洛伦兹力让载流子偏向一侧、堆积', 'F = qvB'],
      ['②', '堆积出电场，电场力与洛伦兹力平衡', 'qE = qvB'],
      ['③', '电场 E = U_H / b，于是', 'U_H = vBb'],
      ['④', '电流 I = nq·bd·v，代入得', 'U_H = IB/(nqd)'],
    ]
    rows.forEach((rw, i) => {
      const yy = rowY0 + i * rowGap
      txt(ctx, rw[0], x + 24, yy, C.blueD, 12, 'bold')
      txt(ctx, rw[1], x + 46, yy, C.sub, 11)
      txt(ctx, rw[2], x + wl - 22, yy, i === 3 ? C.redD : C.ink, i === 3 ? 13.5 : 11.5, 'bold', 'right')
    })

    /* 右栏：数值代入 */
    const nx = x + wl + 28
    const nw = x + w - nx - 8
    const fu = fmtU(c.UH)
    const e10 = Math.floor(Math.log10(c.RH))
    const m10 = c.RH / 10 ** e10
    txt(ctx, '数值代入（当前参数）', nx, y + 26, C.sub, 11, 'bold')
    const items = [
      ['漂移速度 v', fmtV(c.v)],
      ['霍尔系数 R_H', `${m10.toFixed(2)}×10${sup(e10)} m³/C`],
      ['材料 / 浓度 n', `${c.mat.name}　${fmtN(c.n)} m⁻³`],
      ['霍尔电压 U_H', `${fu.v} ${fu.u}`],
    ]
    items.forEach(([k, v], i) => {
      const yy = rowY0 + i * rowGap
      txt(ctx, k, nx, yy, C.faint, 10.5)
      txt(ctx, v, nx + nw, yy, i === 3 ? C.redD : '#5A4636', i === 3 ? 13.5 : 11, 'bold', 'right')
    })
  }

  /* ═══════════ Tab2：原理动画 ═══════════ */
  function drawTab2(ctx, A, s) {
    const bx = A.stage.x + 8, by = A.stage.y + 8
    const bw = A.stage.w - 16, bh = A.stage.h - 16
    softCard(ctx, bx, by, bw, bh, { r: 14 })
    const isE = s.carrier === 'e'
    const bend = s.step === 0 ? 0 : s.step === 1 ? 0.62 : 1
    const col = isE ? C.blue : C.red

    /* 几何：薄片居中偏右，两块磁铁分居左下/右上 */
    const Wp = Math.min(bw * 0.33, 380)
    const Hp = Math.round(Wp * 0.60)
    const Dp = Math.round(Wp * 0.13)
    const pcx = bx + bw * 0.46
    const pcy = by + bh * 0.47
    const x0 = pcx - Wp / 2, yT = pcy - Hp / 2, yB = yT + Hp
    const xR = x0 + Wp
    const _ox = KX * Dp, _oy = KY * Dp

    /* 电压表：薄片正上方 */
    const vmx = pcx + 150, vmy = by + bh * 0.215, vmS = 1.4
    const vTopY = vmy + 20.5 * vmS
    const vL = vmx - 27 * vmS, vR = vmx + 27 * vmS


    /* ① 远磁极 N（右上） */
    if (s.step > 0) {
      magnetPlate(ctx, pcx + 360, pcy - 170, Wp * 0.60, Hp * 0.52, 24, { pole: 'N', alpha: 1 })
    }
    /* ② 近磁极 S（左下），独立一块 */
    if (s.step > 0) {
      magnetPlate(ctx, pcx - 390, pcy + 172, Wp * 0.56, Hp * 0.50, 24, { pole: 'S', alpha: 0.9 })
    }

    /* ③ 回路：正极 → 左缘进板，右缘出板 → 负极 */
    const yBat = by + bh * 0.795
    const batX = pcx + 10
    const pathPlus = [[batX - 23, yBat], [x0 - 60, yBat], [x0 - 60, pcy], [x0, pcy]]
    const pathMinus = [[xR, pcy], [xR + 60, pcy], [xR + 60, yBat], [batX + 23, yBat]]
    poly(ctx, pathPlus, C.amber, 2.4)
    poly(ctx, pathMinus, C.amber, 2.4)
    ctx.save(); ctx.translate(batX, yBat); ctx.scale(-1, 1)
    drawRealBattery(ctx, 0, 0)
    ctx.restore()
    txt(ctx, '电源', batX, yBat + 26, C.sub, 11, 'bold', 'center')

    /* ④ 导体薄片 */
    isoBox(ctx, x0, yT, Wp, Hp, Dp, {
      front: 'rgba(228,240,250,0.97)', top: '#EFF7FD', side: '#C8DCEB', stroke: '#5E8CB0', lw: 1.8,
    })
    txt(ctx, '导体薄片', x0 + 2, yB + 18, C.sub, 11, 'bold')

    /* ⑤ 磁感线：N（远）→ 穿出薄片 → S（近） */
    if (s.step > 0) {
      for (let k = 0; k < 4; k++) {
        const p1 = [pcx + 250, pcy - 165 + k * 22]
        const p2 = [pcx - 290, pcy + 150 + k * 24]
        poly(ctx, [p1, p2], 'rgba(150,108,190,0.42)', 1.3, false, [6, 5])
        const u = 0.46
        const mx = p1[0] + (p2[0] - p1[0]) * u, my = p1[1] + (p2[1] - p1[1]) * u
        const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0])
        arrow(ctx, mx - Math.cos(ang) * 9, my - Math.sin(ang) * 9,
          mx + Math.cos(ang) * 9, my + Math.sin(ang) * 9, 'rgba(140,96,180,0.9)', 1.6, 6)
      }
      txt(ctx, 'B', pcx + 200, pcy - 190, '#7A54A8', 14, 'bold')
    }

    /* ⑥ 薄片内部的 ⊙ */
    if (s.step > 0) {
      for (let xx = x0 + 30; xx < xR - 22; xx += 50) {
        for (let yy = yT + 26; yy < yB - 22; yy += 42) {
          ctx.beginPath(); ctx.arc(xx, yy, 4.2, 0, TAU)
          ctx.strokeStyle = 'rgba(150,108,190,0.30)'; ctx.lineWidth = 1; ctx.stroke()
          ctx.beginPath(); ctx.arc(xx, yy, 1.4, 0, TAU)
          ctx.fillStyle = 'rgba(150,108,190,0.50)'; ctx.fill()
        }
      }
    }

    /* ⑦ 载流子轨迹（都向同一侧偏下） */
    const dip = 108 * bend
    const rows = 2
    for (let k = 0; k < rows; k++) {
      const y0 = yT + 62 + (Hp - 210) * (k / (rows - 1))
      const pts = []
      for (let i = 0; i <= 20; i++) {
        const u = i / 20
        const xx = isE ? (xR - 14) - u * (Wp - 30) : (x0 + 14) + u * (Wp - 30)
        pts.push([xx, y0 + u * u * dip])
      }
      poly(ctx, pts, hexA(col, 0.72), 1.6, false, [6, 5])
      for (let d2 = 0; d2 < 3; d2++) {
        const u = ((s.t * 0.26 + k * 0.23 + d2 * 0.5) % 1)
        const xx = isE ? (xR - 14) - u * (Wp - 30) : (x0 + 14) + u * (Wp - 30)
        const yy = y0 + u * u * dip
        ctx.beginPath(); ctx.arc(xx, yy, 4, 0, TAU)
        ctx.fillStyle = col; ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1; ctx.stroke()
      }
    }

    /* ⑧ 两侧电荷 + 电场 E */
    if (bend > 0.05) {
      const nAcc = Math.max(4, Math.round((Wp - 30) / 34))
      for (let i = 0; i < nAcc; i++) {
        const xx = x0 + 16 + (Wp - 32) * (i / (nAcc - 1))
        ctx.globalAlpha = Math.min(1, bend + 0.2)
        txt(ctx, isE ? '−' : '+', xx, yB - 8, isE ? C.blueD : C.redD, 14, 'bold', 'center')
        txt(ctx, isE ? '+' : '−', xx, yT + 10, isE ? C.redD : C.blueD, 14, 'bold', 'center')
        ctx.globalAlpha = 1
      }
      const eY = yT + Hp * 0.19
      const e1 = x0 + Wp * 0.18, e2 = x0 + Wp * 0.82
      if (isE) arrow(ctx, e1, eY, e2, eY, C.green, 1.7, 6)
      else arrow(ctx, e2, eY, e1, eY, C.green, 1.7, 6)
      txt(ctx, 'E', (e1 + e2) / 2, eY - 13, C.green, 11.5, 'bold', 'center')
    }

    /* ⑨ 电压表接线：上缘 → 左柱；下缘经右侧绕行 → 右柱 */
    poly(ctx, [[pcx, yT], [pcx, vTopY], [vL, vTopY]], C.redD, 2.2)
    poly(ctx, [[pcx, yB], [pcx, yB + 30], [xR + 40, yB + 30], [xR + 40, vTopY], [vR, vTopY]], C.blueD, 2.2)
    drawRealMeter(ctx, vmx, vmy, { kind: 'V', value: Math.min(0.3, s.uShow), max: 0.3, scale: vmS })
    txt(ctx, '电压表（量程 0.3 V）', vmx, vmy - 31 * vmS - 10, C.sub, 11, 'bold', 'center')
    const fu = fmtU(s.uShow)

    /* ⑨-2 磁场方向说明卡（填充右侧空白） */
    {
      const bkx = pcx + 264, bky = pcy + 10, bkw = 238, bkh = 134
      softCard(ctx, bkx, bky, bkw, bkh, { r: 12, fill: '#FAF7FD', shadow: false })
      ctx.beginPath(); ctx.roundRect(bkx + 0.5, bky + 0.5, bkw - 1, bkh - 1, 12)
      ctx.strokeStyle = 'rgba(150,108,190,0.4)'; ctx.lineWidth = 1; ctx.stroke()
      txt(ctx, '磁场方向', bkx + 18, bky + 26, '#7A54A8', 12, 'bold')
      ctx.beginPath(); ctx.arc(bkx + 32, bky + 60, 9, 0, TAU)
      ctx.strokeStyle = '#8E62BC'; ctx.lineWidth = 1.4; ctx.stroke()
      ctx.beginPath(); ctx.arc(bkx + 32, bky + 60, 3, 0, TAU)
      ctx.fillStyle = '#8E62BC'; ctx.fill()
      txt(ctx, '垂直纸面向外', bkx + 50, bky + 57, C.sub, 11)
      txt(ctx, '由 N 极指向 S 极', bkx + 18, bky + 84, C.sub, 11)
      txt(ctx, `B = ${s.B.toFixed(2)} T`, bkx + 18, bky + 110, C.blueD, 12.5, 'bold')
    }

    /* ⑩ 电流光点 */
    const spd = 0.12 + s.I * 0.035
    const walkP = polyWalk(pathPlus)
    const walkM = polyWalk(pathMinus)
    for (let i = 0; i < 3; i++) {
      const p = walkP(((i / 3) + s.t * spd) % 1)
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, TAU); ctx.fillStyle = C.amber; ctx.fill()
      const q2 = walkM(((i / 3) + s.t * spd) % 1)
      ctx.beginPath(); ctx.arc(q2.x, q2.y, 3.2, 0, TAU); ctx.fillStyle = C.amber; ctx.fill()
    }
    txt(ctx, 'I', x0 - 78, pcy - 14, C.amber, 13, 'bold', 'center')

    /* ⑪ 顶部读数 + 载流子切换 */
    readout(ctx, bx + 24, by + 16, 148, 62, { title: '电流 I', value: s.I.toFixed(1), unit: 'A', color: C.ink })
    readout(ctx, bx + 184, by + 16, 148, 62, { title: '磁场 B', value: s.B.toFixed(2), unit: 'T', color: C.blueD })
    readout(ctx, bx + 344, by + 16, 168, 62, { title: '霍尔电压 U_H', value: fu.v, unit: fu.u, color: C.red })

    const px3 = bx + bw - 268
    ;[
      { k: 'e', label: '电子载流子', x: px3, color: C.blue },
      { k: 'h', label: '空穴载流子', x: px3 + 128, color: C.red },
    ].forEach((cc) => {
      const b = pill(ctx, cc.x, by + 18, 120, 34, cc.label, { on: s.carrier === cc.k, color: cc.color })
      A.areas.push({ ...b, onClick: () => { s.carrier = cc.k } })
    })

    /* ⑫ 字幕条 + 步骤控制 */
    const STEPS = [
      { zh: '① 只有电流：载流子沿直线前进，两侧电荷一样多 —— 电压表读数为 0。', en: 'Current only: no field, no deflection, no voltage.' },
      { zh: '② 加上磁场：洛伦兹力把载流子推向一侧，两侧开始堆积异号电荷。', en: 'Field on: carriers are deflected, opposite charges pile up.' },
      { zh: '③ 电场建立：电场力抵住洛伦兹力，载流子不再偏，U_H 稳定下来。', en: 'Equilibrium: the electric force balances the Lorentz force.' },
      { zh: '④ 换一种载流子：偏转方向不变，但堆积的电荷符号相反 —— U_H 反号。', en: 'Other carrier: same side, opposite charge, reversed sign.' },
    ]
    const sy = by + bh - 106
    softCard(ctx, bx + 24, sy, bw - 48, 84, { r: 12, fill: '#F7FBFD', shadow: false })
    txt(ctx, STEPS[s.step].zh, bx + 48, sy + 28, C.ink, 13.5, 'bold')
    txt(ctx, STEPS[s.step].en, bx + 48, sy + 54, C.faint, 10.5)

    for (let i = 0; i < 4; i++) {
      const dx = bx + bw - 336 + i * 20
      ctx.beginPath(); ctx.arc(dx, sy + 56, i === s.step ? 5 : 3.4, 0, TAU)
      ctx.fillStyle = i === s.step ? C.blue : '#CBD8E0'; ctx.fill()
    }
    const bNext = pill(ctx, bx + bw - 246, sy + 14, 98, 32, '下一步 ▶', { on: true, color: C.blue })
    A.areas.push({ ...bNext, onClick: () => { s.step = (s.step + 1) % 4; s.stepT = 0 } })
    const bAuto = pill(ctx, bx + bw - 140, sy + 14, 84, 32, s.auto ? '暂停' : '播放', { on: false })
    A.areas.push({ ...bAuto, onClick: () => { s.auto = !s.auto; s.stepT = 0 } })


  }

  /* ═══════════ 渲染 ═══════════ */
  const know = tab === 1 ? KNOW1 : KNOW2
  void know
  const cNow = calcHall(S.current)
  const fuNow = fmtU(cNow.UH)

  return (
    <SceneShell
      tab={tab}
      onTabChange={(t) => { S.current.tab = t; setTab(t); rerender() }}
      tab1Label="🧭 霍尔效应的原理"
      tab2Label="🎬 原理动画"
      onReset={reset}
      toolbarExtra={tab === 1 ? (
        <>
          <label style={lab}>I
            <input type="range" min="0.2" max="5" step="0.1" value={S.current.I}
              onChange={(e) => { S.current.I = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.I.toFixed(1)} A</span>
          </label>
          <label style={lab}>B
            <input type="range" min="0" max="1.2" step="0.05" value={S.current.B}
              onChange={(e) => { S.current.B = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.B.toFixed(2)} T</span>
          </label>
          <label style={lab}>d
            <input type="range" min="0.2" max="2" step="0.1" value={S.current.d}
              onChange={(e) => { S.current.d = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.d.toFixed(1)} mm</span>
          </label>
          <span style={divider} />
          {Object.values(MATS).map((m) => (
            <button key={m.key} type="button"
              style={S.current.mat === m.key ? tbOn : tb}
              onClick={() => { S.current.mat = m.key; rerender() }}>
              {m.name}
            </button>
          ))}
          <button type="button"
            style={S.current.carrier === 'e' ? tbOn : tb}
            onClick={() => { S.current.carrier = 'e'; rerender() }}>
            电子载流子
          </button>
          <button type="button"
            style={S.current.carrier === 'h' ? tbOn : tb}
            onClick={() => { S.current.carrier = 'h'; rerender() }}>
            空穴载流子
          </button>
        </>
      ) : (
        <>
          <label style={lab}>I
            <input type="range" min="0.2" max="5" step="0.1" value={S.current.I}
              onChange={(e) => { S.current.I = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.I.toFixed(1)} A</span>
          </label>
          <label style={lab}>B
            <input type="range" min="0" max="1.2" step="0.05" value={S.current.B}
              onChange={(e) => { S.current.B = +e.target.value; rerender() }} style={sl} />
            <span style={val}>{S.current.B.toFixed(2)} T</span>
          </label>
          <span style={divider} />
          <button type="button" style={tb} onClick={() => { S.current.step = (S.current.step + 1) % 4; S.current.stepT = 0; rerender() }}>
            下一步 ▶
          </button>
          <button type="button" style={tb} onClick={() => { S.current.auto = !S.current.auto; S.current.stepT = 0; rerender() }}>
            {S.current.auto ? '暂停自动播放' : '继续自动播放'}
          </button>
        </>
      )}
      desc={<span>{tab === 1
        ? '把一块通电导体放进磁场：电流与磁场垂直时，两侧就出现霍尔电压 U_H = IB/(nqd)。调 I、B、d，看它怎么变。'
        : '磁场一撤，两侧的电势差就消失；磁铁一靠近，载流子立刻被推到一边 —— 霍尔传感器就是这样"看见"磁场的。'}</span>}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={tab === 1 ? {
        phenomenon: `I = ${S.current.I.toFixed(1)} A、B = ${S.current.B.toFixed(2)} T、d = ${S.current.d.toFixed(1)} mm 时，U_H = ${fuNow.v} ${fuNow.u}；把 B 调回 0，U_H 立刻变 0。`,
        formula: 'U_H = vBb = IB/(nqd) = R_H·IB/d，  R_H = 1/(nq)',
        summary: '载流子在磁场里被洛伦兹力推向一侧，堆出电场，电场力与洛伦兹力平衡时两侧电压就稳定了——这就是霍尔电压。',
      } : {
        phenomenon: `磁场关掉时两侧电势差为 0；磁铁就位后载流子偏向一侧，U_H 升到 ${fuNow.v} ${fuNow.u}；换成空穴载流子，偏转方向不变但极性相反。`,
        formula: 'qE = qvB（平衡），  U_H = IB/(nqd)',
        summary: '霍尔效应的本质是"磁场给运动的电荷一个横向的力"；读出这个横向电压，就等于读出了磁场。',
      }}
    >
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
          onWheel={handleWheel}
        />
      </div>
    </SceneShell>
  )
}

const lab = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#5A6A74' }
const sl = { width: 92, accentColor: '#4A90D9' }
const val = { color: '#4A90D9', fontWeight: 700, minWidth: 50 }
const divider = { width: 1, height: 18, background: '#D5DEE4' }
const tb = {
  background: '#fff', border: '1px solid #D0D7DE', borderRadius: 8,
  padding: '5px 12px', fontSize: 12, color: '#3D4C55', cursor: 'pointer', fontWeight: 600,
}
const tbOn = { ...tb, background: '#4A90D9', borderColor: '#4A90D9', color: '#fff' }

