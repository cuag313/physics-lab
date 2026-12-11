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
import { eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'
import { drawWf, stepWf, WF_W } from './wfApplet'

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

/* ───────────── 右栏知识卡 ───────────── */
const KNOW = [
  {
    t: '① 什么是交流电', c: '#B3261E',
    items: [
      [['方向随时间', ], ['周期性变化', '#B3261E', 1], ['的电流叫交变电流，简称交流电。']],
      [['判断只看方向：', ], ['跟电流大小怎么变无关', '#B3261E', 1], ['。方向不变的一律是直流电。']],
      [['最常见的是', ], ['正弦交流电', '#0E4B86', 1], ['（家里用的 220 V），此外还有锯齿波、方波交流电。']],
      [['直流电里方向、大小都不变的叫', ], ['恒定电流', '#1E6B3B', 1], ['；大小变、方向不变的是脉动直流。']],
    ],
  },
  {
    t: '② 发电机的结构：滑环与电刷', c: '#0E4B86',
    items: [
      [['线圈 abcd 放在 N、S 极之间，绕垂直于磁场的轴转动，两端各接一个', ], ['完整滑环', '#0E4B86', 1], ['。']],
      [['滑环随线圈转、彼此绝缘；', ], ['电刷', '#8A5A2B', 1], ['固定不动，压在环上把电流引到外电路。']],
      [['与直流发电机的差别只在尾端：直流机用', ], ['换向器（两个半环）', '#B3261E', 1], ['整流，交流机用', ], ['两个完整滑环', '#0E4B86', 1], ['，不换向。']],
    ],
  },
  {
    t: '③ 为什么产生的是交流电', c: '#8A5A2B',
    items: [
      [['线圈每转过一次', ], ['中性面', '#B3261E', 1], ['，ab、cd 的切割方向就反过来，电动势、电流方向随之反向。']],
      [['转一圈经过中性面两次，所以', ], ['电流方向一周期改变两次', '#B3261E', 1], ['。']],
      [['线圈与中性面垂直时，ab、cd 垂直切割磁感线，电动势最大。']],
    ],
  },
  {
    t: '④ 磁通量与电动势', c: '#1E6B3B',
    items: [
      [['设线圈平面与磁场夹角 ', ], ['θ = ωt', '#0E4B86', 1], ['，则 ', ], ['Φ = BS·sinωt', '#0E4B86', 1], ['。']],
      [['由法拉第定律 ', ], ['e = n·ΔΦ/Δt = nΦ′', '#B3261E', 1], ['，得 ', ], ['e = nBSω·cosωt', '#B3261E', 1], ['。']],
      [['峰值 ', ], ['εm = nBSω', '#B3261E', 1], ['。']],
      [['结论与线圈', ], ['形状无关、与转轴位置无关', '#1E6B3B', 1], ['。']],
    ],
  },
  {
    t: '⑤ 中性面 与 垂直面', c: '#7A4A22',
    items: [
      [['中性面（与 B 垂直）：', ], ['Φ 最大、ΔΦ/Δt = 0、e = 0', '#B3261E', 1], ['，此刻电流方向改变。']],
      [['与中性面垂直：', ], ['Φ = 0、ΔΦ/Δt 最大 = BSω、e 最大 = nBSω', '#0E4B86', 1], ['。']],
      [['别把“Φ 大”当成“e 大”：e 看的是 Φ 变得快不快。']],
    ],
  },
  {
    t: '⑥ 描述交流电的四个量', c: '#0E4B86',
    items: [
      [['周期 T、频率 f = 1/T：民用 50 Hz，T = 0.02 s，1 s 内换向 100 次。']],
      [['有效值 ', ], ['ε = εm/√2 ≈ 0.707εm', '#B3261E', 1], ['（按发热等效）；220 V 是有效值，峰值约 311 V。']],
    ],
  },
  {
    t: '⚠ 易错点', c: '#DC2626',
    items: [
      [['算电热、电功率、电表示数用', ], ['有效值', '#DC2626', 1], ['；电容器耐压看', ], ['峰值', '#DC2626', 1], ['。']],
      [['线圈平行于磁场时 Φ = 0，e 却最大，最爱在这里设坑。']],
    ],
  },
]

/* Tab2「发电机结构」专用知识卡（对标《正弦交流电的产生方式》） */
const KNOW_M = [
  {
    t: '① 交流发电机的结构', c: '#0E4B86',
    items: [
      [['定子：', ], ['N、S 磁极', '#B3261E', 1], ['提供匀强磁场，磁感线由 N 指向 S。']],
      [['转子：矩形线圈 abcd 绕', ], ['垂直于磁场的转轴', '#0E4B86', 1], ['匀速转动。']],
      [['线圈两端各接一个', ], ['完整滑环', '#0E4B86', 1], ['，滑环随线圈一起转、彼此绝缘。']],
    ],
  },
  {
    t: '② 滑环与电刷', c: '#B3261E',
    items: [
      [['电刷', '#8A5A2B', 1], ['固定不动，压在滑环上，把感应电流引出到外电路。']],
      [['与直流发电机的差别只在尾端：直流机用', ], ['换向器（两个半环）', '#B3261E', 1], ['整流，交流机用', ], ['两个完整滑环', '#0E4B86', 1], ['，不换向。']],
      [['电流方向周期性改变，外电路电流大小按 |e| 变化。']],
    ],
  },
  {
    t: '③ 哪些边在切割磁感线', c: '#8A5A2B',
    items: [
      [['只有与转轴平行的 ', ], ['ab、cd 边', '#B3261E', 1], ['切割磁感线；bc、ad 边始终沿磁场方向运动，不产生电动势。']],
      [['线圈每转过一次', ], ['中性面', '#B3261E', 1], ['，ab、cd 的切割方向反向 → 电动势、电流方向随之反向。']],
      [['转一圈经过中性面两次，所以', ], ['电流方向一周期改变两次', '#B3261E', 1], ['。']],
    ],
  },
  {
    t: '④ 磁通量与电动势', c: '#1E6B3B',
    items: [
      [['θ = 线圈平面与磁场的夹角：', ], ['Φ = BS·sinθ', '#0E4B86', 1], ['，', ], ['e = nBSω·cosθ', '#B3261E', 1], ['。']],
      [['峰值 ', ], ['εm = nBSω', '#B3261E', 1], ['；有效值 ε = εm/√2 ≈ 0.707εm。']],
      [['结论与线圈', ], ['形状无关、与转轴位置无关', '#1E6B3B', 1], ['。']],
    ],
  },
  {
    t: '⚠ 易错点', c: '#DC2626',
    items: [
      [['中性面：Φ 最大但 e = 0；与中性面垂直：Φ = 0 但 e 最大——别把“Φ 大”当成“e 大”。']],
      [['算电热、电功率、电表示数用', ], ['有效值', '#DC2626', 1], ['；电容器耐压看', ], ['峰值', '#DC2626', 1], ['。']],
    ],
  },
]

/* ══════════════════════════════════════════════════════════ */

export default function AlternatingCurrentScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [tab, setTabState] = useState(() => {
    if (typeof window === 'undefined') return 1
    const q = new URLSearchParams(window.location.search)
    const t = +(q.get('ac') || 1)
    return t >= 1 && t <= 3 ? t : 1
  })
  const [conclusionOpen, setConclusionOpen] = useState(false)
  const [running, setRunningState] = useState(true)
  const [speed, setSpeedState] = useState(1)
  const panelRef = useRef(null)
  const wfCtl = useRef({})

  const S = useRef({
    tab: 1,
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

  /* 调试 / 截图用参数：?ac=2&th=90&pause=1 */
  const boot = useRef(null)
  if (!boot.current && typeof window !== 'undefined') {
    const Q = new URLSearchParams(window.location.search)
    const t = +(Q.get('ac') || 1)
    boot.current = {
      tab: t >= 1 && t <= 3 ? t : 1,
      theta: Q.has('th') ? (+Q.get('th') || 0) / DEG : Math.PI / 2,
      pause: Q.has('pause') || Q.has('th'),
    }
    S.current.tab = boot.current.tab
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
    if (s.tab === 2) stepWf(s.wf, dt, s.running)
    if (s.running) { s.theta += 1.10 * s.speed * dt; s.t += dt }
    if (s.theta > TAU * 1000) s.theta -= TAU * 1000
  }

  /* ── 布局：左舞台 + 右知识卡 ── */
  function layout(W, H) {
    const PAD = 10
    const compact = W < 1020 || H < 560
    const panelW = compact ? 0 : Math.max(310, Math.min(W * 0.335, 436))
    const panel = compact ? null : { x: W - PAD - panelW, y: 10, w: panelW, h: H - 20 }
    const stage = { x: PAD, y: 10, w: compact ? W - PAD * 2 : panel.x - PAD - 12, h: H - 20 }
    return { W, H, stage, panel, compact }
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
    txt(ctx, '选一种电源，看灯泡与电流方向怎么变', bx + bw, by + 15, C.faint, 11.5, '', 'right')

    const topY = by + 40
    const stripH = 104
    const workH = bh - 40 - stripH - 12
    const leftW = Math.max(230, (bw - 22) * 0.46)
    const circuit = { x: bx, y: topY, w: leftW, h: workH }
    const waveBox = { x: bx + leftW + 22, y: topY, w: bw - leftW - 22, h: workH }
    const strip = { x: bx, y: topY + workH + 12, w: bw, h: stripH }

    const wv = waveOf(s.wave)
    const iNow = wv.fn(s.theta)                 // 归一化瞬时值 −1 ~ 1
    drawCircuit(ctx, circuit, iNow, s, wv)
    drawWave(ctx, waveBox, {
      fn: wv.fn, theta: s.theta, color: C.blue, yLabel: 'i', xLabel: 't',
      title: `${wv.name}的 i–t 图像`, sub: wv.note, iNow,
    })
    drawWaveStrip(ctx, strip, s, A.areas)
  }

  /* 闭合回路：交流电源 ~ + 小灯泡 + 方向箭头 */
  function drawCircuit(ctx, box, iNow, s, _wv) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const padT = 56, padB = 74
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
    txt(ctx, '交流电源', Lx, gCy + rG + 16, C.sub, 11.5, 'bold', 'center')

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
    txt(ctx, '电流方向', box.x + 20, dirY, C.sub, 12, 'bold')
    txt(ctx,
      near0 ? '此刻 i = 0，回路中没有电流'
        : (iNow > 0 ? '→ 正方向（沿回路顺时针）' : '← 负方向（沿回路逆时针）'),
      box.x + 86, dirY, near0 ? C.faint : (iNow > 0 ? C.red : C.blue), 13, 'bold')
    txt(ctx, `i = ${iNow.toFixed(2)} Im`, box.x + box.w - 20, dirY, C.sub, 12, 'bold', 'right')
  }

  /* i–t 曲线 */
  function drawWave(ctx, box, o) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    txt(ctx, o.title, box.x + 16, box.y + 20, C.ink, 12.5, 'bold')
    txt(ctx, o.sub, box.x + 16, box.y + 39, C.faint, 11)

    const gx = box.x + 44, gy = box.y + 54
    const gw = box.w - 66, gh = box.h - 92
    const yMid = gy + gh / 2, amp = gh * 0.40
    const SPAN = TAU * 2

    /* 坐标轴 */
    arrow(ctx, gx, yMid, gx + gw + 8, yMid, '#9AA9B2', 1.4, 7)
    arrow(ctx, gx, yMid + amp + 10, gx, yMid - amp - 14, '#9AA9B2', 1.4, 7)
    txt(ctx, o.xLabel, gx + gw + 12, yMid + 12, C.sub, 11.5, 'bold')
    txt(ctx, o.yLabel, gx - 14, yMid - amp - 12, C.sub, 11.5, 'bold')
    txt(ctx, '0', gx - 10, yMid + 11, C.faint, 10.5)

    /* 周期刻度 */
    for (let k = 1; k <= 2; k++) {
      const x = gx + (gw * k) / 2
      ctx.save(); ctx.setLineDash([3, 4])
      ctx.strokeStyle = '#DCE5EA'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x, yMid - amp - 8); ctx.lineTo(x, yMid + amp + 8); ctx.stroke()
      ctx.restore()
      txt(ctx, k === 1 ? 'T' : '2T', x, yMid + amp + 18, C.faint, 10.5, '', 'center')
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

    txt(ctx, 't 轴上方 = 正方向，下方 = 负方向', box.x + 16, box.y + box.h - 14, C.faint, 11)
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
    c.bu2.textContent = st.paused ? 'Resume' : 'Pause'
    if (document.activeElement !== c.sl) c.sl.value = String(st.n)
    c.op.textContent = `${(st.n * 0.6).toFixed(1)} rot/min`
    c.cb1.checked = st.arrows.v
    c.cb2.checked = st.arrows.b
    c.cb3.checked = st.arrows.i
  }

  function drawTab2(ctx, A, s) {
    const bx = A.stage.x + 12, by = A.stage.y + 12
    const bw = A.stage.w - 24, bh = A.stage.h - 24

    s.wf.paused = !s.running
    const g = drawWf(ctx, { x: bx + 10, y: by + 10, w: bw - 20, h: bh - 20 }, s.wf)
    positionWfPanel(g, s.wf)

    // 原版 div#canvas 有 1px 黑边
    ctx.save()
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1
    ctx.strokeRect(g.x - 0.5, g.y - 0.5, 600 * g.s + 1, 400 * g.s + 1)
    ctx.restore()
  }

/* ══════════════ Tab 3：中性面与波形 ══════════════ */

  function drawTab3(ctx, A, s) {
    const bx = A.stage.x + 14, by = A.stage.y + 12
    const bw = A.stage.w - 28, bh = A.stage.h - 24

    const tableH = 118
    const topH = bh - tableH - 12
    const leftW = Math.max(250, bw * 0.40)
    const front = { x: bx, y: by, w: leftW, h: topH }
    const graphs = { x: bx + leftW + 14, y: by, w: bw - leftW - 14, h: topH }
    const table = { x: bx, y: by + topH + 12, w: bw, h: tableH }

    const th = ((s.theta % TAU) + TAU) % TAU
    drawFrontView(ctx, front, th)
    drawGraphs(ctx, graphs, s, th)

    /* 对比表 */
    ctx.beginPath(); ctx.roundRect(table.x, table.y, table.w, table.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const nearM = Math.abs(Math.cos(th)) < 0.18          // 接近中性面（θ≈90°/270°，cosθ = 0）
    const nearP = Math.abs(Math.sin(th)) < 0.18          // 接近垂直面（θ≈0°/180°，sinθ = 0）
    const colW = [table.w * 0.20, table.w * 0.40, table.w * 0.40]

    const x0 = table.x + 14
    const hdr = ['', '中性面（与 B 垂直）', '与中性面垂直的平面']
    let xAt = x0
    hdr.forEach((h, i) => {
      if (h) {
        const hi = i === 1 ? !nearP : !nearM
        txt(ctx, h, xAt + colW[i] / 2, table.y + 22,
          hi ? (i === 1 ? C.red : C.blue) : C.sub, 12, 'bold', 'center')
        if (hi) {
          ctx.beginPath()
          ctx.roundRect(xAt + 6, table.y + 8, colW[i] - 12, 28, 7)
          ctx.fillStyle = i === 1 ? 'rgba(208,69,62,0.10)' : 'rgba(44,111,175,0.10)'
          ctx.fill()
        }
      }
      xAt += colW[i]
    })

    const rows = [
      ['Φ', '最大 Φm', '0'],
      ['ΔΦ/Δt', '0', '最大 BSω'],
      ['e', '0', '最大 nBSω'],
    ]
    rows.forEach((r, ri) => {
      const y = table.y + 46 + ri * 24
      ctx.save(); ctx.strokeStyle = '#EFF3F6'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x0, y - 12); ctx.lineTo(x0 + table.w - 28, y - 12); ctx.stroke(); ctx.restore()
      txt(ctx, r[0], x0 + 12, y, C.ink, 12.5, 'bold')
      txt(ctx, r[1], x0 + colW[0] + colW[1] / 2, y, nearP ? C.faint : C.red, 12.5, 'bold', 'center')
      txt(ctx, r[2], x0 + colW[0] + colW[1] + colW[2] / 2, y, nearM ? C.faint : C.blue, 12.5, 'bold', 'center')
    })
  }

  /* 正视图：沿转轴看过去，线圈压成一条线 */
  function drawFrontView(ctx, box, th) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, '沿转轴方向看（正视图）', box.x + 16, box.y + 20, C.ink, 12.5, 'bold')
    txt(ctx, '线圈被压成一条线，只剩 a、d 两个端点', box.x + 16, box.y + 38, C.faint, 11)

    const ox = box.x + box.w * 0.50
    const oy = box.y + box.h * 0.54
    const R = Math.min(box.w * 0.36, box.h * 0.30)

    /* 磁感线 */
    ctx.save()
    ctx.strokeStyle = 'rgba(120,175,205,0.8)'; ctx.lineWidth = 1.5
    for (let i = -2; i <= 2; i++) {
      const yy = oy + i * R * 0.42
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
    txt(ctx, '中性面', ox + 7, oy + R * 1.16 + 10, 'rgba(178,38,30,0.95)', 11.5, 'bold')

    /* 线圈线：与磁场成 θ 角 */
    const ex = Math.cos(th) * R * 0.98
    const ey = -Math.sin(th) * R * 0.98
    ctx.beginPath(); ctx.moveTo(ox - ex, oy - ey); ctx.lineTo(ox + ex, oy + ey)
    ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(ox - ex, oy - ey); ctx.lineTo(ox + ex, oy + ey)
    ctx.strokeStyle = '#B8C4CC'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([])

    ;[[ox - ex, oy - ey, 'd'], [ox + ex, oy + ey, 'a']].forEach(([x, y, lb]) => {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU)
      ctx.fillStyle = C.red; ctx.fill()
      txt(ctx, lb, x + (lb === 'a' ? 12 : -12), y + (lb === 'a' ? 12 : -12), C.red, 12.5, 'bold', 'center')
    })

    /* 圆心 O */
    ctx.beginPath(); ctx.arc(ox, oy, 3, 0, TAU); ctx.fillStyle = C.ink; ctx.fill()
    txt(ctx, 'O', ox - 12, oy - 12, C.sub, 11.5, 'bold', 'center')

    /* θ 弧 */
    if (R > 30) {
      ctx.beginPath()
      ctx.arc(ox, oy, R * 0.36, 0, -th, th > 0)
      ctx.strokeStyle = C.amber; ctx.lineWidth = 1.8; ctx.stroke()
      const mid = -th / 2
      txt(ctx, 'θ', ox + Math.cos(mid) * R * 0.46 + 4, oy + Math.sin(mid) * R * 0.46,
        C.amber, 13, 'bold', 'center')
    }

    /* 直角虚线：d 点向水平基准作垂线 */
    if (Math.abs(ex) > 6) {
      ctx.save(); ctx.setLineDash([4, 4])
      ctx.strokeStyle = 'rgba(90,110,124,0.6)'; ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(ox - ex, oy - ey); ctx.lineTo(ox - ex, oy); ctx.lineTo(ox, oy)
      ctx.stroke(); ctx.restore()
    }

    txt(ctx, `θ = ${(th * DEG).toFixed(0)}° = ωt`, box.x + 16, box.y + box.h - 34, C.amber, 12.5, 'bold')
    txt(ctx, 'Φ = BS·sinθ', box.x + 16, box.y + box.h - 15, C.blue, 12.5, 'bold')
  }

  /* Φ–t 与 ε–t 双图 */
  function drawGraphs(ctx, box, s, th) {
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const SPAN = TAU * 2
    const gx = box.x + 50
    const gw = box.w - 78
    const gh = (box.h - 74) / 2
    const X = (u) => gx + (u / SPAN) * gw
    const ph = ((th % SPAN) + SPAN) % SPAN

    const plot = (top, fn, color, title, unit) => {
      const yMid = top + gh / 2
      const amp = gh * 0.36
      /* 轴 */
      arrow(ctx, gx, yMid, gx + gw + 10, yMid, '#9AA9B2', 1.3, 6)
      arrow(ctx, gx, yMid + amp + 8, gx, yMid - amp - 12, '#9AA9B2', 1.3, 6)
      txt(ctx, title, gx - 44, top + 10, color, 12, 'bold')
      txt(ctx, '0', gx - 10, yMid + 10, C.faint, 10)
      txt(ctx, 't', gx + gw + 14, yMid + 10, C.sub, 11, 'bold')

      /* 中性面 / 垂直面 竖线 */
      for (let k = 0; k < 4; k++) {
        const u = (k / 4) * SPAN
        const isM = k % 2 === 1
        ctx.save(); ctx.setLineDash([4, 5])
        ctx.strokeStyle = isM ? 'rgba(208,69,62,0.55)' : 'rgba(30,122,69,0.50)'
        ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(X(u), yMid - amp - 10); ctx.lineTo(X(u), yMid + amp + 8)
        ctx.stroke(); ctx.restore()
      }

      /* 曲线 */
      ctx.beginPath()
      for (let k = 0; k <= 220; k++) {
        const u = (k / 220) * SPAN
        const y = yMid - fn(u) * amp
        if (k === 0) ctx.moveTo(X(u), y); else ctx.lineTo(X(u), y)
      }
      ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke()

      /* 游标点 */
      const cx2 = X(ph), cy2 = yMid - fn(ph) * amp
      ctx.save(); ctx.setLineDash([3, 4])
      ctx.strokeStyle = 'rgba(90,110,124,0.5)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(cx2, yMid - amp - 6); ctx.lineTo(cx2, yMid + amp + 6); ctx.stroke()
      ctx.restore()
      ctx.beginPath(); ctx.arc(cx2, cy2, 4.5, 0, TAU)
      ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke()

      /* 当前读数 */
      const val = fn(ph)
      txt(ctx, unit === 'Φ' ? `${(val * PHI_M * 1000).toFixed(2)} mWb` : `${(val * EM).toFixed(0)} V`,
        box.x + box.w - 16, top + 10, color, 12, 'bold', 'right')
    }

    plot(box.y + 22, (u) => Math.sin(u), C.blue, 'Φ–t', 'Φ')
    plot(box.y + 34 + gh, (u) => Math.cos(u), C.red, 'ε–t', 'e')

    /* 图例 */
    const ly = box.y + box.h - 10
    let lx = box.x + 16
    ;[['中性面（Φ 最大、ε = 0）', 'rgba(208,69,62,0.85)'], ['与中性面垂直（Φ = 0、ε 最大）', 'rgba(30,122,69,0.85)']].forEach(([s0, col]) => {
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = col; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 18, ly); ctx.stroke(); ctx.restore()
      txt(ctx, s0, lx + 24, ly + 1, C.sub, 10.5)
      lx += 24 + (s0.length * 10.8) + 14
    })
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

    if (s.tab === 1) {
      drawTab1(ctx, A, s)
    } else if (s.tab === 2) {
      drawTab2(ctx, A, s)
    } else {
      drawTab3(ctx, A, s)
    }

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
    const resize = () => {
      cvs.width = cvs.clientWidth * devicePixelRatio
      cvs.height = cvs.clientHeight * devicePixelRatio
      R2.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      R2.W = cvs.clientWidth; R2.H = cvs.clientHeight
    }
    resize(); cvs._R = R2
    renderRef.current(R2)
    let raf = 0
    const loop = () => { renderRef.current(R2); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  })

  /* 调试钩子 */
  useEffect(() => {
    window.__acScene = {
      getState: () => ({
        tab: S.current.tab,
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
      theta: Math.PI / 2, running: true, speed: 1, wave: 'sine', cardScroll: 0, drag: null, cardDrag: null,
      wf: { t: 0, n: 10, dc: false, dir: 1, arrows: { v: true, b: true, i: true } },
    })
    syncRun(); syncSpeed(); rerender()
  }

  return (
    <SceneShell
      title="交流电的产生与描述"
      tab={tab}
      onTabChange={(t) => { S.current.tab = t; setTabState(t); rerender() }}
      tab1Label="⚡ 什么是交流电"
      tab2Label="🔧 发电机结构"
      tab3Label="📈 中性面与波形"
      onReset={reset}
      toolbarExtra={tab === 2 ? null : (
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
            画面为慢放，实际 50 Hz（1 s 转 50 圈）
          </span>
        </>
      )}
      desc={<span>{tab === 2
        ? '线圈在匀强磁场中匀速转动，只有与转轴平行的 ab、cd 边切割磁感线 → 产生正弦交流电；转到中性面时 e = 0，电流方向改变。'
        : '线圈在匀强磁场中匀速转动 → 磁通量按正弦规律变化 → 感应电动势按余弦规律变化，方向每个周期改变两次。'}</span>}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={tab === 2 ? {
        phenomenon: '线圈每经过一次中性面，ab、cd 边的切割方向就反向一次，电流方向随之改变；转到与中性面垂直时，ab、cd 垂直切割磁感线，电动势最大。',
        formula: 'Φ = BS·sinθ，  e = nBSω·cosθ，  εm = nBSω，  ε = εm/√2',
        summary: '交流发电机 = N/S 磁极 + 线圈 + 两个完整滑环 + 电刷；滑环不换向，电流方向在经过中性面时自然改变，一周期改变两次。',
      } : {
        phenomenon: '线圈每经过一次中性面，电流方向就反向一次；转到与中性面垂直时，ab、cd 垂直切割磁感线，电动势最大。',
        formula: 'Φ = BS·sinωt，  e = nBSω·cosωt，  εm = nBSω',
        summary: '中性面：Φ 最大、ΔΦ/Δt = 0、e = 0；与中性面垂直：Φ = 0、e 最大。交流电只看方向是否周期变化，与大小无关。',
      }}
    >      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
          onWheel={handleWheel}
        />
        {/* 原版右侧控制面板：真 HTML 表单，整体按 applet 缩放 */}
        <div
          ref={panelRef}
          style={{
            position: 'absolute', left: 0, top: 0, width: 240, height: 400,
            background: '#00ff00', border: '1px solid #000',
            font: 'bold 12px sans-serif', transformOrigin: '0 0',
            display: tab === 2 ? 'block' : 'none',
          }}
        >
          <div style={{ position: 'absolute', top: 20 }}>
            <input
              ref={(e) => { wfCtl.current.rb1 = e }}
              type="radio" name="wf-bg" style={{ marginLeft: 10 }}
              onChange={() => { S.current.wf.dc = false; rerender() }}
            />
            <label style={{ marginLeft: 5, verticalAlign: 2 }}>Without commutator</label>
          </div>
          <div style={{ position: 'absolute', top: 50 }}>
            <input
              ref={(e) => { wfCtl.current.rb2 = e }}
              type="radio" name="wf-bg" style={{ marginLeft: 10 }}
              onChange={() => { S.current.wf.dc = true; rerender() }}
            />
            <label style={{ marginLeft: 5, verticalAlign: 2 }}>With commutator</label>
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
            >Change direction</button>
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
            >6.0 rot/min</span>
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
            >Pause</button>
          </div>
          <div style={{ position: 'absolute', top: 250 }}>
            <input
              ref={(e) => { wfCtl.current.cb1 = e }}
              type="checkbox" defaultChecked style={{ marginLeft: 10 }}
              onChange={() => { S.current.wf.arrows.v = !S.current.wf.arrows.v; rerender() }}
            />
            <label style={{ marginLeft: 5, verticalAlign: 2, color: '#000000' }}>Direction of movement</label>
          </div>
          <div style={{ position: 'absolute', top: 280 }}>
            <input
              ref={(e) => { wfCtl.current.cb2 = e }}
              type="checkbox" defaultChecked style={{ marginLeft: 10 }}
              onChange={() => { S.current.wf.arrows.b = !S.current.wf.arrows.b; rerender() }}
            />
            <label style={{ marginLeft: 5, verticalAlign: 2, color: '#0000ff' }}>Magnetic field</label>
          </div>
          <div style={{ position: 'absolute', top: 310 }}>
            <input
              ref={(e) => { wfCtl.current.cb3 = e }}
              type="checkbox" defaultChecked style={{ marginLeft: 10 }}
              onChange={() => { S.current.wf.arrows.i = !S.current.wf.arrows.i; rerender() }}
            />
            <label style={{ marginLeft: 5, verticalAlign: 2, color: '#ff0000' }}>Induced current</label>
          </div>
          <span style={{ position: 'absolute', top: 365, left: 8, font: 'bold 12px sans-serif' }}>
            W. Fendt 1998
          </span>
        </div>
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























