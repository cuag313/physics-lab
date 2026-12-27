/**
 * AlternatingCurrentScene — 交流电的产生与描述（选修 3-2 / 选择性必修第二册 第 13 章）
 *
 * 按三个教学标杆（抖音·乐乐课堂 三条）重做，全部用 Canvas 矢量绘制，不依赖底图 PNG：
 *
 *  Tab1「⚡ 什么是交流电」（对标《恒定电流》→《交流电和直流电》）
 *    左侧一台交流电源 + 小灯泡的闭合回路，箭头随 i 的正负翻向；
 *    右侧实时 i–t 曲线；顶部切换正弦 / 锯齿 / 方波，底部四联对照
 *    （正弦·锯齿·方波 / 直流·恒定电流）。
 *    口径：只要「方向随时间周期性变化」就是交流电，与大小如何变化无关。
 *
 *  Tab2「🔧 发电机结构」（对标《正弦交流电的产生方式》前半段）
 *    3/4 立体视角：N/S 磁极、线圈 abcd、转轴、滑环 K/L、电刷 E/F、外电路灯泡。
 *    只有与转轴平行的 ab、cd 边切割磁感线，bc、ad 边始终沿磁场方向运动；
 *    转到中性面时 ab、cd 也不切割 → e = 0、电流反向。
 *    可拖动线圈手动转，也可跳到四个特殊位置。
 *
 *  Tab3「📈 中性面与波形」（对标《中性面与中性面垂直的平面》）
 *    左侧沿转轴方向的正视图：线圈压成一条线，θ = ωt；右侧 Φ–t 与 ε–t 双图联动，
 *    红色虚线标中性面、绿色虚线标垂直面；底部是 Φ / ΔΦ/Δt / ε 三行两列对比表。
 *
 * 物理口径（θ = 线圈平面与磁场的夹角，t = 0 取在「与中性面垂直」的位置）：
 *   Φ = B·S·sinθ，e = n·B·S·ω·cosθ，峰值 εm = nBSω；
 *   中性面（θ = 90°）：Φ 最大、ΔΦ/Δt = 0、e = 0，此刻电流方向改变；
 *   与中性面垂直（θ = 0°）：Φ = 0、ΔΦ/Δt 最大 = BSω、e 最大 = nBSω。
 * 与线圈形状、转轴位置无关，只要匀强磁场中匀速转动且转轴垂直于磁场。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { eventToCanvas } from '../utils/pointerPos'
import { useStageLayout } from '../utils/stageLayout'
import { drawWf, stepWf, WF_W } from './wfApplet'
import AlternatingCurrentBench from './AlternatingCurrentBench'

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC',
  ink: '#22313A', sub: '#5F7079', faint: '#93A3AC',
  red: '#D0453E', redD: '#A32B26', redL: '#F6D9D6',
  blue: '#2C6FAF', blueD: '#1B4E80', blueL: '#D6E6F4',
  green: '#1E7A45', amber: '#D97706',
}
const TAU = Math.PI * 2
const DEG = 180 / Math.PI

function setFont(ctx, size, weight = '') {
  ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}`
}
function txt(ctx, s, x, y, color = C.ink, size = 12, weight = '', align = 'left', base = 'middle') {
  setFont(ctx, size, weight)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
}
/* 带白色描边光晕的文字：图形密集处（线圈、磁感线、曲线）压上去也看得清 */
function txtH(ctx, s, x, y, color, size, weight = '', align = 'left') {
  setFont(ctx, size, weight)
  ctx.textAlign = align; ctx.textBaseline = 'middle'
  ctx.lineWidth = Math.max(2.4, size * 0.34)
  ctx.strokeStyle = 'rgba(255,255,255,0.94)'
  ctx.lineJoin = 'round'; ctx.miterLimit = 2
  ctx.strokeText(s, x, y)
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}
function arrow(ctx, x1, y1, x2, y2, color, lw = 2, head = 7) {
  const a = Math.atan2(y2 - y1, x2 - x1)
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42))
  ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42))
  ctx.closePath(); ctx.fillStyle = color; ctx.fill()
}
function poly(ctx, pts, color, lw = 2, close = false, dash = null) {
  ctx.save()
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  if (close) ctx.closePath()
  ctx.stroke()
  ctx.restore()
}
/* 沿折线按归一化弧长取点 + 方向 */
function polyWalk(pts) {
  const seg = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    seg.push(d); total += d
  }
  return (t01) => {
    let s = ((t01 % 1) + 1) % 1 * total
    for (let i = 0; i < seg.length; i++) {
      if (s <= seg[i] || i === seg.length - 1) {
        const k = seg[i] > 0 ? s / seg[i] : 0
        const p0 = pts[i], p1 = pts[i + 1]
        return {
          x: p0[0] + (p1[0] - p0[0]) * k,
          y: p0[1] + (p1[1] - p0[1]) * k,
          a: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]),
        }
      }
      s -= seg[i]
    }
    return { x: pts[0][0], y: pts[0][1], a: 0 }
  }
}

/* ───────────── 矢量发电机（3/4 轴测）辅助 ─────────────
   对标抖音《正弦交流电的产生方式》演示：N/S 磁极 + 线圈 abcd + 转轴 + 两个完整滑环 + 电刷 + 外电路灯泡。
   X 沿磁场（向右），Y 竖直向上，Z 沿转轴（负向指向观察者左下）。 */
const CAM_R = [0.938, 0, 0.347]
const CAM_U = [-0.1056, 0.9752, 0.1941]
function _projector(cx, cy, k) {
  return (x, y, z) => ({
    x: cx + k * (x * CAM_R[0] + z * CAM_R[2]),
    y: cy - k * (x * CAM_U[0] + y * CAM_U[1] + z * CAM_U[2]),
  })
}
function _fillPoly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.closePath()
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke() }
}
function _label(ctx, text, x, y, opt = {}) {
  ctx.font = opt.font || `11px ${FONT}`
  ctx.fillStyle = opt.color || C.sub
  ctx.textAlign = opt.align || 'left'
  ctx.textBaseline = opt.base || 'middle'
  ctx.fillText(text, x, y)
}
function _chip(ctx, text, x, y, color, font) {
  ctx.save()
  ctx.font = font || `10px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const tw = ctx.measureText(text).width + 14
  ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 9, tw, 18, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill()
  ctx.strokeStyle = 'rgba(206,219,225,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = color || C.faint
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}
function _smoothPath(ctx, pts) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length - 1; i += 1) {
    const mx = (pts[i].x + pts[i + 1].x) / 2
    const my = (pts[i].y + pts[i + 1].y) / 2
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
  }
  const n = pts.length - 1
  ctx.lineTo(pts[n].x, pts[n].y)
}
function _samplePath(pts, u) {
  let total = 0
  const seg = []
  for (let i = 1; i < pts.length; i += 1) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    seg.push(d); total += d
  }
  let target = ((((u % 1) + 1) % 1) * total)
  for (let i = 0; i < seg.length; i += 1) {
    if (target <= seg[i] || i === seg.length - 1) {
      const t = seg[i] < 1e-6 ? 0 : target / seg[i]
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
      }
    }
    target -= seg[i]
  }
  return pts[0]
}
const _POLE_IN = 0.56, _POLE_OUT = 1.40, _POLE_H = 0.50, _POLE_D = 0.36, _POLE_C = 0.38
const _COIL_L = 0.60, _COIL_W = 0.42

/* ───────────── 物理参数（用真实数量级，动画放慢） ───────────── */
const PHY = { N: 100, B: 0.5, S: 0.02, f: 50 }
const OMEGA = TAU * PHY.f                       // 314.16 rad/s
const PHI_M = PHY.B * PHY.S                     // 0.01 Wb
const EM = PHY.N * PHY.B * PHY.S * OMEGA        // 314 V
const E_RMS = EM / Math.SQRT2                   // 222 V

/* 三种波形：i / Im 关于相位 θ 的函数 */
const WAVES = [
  { k: 'sine', name: '正弦交流电', short: '正弦', note: '大小、方向按正弦规律变化（家用 220 V 就是它）', fn: (t) => Math.sin(t) },
  { k: 'saw', name: '锯齿波', short: '锯齿', note: '大小、方向都周期性变化，图像像锯齿', fn: (t) => { const u = (t / TAU) % 1; return 2 * u - 1 } },
  { k: 'square', name: '方波', short: '方波', note: '大小不变，只有方向做周期性改变', fn: (t) => (Math.sin(t) >= 0 ? 1 : -1) },
]
const waveOf = (k) => WAVES.find((w) => w.k === k) || WAVES[0]

/* ───────────── Tab1 三个子项（旧版三个栏原样收进来）───────────── */
const SUBS = [
  { k: 0, full: '⚡ 什么是交流电', short: '⚡ 交流电', hint: '三种波形对照：只看方向变不变' },
  { k: 1, full: '🔧 发电机结构', short: '🔧 结构', hint: '拖线圈 / 点特殊位置，看哪两条边在切割' },
  { k: 2, full: '📈 中性面与波形', short: '📈 中性面', hint: 'θ = ωt 联动 Φ–t 与 ε–t' },
]

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'

/* Tab1 右栏六栏文案（按子项切换；目的 ≤40 字、原理 ≤150 字、每条 ≤60 字） */
const LESSON_SUB = [
  {
    title: '⚡ 什么是交流电',
    purpose: '分清交流电与直流电：判断只看方向是否周期性变化。',
    principle: '**方向随时间周期性变化**的电流叫交变电流，简称交流电。\n正弦、锯齿、方波都是交流；**大小、方向都不变**的才叫恒定电流。',
    apparatus: '交流电源、小灯泡、示波器（看 i–t 图像）、四联波形对照。',
    steps: [
      '选一种电源：**正弦 / 锯齿 / 方波**，看灯泡亮暗与箭头方向。',
      '在 i–t 图上找零点：**过零就是换向**，数一周期换几次。',
      '对照底部四条曲线：谁在换向。方波**大小不变**、只有方向变。',
      '三种交流与恒定电流并排比：**方向不翻的就不是交流**。',
    ],
    notes: [
      '⚠ 方波电压大小不变，仍然是交流，别拿幅值判断。',
      '⚠ 换向的时刻在曲线过零处，一周期换向两次。',
      '⚠ 恒定电流方向、大小都不变；脉动直流只变大小。',
      '⚠ 家用 220 V 是有效值，峰值约 311 V，别混。',
    ],
    conclusion: '判断交流只看**方向是否周期性变化**——与大小无关。',
    canvas: '选电源 → 看箭头翻向 → 在 i–t 图上找过零点：曲线过零就是换向，一周期两次',
  },
  {
    title: '🔧 发电机结构',
    purpose: '认清磁极、线圈 abcd、滑环与电刷怎么把电流引出来。',
    principle: '线圈绕**垂直于磁场**的轴匀速转动，只有与转轴平行的 **ab、cd 边**切割磁感线。\n两端各接**一个完整滑环**，电刷固定压在环上，不换向 ⇒ 输出交流电。',
    apparatus: 'N/S 磁极、矩形线圈 abcd、转轴、两个滑环 K/L、两个电刷 E/F、外电路小灯泡。',
    steps: [
      '认器材：磁极、线圈、转轴、滑环。**bc、ad 边**始终沿磁场方向运动。',
      '点四个特殊位置 0° / 90° / 180° / 270°，看 ab、cd 边何时反向。',
      '按住线圈拖动，自己转一圈：**每过中性面一次就换向一次**。',
      '对比直流机：尾部换成**换向器**，两个半环把交流整成脉动直流。',
    ],
    notes: [
      '⚠ 只有 ab、cd 边切割磁感线，别把 bc、ad 算进去。',
      '⚠ 滑环随线圈转、电刷不动，交流机不换向。',
      '⚠ 一转经过中性面两次，所以一周期换向两次。',
      '⚠ 换向器只改方向、不增能量，输出仍是脉动。',
    ],
    conclusion: '交流发电机 = 磁极 + 线圈 + **两个完整滑环** + 电刷，滑环不换向 ⇒ 输出交流。',
    canvas: '只有 ab、cd 边切割磁感线；经过中性面 → 切割方向反向 → 电流换向；一转换向两次',
  },
  {
    title: '📈 中性面与波形',
    purpose: '把 θ = ωt 与 Φ–t、ε–t 对上号，记住两个面的四个极值。',
    principle: '**Φ = BS·sinθ，e = nBSω·cosθ，εm = nBSω**。\n中性面：Φ 最大、ΔΦ/Δt = 0、**e = 0**；与中性面垂直：Φ = 0、**e 最大**。',
    apparatus: '沿转轴的正视图（线圈压成一条线）+ Φ–t / ε–t 双图 + 三行对比表。',
    steps: [
      '认正视图：线圈压成一条线，只剩 a、d。**θ = ωt** 是平面与磁场的夹角。',
      '拖 θ 从 0° 转到 360°，看两条曲线上的游标怎么走。',
      '停在中性面：**Φ 最大、e = 0**，此刻电流方向正在改变。',
      '停在垂直面：**Φ = 0、e 最大**——Φ 变化最快的地方 e 才最大。',
    ],
    notes: [
      '⚠ Φ 大 ≠ e 大，e 看 Φ 变得快不快。',
      '⚠ 中性面处 ΔΦ/Δt = 0，所以 e = 0 而不是最大。',
      '⚠ 一周期过中性面两次，电流方向改两次。',
      '⚠ 有效值 ε = εm/√2 ≈ 0.707εm，电表示数按它。',
    ],
    conclusion: '**Φ 与 e 相位差 90°**：Φ 最大处 e = 0，Φ = 0 处 e = εm 最大。',
    canvas: '正视图里 θ = ωt；拖 θ 看 Φ–t 走正弦、ε–t 走余弦；中性面 e = 0，垂直面 e 最大',
  },
]

/* ══════════════════════════════════════════════════════════ */

export default function AlternatingCurrentScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [tab, setTabState] = useState(() => {
    if (typeof window === 'undefined') return 1
    const q = new URLSearchParams(window.location.search)
    /* ?ac=1|2|3 选 Tab1 的第几个子项，?ac=4 直接进 Tab2 */
    return +(q.get('ac') || 1) >= 4 ? 2 : 1
  })
  const [running, setRunningState] = useState(() => {
    if (typeof window === 'undefined') return true
    const Q = new URLSearchParams(window.location.search)
    return !(Q.has('pause') || Q.has('th'))
  })
  const [speed, setSpeedState] = useState(1)
  const [sub, setSubState] = useState(() => {
    if (typeof window === 'undefined') return 0
    const t = +(new URLSearchParams(window.location.search).get('ac') || 1)
    return t >= 1 && t <= 3 ? t - 1 : 0
  })
  const { compact, portrait } = useStageLayout()
  const panelRef = useRef(null)
  const wfCtl = useRef({})

  const S = useRef({
    tab: 1,
    sub: 0,             // Tab1 子项：0 什么是交流电 / 1 发电机结构 / 2 中性面与波形
    theta: Math.PI / 2, // 线圈转角（rad），θ = 线圈平面与磁场的夹角；默认停在中性面
    t: 0,              // 动画时钟（电流光点流动相位）
    running: true,
    speed: 1,
    wave: 'sine',
    wf: { t: 0, n: 10, dc: false, dir: 1, arrows: { v: true, b: true, i: true } },
    frozenNote: null,
    drag: null,
    cardScroll: 0,
    cardDrag: null,
  })

  /* 调试 / 截图用参数：?ac=1|2|3 选 Tab1 子项，?ac=4 进 Tab2；&th=90&pause=1 */
  const boot = useRef(null)
  if (!boot.current && typeof window !== 'undefined') {
    const Q = new URLSearchParams(window.location.search)
    const t = +(Q.get('ac') || 1)
    boot.current = {
      tab: t >= 4 ? 2 : 1,
      sub: t >= 1 && t <= 3 ? t - 1 : 0,
      theta: Q.has('th') ? (+Q.get('th') || 0) / DEG : Math.PI / 2,
      pause: Q.has('pause') || Q.has('th'),
    }
    S.current.tab = boot.current.tab
    S.current.sub = boot.current.sub
    S.current.theta = boot.current.theta
    S.current.running = !boot.current.pause
  }

  const rerender = () => forceUpdate((n) => n + 1)

  /* ── 通用步进：θ 均匀增长 ── */
  const lastT = useRef(0)
  function advance() {
    const s = S.current
    const now = performance.now()
    const dt = lastT.current ? Math.min(0.06, (now - lastT.current) / 1000) : 0
    lastT.current = now
    if (s.tab === 1 && s.sub === 1) stepWf(s.wf, dt, s.running)
    if (s.running) { s.theta += 1.10 * s.speed * dt; s.t += dt }
    if (s.theta > TAU * 1000) s.theta -= TAU * 1000
  }

  /* ── 布局：子项条与右栏都在 DOM 里，canvas 就是整块演示区 ── */
  function layout(W, H) {
    const PAD = 10
    const compact = W < 1020 || H < 560
    const stage = { x: PAD, y: 10, w: W - PAD * 2, h: H - 20 }
    return { W, H, stage, panel: null, compact }
  }

  /* ══════════════ Tab 1：什么是交流电 ══════════════ */

  function drawTab1(ctx, A, s) {
    const bx = A.stage.x + 14, by = A.stage.y + 12
    const bw = A.stage.w - 28, bh = A.stage.h - 24

    /* 波形切换 chips */
    let cx0 = bx
    WAVES.forEach((w) => {
      setFont(ctx, 12, 'bold')
      const cw = ctx.measureText(w.name).width + 26
      const on = s.wave === w.k
      ctx.beginPath(); ctx.roundRect(cx0, by, cw, 28, 8)
      ctx.fillStyle = on ? C.blue : '#fff'; ctx.fill()
      ctx.strokeStyle = on ? C.blue : '#D0D7DE'; ctx.lineWidth = 1.2; ctx.stroke()
      txt(ctx, w.name, cx0 + cw / 2, by + 15, on ? '#fff' : '#374151', 12, 'bold', 'center')
      A.areas.push({ x: cx0, y: by, w: cw, h: 28, onClick: () => { s.wave = w.k } })
      cx0 += cw + 8
    })
    /* 画布偏窄（手机横屏）时：竖排（回路在上、波形在下）并省掉底部四联，避免卡片互相压字 */
    const narrow = bh < 400
    if (!narrow) txt(ctx, '选一种电源，看灯泡与电流方向怎么变', bx + bw, by + 15, C.faint, 11.5, '', 'right')

    const topY = by + 40
    const stripH = narrow ? 0 : 104
    const workH = bh - 40 - stripH - (narrow ? 0 : 12)
    const leftW = Math.max(230, (bw - 22) * 0.46)
    const circuit = narrow
      ? { x: bx, y: topY, w: bw, h: Math.round(workH * 0.54) }
      : { x: bx, y: topY, w: leftW, h: workH }
    const waveBox = narrow
      ? { x: bx, y: circuit.y + circuit.h + 8, w: bw, h: workH - circuit.h - 8 }
      : { x: bx + leftW + 22, y: topY, w: bw - leftW - 22, h: workH }
    const strip = { x: bx, y: topY + workH + 12, w: bw, h: stripH }

    const wv = waveOf(s.wave)
    const iNow = wv.fn(s.theta)                 // 归一化瞬时值 −1 ~ 1
    drawCircuit(ctx, circuit, iNow, s, wv)
    drawWave(ctx, waveBox, {
      fn: wv.fn, theta: s.theta, color: C.blue, yLabel: 'i', xLabel: 't',
      title: `${wv.name}的 i–t 图像`, sub: wv.note, iNow,
    })
    if (!narrow) drawWaveStrip(ctx, strip, s, A.areas)
  }

  /* 闭合回路：交流电源 ~ + 小灯泡 + 方向箭头 */
  function drawCircuit(ctx, box, iNow, s, _wv) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const padT = box.h < 180 ? 30 : 56, padB = box.h < 180 ? 26 : 74
    const availH = box.h - padT - padB
    const lh = Math.max(48, Math.min(availH, 330))
    const lw = Math.min(box.w - 104, lh * 1.42)
    const Lx = box.x + (box.w - lw) / 2
    const Rx = Lx + lw
    const Ty = box.y + padT + (availH - lh) / 2
    const By = Ty + lh
    const gCy = (Ty + By) / 2
    const rG = Math.max(4, Math.min(26, lh * 0.15))
    const bulbX = (Lx + Rx) / 2
    const rB = 15
    const bright = Math.min(1, Math.abs(iNow))

    /* 回路：电源缺口（左中）+ 灯泡缺口（上中） */
    poly(ctx, [[Lx, gCy - rG], [Lx, Ty], [bulbX - rB, Ty]], '#2E3B44', 2.6)
    poly(ctx, [[bulbX + rB, Ty], [Rx, Ty], [Rx, By], [Lx, By], [Lx, gCy + rG]], '#2E3B44', 2.6)

    /* 电源 */
    ctx.beginPath(); ctx.arc(Lx, gCy, rG, 0, TAU)
    ctx.fillStyle = '#fff'; ctx.fill()
    ctx.strokeStyle = '#2E3B44'; ctx.lineWidth = 2.6; ctx.stroke()
    ctx.beginPath()
    for (let k = 0; k <= 24; k++) {
      const u = k / 24
      const x = Lx - rG * 0.54 + u * rG * 1.08
      const y = gCy - Math.sin(u * TAU) * rG * 0.30
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = iNow >= 0 ? C.red : C.blue; ctx.lineWidth = 2.2; ctx.stroke()
    if (box.h >= 180) txt(ctx, '交流电源', Lx, gCy + rG + 16, C.sub, 11.5, 'bold', 'center')

    /* 灯泡 */
    ctx.save()
    if (bright > 0.02) {
      const g = ctx.createRadialGradient(bulbX, Ty, 2, bulbX, Ty, 42)
      g.addColorStop(0, `rgba(255,214,102,${0.60 * bright})`)
      g.addColorStop(1, 'rgba(255,214,102,0)')
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(bulbX, Ty, 42, 0, TAU); ctx.fill()
    }
    ctx.beginPath(); ctx.arc(bulbX, Ty, rB, 0, TAU)
    ctx.fillStyle = `rgba(255,236,${Math.round(190 - 90 * bright)},${0.32 + 0.6 * bright})`
    ctx.fill()
    ctx.strokeStyle = '#7A8791'; ctx.lineWidth = 2; ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(bulbX - 6, Ty + 4)
    ctx.lineTo(bulbX - 2.5, Ty - 5); ctx.lineTo(bulbX + 1.5, Ty + 3); ctx.lineTo(bulbX + 5, Ty - 5)
    ctx.strokeStyle = '#8A5A2B'; ctx.lineWidth = 1.6; ctx.stroke()
    ctx.restore()
    txt(ctx, '小灯泡', bulbX + rB + 8, Ty - 12, C.sub, 11.5, 'bold')

    /* 电流箭头 */
    if (Math.abs(iNow) > 0.05) {
      const walk = polyWalk([[Lx, Ty], [Rx, Ty], [Rx, By], [Lx, By], [Lx, gCy + rG]])
      const base = (s.theta / 2.6) % 1
      for (let n = 0; n < 6; n++) {
        let t = base + n / 6
        if (iNow < 0) t = -t
        const p = walk(t)
        if (Math.hypot(p.x - bulbX, p.y - Ty) < 30) continue
        const dir = iNow < 0 ? p.a + Math.PI : p.a
        const hx = Math.cos(dir), hy = Math.sin(dir)
        arrow(ctx, p.x - hx * 7, p.y - hy * 7, p.x + hx * 7, p.y + hy * 7, iNow >= 0 ? C.red : C.blue, 2.2, 7)
      }
    }

    /* 底部方向读数 */
    const dirY = box.y + box.h - 26
    const near0 = Math.abs(iNow) < 0.06
    const short = box.h < 180          // 画布窄时用短文案，避让居中回路
    txt(ctx, '电流方向', box.x + 20, dirY, C.sub, 12, 'bold')
    txt(ctx,
      near0 ? 'i = 0，无电流'
        : (iNow > 0 ? (short ? '→ 正方向' : '→ 正方向（沿回路顺时针）') : (short ? '← 负方向' : '← 负方向（沿回路逆时针）')),
      box.x + (short ? 82 : 86), dirY, near0 ? C.faint : (iNow > 0 ? C.red : C.blue), short ? 12 : 13, 'bold')
    txt(ctx, `i = ${iNow.toFixed(2)} Im`, box.x + box.w - 20, dirY, C.sub, 12, 'bold', 'right')
  }

  /* i–t 曲线 */
  function drawWave(ctx, box, o) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const tight = box.h < 150
    txt(ctx, o.title, box.x + 16, box.y + (tight ? 17 : 20), C.ink, tight ? 12 : 12.5, 'bold')
    if (!tight) txt(ctx, o.sub, box.x + 16, box.y + 39, C.faint, 11)

    const gx = box.x + 44, gy = box.y + (tight ? 28 : 54)
    const gw = box.w - 66, gh = box.h - (tight ? 40 : 92)
    const yMid = gy + gh / 2, amp = gh * 0.40
    const SPAN = TAU * 2

    /* 坐标轴：矮画布里竖轴不能顶到标题行、周期刻度不能掉出卡片 */
    arrow(ctx, gx, yMid, gx + gw + 8, yMid, '#9AA9B2', 1.4, 7)
    arrow(ctx, gx, yMid + amp + (tight ? 5 : 10), gx, yMid - amp - (tight ? 5 : 14), '#9AA9B2', 1.4, 7)
    txt(ctx, o.xLabel, gx + gw + 12, yMid + 12, C.sub, 11.5, 'bold')
    txt(ctx, o.yLabel, gx - 14, tight ? gy + 3 : yMid - amp - 12, C.sub, 11.5, 'bold')
    txt(ctx, '0', gx - 10, yMid + 11, C.faint, 10.5)

    /* 周期刻度 */
    for (let k = 1; k <= 2; k++) {
      const x = gx + (gw * k) / 2
      ctx.save(); ctx.setLineDash([3, 4])
      ctx.strokeStyle = '#DCE5EA'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x, yMid - amp - 8); ctx.lineTo(x, yMid + amp + 8); ctx.stroke()
      ctx.restore()
      /* 「2T」在矮画布里往左让开轴末端的 t */
      const tx = k === 2 && tight ? x - 10 : x
      txt(ctx, k === 1 ? 'T' : '2T', tx, yMid + amp + (tight ? 9 : 18), C.faint, 10.5, '',
        k === 2 && tight ? 'right' : 'center')
    }

    /* 曲线 */
    const ph = ((o.theta % SPAN) + SPAN) % SPAN
    const X = (u) => gx + (u / SPAN) * gw
    ctx.save()
    ctx.strokeStyle = o.color; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let k = 0; k <= 220; k++) {
      const u = (k / 220) * SPAN
      const y = yMid - o.fn(u) * amp
      if (k === 0) ctx.moveTo(X(u), y); else ctx.lineTo(X(u), y)
    }
    ctx.stroke()
    /* 已走过部分加粗 */
    ctx.strokeStyle = o.color; ctx.lineWidth = 4
    ctx.globalAlpha = 0.20
    ctx.beginPath()
    for (let k = 0; k <= 220; k++) {
      const u = (k / 220) * ph
      const y = yMid - o.fn(u) * amp
      if (k === 0) ctx.moveTo(X(u), y); else ctx.lineTo(X(u), y)
    }
    ctx.stroke()
    ctx.restore()

    /* 游标 */
    const cxp = X(ph), cyp = yMid - o.fn(ph) * amp
    ctx.save()
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(44,111,175,0.42)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(cxp, yMid - amp - 12); ctx.lineTo(cxp, yMid + amp + 10); ctx.stroke()
    ctx.restore()
    ctx.beginPath(); ctx.arc(cxp, cyp, 5, 0, TAU)
    ctx.fillStyle = o.color; ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()

    if (!tight) txt(ctx, 't 轴上方 = 正方向，下方 = 负方向', box.x + 16, box.y + box.h - 14, C.faint, 11)
  }

  /* 底部四联对照 */
  function drawWaveStrip(ctx, box, s, areas) {
    const gap = 10
    const n = 4
    const w = (box.w - gap * (n - 1)) / n
    const items = [
      ...WAVES.map((x) => ({ k: x.k, name: x.short, note: x.k === 'square' ? '大小不变·方向变' : '大小、方向都变', type: 'ac', fn: x.fn })),
      { k: 'dc', name: '恒定电流', note: '大小、方向都不变', type: 'dc', fn: () => 0.55 },
    ]
    items.forEach((it, i) => {
      const x = box.x + i * (w + gap)
      const on = it.k !== 'dc' && it.k === s.wave
      ctx.beginPath(); ctx.roundRect(x, box.y, w, box.h, 10)
      ctx.fillStyle = on ? '#F2F7FD' : C.card; ctx.fill()
      ctx.strokeStyle = on ? C.blue : C.line; ctx.lineWidth = on ? 1.6 : 1; ctx.stroke()

      const gx = x + 12, gw = w - 24, gy = box.y + 30, gh = 34
      const yMid = gy + gh / 2
      /* 中线 */
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#DCE5EA'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(gx, yMid); ctx.lineTo(gx + gw, yMid); ctx.stroke(); ctx.restore()
      ctx.save()
      ctx.strokeStyle = it.type === 'dc' ? C.green : (on ? C.blue : '#7C8B95')
      ctx.lineWidth = on ? 2.2 : 1.7
      ctx.beginPath()
      for (let k = 0; k <= 80; k++) {
        const u = (k / 80) * TAU * 1.6
        const y = yMid - it.fn(u) * gh * 0.42
        if (k === 0) ctx.moveTo(gx + (k / 80) * gw, y); else ctx.lineTo(gx + (k / 80) * gw, y)
      }
      ctx.stroke(); ctx.restore()

      txt(ctx, it.name, x + 12, box.y + box.h - 34, on ? C.blue : C.ink, 12, 'bold')
      txt(ctx, it.note, x + 12, box.y + box.h - 16, C.faint, 10.5)
      if (it.k !== 'dc') areas.push({ x, y: box.y, w, h: box.h, onClick: () => { s.wave = it.k } })
    })
  }

  /* ══════════════ Tab 2：发电机结构 ══════════════ */

  /* 右侧绿色面板 = 原版 HTML 表单（单选/按钮/滑杆/复选框），按 applet 缩放整体变换 */
  function positionWfPanel(g, st) {
    const el = panelRef.current
    if (!el) return
    el.style.transform = `translate(${g.x + WF_W * g.s}px, ${g.y}px) scale(${g.s})`
    const c = wfCtl.current
    if (!c.rb1) return
    c.rb1.checked = !st.dc
    c.rb2.checked = st.dc
    c.bu2.textContent = st.paused ? '继续' : '暂停'
    if (document.activeElement !== c.sl) c.sl.value = String(st.n)
    c.op.textContent = `转速 ${(st.n * 0.6).toFixed(1)} 转/分`
    c.cb1.checked = st.arrows.v
    c.cb2.checked = st.arrows.b
    c.cb3.checked = st.arrows.i
  }

  function drawTab2(ctx, A, s) {
    s.wf.paused = !s.running
    /* 原版配色按整块演示区铺满，applet 等比居中，四周不再留白 */
    const g = drawWf(ctx, A.stage, s.wf, { fill: true })
    positionWfPanel(g, s.wf)
  }

/* ══════════════ Tab 3：中性面与波形 ══════════════ */

  function drawTab3(ctx, A, s) {
    const bx = A.stage.x + 14, by = A.stage.y + 12
    const bw = A.stage.w - 28, bh = A.stage.h - 24

    /* 手机横屏（画布矮）时整块演示区只有 190~330 px 高：
       固定 118 px 的表格会把上面两块压到 80 px，标题与公式全落到图形上。
       这里按可用高度分带：表格按比例压扁、上两块按剩余高度反算。 */
    const small = bh < 420
    const gap = small ? 8 : 12
    const tableH = small ? Math.max(62, Math.min(104, Math.round(bh * 0.28))) : 118
    const topH = Math.max(64, bh - tableH - gap)
    const leftW = small ? Math.max(176, bw * 0.44) : Math.max(250, bw * 0.40)
    const front = { x: bx, y: by, w: leftW, h: topH }
    const graphs = { x: bx + leftW + gap, y: by, w: Math.max(120, bw - leftW - gap), h: topH }
    const table = { x: bx, y: by + topH + gap, w: bw, h: tableH }

    const th = ((s.theta % TAU) + TAU) % TAU
    drawFrontView(ctx, front, th, small)
    drawGraphs(ctx, graphs, s, th, small)

    /* 对比表 */
    ctx.beginPath(); ctx.roundRect(table.x, table.y, table.w, table.h, small ? 10 : 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const nearM = Math.abs(Math.cos(th)) < 0.18          // 接近中性面（θ≈90°/270°，cosθ = 0）
    const nearP = Math.abs(Math.sin(th)) < 0.18          // 接近垂直面（θ≈0°/180°，sinθ = 0）
    const x0 = table.x + (small ? 10 : 14)
    /* 列宽按「表内可用宽」分配，避免右侧高亮块溢出卡片 */
    const colAvail = table.w - (x0 - table.x) - (small ? 8 : 12)
    const colW = [colAvail * 0.20, colAvail * 0.40, colAvail * 0.40]
    const hdrFs = small ? 10.5 : 12
    const cellFs = small ? 10.5 : 12.5
    const hdrY = table.y + (small ? 12 : 22)
    const pillH = small ? 19 : 28
    const bodyTop = table.y + (small ? 24 : 38)
    const rowH = (table.h - (small ? 24 : 38)) / 3

    const hdr = ['', '中性面（与 B 垂直）', '与中性面垂直的平面']
    let xAt = x0
    hdr.forEach((h, i) => {
      if (h) {
        const hi = i === 1 ? !nearP : !nearM
        if (hi) {
          ctx.beginPath()
          ctx.roundRect(xAt + 6, hdrY - pillH / 2, colW[i] - 12, pillH, small ? 6 : 7)
          ctx.fillStyle = i === 1 ? 'rgba(208,69,62,0.10)' : 'rgba(44,111,175,0.10)'
          ctx.fill()
        }
        txt(ctx, h, xAt + colW[i] / 2, hdrY,
          hi ? (i === 1 ? C.red : C.blue) : C.sub, hdrFs, 'bold', 'center')
      }
      xAt += colW[i]
    })

    const rows = [
      ['Φ', '最大 Φm', '0'],
      ['ΔΦ/Δt', '0', '最大 BSω'],
      ['e', '0', '最大 nBSω'],
    ]
    rows.forEach((r, ri) => {
      const y = bodyTop + rowH * (ri + 0.5)
      ctx.save(); ctx.strokeStyle = '#EFF3F6'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x0, y - rowH / 2); ctx.lineTo(x0 + table.w - (small ? 20 : 28), y - rowH / 2); ctx.stroke(); ctx.restore()
      txt(ctx, r[0], x0 + (small ? 8 : 12), y, C.ink, cellFs, 'bold')
      txt(ctx, r[1], x0 + colW[0] + colW[1] / 2, y, nearP ? C.faint : C.red, cellFs, 'bold', 'center')
      txt(ctx, r[2], x0 + colW[0] + colW[1] + colW[2] / 2, y, nearM ? C.faint : C.blue, cellFs, 'bold', 'center')
    })
  }

  /* 正视图：沿转轴看过去，线圈压成一条线 */
  function drawFrontView(ctx, box, th, small = false) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, small ? 10 : 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const pad = small ? 10 : 16
    txt(ctx, '沿转轴方向看（正视图）', box.x + pad, box.y + (small ? 13 : 20), C.ink, small ? 11 : 12.5, 'bold')

    /* 三条带：标题 → 绘图区 → 底部公式；高度紧张时副标题省掉、两行公式并成一行 */
    const showSub = !small || box.h >= 118
    if (showSub) {
      txt(ctx, '线圈被压成一条线，只剩 a、d 两个端点',
        box.x + pad, box.y + (small ? 27 : 38), C.faint, small ? 9.5 : 11)
    }
    const oneLine = small && !showSub
    const f1Y = box.y + box.h - (oneLine ? 9 : small ? 21 : 34)
    const f2Y = box.y + box.h - (small ? 7 : 15)
    const dzTop = box.y + (small ? (showSub ? 34 : 21) : (showSub ? 46 : 32))
    const dzBot = box.y + box.h - (oneLine ? 18 : small ? 30 : 44)
    const ox = box.x + box.w * 0.50
    const oy = (dzTop + dzBot) / 2
    const dzH = Math.max(30, dzBot - dzTop)
    /* 图形总高 2·1.16R ≤ 0.93·dzH，上下各留一点给标注 */
    const R = Math.max(14, Math.min(box.w * (small ? 0.33 : 0.36), dzH * 0.40))

    /* 磁感线：图形小时只画 3 条，给上下标注腾地方 */
    ctx.save()
    ctx.strokeStyle = 'rgba(120,175,205,0.8)'; ctx.lineWidth = 1.5
    const rows = R >= 42 ? [-2, -1, 0, 1, 2] : [-1, 0, 1]
    const rowGap = rows.length > 3 ? 0.42 : 0.46
    for (const i of rows) {
      const yy = oy + i * R * rowGap
      const x1 = ox - R * 1.24, x2 = ox + R * 1.24
      ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x2, yy); ctx.lineTo(x2 - 7, yy - 3.4); ctx.moveTo(x2, yy); ctx.lineTo(x2 - 7, yy + 3.4)
      ctx.stroke()
    }
    ctx.restore()

    /* 中性面：与 B 垂直的平面，在本视图里是一条过 O 的竖线 */
    ctx.save(); ctx.setLineDash([5, 5])
    ctx.strokeStyle = 'rgba(208,69,62,0.65)'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(ox, oy - R * 1.16); ctx.lineTo(ox, oy + R * 1.16); ctx.stroke()
    ctx.restore()
    /* 标签贴在虚线顶端右侧（白晕保证压在磁感线上也看得清） */
    txtH(ctx, '中性面', ox + 7, dzTop + (small ? 7 : 9), 'rgba(178,38,30,0.95)', small ? 10 : 11.5, 'bold')

    /* 线圈线：与磁场成 θ 角 */
    const ex = Math.cos(th) * R * 0.98
    const ey = -Math.sin(th) * R * 0.98
    ctx.beginPath(); ctx.moveTo(ox - ex, oy - ey); ctx.lineTo(ox + ex, oy + ey)
    ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(ox - ex, oy - ey); ctx.lineTo(ox + ex, oy + ey)
    ctx.strokeStyle = '#B8C4CC'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([])

    const clampX = (x) => Math.min(box.x + box.w - 8, Math.max(box.x + 8, x))
    ;[[ox - ex, oy - ey, 'd'], [ox + ex, oy + ey, 'a']].forEach(([x, y, lb]) => {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU)
      ctx.fillStyle = C.red; ctx.fill()
      txtH(ctx, lb, clampX(x + (lb === 'a' ? 12 : -12)), y + (lb === 'a' ? 12 : -12), C.red, small ? 11.5 : 12.5, 'bold', 'center')
    })

    /* 圆心 O */
    ctx.beginPath(); ctx.arc(ox, oy, 3, 0, TAU); ctx.fillStyle = C.ink; ctx.fill()
    txtH(ctx, 'O', clampX(ox - 12), oy - 12, C.sub, small ? 10.5 : 11.5, 'bold', 'center')

    /* θ 弧：按 (−180°,180°] 取小角，θ=357° 时画的是 3° 小角而不是几乎闭合的大圈 */
    const thA = Math.atan2(Math.sin(th), Math.cos(th))
    if (R > 33 && Math.abs(thA) > 0.12) {
      ctx.beginPath()
      ctx.arc(ox, oy, R * 0.36, 0, -thA, thA > 0)
      ctx.strokeStyle = C.amber; ctx.lineWidth = 1.8; ctx.stroke()
      const mid = -thA / 2
      txtH(ctx, 'θ', ox + Math.cos(mid) * R * 0.55, oy + Math.sin(mid) * R * 0.55,
        C.amber, small ? 11.5 : 13, 'bold', 'center')
    }

    /* 直角虚线：d 点向水平基准作垂线 */
    if (Math.abs(ex) > 6) {
      ctx.save(); ctx.setLineDash([4, 4])
      ctx.strokeStyle = 'rgba(90,110,124,0.6)'; ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(ox - ex, oy - ey); ctx.lineTo(ox - ex, oy); ctx.lineTo(ox, oy)
      ctx.stroke(); ctx.restore()
    }

    if (oneLine) {
      setFont(ctx, 10.5, 'bold')
      const t1 = `θ = ${(th * DEG).toFixed(0)}° = ωt`
      txt(ctx, t1, box.x + pad, f1Y, C.amber, 10.5, 'bold')
      txt(ctx, 'Φ = BS·sinθ', box.x + pad + ctx.measureText(t1).width + 14, f1Y, C.blue, 10.5, 'bold')
    } else {
      txt(ctx, `θ = ${(th * DEG).toFixed(0)}° = ωt`, box.x + pad, f1Y, C.amber, small ? 10.5 : 12.5, 'bold')
      txt(ctx, 'Φ = BS·sinθ', box.x + pad, f2Y, C.blue, small ? 10.5 : 12.5, 'bold')
    }
  }

  /* Φ–t 与 ε–t 双图 */
  function drawGraphs(ctx, box, s, th, small = false) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, small ? 10 : 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const SPAN = TAU * 2
    const padT = small ? 8 : 22
    const legendH = small ? 14 : 22
    const hdrH = small ? 13 : 16                   // 每个图顶部独占一行：标题在左、读数在右
    const gapV = small ? 6 : 12
    const gx = box.x + (small ? 32 : 50)
    const gw = Math.max(60, box.w - (small ? 44 : 78))
    const gh = Math.max(20, (box.h - padT - legendH - hdrH * 2 - gapV) / 2)
    const X = (u) => gx + (u / SPAN) * gw
    const ph = ((th % SPAN) + SPAN) % SPAN

    const plot = (top, fn, color, title, unit) => {
      const hdrY = top + hdrH * 0.5
      const yMid = top + hdrH + gh / 2
      const amp = gh * 0.32
      /* 轴 */
      arrow(ctx, gx, yMid, gx + gw + (small ? 8 : 10), yMid, '#9AA9B2', 1.3, 5)
      arrow(ctx, gx, yMid + amp + (small ? 6 : 8), gx, yMid - amp - (small ? 8 : 12), '#9AA9B2', 1.3, 5)
      txt(ctx, title, gx - (small ? 28 : 44), hdrY, color, small ? 10.5 : 12, 'bold')
      txt(ctx, '0', gx - (small ? 8 : 10), yMid + (small ? 8 : 10), C.faint, small ? 8.5 : 10)
      txt(ctx, 't', gx + gw + (small ? 10 : 14), yMid + (small ? 8 : 10), C.sub, small ? 9 : 11, 'bold')

      /* 中性面 / 垂直面 竖线 */
      for (let k = 0; k < 4; k++) {
        const u = (k / 4) * SPAN
        const isM = k % 2 === 1
        ctx.save(); ctx.setLineDash([4, 5])
        ctx.strokeStyle = isM ? 'rgba(208,69,62,0.55)' : 'rgba(30,122,69,0.50)'
        ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(X(u), yMid - amp - (small ? 6 : 10)); ctx.lineTo(X(u), yMid + amp + (small ? 5 : 8))
        ctx.stroke(); ctx.restore()
      }

      /* 曲线 */
      ctx.beginPath()
      for (let k = 0; k <= 220; k++) {
        const u = (k / 220) * SPAN
        const y = yMid - fn(u) * amp
        if (k === 0) ctx.moveTo(X(u), y); else ctx.lineTo(X(u), y)
      }
      ctx.strokeStyle = color; ctx.lineWidth = small ? 1.8 : 2.4; ctx.lineJoin = 'round'; ctx.stroke()

      /* 游标点 */
      const cx2 = X(ph), cy2 = yMid - fn(ph) * amp
      ctx.save(); ctx.setLineDash([3, 4])
      ctx.strokeStyle = 'rgba(90,110,124,0.5)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(cx2, yMid - amp - (small ? 5 : 6)); ctx.lineTo(cx2, yMid + amp + (small ? 5 : 6)); ctx.stroke()
      ctx.restore()
      ctx.beginPath(); ctx.arc(cx2, cy2, small ? 3.6 : 4.5, 0, TAU)
      ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke()

      /* 当前读数：挪到图顶那一行，右对齐（白晕，压到曲线也清楚） */
      const val = fn(ph)
      txtH(ctx, unit === 'Φ' ? `${(val * PHI_M * 1000).toFixed(2)} mWb` : `${(val * EM).toFixed(0)} V`,
        box.x + box.w - (small ? 8 : 16), hdrY, color, small ? 10.5 : 12, 'bold', 'right')
    }

    plot(box.y + padT, Math.sin, C.blue, 'Φ–t', 'Φ')
    plot(box.y + padT + hdrH + gh + gapV, Math.cos, C.red, 'ε–t', 'e')

    /* 图例：紧凑版只用短标签，放不下就不画（表头已解释红/蓝列） */
    const ly = box.y + box.h - legendH / 2 - 2
    const items = small
      ? [['中性面', 'rgba(208,69,62,0.85)'], ['垂直面', 'rgba(30,122,69,0.85)']]
      : [['中性面（Φ 最大、ε = 0）', 'rgba(208,69,62,0.85)'], ['与中性面垂直（Φ = 0、ε 最大）', 'rgba(30,122,69,0.85)']]
    const fs = small ? 9.5 : 10.5
    let lx = box.x + (small ? 12 : 16)
    for (const [label, col] of items) {
      setFont(ctx, fs)
      const tw = ctx.measureText(label).width
      if (lx + 18 + tw > box.x + box.w - 8) break
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = col; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 14, ly); ctx.stroke(); ctx.restore()
      txt(ctx, label, lx + 18, ly + 1, C.sub, fs)
      lx += 18 + tw + 14
    }
  }

  /* ── 渲染主入口 ── */
  const renderRef = useRef(null)
  function render(R2) {
    const cvs = canvasRef.current
    if (!cvs || !R2.W) return
    const ctx = R2.ctx, W = R2.W, H = R2.H
    advance()
    const s = S.current

    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, W, H)
    cvs._clickAreas = []

    const A = layout(W, H)
    A.areas = cvs._clickAreas

    /* 旧版三个栏原样作 Tab1 三个子项（0 交流电 / 1 发电机结构 / 2 中性面与波形）；
       Tab2 已换成 DOM 实物搭建台（AlternatingCurrentBench），canvas 隐藏，这里不再绘制 */
    if (s.tab === 2) return
    if (s.sub === 1) drawTab2(ctx, A, s)
    else if (s.sub === 2) drawTab3(ctx, A, s)
    else drawTab1(ctx, A, s)

    /* 右栏知识卡 */
    if (A.panel) {
      const isM = s.tab === 2
      const out = drawKnowledgeCard(ctx, A.panel, isM ? KNOW_M : KNOW, {
        title: isM ? '📖 发电机结构知识' : '📖 交流电知识',
        scroll: s.cardScroll,
        tip: (c, lx, ly) => {
          txt(c, isM
            ? `f = 50 Hz · εm = nBSω = ${EM.toFixed(0)} V · e = εm·cosθ · 中性面 e = 0`
            : `f = 50 Hz · T = 0.02 s · εm = nBSω = ${EM.toFixed(0)} V · ε = ${E_RMS.toFixed(0)} V`,
            lx, ly, '#8A6A46', 11)
        },
      })
      cvs._cardBox = {
        x: A.panel.x, y: A.panel.y + 2, w: A.panel.w, h: out.cardH,
        maxScroll: out.maxScroll, scroll: out.scroll,
      }
    } else {
      cvs._cardBox = null
    }
  }
  renderRef.current = render

  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    /* 位图尺寸每帧按 clientWidth 同步：切 Tab 时画布宽度会变（右栏出现/消失），
       只听 window.resize 会留下旧位图 → 画面被横向拉伸 */
    const syncSize = () => {
      const w = cvs.clientWidth, h = cvs.clientHeight
      if (!w || !h) return false
      /* 逻辑尺寸每次都写回：effect 每次重渲染都会新建 R2，若只在尺寸变化时赋值，
         第二次之后 R2.W 恒为 0，render 会立刻 return → 动画冻在第一帧 */
      R2.W = w; R2.H = h
      const dpr = Math.min(devicePixelRatio || 1, 2)
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr)
      if (cvs.width !== bw || cvs.height !== bh) {
        cvs.width = bw; cvs.height = bh
        R2.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        return true
      }
      return false
    }
    syncSize(); cvs._R = R2
    renderRef.current(R2)
    let raf = 0
    const loop = () => { syncSize(); renderRef.current(R2); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf) }
  })

  /* 调试钩子 */
  useEffect(() => {
    window.__acScene = {
      getState: () => ({
        tab: S.current.tab,
        sub: S.current.sub,
        theta: +S.current.theta.toFixed(4),
        deg: +((((S.current.theta % TAU) + TAU) % TAU) * DEG).toFixed(1),
        running: S.current.running,
        wave: S.current.wave,
        e: +(-EM * Math.cos(S.current.theta)).toFixed(1),
        phi: +(PHI_M * Math.sin(S.current.theta) * 1000).toFixed(3),
        wf: {
          t: +S.current.wf.t.toFixed(3), n: S.current.wf.n, dc: S.current.wf.dc,
          dir: S.current.wf.dir, arrows: { ...S.current.wf.arrows },
        },
      }),
    }
    return () => { delete window.__acScene }
  }, [])

  /* 交互 */
  function handleDown(e) {
    if (e.button !== 0) return
    const cvs = canvasRef.current
    const { x, y } = eventToCanvas(cvs, e)
    const box = cvs._cardBox
    if (box && box.maxScroll > 0 && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      S.current.cardDrag = { y0: y, s0: S.current.cardScroll }
      return
    }
    for (const a of cvs._clickAreas || []) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
        if (a.onDrag) { S.current.areaDrag = a; a.onDrag(x, y); rerender(); return }
        if (a.onClick) { a.onClick(x, y); rerender(); return }
      }
    }
  }

  function handleMove(e) {
    const cvs = canvasRef.current
    const { x, y } = eventToCanvas(cvs, e)
    const s = S.current
    if (s.cardDrag) {
      s.cardScroll = Math.max(0, s.cardDrag.s0 - (y - s.cardDrag.y0))
      return
    }
    if (s.areaDrag) {
      s.areaDrag.onDrag(x, y)
      return
    }
    if (s.drag) {
      s.theta = s.drag.th0 + (x - s.drag.x0) * 0.012
      return
    }
  }

  function handleUp() {
    S.current.cardDrag = null
    S.current.areaDrag = null
    S.current.drag = null
  }

  function handleWheel(e) {
    const box = canvasRef.current._cardBox
    if (!box || box.maxScroll <= 0) return
    const { x, y } = eventToCanvas(canvasRef.current, e)
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) return
    S.current.cardScroll = Math.max(0, Math.min(box.maxScroll, S.current.cardScroll + e.deltaY))
  }

  function syncRun() { setRunningState(S.current.running) }
  function syncSpeed() { setSpeedState(S.current.speed) }

  function reset() {
    Object.assign(S.current, {
      sub: 0, theta: Math.PI / 2, running: true, speed: 1, wave: 'sine', cardScroll: 0, drag: null, cardDrag: null,
      wf: { t: 0, n: 10, dc: false, dir: 1, arrows: { v: true, b: true, i: true } },
    })
    setSubState(0)
    syncRun(); syncSpeed(); rerender()
  }

const lesson = LESSON_SUB[sub]
  const degNow = ((((S.current.theta % TAU) + TAU) % TAU) * DEG)
  const eNow = -EM * Math.cos(S.current.theta)
  const phiNow = PHI_M * Math.sin(S.current.theta) * 1000
  const wvNow = waveOf(S.current.wave)
  const iRel = wvNow.fn(S.current.theta)
  /* live 卡按子项换口径：①看波形与方向 ②看 applet 的转速/连接 ③看 θ–Φ–e */
  const liveRows = sub === 1
    ? [
      ['转速', `${(S.current.wf.n * 0.6).toFixed(1)} 转/分`, '#0E4B86'],
      ['连接', S.current.wf.dc ? '换向器' : '滑环', S.current.wf.dc ? '#B3261E' : '#1E6B3B'],
      ['转向', S.current.wf.dir > 0 ? '正转' : '反转', '#D97706'],
      ['状态', running ? '转动中' : '暂停', running ? '#15803D' : '#8A959C'],
    ]
    : sub === 0
      ? [
        ['i / Im', iRel.toFixed(2), '#0E4B86'],
        ['方向', Math.abs(iRel) < 0.05 ? '换向瞬间' : (iRel > 0 ? '正方向' : '负方向'), '#B3261E'],
        ['波形', wvNow.short, '#1E6B3B'],
        ['θ', `${degNow.toFixed(0)}°`, '#D97706'],
      ]
      : [
        ['θ', `${degNow.toFixed(0)}°`, '#D97706'],
        ['Φ / mWb', phiNow.toFixed(2), '#0E4B86'],
        ['e / V', eNow.toFixed(0), '#B3261E'],
        ['f / Hz', '50', '#1E6B3B'],
      ]

  function chooseSub(k) {
    S.current.sub = k
    S.current.cardScroll = 0
    setSubState(k)
    rerender()
  }

  return (
    <SceneShell
      title="交流电的产生与描述"
      tab={tab}
      onTabChange={(t) => { S.current.tab = t; setTabState(t); rerender() }}
      tab1Label={TAB1}
      tab2Label={TAB2}
      onReset={reset}
      toolbarExtra={tab === 1 && sub !== 1 ? (
        <>
          <button
            type="button"
            style={btn(running ? '#fff' : '#4A90D9', running ? '#333' : '#fff')}
            onClick={() => { S.current.running = !S.current.running; syncRun() }}
          >
            {running ? '⏸ 暂停' : '▶ 继续转动'}
          </button>
          <label style={lab}>转速
            <input
              type="range" min="0.2" max="2.4" step="0.1" value={speed}
              onChange={(e) => { S.current.speed = +e.target.value; syncSpeed() }}
              style={{ width: 92, accentColor: '#4A90D9' }}
            />
            <span style={val}>{speed.toFixed(1)}×</span>
          </label>
          <span style={{ fontSize: 11.5, color: '#8A98A1' }}>
            {compact ? '慢放 · 实际 50 Hz' : '画面为慢放，实际 50 Hz（1 s 转 50 圈）'}
          </span>
        </>
      ) : null}
      desc={<span>{tab === 2 ? '拖器材进桌面 → 接线柱连线 → 摇飞轮，读四要素' : lesson.canvas}</span>}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: tab === 1 && !(compact && portrait) ? 'row' : 'column',
          flex: 1, minHeight: 0, width: '100%', position: 'relative',
        }}
      >
        <div style={styles.demoCol}>
          {tab === 1 && (
            <div style={{ ...styles.subRow, ...(compact ? styles.subRowCompact : null) }}>
              {SUBS.map((sb) => (
                <button
                  key={sb.k}
                  type="button"
                  data-sub={sb.k}
                  style={{ ...(sub === sb.k ? styles.subOn : styles.subBtn), ...(compact ? styles.subBtnCompact : null) }}
                  onClick={() => chooseSub(sb.k)}
                >
                  {compact ? sb.short : sb.full}
                </button>
              ))}
              {!compact && <span style={styles.subHint}>{SUBS[sub].hint}</span>}
            </div>
          )}
          {/* Tab2 新台：NB 风格 1:1 实物搭建台（拖器材 + 接柱 + 摇飞轮 + 四要素读数） */}
          {tab === 2 && <AlternatingCurrentBench compact={compact} />}
          <div style={{ ...styles.canvasWrap, display: tab === 2 ? 'none' : 'block' }}>
            <canvas
              ref={canvasRef}
              style={styles.canvas}
              data-tab={tab}
              data-sub={tab === 1 ? sub : 3}
              data-deg={degNow.toFixed(1)}
              data-phi={phiNow.toFixed(3)}
              data-emf={eNow.toFixed(1)}
              data-wave={S.current.wave}
              data-run={S.current.running ? '1' : '0'}
              onPointerDown={handleDown}
              onPointerMove={handleMove}
              onPointerUp={handleUp}
              onPointerLeave={handleUp}
              onWheel={handleWheel}
            />
            {/* 原版右侧控制面板：真 HTML 表单，整体按 applet 缩放（子项②与 Tab2 共用） */}
            <div
              ref={panelRef}
              style={{
                ...styles.wfPanel,
                display: (tab === 1 && sub === 1) ? 'block' : 'none',
              }}
            >
              <div style={{ position: 'absolute', top: 20 }}>
                <input
                  ref={(e) => { wfCtl.current.rb1 = e }}
                  type="radio" name="wf-bg" style={{ marginLeft: 10 }}
                  onChange={() => { S.current.wf.dc = false; rerender() }}
                />
                <label style={{ marginLeft: 5, verticalAlign: 2 }}>无换向器（滑环）</label>
              </div>
              <div style={{ position: 'absolute', top: 50 }}>
                <input
                  ref={(e) => { wfCtl.current.rb2 = e }}
                  type="radio" name="wf-bg" style={{ marginLeft: 10 }}
                  onChange={() => { S.current.wf.dc = true; rerender() }}
                />
                <label style={{ marginLeft: 5, verticalAlign: 2 }}>有换向器（换向片）</label>
              </div>
              <div style={{ position: 'absolute', top: 90 }}>
                <button
                  type="button"
                  onClick={() => { S.current.wf.dir = -S.current.wf.dir; rerender() }}
                  style={{
                    width: 220, height: 30, marginLeft: 10, borderRadius: 0,
                    borderStyle: 'outset', borderWidth: 2, background: '#ff6060',
                    font: 'bold 12px sans-serif', color: '#000', cursor: 'pointer',
                  }}
                >改变转向</button>
              </div>
              <div style={{ position: 'absolute', top: 140 }}>
                <input
                  ref={(e) => { wfCtl.current.sl = e }}
                  type="range" min="0" max="20" step="1" defaultValue="10"
                  style={{ width: 220, left: 10 }}
                  onInput={(e) => { S.current.wf.n = +e.target.value; rerender() }}
                />
              </div>
              <div style={{ position: 'absolute', top: 170 }}>
                <span
                  ref={(e) => { wfCtl.current.op = e }}
                  style={{ position: 'absolute', left: 10, whiteSpace: 'nowrap', font: 'bold 12px sans-serif' }}
                >转速 6.0 转/分</span>
              </div>
              <div style={{ position: 'absolute', top: 200 }}>
                <button
                  ref={(e) => { wfCtl.current.bu2 = e }}
                  type="button"
                  onClick={() => { S.current.running = !S.current.running; syncRun(); rerender() }}
                  style={{
                    width: 220, height: 30, marginLeft: 10, borderRadius: 0,
                    borderStyle: 'outset', borderWidth: 2, background: '#ffff00',
                    font: 'bold 12px sans-serif', color: '#000', cursor: 'pointer',
                  }}
                >暂停</button>
              </div>
              <div style={{ position: 'absolute', top: 250 }}>
                <input
                  ref={(e) => { wfCtl.current.cb1 = e }}
                  type="checkbox" defaultChecked style={{ marginLeft: 10 }}
                  onChange={() => { S.current.wf.arrows.v = !S.current.wf.arrows.v; rerender() }}
                />
                <label style={{ marginLeft: 5, verticalAlign: 2, color: '#000000' }}>运动方向 v</label>
              </div>
              <div style={{ position: 'absolute', top: 280 }}>
                <input
                  ref={(e) => { wfCtl.current.cb2 = e }}
                  type="checkbox" defaultChecked style={{ marginLeft: 10 }}
                  onChange={() => { S.current.wf.arrows.b = !S.current.wf.arrows.b; rerender() }}
                />
                <label style={{ marginLeft: 5, verticalAlign: 2, color: '#0000ff' }}>磁场方向 B</label>
              </div>
              <div style={{ position: 'absolute', top: 310 }}>
                <input
                  ref={(e) => { wfCtl.current.cb3 = e }}
                  type="checkbox" defaultChecked style={{ marginLeft: 10 }}
                  onChange={() => { S.current.wf.arrows.i = !S.current.wf.arrows.i; rerender() }}
                />
                <label style={{ marginLeft: 5, verticalAlign: 2, color: '#ff0000' }}>感应电流 i</label>
              </div>
              <span style={{ position: 'absolute', top: 365, left: 8, font: 'bold 12px sans-serif' }}>
                W. Fendt 1998（汉化）
              </span>
            </div>
          </div>
        </div>

        {tab === 1 && (
          <aside
            className="scene-side"
            data-mp-keep="1"
            style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}
          >
            {/* 紧凑版底部留出浮动的「全览」按钮高度，避免最后几行文字被压住 */}
            <div style={{ ...styles.sideScroll, ...(compact ? { paddingBottom: 50 } : null) }}>
              <div style={styles.panelHead}>
                <div style={styles.panelTitle}>{lesson.title}</div>
                {!compact && <span style={styles.badge}>电学 · 交变电流</span>}
              </div>
              <div data-role="live" style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
                {liveRows.map(([k, v, color]) => (
                  <div key={k} style={styles.liveItem}>
                    <span>{k}</span>
                    <b style={{ ...styles.liveVal, color }}>{v}</b>
                  </div>
                ))}
              </div>
              {!compact && (
                <>
                  <Section title="实验目的" color="#1565C0"><RichText text={lesson.purpose} /></Section>
                  <Section title="实验原理" color="#6A1B9A"><RichText text={lesson.principle} /></Section>
                  <Section title="实验器材" color="#0277BD"><RichText text={lesson.apparatus} /></Section>
                </>
              )}
              <Section title="操作步骤" color="#2E7D32">
                <ol style={styles.ol}>
                  {lesson.steps.map((line, i) => <li key={i}><RichText text={line} /></li>)}
                </ol>
              </Section>
              <Section title="注意事项" color="#C62828">
                <ul style={styles.ul}>
                  {lesson.notes.map((line, i) => <li key={i}><RichText text={line} /></li>)}
                </ul>
              </Section>
              <Section title="实验结论" color="#E65100"><RichText text={lesson.conclusion} /></Section>
              <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 54px' } : null) }}>
                <div style={{ fontSize: 12, color: '#8A959C', textAlign: 'center', lineHeight: 1.5 }}>
                  三个子项讲完「是什么 → 怎么产生 → 怎么描述」，到「🔧 自己动手」摇一台真机
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </SceneShell>
  )
}


/* ── 3D → 2D 正交投影 ── */
function _makeProj(cx, cy, sc, yaw, pitch, roll) {
  const cyw = Math.cos(yaw), syw = Math.sin(yaw)
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  const cr = Math.cos(roll), sr = Math.sin(roll)
  return (x, y, z) => {
    const x1 = x * cyw + z * syw
    const z1 = z * cyw - x * syw
    const y2 = y * cp - z1 * sp
    const z2 = y * sp + z1 * cp
    const px = x1 * sc, py = -y2 * sc
    return [cx + px * cr - py * sr, cy + px * sr + py * cr, z2]
  }
}

const btn = (bg, fg) => ({
  background: bg, color: fg, border: '1px solid #d0d7de', borderRadius: 8,
  padding: '6px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer', minHeight: 30,
})
const lab = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#5A6A74' }
const val = { color: '#4A90D9', fontWeight: 700, minWidth: 34 }
/* Tab1 / Tab2 版式（与电学暗场模板同一套：左演示区 + 右栏，手机横屏窄栏、竖屏上下叠） */
const styles = {
  demoCol: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' },
  subRow: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px 4px', flexWrap: 'wrap', flexShrink: 0 },
  subRowCompact: { gap: 4, padding: '4px 6px 3px' },
  subBtn: { border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 9, padding: '6px 11px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  subOn: { border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 9, padding: '6px 11px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  subBtnCompact: { padding: '4px 7px', fontSize: 11, borderRadius: 7 },
  subHint: { fontSize: 11.5, color: '#8A959C', marginLeft: 4 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0, minWidth: 0 },
  canvas: { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none' },
  wfPanel: {
    position: 'absolute', left: 0, top: 0, width: 240, height: 400,
    background: '#00ff00', border: 'none',
    font: 'bold 12px sans-serif', transformOrigin: '0 0',
  },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '14px 18px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 18px 12px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  panelTitle: { fontSize: 17, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  section: { borderTop: '1px solid #EEF2F6', padding: '10px 0 6px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 800, letterSpacing: 0.3, marginBottom: 5 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13, lineHeight: 1.75, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 19 },
  ul: { margin: 0, paddingLeft: 18 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '10px 12px', marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(2, 1fr)', padding: '6px 8px', gap: 5 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11, color: '#78909C', minWidth: 0 },
  liveVal: { fontSize: 13, fontWeight: 800, lineHeight: 1.3 },
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={styles.sectionTitle}>
        <span style={{ ...styles.sectionBar, background: color }} />
        <span style={{ color }}>{title}</span>
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}
