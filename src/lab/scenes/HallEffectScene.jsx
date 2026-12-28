/**
 * HallEffectScene — 霍尔效应（人教版 选择性必修第二册 · 传感器）
 *
 * 设计参考（抖音）：
 *  ·《霍尔效应的原理》—— 教科书式三维示意图：矩形载流导体（厚 d、高 b）放在沿 z 的匀强磁场里，
 *    电流沿 x；载流子受洛伦兹力向一侧偏转、堆积，形成 E = U_H/b，与洛伦兹力平衡，
 *    推得 U_H = vBb = IB/(nqd) = R_H·IB/d，R_H = 1/(nq)。
 *  ·《原理动画》—— 两块磁极板前后夹住导体薄片，电池 + 电压表接成回路，载流子在板内
 *    被磁场"吹"向一侧，两侧堆积异号电荷，电压表指针抬起。
 *
 *   Tab1「🧭 霍尔效应的原理」：三维导体块 + ⊙ 磁场 + 洛伦兹力/电场力平衡 + 上下表面电势差 +
 *        电压表 + 定量推导链；可调 I / B / d / b / 材料（半导体·铜）/ 载流子（电子·空穴）。
 *   Tab2「🎬 原理动画」：磁极板 + 薄片 + 电池 + 电压表，四步讲解（只有电流 → 加磁场 → 偏转堆积
 *        → 两力平衡），载流子与电流光点实时流动，电压表指针随 U_H 平滑抬起。
 *
 * 版式口径（2026-12-27 P0 批）：
 *  · 取消「整张设计稿按 560 高等比缩小」：手机横屏按真实像素重排（A.compact → drawTab1C /
 *    Tab2 紧凑分支），字号保持 ≥11 px、触摸热区 ≥30 px；桌面 1280 保持原版式。
 *  · Tab2 装置区按卡片边界就地定位：磁极沿 z 轴（等轴测右上/左下）偏移并按边界钳制，
 *    电压表固定右上、表签落在表下方，电源落到装置区底部（不再与字幕条相撞）。
 *  · 电压表量程随当前 U_H 自动换挡（300 mV / 3 V / 30 V），不再出现「指针打满 + 读数 3.75 V」。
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

/** 磁极板：一块长方体的磁极面（N 红 / S 蓝） */
function magnetPlate(ctx, cx, cy, w, h, d, o = {}) {
  const { pole = 'N', alpha = 1, labelSize = 0, noLabel = false, labelAt = 'bottom', solid = false } = o
  const col = pole === 'N' ? C.red : C.blue
  const dk = pole === 'N' ? C.redD : C.blueD
  ctx.save()
  ctx.globalAlpha = alpha
  const x = cx - w / 2, y = cy - h / 2
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h)
  /* solid：真正的实心磁极（近极用）。磁极在薄片前面时必须完全不透光，
     否则薄片的边线、颗粒会从磁极里透出来，成了「被遮挡的部分还画着」 */
  g.addColorStop(0, solid ? col : hexA(col, 0.55))
  g.addColorStop(1, solid ? dk : hexA(dk, 0.85))
  isoBox(ctx, x, y, w, h, d, {
    front: g, top: solid ? col : hexA(col, 0.32), side: solid ? dk : hexA(dk, 0.68),
    stroke: hexA(dk, 0.9), lw: 1.3,
  })
  const fs = labelSize || Math.min(26, h * 0.30)
  if (!noLabel) {
    txt(ctx, pole, x + w / 2, y + h * 0.46, '#FFFFFF', fs, 'bold', 'center')
    const cap = pole === 'N' ? 'N 极（远）' : 'S 极（近）'
    /* 近处磁极往下挪以后，标注放它正下方会被左侧回线竖线穿过、也贴近字幕条，
       所以允许把标注放到磁极左侧（右对齐），画布左侧是空的 */
    if (labelAt === 'left') txt(ctx, cap, x - 8, y + h * 0.52 + 4, hexA(dk, 0.85), 10.5, 'bold', 'right')
    else txt(ctx, cap, x + w / 2, y + h + 13, hexA(dk, 0.8), 10.5, 'bold', 'center')
  }
  ctx.restore()
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** 霍尔电压的自动单位（带符号：空穴导电时 U_H 反号） */
function fmtU(v) {
  const a = Math.abs(v)
  const sg = v < -1e-12 ? '−' : ''
  if (!(a > 1e-12)) return { v: '0', u: 'V' }
  if (a >= 1) return { v: sg + a.toFixed(2), u: 'V' }
  if (a >= 1e-3) return { v: sg + (a * 1e3).toFixed(a * 1e3 >= 99.5 ? 0 : 1), u: 'mV' }
  if (a >= 1e-6) return { v: sg + (a * 1e6).toFixed(2), u: 'μV' }
  return { v: sg + (a * 1e9).toFixed(1), u: 'nV' }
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
  /* 极性：电子导电时下表面积负、上表面为正（U_H = φ上 − φ下 > 0）；
     换成空穴导电，偏转方向不变但堆积电荷符号相反 → U_H 反号 */
  const sign = s.carrier === 'h' ? -1 : 1
  return { UH, UHs: UH * sign, sign, v, RH: 1 / (n * QE), n, d, b, mat }
}

/** 电压表自动量程：300 mV / 3 V / 30 V（覆盖 I、B、d 全部可调范围，最坏 3.75 V） */
function meterMax(UH) {
  const a = Math.abs(UH)
  return a <= 0.3 ? 0.3 : a <= 3 ? 3 : 30
}
function fmtRange(r) {
  return r >= 1 ? `${r} V` : `${Math.round(r * 1000)} mV`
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
      [['本演示把电流放大到安培级便于观察；真实霍尔元件工作在 ', ''], ['毫安级', '#A32B26', 1], ['，输出只有几毫伏，所以后面要接放大电路', '']],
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
  /* 「窄屏」= 画布没有右栏知识卡（由 sceneLayout 的 compact 决定），不能再按
     window.innerWidth 判：1200×540 的大屏手机横屏 innerWidth 1200 ≥ 1020，
     旧判法会漏掉知识入口、还把「⤢ 全览」放出来压住右下角 */
  const [narrow, setNarrow] = useState(() => {
    if (typeof window === 'undefined') return false
    return sceneLayout(window.innerWidth, Math.max(240, window.innerHeight - 126)).compact
  })
  const [knowOpen, setKnowOpen] = useState(false)
  /* 手机窄屏工具栏要装下 3 个滑块 + 4 个按钮，滑块收窄 20 px 才不溢出 */
  const slUse = narrow ? { ...sl, width: 72 } : sl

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
  const narrowRef = useRef(narrow)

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
    /* 「窄屏」跟随真实画布版式：手机横屏 1200×540 也走紧凑版，DOM 浮层要一起切 */
    if (A.compact !== narrowRef.current) { narrowRef.current = A.compact; setNarrow(A.compact) }
    A.areas = cvs._areas
    if (s.tab === 1) (A.compact ? drawTab1C : drawTab1)(ctx, A, s)
    else drawTab2(ctx, A, s)

    if (A.panel) {
      const know = s.tab === 1 ? KNOW1 : KNOW2
      const out = drawKnowledgeCard(ctx, A.panel, know, {
        title: s.tab === 1 ? '📖 霍尔效应' : '📖 动画与传感器',
        scroll: s.cardScroll,
        tip: (c, lx, ly) => {
          const rr2 = calcHall(s)
          const fu = fmtU(rr2.UHs)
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
    /* Tab1 没有播放概念，载流子动画一直走 */
    if (s.tab !== 2) { s.t += dt; return }
    /* Tab2 暂停 = 整幅动画停住：载流子漂移、电流光点、步骤计时、进度线全部冻结。
       旧版只冻结了 stepT，s.t 照常累加，画面里的点还在动，看着就像「暂停没生效」 */
    if (s.auto) {
      s.t += dt
      s.stepT += dt
      if (s.stepT > 4.6) { s.stepT = 0; s.step = (s.step + 1) % 4 }
    }
    /* 读数平滑保留：点「下一步」时即使处于暂停，电压也要平滑趋近新值 */
    const full = calcHall({ ...s, I: s.I, B: s.B }).UH
    const target = s.step === 0 ? 0 : s.step === 1 ? full * 0.6 : full
    s.uShow += (target - s.uShow) * Math.min(1, dt * (s.auto ? 3.4 : 2.2))
  }

  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    const resize = () => {
      /* 不再按 560 设计稿等比缩放：直接用真实像素排版，窄画布交给 A.compact 重排。
         否则 11 px 的字会被缩成 6 px（手机横屏 k≈0.5）根本读不出来。 */
      const dpr = Math.min(devicePixelRatio || 1, 2)
      cvs.width = cvs.clientWidth * dpr
      cvs.height = cvs.clientHeight * dpr
      R2.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      R2.k = 1
      R2.W = cvs.clientWidth
      R2.H = cvs.clientHeight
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
          UH: c.UHs, v: c.v, RH: c.RH, n: c.n,
          I: S.current.I, B: S.current.B, d: S.current.d, mat: S.current.mat,
          carrier: S.current.carrier, uShow: S.current.uShow,
          range: meterMax(c.UH),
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

  /* ═══════════ 薄片内部：磁场 ⊙ / 载流子轨迹 / 堆积电荷 / 竖直电场（两 Tab 共用） ═══════════ */
  function drawFieldInside(ctx, g, s) {
    const { x0, yT, yB, xR, Hb, isE, col, bendF = 1, rows = 2, dotR = 3.4, magGap = 54, magGapY = 34, mag = true } = g
    const Wb = xR - x0
    if (mag) {
      for (let xx = x0 + 22; xx < xR - 16; xx += magGap) {
        for (let yy = yT + 22; yy < yB - 16; yy += magGapY) {
          ctx.beginPath(); ctx.arc(xx, yy, 4.2, 0, TAU)
          ctx.strokeStyle = 'rgba(150,108,190,0.38)'; ctx.lineWidth = 1.1; ctx.stroke()
          ctx.beginPath(); ctx.arc(xx, yy, 1.6, 0, TAU)
          ctx.fillStyle = 'rgba(150,108,190,0.62)'; ctx.fill()
        }
      }
    }
    /* 载流子轨迹：偏转幅度随 bendF（Tab1 = 1、Tab2 随步骤）变化，但一律钳制在薄片内，
       绝不画到薄片外面（旧版的抛物线尾巴会甩到卡片外） */
    const rowH = (Hb - 30) / rows
    const dipMax = rowH * 0.86
    const yBot = yB - 12
    for (let k = 0; k < rows; k++) {
      const y0 = yT + 16 + k * rowH
      const dip = Math.max(3, Math.min(dipMax * bendF, yBot - y0))
      const pts = []
      for (let i = 0; i <= 18; i++) {
        const u = i / 18
        const xx = isE ? (xR - 12) - u * (Wb - 24) : (x0 + 12) + u * (Wb - 24)
        pts.push([xx, y0 + u * u * dip])
      }
      poly(ctx, pts, hexA(col, 0.46), 1.15, false)
      for (let d2 = 0; d2 < 2; d2++) {
        const u = ((s.t * 0.22 + k * 0.19 + d2 * 0.5) % 1)
        const xx = isE ? (xR - 12) - u * (Wb - 24) : (x0 + 12) + u * (Wb - 24)
        const yy = y0 + u * u * dip
        ctx.beginPath(); ctx.arc(xx, yy, dotR, 0, TAU)
        ctx.fillStyle = col; ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1; ctx.stroke()
      }
    }
    /* 两侧堆积电荷：载流子总被打到下表面 */
    const nAcc = Math.max(4, Math.round(Wb / 32))
    for (let i = 0; i < nAcc; i++) {
      const xx = x0 + 12 + (Wb - 24) * (i / (nAcc - 1))
      ctx.globalAlpha = Math.min(1, 0.3 + 0.7 * bendF)
      txt(ctx, isE ? '−' : '+', xx, yB - 7, isE ? C.blueD : C.redD, 13, 'bold', 'center')
      txt(ctx, isE ? '+' : '−', xx, yT + 10, isE ? C.redD : C.blueD, 13, 'bold', 'center')
      ctx.globalAlpha = 1
    }
    /* 电场 E：上正下负 → 竖直向下（与电荷堆积面一致，不再横着画） */
    if (bendF > 0.08) {
      const eX = x0 + Wb * 0.80
      const yTop = yT + 20, yBot = yB - 18
      if (isE) arrow(ctx, eX, yTop, eX, yBot, C.green, 1.9, 7)
      else arrow(ctx, eX, yBot, eX, yTop, C.green, 1.9, 7)
      txt(ctx, 'E', eX + 13, yTop + 12, C.green, 12, 'bold')
    }
  }

  /* ═══════════ Tab1（桌面）：霍尔效应的原理 ═══════════ */
  function drawTab1(ctx, A, s) {
    const bx = A.stage.x + 8, by = A.stage.y + 8
    const bw = A.stage.w - 16, bh = A.stage.h - 16
    softCard(ctx, bx, by, bw, bh, { r: 14 })
    const c = calcHall(s)
    const fu = fmtU(c.UHs)
    const isE = s.carrier === 'e'
    const col = isE ? C.blue : C.red
    /* 偏转幅度随 I·B 变化（相对默认 I=2 A、B=0.6 T 归一，夹在 0.28~1） */
    const bendF1 = Math.max(0.28, Math.min(1, 0.34 + 0.52 * Math.min(1.5, (s.I * s.B) / 1.2)))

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

    /* 主图几何：薄片居中偏左，右侧留给电压卡。宽 b 与厚 d 按滑块值等比缩放
       （b: 2~8 mm → 0.55~1.0；d: 0.2~2 mm → 0.32~1.35），调参数时块的胖瘦跟着变 */
    const cyc = by + Math.min(bh * 0.50, 300)
    const Wb = Math.min(bw * 0.46, 460)
    const kHb = 0.55 + 0.45 * Math.min(1, Math.max(0, (s.b - 2) / 6))
    const kDb = 0.32 + (1.03 * Math.min(1, Math.max(0, (s.d - 0.2) / 1.8)))
    const Hb = Math.round(Wb * 0.32 * kHb)
    const Db = Math.round(Wb * 0.13 * kDb)
    const x0 = bx + bw * 0.30 - Wb / 2
    const yT = cyc - Hb / 2, yB = yT + Hb
    const yC = yT + Hb / 2
    const xR = x0 + Wb
    const ox = KX * Db, oy = KY * Db

    /* 导体块 */
    isoBox(ctx, x0, yT, Wb, Hb, Db, {
      front: '#E4F0FA', top: '#EFF7FD', side: '#C8DCEB', stroke: '#6E97B8', lw: 1.7,
    })
    drawFieldInside(ctx, { x0, yT, yB, xR, Hb, isE, col, bendF: bendF1, rows: 4, dotR: 4, magGap: 70, magGapY: 44 }, s)

    /* 尺寸与方向说明：贴在读数卡下方的空白带上，绝不压薄片顶边 */
    txt(ctx, 'B 垂直纸面指向读者（沿 −z 出纸面）', x0, yT - 66, '#7A54A8', 12, 'bold')
    txt(ctx, isE
      ? '蓝点 = 电子：逆着电流向左漂，磁场把它压向下表面 → 下表面积负电'
      : '红点 = 空穴：顺着电流向右漂，磁场同样把它压向下表面 → 下面积正电',
      x0, yT - 44, C.faint, 11)
    txt(ctx, `b = ${s.b} mm　d = ${s.d.toFixed(1)} mm`, x0, yB + 17, C.sub, 10.5, 'bold')

    /* 电流 I（沿 +x）：入 → 出 */
    const yI = yC
    arrow(ctx, Math.max(x0 - 52, bx + 24), yI, x0 - 8, yI, C.amber, 2.6, 8)
    txt(ctx, 'I', Math.max(x0 - 46, bx + 18), yI - 14, C.amber, 13, 'bold', 'center')
    arrow(ctx, xR + ox / 2, yI + oy / 2, xR + ox / 2 + 46, yI + oy / 2, C.amber, 2.6, 8)
    txt(ctx, 'I', xR + ox / 2 + 58, yI + oy / 2 - 2, C.amber, 13, 'bold', 'center')

    /* 右侧：霍尔电压引出卡（引线从薄片上下表面引出） */
    const tapX = x0 + Wb * 0.46
    const pw = Math.min(240, bx + bw - 20 - (xR + ox + 86))
    const px = bx + bw - 18 - pw
    const ph = 84
    const py = cyc - ph / 2 - 4
    poly(ctx, [[tapX, yT], [tapX, yT - 26], [px - 8, yT - 26], [px - 8, py + 16]], C.redD, 2.2)
    poly(ctx, [[tapX, yB], [tapX, yB + 26], [px - 20, yB + 26], [px - 20, py + ph - 16]], C.blueD, 2.2)
    ;[[px - 8, py + 16, C.redD], [px - 20, py + ph - 16, C.blueD]].forEach(([pxx, pyy, cc]) => {
      ctx.beginPath(); ctx.arc(pxx, pyy, 5.5, 0, TAU)
      ctx.fillStyle = cc; ctx.fill(); ctx.strokeStyle = '#FFF'; ctx.lineWidth = 1.4; ctx.stroke()
    })
    softCard(ctx, px, py, pw, ph, { r: 10, shadow: false, fill: '#FFFCF6', stroke: '#F2DCC0' })
    txt(ctx, '霍尔电压 U_H', px + 14, py + 22, '#8A6A46', 11, 'bold')
    txt(ctx, isE ? '上 + ／ 下 −' : '上 − ／ 下 +', px + pw - 14, py + 22, C.faint, 10.5, '', 'right')
    setFont(ctx, 26, 'bold')
    const numW = ctx.measureText(fu.v).width
    txt(ctx, fu.v, px + 14, py + 58, C.redD, 26, 'bold')
    txt(ctx, fu.u, px + 14 + numW + 8, py + 62, C.sub, 12.5, 'bold')

    /* 右侧：受力平衡（折叠气泡，默认收起） */
    const fy = py + ph + 20
    if (s.showForce) {
      drawForceCard(ctx, px, fy, pw, 188, isE, col)
      const bClose = pill(ctx, px + pw - 66, fy + 8, 56, 22, '收起', { on: false, size: 10 })
      A.areas.push({ ...bClose, onClick: () => { s.showForce = false } })
    } else {
      const bOpen = pill(ctx, px, fy, pw, 38, '⚖  两力平衡分析   ▸', { on: false, color: C.blue })
      A.areas.push({ ...bOpen, onClick: () => { s.showForce = true } })
    }

    /* 薄片下方：三个 ∝ 结论（与推导卡分开，绝不被压） */
    const props = [
      ['U_H ∝ I', '电流越大，横向电压越大', C.amber],
      ['U_H ∝ B', '磁场越强，偏得越狠', C.blueD],
      ['U_H ∝ 1/d', '同种材料越薄，U_H 越大', C.greenD],
    ]
    const pcw = Wb / 3 - 8
    props.forEach(([t, sub, cc], i) => {
      const cxp = x0 + i * (pcw + 12)
      softCard(ctx, cxp, yB + 34, pcw, 50, { r: 10, fill: '#FBFCFF', shadow: false })
      poly(ctx, [[cxp, yB + 41], [cxp, yB + 77]], cc, 2.6)
      txt(ctx, t, cxp + 12, yB + 52, cc, 12.5, 'bold')
      txt(ctx, sub, cxp + 12, yB + 71, C.faint, 9.8)
    })

    /* 底部推导链 */
    const panelY = yB + 34 + 50 + 14
    const panelH = Math.max(120, by + bh - 12 - panelY)
    drawDerivation(ctx, bx + 20, panelY, bw - 40, panelH, s, c)
  }

  /* ═══════════ 手机紧凑读数卡（40~46 px 高的矮卡，标题与数值不叠） ═══════════ */
  function drawMiniReadout(ctx, x, y, w, h, o) {
    const { title, value, unit = '', color = C.ink } = o
    softCard(ctx, x, y, w, h, { r: 9, shadow: false })
    txt(ctx, title, x + 10, y + 13, C.faint, 9.5, 'bold')
    setFont(ctx, 16, 'bold')
    const vw = ctx.measureText(value).width
    txt(ctx, value, x + 10, y + h - 7, color, 16, 'bold')
    if (unit) txt(ctx, unit, x + 10 + vw + 4, y + h - 9, C.sub, 9.5, 'bold')
  }

  /* ═══════════ Tab1（手机横屏紧凑版） ═══════════ */
  function drawTab1C(ctx, A, s) {
    const bx = A.stage.x + 4, by = A.stage.y + 4
    const bw = A.stage.w - 8, bh = A.stage.h - 8
    softCard(ctx, bx, by, bw, bh, { r: 12 })
    const c = calcHall(s)
    const fu = fmtU(c.UHs)
    const isE = s.carrier === 'e'
    const col = isE ? C.blue : C.red
    const bendF1 = Math.max(0.28, Math.min(1, 0.34 + 0.52 * Math.min(1.5, (s.I * s.B) / 1.2)))

    /* 顶部四读数（左端让出画布外的「📖 知识」按钮 72 px，避免压卡片圆角） */
    const gap = 8
    const cellW = (bw - 90 - gap * 3) / 4
    const ry = by + 6, rh = 44
    const rx0 = bx + 72
    drawMiniReadout(ctx, rx0, ry, cellW, rh, { title: '霍尔电压 U_H', value: fu.v, unit: fu.u, color: C.red })
    drawMiniReadout(ctx, rx0 + cellW + gap, ry, cellW, rh, { title: '电流 I', value: s.I.toFixed(1), unit: 'A' })
    drawMiniReadout(ctx, rx0 + 2 * (cellW + gap), ry, cellW, rh, { title: '磁感应强度 B', value: s.B.toFixed(2), unit: 'T', color: C.blueD })
    drawMiniReadout(ctx, rx0 + 3 * (cellW + gap), ry, cellW, rh, { title: '厚度 d', value: s.d.toFixed(1), unit: 'mm' })

    /* 分带：读数 20→64 ｜ 装置区 70→244 ｜ 结论带 248→290 */
    const bandY = by + bh - 42
    const geoBot = bandY - 6
    const midY = (ry + rh + geoBot) / 2
    const Hb = Math.max(52, Math.min(geoBot - (ry + rh) - 22, 96) * (0.82 + 0.18 * Math.min(1, Math.max(0, (s.b - 2) / 6))))
    const Wb = Math.round(Hb / 0.32)
    const Db = Math.round(Wb * 0.11 * (0.42 + 0.95 * Math.min(1, Math.max(0, (s.d - 0.2) / 1.8))))
    /* 薄片 + 右侧公式栏作为一组在画布内水平居中：大屏手机横屏（1200 宽）时
       画布很宽，若还贴左边整幅画面会明显偏左、右半边全空 */
    const GRP_W_R = 268
    const x0 = Math.round(bx + Math.max(8, (bw - (Wb + 26 + GRP_W_R)) / 2))
    const yT = midY - Hb / 2, yB = yT + Hb, xR = x0 + Wb
    isoBox(ctx, x0, yT, Wb, Hb, Db, {
      front: '#E4F0FA', top: '#EFF7FD', side: '#C8DCEB', stroke: '#6E97B8', lw: 1.5,
    })
    drawFieldInside(ctx, { x0, yT, yB, xR, Hb, isE, col, bendF: bendF1, rows: 2, dotR: 3.4, magGap: 46, magGapY: 30 }, s)

    /* 电流方向：薄片底沿之下（避开薄片顶面与读数卡之间的窄带） */
    arrow(ctx, x0 + 4, yB + 16, x0 + 58, yB + 16, C.amber, 2.2, 7)
    txt(ctx, 'I', x0 + 66, yB + 20, C.amber, 12, 'bold')

    /* 右栏：公式 → 数值 → 说明 → 两力平衡（起点让过薄片的等轴测厚度） */
    const cx = xR + KX * Db + 26
    const cwR = bx + bw - 14 - cx
    const t0 = ry + rh + 18
    txt(ctx, 'U_H = IB / (nqd)', cx, t0, C.ink, 13, 'bold')
    txt(ctx, `v = ${fmtV(c.v)}　n = ${fmtN(c.n)} m⁻³`, cx, t0 + 18, C.sub, 10.5)

    const fw = Math.min(cwR, 210)
    const fy = t0 + 34
    if (s.showForce) {
      txt(ctx, '两力平衡（放大的载流子）', cx, fy, C.ink, 10.5, 'bold')
      txt(ctx, '↓ F洛 = qvB：磁场把它压向下表面', cx, fy + 18, C.amber, 10.5)
      txt(ctx, '↑ F电 = qE：堆积电荷的电场推回它', cx, fy + 34, C.green, 10.5)
      txt(ctx, 'qE = qvB → U_H = vBb', cx, fy + 52, C.sub, 10.5, 'bold')
      const bClose = pill(ctx, cx + fw - 52, fy - 14, 50, 20, '收起', { on: false, size: 10 })
      A.areas.push({ ...bClose, onClick: () => { s.showForce = false } })
    } else {
      txt(ctx, isE ? '蓝点 = 电子：逆电流向左漂 → 被压向下表面' : '红点 = 空穴：顺电流向右漂 → 被压向下表面',
        cx, fy, C.faint, 10.5)
      const bOpen = pill(ctx, cx, fy + 16, fw, 30, '⚖  两力平衡分析  ▸', { on: false, color: C.blue, size: 11 })
      A.areas.push({ ...bOpen, onClick: () => { s.showForce = true } })
    }

    /* 底部结论带：三条 ∝ 关系横排，各两行。右侧 124 px 留给「查看结论」浮钮
       （否则第三条文字被绿钮压住），文字同时缩短以免自身折行 */
    poly(ctx, [[bx + 10, bandY - 4], [bx + bw - 10, bandY - 4]], '#E6EDF3', 1)
    const props = [
      ['U_H ∝ I', '电流越大 → 电压越大', C.amber],
      ['U_H ∝ B', '磁场越强 → 偏得越狠', C.blueD],
      ['U_H ∝ 1/d', '越薄 → 电压越大', C.greenD],
    ]
    const cwid = (bw - 20 - 124) / 3
    props.forEach(([t, sub, cc], i) => {
      const cxp = bx + 10 + i * cwid
      ctx.beginPath(); ctx.arc(cxp + 5, bandY + 10, 3.2, 0, TAU); ctx.fillStyle = cc; ctx.fill()
      txt(ctx, t, cxp + 14, bandY + 14, cc, 11.5, 'bold')
      txt(ctx, sub, cxp + 14, bandY + 29, C.faint, 9.8)
    })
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

    const nx = x + wl + 28
    const nw = x + w - nx - 8
    const fu = fmtU(c.UHs)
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

  /* ═══════════ Tab2：原理动画（桌面 / 紧凑共用一套按边界定位的几何） ═══════════ */
  function drawTab2(ctx, A, s) {
    const compact = !!A.compact
    const bx = A.stage.x + (compact ? 4 : 8)
    const by = A.stage.y + (compact ? 4 : 8)
    const bw = A.stage.w - (compact ? 8 : 16)
    const bh = A.stage.h - (compact ? 8 : 16)
    softCard(ctx, bx, by, bw, bh, { r: 14 })
    const isE = s.carrier === 'e'
    const bend = s.step === 0 ? 0 : s.step === 1 ? 0.62 : 1
    const col = isE ? C.blue : C.red
    const c = calcHall(s)
    const maxU = meterMax(c.UH)
    const fu = fmtU(Math.abs(s.uShow) * c.sign)
    const bShow = s.step > 0 ? s.B : 0    // 步骤①还没有磁场
    const pad = compact ? 10 : 16

    /* ① 顶部读数条（紧凑版左端让出画布外的「📖 知识」按钮） */
    const rh = compact ? 44 : 62
    const ry = by + (compact ? 6 : 16)
    const gap = compact ? 8 : 12
    const cellW = compact ? 150 : 148
    const rx0 = bx + (compact ? 72 : pad)
    if (compact) {
      drawMiniReadout(ctx, rx0, ry, cellW, rh, { title: '电流 I', value: s.I.toFixed(1), unit: 'A' })
      drawMiniReadout(ctx, rx0 + cellW + gap, ry, cellW, rh, { title: '磁场 B', value: bShow.toFixed(2), unit: 'T', color: C.blueD })
      drawMiniReadout(ctx, rx0 + 2 * (cellW + gap), ry, cellW, rh, { title: '霍尔电压 U_H', value: fu.v, unit: fu.u, color: C.red })
    } else {
      readout(ctx, rx0, ry, cellW, rh, { title: '电流 I', value: s.I.toFixed(1), unit: 'A' })
      readout(ctx, rx0 + cellW + gap, ry, cellW, rh, { title: '磁场 B', value: bShow.toFixed(2), unit: 'T', color: C.blueD })
      readout(ctx, rx0 + 2 * (cellW + gap), ry, cellW, rh, { title: '霍尔电压 U_H', value: fu.v, unit: fu.u, color: C.red })
    }

    /* ② 载流子切换 */
    const pw = compact ? 92 : 120, ph = compact ? 30 : 34
    const px0 = bx + bw - pad - (pw * 2 + 10)
    const pyP = ry + Math.max(0, (rh - ph) / 2)
    ;[
      { k: 'e', label: '电子载流子', color: C.blue },
      { k: 'h', label: '空穴载流子', color: C.red },
    ].forEach((cc, i) => {
      const b = pill(ctx, px0 + i * (pw + 10), pyP, pw, ph, cc.label, {
        on: s.carrier === cc.k, color: cc.color, size: compact ? 10.5 : 11.5,
      })
      A.areas.push({ ...b, onClick: () => { s.carrier = cc.k } })
    })

    /* ③ 装置区矩形（读数条以下、字幕区以上） */
    const subH = compact ? 58 : 100
    const rTop = ry + rh + (compact ? 6 : 12)
    const R = {
      x: bx + pad,
      y: rTop,
      w: bw - pad * 2,
      h: by + bh - subH - rTop - (compact ? 4 : 8),
    }

    /* ④ 导体薄片：高度按装置区钳位（宽 b 只做温和缩放，避免挤出装置区），
          厚度 d 按滑块值明显变化 —— 调 d 时块的厚薄看得见 */
    const kHb2 = 0.86 + 0.14 * Math.min(1, Math.max(0, (s.b - 2) / 6))
    const kDp = 0.40 + 0.92 * Math.min(1, Math.max(0, (s.d - 0.2) / 1.8))
    const Hp = Math.round(Math.min(R.h * 0.56, compact ? 150 : 260) * kHb2)
    const Wp = Math.round(Hp / 0.58)
    const Dp = Math.round(Wp * 0.12 * kDp)
    const pcx = R.x + R.w * 0.32
    const pcy = R.y + R.h * (compact ? 0.40 : 0.48)
    const x0 = pcx - Wp / 2, yT = pcy - Hp / 2, yB = yT + Hp, xR = x0 + Wp

    /* ⑤ 磁极：沿 z 轴（+z 右上 / −z 左下）按薄片尺寸比例偏移，
          两块都比薄片小、只露出对角 —— 前后夹住薄片，且都不飞出装置区 */
    const nw = Math.round(Wp * 0.36)
    const nh = Math.round(Hp * 0.30)
    /* 电压表（桌面实盘表 / 紧凑数字表卡）的位置先算出来：N 极的露出角不能压到它 */
    const mScale = Math.max(0.85, Math.min(1.25, R.h / 300))
    const mvx = R.x + R.w * 0.78
    const meterLeft = compact ? Math.min(xR + 118, R.x + R.w - 118) : mvx - 46 * mScale
    /* N 极在薄片后面：偏移要大于薄片半宽才能从右上角露出（否则整块被遮、看不到磁场来源），
       但右侧到电压表只剩一条窄带，所以横向偏移的上限由表的位置反推 */
    const dxNmax = meterLeft - 12 - (Wp * 0.5 + nw * 0.5)
    const dxN = Math.round(Math.max(Wp * 0.26, Math.min(Wp * 0.60, dxNmax)))
    const dyN = Math.round(-Hp * 0.46)
    /* S 极是「近」极：往观察者方向（左下）挪、并整体压低，让它在薄片下缘以外
       露出来 —— 只在右上角与薄片左下角重叠（重叠处磁极在上，前后关系才成立）。
       旧版贴得太高、压进薄片内部，看上去像薄片插进磁极里 */
    /* 「S 极（近）」标注画在磁极左侧（右对齐），桌面磁极更大、更靠左，
       左侧必须留出标注宽度，否则标注会被画布裁掉一半 */
    const sLabelPad = compact ? 0 : 68
    const dxSmax = pcx - nw * 0.5 - R.x - 8 - sLabelPad
    const dxS = Math.round(Math.min(Wp * 0.50, dxSmax))
    const dySmax = (R.y + R.h) - pcy - nh * 0.5 - 10
    const dyS = Math.round(Math.max(Hp * 0.44, Math.min(Hp * 0.56, dySmax)))
    const drawMagnets = s.step > 0

    /* ⑥ N 极（远，在薄片之后画 → 被薄片遮挡） */
    if (drawMagnets) {
      magnetPlate(ctx, pcx + dxN, pcy + dyN, nw, nh, Math.round(nw * 0.20), {
        pole: 'N', labelSize: compact ? 13 : 20, noLabel: true,
      })
    }

    /* ⑦ 电流回路 + 电源（电源在薄片正下方偏右，避开字幕条与磁极） */
    const yBat = R.y + R.h - 12
    const batX = pcx + Wp * 0.20
    const pathPlus = [[batX - 23, yBat], [x0 - 24, yBat], [x0 - 24, pcy], [x0, pcy]]
    const pathMinus = [[xR, pcy], [xR + 24, pcy], [xR + 24, yBat], [batX + 23, yBat]]
    poly(ctx, pathPlus, C.amber, 2.2)
    poly(ctx, pathMinus, C.amber, 2.2)
    ctx.save(); ctx.translate(batX, yBat); ctx.scale(-1, 1)
    drawRealBattery(ctx, 0, 0)
    ctx.restore()
    txt(ctx, '电源', batX, yBat + (compact ? 16 : 24), C.sub, 10.5, 'bold', 'center')

    /* ⑧ 薄片本体 */
    isoBox(ctx, x0, yT, Wp, Hp, Dp, {
      front: 'rgba(228,240,250,0.97)', top: '#EFF7FD', side: '#C8DCEB', stroke: '#5E8CB0', lw: 1.8,
    })
    /* ⑧ 薄片本体（标签省略：图面与字幕已说明，避免与磁极名、回线抢位置） */

    /* ⑨ 磁场 ⊙ + 载流子 + 电荷 + 竖直电场 */
    drawFieldInside(ctx, {
      x0, yT, yB, xR, Hb: Hp, isE, col, bendF: bend, rows: 3, dotR: compact ? 3.2 : 4,
      magGap: compact ? 44 : 50, magGapY: compact ? 28 : 42, mag: s.step > 0,
    }, s)

    /* ⑩ S 极（近，画在薄片之后 → 遮住薄片左下角，前后关系正确） */
    if (drawMagnets) {
      magnetPlate(ctx, pcx - dxS, pcy + dyS, nw, nh, Math.round(nw * 0.20), {
        pole: 'S', alpha: 1, solid: true, labelSize: compact ? 13 : 20, labelAt: 'left',
      })
      /* N 极被薄片遮住大半个身子，字形会被裁：标注另画。
        桌面放磁极正上方（白底可读）；紧凑上方只有一条窄缝，改放右侧窄带里写单字母 */
      if (compact) {
        txt(ctx, 'N', pcx + dxN + nw * 0.5 + 7, pcy + dyN + 4, C.redD, 11, 'bold')
      } else {
        txt(ctx, 'N 极（远）', pcx + dxN, pcy + dyN - nh * 0.86 - 8, C.redD, 10.5, 'bold', 'center')
      }
      const p1 = [pcx + dxN * 0.72, pcy + dyN * 0.72]
      const p2 = [pcx - dxS * 0.72, pcy + dyS * 0.72]
      poly(ctx, [p1, p2], 'rgba(150,108,190,0.26)', 1.1, false, [2, 4])
      const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0])
      const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2
      arrow(ctx, mx - Math.cos(ang) * 9, my - Math.sin(ang) * 9,
        mx + Math.cos(ang) * 9, my + Math.sin(ang) * 9, 'rgba(140,96,180,0.9)', 1.5, 6)
      txt(ctx, 'B', p1[0] + 10, p1[1] + 4, '#7A54A8', compact ? 11 : 13, 'bold')
    }

    /* ⑪ 电压表：桌面实盘表（右上，表签在表下方）；紧凑用数字表卡 */
    if (compact) {
      const cardW = 116, cardH = 52
      const cardX = Math.min(xR + 118, R.x + R.w - cardW - 2)
      const cardY = pcy - cardH / 2
      const t1x = pcx + Wp * 0.24
      poly(ctx, [[t1x, yT], [t1x, yT - 8], [cardX - 12, yT - 8], [cardX - 12, cardY + 10]], C.redD, 1.8)
      poly(ctx, [[t1x, yB], [t1x, yB + 8], [cardX - 5, yB + 8], [cardX - 5, cardY + cardH - 10]], C.blueD, 1.8)
      rrp(ctx, cardX, cardY, cardW, cardH, 8)
      ctx.fillStyle = '#23313A'; ctx.fill()
      ctx.strokeStyle = '#0F171C'; ctx.lineWidth = 1.2; ctx.stroke()
      txt(ctx, '霍尔电压表', cardX + cardW / 2, cardY + 13, '#8FA6B2', 9.5, 'bold', 'center')
      txt(ctx, `${fu.v} ${fu.u}`, cardX + cardW / 2, cardY + 33, '#7BE3A6', 16, 'bold', 'center')
      txt(ctx, `量程 ${fmtRange(maxU)}　${isE ? '上 +' : '上 −'}`, cardX + cardW / 2, cardY + 45, '#6E8895', 9, '', 'center')
    } else {
      const mvy = R.y + R.h * 0.26
      drawRealMeter(ctx, mvx, mvy, { kind: 'V', value: Math.min(maxU, Math.abs(s.uShow)), max: maxU, scale: mScale })
      /* 表盘本身只有正向量程：换空穴后指针靠对调表笔才正偏，极性写在表签里 */
      txt(ctx, `电压表 ${fmtRange(maxU)}　${isE ? '上 + ／ 下 −' : '上 − ／ 下 +'}`, mvx, mvy + 20 * mScale + 24, C.sub, 10.5, 'bold', 'center')
      const lPostX = mvx - 27 * mScale, rPostX = mvx + 27 * mScale
      const postY = mvy + 20 * mScale
      const t1x = pcx + Wp * 0.1
      poly(ctx, [[t1x, yT], [t1x, yT - 14], [lPostX, yT - 14], [lPostX, postY]], C.redD, 2)
      poly(ctx, [[t1x, yB], [t1x, yB + 16], [rPostX, yB + 16], [rPostX, postY]], C.blueD, 2)
    }

    /* ⑫ 电流光点 */
    const spd = 0.12 + s.I * 0.035
    const walkP = polyWalk(pathPlus)
    const walkM = polyWalk(pathMinus)
    for (let i = 0; i < 3; i++) {
      const p = walkP(((i / 3) + s.t * spd) % 1)
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, TAU); ctx.fillStyle = C.amber; ctx.fill()
      const q2 = walkM(((i / 3) + s.t * spd) % 1)
      ctx.beginPath(); ctx.arc(q2.x, q2.y, 2.8, 0, TAU); ctx.fillStyle = C.amber; ctx.fill()
    }
    /* 电流方向：薄片上沿给一支明确的箭头（旧版只有一个孤立的 I） */
    const iAx = yT - (compact ? 12 : 30)
    arrow(ctx, x0 + 4, iAx, x0 + 54, iAx, C.amber, 2.2, 7)
    txt(ctx, 'I', x0 + 60, iAx + 4, C.amber, compact ? 11 : 12, 'bold')

    /* ⑬ 字幕条 + 步骤控制（全场唯一一套控制：工具栏不再重复放「下一步/暂停」） */
    /* 文案一律写短句：字幕条右侧要放「上一步/下一步/暂停」三枚按钮，
       桌面舞台只有 ~820 px 宽（右栏知识卡占去 436），长句必然压按钮 */
    const STEPS = [
      { zh: '① 只有电流：不偏转，电压表读 0。', en: 'No field: no deflection, no voltage.' },
      { zh: '② 加上磁场：载流子被推向一侧，两侧堆积异号电荷。', en: 'Field on: carriers pushed aside.' },
      { zh: '③ 电场建起来：电场力抵住洛伦兹力，U_H 稳定。', en: 'Equilibrium: the electric force balances qvB.' },
      { zh: '④ 换空穴载流子：偏转方向不变，U_H 反号。', en: 'Reverse carrier: sign of U_H flips.' },
    ]
    /* 右下角「查看结论」浮钮（DOM，90×32）压在字幕条右下：控制区整体让开它 */
    const ctrlR = bx + bw - pad - (compact ? 128 : 118)
    const gapB = compact ? 8 : 10
    const wPrev = compact ? 60 : 68
    const wNext = compact ? 84 : 94
    const wAuto = compact ? 62 : 70
    const dotW = compact ? 54 : 62
    const ctrlX = ctrlR - (wPrev + wNext + wAuto + gapB * 2)
    const dotX = ctrlX - dotW
    const sy = by + bh - subH + (compact ? 2 : 8)
    const subHt = compact ? 54 : 84
    const txtX = bx + pad + 14
    const subW = dotX - txtX - 10
    /* 紧凑版字幕条右边收在控制区之后，右下角的「查看结论」浮钮就不再压在卡片上 */
    const cardW = compact ? ctrlR + 22 - (bx + pad) : bw - pad * 2
    softCard(ctx, bx + pad, sy, cardW, subHt, { r: 12, fill: '#F7FBFD', shadow: false })
    txt(ctx, STEPS[s.step].zh, txtX, sy + (compact ? 19 : 30), C.ink, compact ? 11 : 12.5, 'bold')
    txt(ctx, STEPS[s.step].en, txtX, sy + (compact ? 36 : 56), C.faint, compact ? 9.5 : 10.5)

    /* 自动播放进度线：暂停时冻在原地（配合「⏸ 暂停 / ▶ 播放」给出明确反馈） */
    const pLineY = sy + subHt - 4
    poly(ctx, [[txtX, pLineY], [txtX + subW, pLineY]], '#E3EBF1', 2.5)
    if (s.stepT > 0.04) {
      const pw2 = subW * Math.min(1, s.stepT / 4.6)
      poly(ctx, [[txtX, pLineY], [txtX + pw2, pLineY]], s.auto ? C.blue : '#9FB6C4', 2.5)
    }

    const btnH = compact ? 32 : 34
    const btnY = sy + (subHt - btnH) / 2
    /* 步骤圆点：点一下直接跳到那一步 */
    for (let i = 0; i < 4; i++) {
      const dx = dotX + 8 + i * 12
      ctx.beginPath(); ctx.arc(dx, btnY + btnH / 2, i === s.step ? 4.6 : 3.2, 0, TAU)
      ctx.fillStyle = i === s.step ? C.blue : '#CBD8E0'; ctx.fill()
      A.areas.push({ x: dx - 9, y: btnY, w: 18, h: btnH, onClick: () => { s.step = i; s.stepT = 0 } })
    }
    const bPrev = pill(ctx, ctrlX, btnY, wPrev, btnH, '◀ 上一步', { on: false, size: compact ? 10.5 : 11.5 })
    A.areas.push({ ...bPrev, onClick: () => { s.step = (s.step + 3) % 4; s.stepT = 0 } })
    const bNext = pill(ctx, ctrlX + wPrev + gapB, btnY, wNext, btnH, '下一步 ▶', { on: true, color: C.blue, size: compact ? 11 : 11.5 })
    A.areas.push({ ...bNext, onClick: () => { s.step = (s.step + 1) % 4; s.stepT = 0 } })
    const bAuto = pill(ctx, ctrlX + wPrev + wNext + gapB * 2, btnY, wAuto, btnH,
      s.auto ? '⏸ 暂停' : '▶ 播放', { on: false, color: '#177C93', size: compact ? 10.5 : 11 })
    A.areas.push({ ...bAuto, onClick: () => { s.auto = !s.auto; s.stepT = 0 } })
  }

  /* ═══════════ 渲染 ═══════════ */
  const cNow = calcHall(S.current)
  const fuNow = fmtU(cNow.UHs)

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
              onChange={(e) => { S.current.I = +e.target.value; rerender() }} style={slUse} />
            <span style={val}>{S.current.I.toFixed(1)} A</span>
          </label>
          <label style={lab}>B
            <input type="range" min="0" max="1.2" step="0.05" value={S.current.B}
              onChange={(e) => { S.current.B = +e.target.value; rerender() }} style={slUse} />
            <span style={val}>{S.current.B.toFixed(2)} T</span>
          </label>
          <label style={lab}>d
            <input type="range" min="0.2" max="2" step="0.1" value={S.current.d}
              onChange={(e) => { S.current.d = +e.target.value; rerender() }} style={slUse} />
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
              onChange={(e) => { S.current.I = +e.target.value; rerender() }} style={slUse} />
            <span style={val}>{S.current.I.toFixed(1)} A</span>
          </label>
          <label style={lab}>B
            <input type="range" min="0" max="1.2" step="0.05" value={S.current.B}
              onChange={(e) => { S.current.B = +e.target.value; rerender() }} style={slUse} />
            <span style={val}>{S.current.B.toFixed(2)} T</span>
          </label>
          {/* 步骤控制只在画布字幕条里有一套（此前工具栏也放了一份，手机上上下重复） */}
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
        {/* 窄屏：内容已按画布重排、不需要缩放，「⤢ 全览」与它的提示条一起收起，右下留给「查看结论」 */}
        {narrow && <style>{'.mz-tools{display:none!important}.mz-hint{display:none!important}'}</style>}
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
          onWheel={handleWheel}
        />

        {/* 手机窄屏没有右栏知识卡：画布外挂一个「📖 知识」浮层 */}
        {narrow && (
          <button
            type="button"
            className="mz-btn"
            onClick={() => setKnowOpen((o) => !o)}
            style={{
              position: 'absolute', left: 6, top: 3, zIndex: 8,
              padding: '3px 9px', borderRadius: 999, border: '1px solid rgba(30,120,150,0.28)',
              background: knowOpen ? '#177C93' : 'rgba(255,255,255,0.94)',
              color: knowOpen ? '#fff' : '#177C93',
              fontSize: 11, fontWeight: 800, lineHeight: '16px', cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(20,60,70,0.16)',
            }}
          >
            {knowOpen ? '✕ 收起知识' : '📖 知识'}
          </button>
        )}
        {narrow && knowOpen && (
          <div
            style={{
              position: 'absolute', left: 8, top: 40, right: 8, bottom: 8, zIndex: 7,
              background: '#FFFFFF', borderRadius: 12, padding: '12px 14px 16px',
              boxShadow: '0 10px 30px rgba(18,44,54,0.26)',
              overflowY: 'auto', overscrollBehavior: 'contain',
              WebkitOverflowScrolling: 'touch', touchAction: 'pan-y',
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#12232C', marginBottom: 8 }}>
              {tab === 1 ? '📖 霍尔效应' : '📖 动画与传感器'}
            </div>
            {(tab === 1 ? KNOW1 : KNOW2).map((sec, i) => (
              <div key={i} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: sec.c, marginBottom: 3 }}>{sec.t}</div>
                {sec.items.map((row, j) => (
                  <div key={j} style={{ fontSize: 11.5, lineHeight: 1.75, color: '#3E4C56' }}>
                    {row.map((seg, k) => (
                      <span key={k} style={{ color: seg[1] || undefined, fontWeight: seg[2] ? 700 : undefined }}>
                        {seg[0]}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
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