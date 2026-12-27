import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { lenzJudge, lenzTable } from '../physics/lenzLaw'
import { eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'

/**
 * LenzLawScene — 楞次定律探究
 *
 * 教学结构（Tab2 是 Tab1 板书要在真实装置上复现的结果）：
 *  Tab1「分步演示」：磁铁 + 悬挂铝环的符号图，四步推导 —— 现象来拒去留 / 增反减同 / 右手定则定电流 / 安培力验证。
 *  Tab2「设备操作」：同样一台「磁铁 + 铁架台悬挂环」装置，但磁铁可以鼠标直接拖动；
 *    靠近 → Φ 增大 → 感应电流 → 安培力把环推开（来拒），远离则把环吸回（去留）。
 *    可换环材质（铜 / 铝 / 塑料）与闭合 / 开口，右侧实时读数 + 四象限记录表。
 *
 *  物理口径：感应电流磁场阻碍引起感应电流的磁通量变化（增反减同、来拒去留）；
 *  塑料环不导电、开口环断开时只有感应电动势、无感应电流与作用力。判定内核见 physics/lenzLaw.js（单测覆盖）。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  pos: '#DE453F', neg: '#2C6FAF', gold: '#E2A33C', ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', red: '#C62828', green: '#2E7D32', coil: '#B97A3A',
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function _wrap(ctx, text, maxW) {
  const lines = []; let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch } else cur += ch
  }
  if (cur) lines.push(cur)
  return lines
}

const BOARD_SECTIONS = [
  {
    t: '① 实验目的', c: '#B3261E',
    items: [
      [['观察磁铁靠近 / 远离铝环时的', ], ['「来拒去留」', '#B3261E', 1], ['现象，理解它的成因。']],
      [['掌握判断感应电流方向的四步法：', ], ['Φ 变化 → B′ → I → F', '#0E4B86', 1], ['。']],
      [['会用十二字诀 ', ], ['来拒去留、增反减同、增缩减扩', '#1E6B3B', 1], ['快速判断。']],
    ],
  },
  {
    t: '② 楞次定律', c: '#7A3E9D',
    items: [
      [['文字表述：', ], ['感应电流具有这样的方向，即感应电流的磁场总要阻碍引起感应电流的磁通量的变化。', '#7A3E9D', 1]],
      [['一句话记住：感应电流的磁场总跟「磁通量的变化」对着干；数学上 ', ], ['ε = −ΔΦ/Δt', '#0E4B86', 1], ['，负号就是「阻碍」。']],
    ],
  },
  {
    t: '③ 装置与现象', c: '#8A5A2B',
    items: [
      [['条形磁铁 + 悬挂的铝环（可自由摆动）：磁铁不动时，环纹丝不动。']],
      [['磁铁靠近 → 环', ], ['向远离方向摆开', '#B3261E', 1], ['（来拒）；磁铁远离 → 环', ], ['被吸回来', '#0E4B86', 1], ['（去留）。']],
      [['网友戏称「渣男定律」：你靠近它就躲，你离开它又追。']],
    ],
  },
  {
    t: '④ 判断四步法', c: '#1E6B3B',
    items: [
      [['1）定原磁场：磁铁外部磁感线从 ', ], ['N 出、S 入', '#B3261E', 1], ['，画出穿过环的原磁场 B。']],
      [['2）看 Φ 变化：靠近 → Φ ', ], ['增大', '#B3261E', 1], ['；远离 → Φ ', ], ['减小', '#0E4B86', 1], ['。']],
      [['3）定 B′：', ], ['增反减同', '#1E6B3B', 1], ['——B′ 总要阻碍 Φ 的变化。']],
      [['4）定 I 与 F：右手螺旋定则得电流方向，再由安培力判断环的受力。']],
    ],
  },
  {
    t: '⑤ 增反减同', c: '#0E4B86',
    items: [
      [['Φ 增大：B′ 与原磁场 ', ], ['反向', '#B3261E', 1], ['（增反）——好像要"顶回去"。']],
      [['Φ 减小：B′ 与原磁场 ', ], ['同向', '#0E4B86', 1], ['（减同）——好像要"补上来"。']],
      [['口诀本质：感应磁场永远和"磁通量的变化"对着干，而不是和原磁场对着干。']],
    ],
  },
  {
    t: '⑥ 右手螺旋定则', c: '#8A5A2B',
    items: [
      [['右手握住环，让', ], ['大拇指指向 B′', '#B3261E', 1], ['，四指环绕的方向就是感应电流方向。']],
      [['从磁铁这一侧看：B′ 指向观察者 → 电流 ', ], ['逆时针 ↺', '#1E6B3B', 1], ['；B′ 背离观察者 → 顺时针 ↻。']],
      [['判定时先定 B′，再定电流，顺序不能颠倒。']],
    ],
  },
  {
    t: '⑦ 来拒去留与增缩减扩', c: '#1E6B3B',
    items: [
      [['靠近被斥（来拒）、远离被吸（去留）：环受到的安培力总在', ], ['阻碍相对运动', '#B3261E', 1], ['。']],
      [['增缩减扩：Φ 增大时环有', ], ['收缩', '#0E4B86', 1], ['趋势，Φ 减小时有', ], ['扩张', '#8A5A2B', 1], ['趋势（对可变形线圈）。']],
      [['本质一致：一切表现都在阻碍磁通量的变化。']],
    ],
  },
  {
    t: '⑧ 注意', c: '#B3261E',
    items: [
      [['环必须闭合才有感应电流；铝环电阻小、电流大，现象明显（换成塑料环则无此现象）。']],
      [['电流是', ], ['短暂脉冲', '#B3261E', 1], ['：磁铁停下，电流立即消失；来回运动则输出交变电流。']],
      [['因果链：Φ 变化 → 感应电动势 → 感应电流 → 感应磁场 → 阻碍变化，不可颠倒。']],
    ],
  },
]

export default function LenzLawScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTab] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)
  // 竖持时页面已被旋转成横版，用 portal 正着提示一次「把手机横过来」
  const [portraitTip, setPortraitTip] = useState(false)

  const S = useRef({
    tab: 1,
    phase: 0,
    // Tab1 分步：0 原磁场 → 1 Φ 变化 → 2 感应磁场 → 3 电流与受力
    step: 0,
    boardPlaying: false,
    boardTimer: 0,
    boardPol: 'N', // 板书演示用磁极
    ringSwing: 0,  // 铝环摆角（度，绕横梁吊点左右摇晃）
    ringVel: 0,    // 摆角速度（阻尼摆动用）
    // Tab1 手动模式：直接用鼠标拖动磁铁
    t1: { manual: false, dragging: false, grabDX: 0, magX: 300, vx: 0, prevX: 300 },
    cardScroll: 0, // 知识卡滚动
    toast: null,
    // Tab2 拖动式装置状态
    t2: {
      magX: 330, dragging: false, grabDX: 0,
      flux: 0, dFlux: 0, intensity: 0,
      mat: 'al', closed: true, pol: 'N',
      theta: 0, omega: 0, auto: false, autoT: 0, inited: false,
      motion: 'hold', res: null,
    },
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, {
      step: 0, boardPlaying: false, boardTimer: 0, boardPol: 'N', phase: 0, ringSwing: 0, ringVel: 0, cardScroll: 0,
    })
    Object.assign(S.current.t1, {
      manual: false, dragging: false, grabDX: 0, magX: 300, vx: 0, prevX: 300,
    })
    Object.assign(S.current.t2, {
      magX: 330, dragging: false, flux: 0, dFlux: 0, intensity: 0,
      mat: 'al', closed: true, pol: 'N', theta: 0, omega: 0, auto: false, autoT: 0, motion: 'hold', inited: false,
    })
    say('参数已复位')
  }

  // ── 布局：舞台铺满整页；Tab1 的卡片画在舞台内右侧 ──────
  function layout(W, H) {
    const PAD = 10
    const top = 10
    // 两个标签页都铺满整个页面
    const stage = { x: PAD, y: top, w: W - PAD * 2, h: H - top - 14 }
    return { W, H, stage }
  }

  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  function arrow(ctx, x1, y1, x2, y2, color, width = 1.8, head = 8) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    const ang = Math.atan2(y2 - y1, x2 - x1)
    ctx.beginPath()
    ctx.moveTo(x2, y2)
    ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42))
    ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42))
    ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  }

  // ══════════════════════════════════════════════════════════
  //  Tab1：磁铁 + 悬挂铝环（对照演示视频：来拒去留 / 增反减同）
  // ══════════════════════════════════════════════════════════
  const FIG = { w: 1040, h: 520 }

  /** 条形磁铁：右端为朝向铝环的一端（pol 决定右端是 N 还是 S） */
  function drawBarMagnet(ctx, mx, my, mw, mh, pol = 'N') {
    const x = mx - mw / 2, y = my - mh / 2, half = mw / 2
    const rightIsN = pol === 'N'
    const gS = ctx.createLinearGradient(0, y, 0, y + mh)
    gS.addColorStop(0, '#4E90CE'); gS.addColorStop(0.35, '#2C6FAF'); gS.addColorStop(1, '#173F6B')
    const gN = ctx.createLinearGradient(0, y, 0, y + mh)
    gN.addColorStop(0, '#EE6B5C'); gN.addColorStop(0.35, '#C62828'); gN.addColorStop(1, '#7E1713')
    ctx.save()
    ctx.shadowColor = 'rgba(20,30,40,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4
    ctx.fillStyle = rightIsN ? gS : gN; ctx.fillRect(x, y, half, mh)
    ctx.fillStyle = rightIsN ? gN : gS; ctx.fillRect(x + half, y, half, mh)
    ctx.restore()
    ctx.strokeStyle = 'rgba(10,20,30,0.45)'; ctx.lineWidth = 1.2
    ctx.strokeRect(x, y, mw, mh)
    setFont(ctx, 22, 'bold'); ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(rightIsN ? 'S' : 'N', x + half / 2, my + 1)
    ctx.fillText(rightIsN ? 'N' : 'S', x + half * 1.5, my + 1)
  }

  /* ────────────────────────────────────────────────────────────
   * 磁感线（示意，与参考图同构）：
   * 每条线都从 N 极面出发、绕过外侧收回 S 极面，按「顶点高度」分层 ——
   * 贴近磁铁的密、远处的疏，轴线方向另有两条一直甩到画外的射线。
   * 只与磁铁尺寸有关，按尺寸缓存；pol 决定左右镜像。
   * ──────────────────────────────────────────────────────────── */
  const FIELD_CACHE = new Map()

  function fieldCurves(mw, mh, room = 360) {
    const key = `${Math.round(mw)}x${Math.round(mh)}x${Math.round(room)}`
    if (FIELD_CACHE.has(key)) return FIELD_CACHE.get(key)
    const L = mw / 2, hh = mh / 2
    // 顶点高度（离轴线的距离）：近处一条挨一条，越远越疏
    const raw = [hh + 12, hh + 30, hh + 54, hh + 86, hh + 128, hh + 180, hh + 242, hh + 320]
    // 按可用高度（离轴线到裁剪框顶）等比压缩：小窗口里回环也不会被拦腰截断
    const base = hh * 1.25
    const topRaw = raw[raw.length - 1]
    const top = Math.max(base + 40, room)
    const apexes = raw.map((A) => base + ((A - base) / (topRaw - base)) * (top - base))
    // 起点沿极面均匀铺开（不是挤在同一点），出射角固定 → 整族严格嵌套、互不相交，
    // 极面上也不会堆成一条竖线。
    const al = (62 * Math.PI) / 180
    const curves = apexes.map((A, k) => {
      const d = Math.min((A / 0.75) / Math.sin(al), 780)
      const y0 = -hh * 0.82 * (k / (apexes.length - 1))
      return {
        p0: [L - 6, y0],
        p1: [L + d * Math.cos(al), y0 - d * Math.sin(al)],
        p2: [-L - d * Math.cos(al), y0 - d * Math.sin(al)],
        p3: [-L + 6, y0],
        apex: A,
      }
    })
    FIELD_CACHE.set(key, curves)
    return curves
  }

  function bezPt(c, t, sg) {
    const u = 1 - t
    const b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t
    const py = b0 * c.p0[1] + b1 * c.p1[1] + b2 * c.p2[1] + b3 * c.p3[1]
    return {
      x: b0 * c.p0[0] + b1 * c.p1[0] + b2 * c.p2[0] + b3 * c.p3[0],
      y: sg * py,
      dx: 3 * u * u * (c.p1[0] - c.p0[0]) + 6 * u * t * (c.p2[0] - c.p1[0]) + 3 * t * t * (c.p3[0] - c.p2[0]),
      dy: sg * (3 * u * u * (c.p1[1] - c.p0[1]) + 6 * u * t * (c.p2[1] - c.p1[1]) + 3 * t * t * (c.p3[1] - c.p2[1])),
    }
  }

  /**
   * 画磁感线（虚线 + 方向箭头）
   * opt.clip：设计坐标下的裁剪框。给了裁剪框时先画到离屏层，
   * 再把四边用「擦除渐变」羽化，场线跑到框外是自然淡出，不会有生硬的截断线。
   */
  let FIELD_LAYER = null

  function drawFieldLines(ctx, mx, my, mw, mh, pol = 'N', alpha = 1, opt = null) {
    const o = opt || {}
    const s = mw / 320
    const L = mw / 2
    const curves = fieldCurves(mw, mh, o.room ? o.room / s : 360)

    // 在「磁铁本地坐标」里把整族场线画完
    const paint = (c) => {
      c.strokeStyle = 'rgba(226,134,50,0.92)'
      c.lineWidth = 1.7; c.lineCap = 'round'
      c.fillStyle = 'rgba(219,122,36,0.95)'
      c.setLineDash([8.5, 5.5])

      const head = (x, y, ux, uy) => {
        const h = 7.4
        c.beginPath(); c.moveTo(x, y)
        c.lineTo(x - ux * h - uy * h * 0.52, y - uy * h + ux * h * 0.52)
        c.lineTo(x - ux * h + uy * h * 0.52, y - uy * h - ux * h * 0.52)
        c.closePath(); c.fill()
      }

      // 发散的场线：极面外呈扇形甩出去的直线（照参考图，去掉指南针）
      // 靠近 N 极的一侧 B 向外、靠 S 极的一侧 B 向里，箭头都顺着 B。
      const RAY = 620
      for (const a of [12, 26, 42, 60, 78]) {
        const th = (a * Math.PI) / 180
        for (const sg of [1, -1]) {
          for (const end of [1, -1]) {          // end=1 从 N 端甩出，-1 从 S 端甩出
            const ux = end * Math.cos(th), uy = sg * Math.sin(th)
            const x0 = end * (L + 3)
            c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + ux * RAY, uy * RAY); c.stroke()
            for (const t of [0.14, 0.32, 0.52]) {
              const px = x0 + ux * RAY * t, py = uy * RAY * t
              head(px, py, end * ux, end * uy)
            }
          }
        }
      }
      // 轴线上的两条射线（中间被磁铁挡住）
      for (const sg of [1, -1]) {
        c.beginPath(); c.moveTo(sg * (L - 2), 0); c.lineTo(sg * (L + 1600), 0); c.stroke()
      }
      // 闭合回环
      for (const cu of curves) {
        for (const sg of [1, -1]) {
          c.beginPath()
          c.moveTo(cu.p0[0], sg * cu.p0[1])
          c.bezierCurveTo(cu.p1[0], sg * cu.p1[1], cu.p2[0], sg * cu.p2[1], cu.p3[0], sg * cu.p3[1])
          c.stroke()
          for (const t of [0.38, 0.56, 0.74]) {
            const q = bezPt(cu, t, sg)
            const len = Math.hypot(q.dx, q.dy) || 1
            head(q.x, q.y, q.dx / len, q.dy / len)   // 曲线走向就是 N→S，即 B 的方向
          }
        }
      }
      c.setLineDash([])
      // 轴线射线的箭头：靠 N 的一侧向外，靠 S 的一侧向里（都指向 +x）
      for (const d of [90, 210]) {
        head(L + d, 0, 1, 0)
        head(-L - d, 0, 1, 0)
      }
    }

    const clip = o.clip
    if (!clip || typeof document === 'undefined') {
      ctx.save()
      ctx.globalAlpha = alpha
      if (clip) { ctx.beginPath(); ctx.rect(clip.x, clip.y, clip.w, clip.h); ctx.clip() }
      ctx.translate(mx, my)
      ctx.scale(pol === 'N' ? s : -s, s)
      paint(ctx)
      ctx.restore()
      return
    }

    // 离屏层（按尺寸复用），四边羽化后再整张贴回来
    const dpr = Math.min(2, Math.max(1, ctx.getTransform ? ctx.getTransform().a : 1))
    const cw = Math.round(clip.w * dpr), ch = Math.round(clip.h * dpr)
    if (!FIELD_LAYER || FIELD_LAYER.cv.width !== cw || FIELD_LAYER.cv.height !== ch) {
      FIELD_LAYER = { cv: document.createElement('canvas') }
      FIELD_LAYER.cv.width = cw; FIELD_LAYER.cv.height = ch
    }
    const c2 = FIELD_LAYER.cv.getContext('2d')
    c2.setTransform(1, 0, 0, 1, 0, 0)
    c2.clearRect(0, 0, cw, ch)
    c2.save()
    c2.scale(dpr, dpr)
    c2.translate(-clip.x, -clip.y)
    c2.translate(mx, my)
    c2.scale(pol === 'N' ? s : -s, s)
    paint(c2)
    c2.restore()

    // 四边擦除羽化：越靠边越透明，场线「飘出画外」而不是被切断
    c2.setTransform(dpr, 0, 0, dpr, 0, 0)
    c2.translate(-clip.x, -clip.y)
    c2.globalCompositeOperation = 'destination-out'
    const F = Math.min(40, clip.w * 0.12, clip.h * 0.16)
    const edges = [
      [clip.x, clip.y, clip.x, clip.y + F, clip.x, clip.y, clip.w, F],                       // 上
      [clip.x, clip.y + clip.h, clip.x, clip.y + clip.h - F, clip.x, clip.y + clip.h - F, clip.w, F], // 下
      [clip.x, clip.y, clip.x + F, clip.y, clip.x, clip.y, F, clip.h],                       // 左
      [clip.x + clip.w, clip.y, clip.x + clip.w - F, clip.y, clip.x + clip.w - F, clip.y, F, clip.h], // 右
    ]
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of edges) {
      const g = c2.createLinearGradient(x0, y0, x1, y1)
      g.addColorStop(0, 'rgba(0,0,0,1)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c2.fillStyle = g
      c2.fillRect(rx, ry, rw, rh)
    }
    c2.globalCompositeOperation = 'source-over'

    ctx.save()
    ctx.globalAlpha = alpha
    ctx.drawImage(FIELD_LAYER.cv, clip.x, clip.y, clip.w, clip.h)
    ctx.restore()
  }

  /**
   * 悬挂铝环：吊点固定在横梁上（(px,py) 不动），环像摆锤一样绕吊点左右摇晃。
   * 局部坐标系里吊点在原点，环心在 (0, arm)。
   */
  function drawRing(ctx, px, py, arm, rx, ry, swing) {
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(-swing)     // canvas 的 y 轴朝下，取负号才能让「正摆角」= 向右偏
    // 吊线：吊点 → 环顶
    ctx.strokeStyle = '#9FB0B8'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, arm - ry); ctx.stroke()
    // 环体（金属渐变）
    for (const [ox, w] of [[-2.6, 5.2]]) {
      ctx.beginPath(); ctx.ellipse(ox, arm, rx, ry, 0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(120,140,150,0.55)'; ctx.lineWidth = w + 2.2; ctx.stroke()
      ctx.beginPath(); ctx.ellipse(ox, arm, rx, ry, 0, 0, Math.PI * 2)
      const g = ctx.createLinearGradient(-rx, arm - ry, rx, arm + ry)
      g.addColorStop(0, '#F4F8FA'); g.addColorStop(0.45, '#B9C8D0'); g.addColorStop(1, '#7E9199')
      ctx.strokeStyle = g; ctx.lineWidth = w; ctx.stroke()
    }
    ctx.restore()
    // 吊点夹头
    ctx.fillStyle = '#8E9EA6'
    ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill()
  }

  /** 环上的感应电流箭头（从磁铁一侧看 CCW → 上端向左、下端向右）；rot 跟随环的摆角 */
  function drawRingCurrent(ctx, cx, cy, rx, ry, ccw, alpha = 1, rot = 0) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(cx, cy); ctx.rotate(-rot)
    const dir = ccw ? -1 : 1
    const arcs = [
      [-Math.PI * 0.72, -Math.PI * 0.18],
      [Math.PI * 0.18, Math.PI * 0.72],
    ]
    for (const [a0, a1] of arcs) {
      const s0 = dir > 0 ? a0 : a1
      const s1 = dir > 0 ? a1 : a0
      ctx.beginPath(); ctx.ellipse(0, 0, rx + 8, ry + 8, 0, s0, s1, dir < 0)
      ctx.strokeStyle = C.tealDark; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke()
      // 箭头在末端
      const ae = s1
      const px = (rx + 8) * Math.cos(ae), py = (ry + 8) * Math.sin(ae)
      const tdx = -(rx + 8) * Math.sin(ae) * dir, tdy = (ry + 8) * Math.cos(ae) * dir
      const len = Math.hypot(tdx, tdy) || 1
      const ux = tdx / len, uy = tdy / len
      const h = 9
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px - ux * h - uy * h * 0.6, py - uy * h + ux * h * 0.6)
      ctx.lineTo(px - ux * h + uy * h * 0.6, py - uy * h - ux * h * 0.6)
      ctx.closePath(); ctx.fillStyle = C.tealDark; ctx.fill()
    }
    ctx.restore()
  }

  /** 环内磁场箭头（水平），len 按强度；标签放在箭头尾部外侧 */
  function drawInnerB(ctx, cx, cy, len, color, dir, label) {
    const x1 = cx - (len / 2) * dir, x2 = cx + (len / 2) * dir
    // 白色描边，避免与环线交叠时看不清
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 8; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x1, cy); ctx.lineTo(x2, cy); ctx.stroke()
    ctx.restore()
    arrow(ctx, x1, cy, x2, cy, color, 3, 11)
    if (label) {
      setFont(ctx, 12.5, 'bold')
      ctx.textAlign = dir > 0 ? 'right' : 'left'
      ctx.textBaseline = 'middle'
      const tx = x1 - dir * 8
      const tw = ctx.measureText(label).width + 10
      ctx.beginPath()
      ctx.roundRect(dir > 0 ? tx - tw + 5 : tx - 5, cy - 9, tw, 18, 4)
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill()
      ctx.fillStyle = color
      ctx.fillText(label, tx, cy + 1)
    }
  }

  /** Tab1 图形区（设计坐标系 1040×520） */
  function drawBoardFigure(ctx, box) {
    const s = S.current
    const step = s.step
    const pol = s.boardPol
    const ph = s.phase          // 0..1 循环
    const my = 250              // 轴线 y
    const magW = 320, magH = 76
    const mxHome = 300
    const ringX = 672, ringY = my
    const ringRx = 28, ringRy = 116
    const ringPivotY = 58                        // 吊点固定在横梁上
    const ringArm = ringY - ringPivotY           // 吊点到环心
    const sc0 = Math.min(box.w / FIG.w, box.h / FIG.h)

    // 磁铁位置：手动拖动优先；否则 step0 往复、step1/2 靠近、step3 远离
    const manual = !!s.t1.manual
    let mx = mxHome
    let near = step === 0 ? Math.sin(ph * Math.PI * 2) >= 0 : step <= 2
    if (manual) {
      mx = s.t1.magX
      near = (s.t1.vx || 0) >= 0
    } else if (step === 0) mx = mxHome + (s.boardPlaying ? 46 * Math.sin(ph * Math.PI * 2) : 0)
    else if (step <= 2) mx = mxHome + 62
    else mx = mxHome - 34

    canvasRef.current._t1mx = mx
    canvasRef.current._t1map = {
      x0: box.x + (box.w - FIG.w * sc0) / 2,
      y0: box.y + (box.h - FIG.h * sc0) / 2,
      sc: sc0,
    }
    // 环的摆角：吊点不动，环（连同吊线）绕吊点左右摇晃；靠近被推开（右）、远离被吸回（左）
    const swing = ((s.ringSwing || 0) * Math.PI) / 180
    const ringCX = ringX + Math.sin(swing) * ringArm
    const ringCY = ringPivotY + Math.cos(swing) * ringArm

    ctx.save()
    ctx.translate(box.x, box.y)
    const sc = sc0
    ctx.translate((box.w - FIG.w * sc) / 2, (box.h - FIG.h * sc) / 2)
    ctx.scale(sc, sc)

    // 顶部支架横梁
    ctx.strokeStyle = '#B7C6CD'; ctx.lineWidth = 6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ringX - 116, 54); ctx.lineTo(ringX + 74, 54); ctx.stroke()
    ctx.strokeStyle = '#D6E0E4'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(ringX - 116, 58); ctx.lineTo(ringX + 74, 58); ctx.stroke()

    // 磁感线（在磁铁下层，虚线偶极场；超出图形区就断开）
    drawFieldLines(ctx, mx, my, magW, magH, pol, 1, {
      clip: { x: 4, y: 66, w: 740, h: 402 }, room: my - 66 - 8,
    })

    // 铝环：吊点在横梁上固定，环左右摇晃
    drawRing(ctx, ringX, ringPivotY, ringArm, ringRx, ringRy, swing)

    // 磁铁
    drawBarMagnet(ctx, mx, my, magW, magH, pol)
    // 磁铁标签（白底药丸，压住穿过的磁感线）
    setFont(ctx, 12.5, 'bold')
    {
      const lb = '条形磁铁'
      const tw = ctx.measureText(lb).width + 16
      const ly = my + magH / 2 + 16
      ctx.beginPath(); ctx.roundRect(mx - tw / 2, ly - 9, tw, 20, 7)
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill()
      ctx.fillStyle = '#7A8790'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, mx, ly + 1)
    }
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#8A5A2B'
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
    ctx.fillText('悬挂铝环', ringX - 16, ringPivotY + 46)

    // 运动方向箭头
    if (manual || step === 0 || step === 3) {
      const moving = manual ? Math.abs(s.t1.vx || 0) > 15 : true
      const dir = manual ? (near ? 1 : -1) : (step === 3 ? -1 : (near ? 1 : -1))
      if (moving) {
        const from = mx + dir * (magW / 2 + 16)
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 9; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(from, my - magH / 2 - 46); ctx.lineTo(from + dir * 56, my - magH / 2 - 46); ctx.stroke(); ctx.restore()
        arrow(ctx, from, my - magH / 2 - 46, from + dir * 56, my - magH / 2 - 46, C.gold, 2.6, 10)
        setFont(ctx, 12, 'bold'); ctx.fillStyle = '#B07E1E'
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
        ctx.fillText(dir > 0 ? '靠近' : '远离', from + dir * 27, my - magH / 2 - 52)
      }
    }

    // 拖动把手（提示可以手动移动磁铁）
    if (manual || step === 0) {
      const hx = mx, hy = my - magH / 2 - 26
      const lb = s.t1.dragging ? '⇄ 拖动中' : '⇄ 拖动磁铁'
      setFont(ctx, 11.5, 'bold')
      const tw = ctx.measureText(lb).width + 20
      ctx.beginPath(); ctx.roundRect(hx - tw / 2, hy - 11, tw, 22, 8)
      ctx.fillStyle = s.t1.dragging ? 'rgba(18,166,155,0.95)' : 'rgba(255,255,255,0.92)'
      ctx.fill()
      ctx.strokeStyle = s.t1.dragging ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      ctx.fillStyle = s.t1.dragging ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, hx, hy + 1)
    }

    // ── 按步骤叠加标注（右侧说明区，x 从 ringX+96 起） ──
    const annX = ringX + 96
    if (manual) {
      // 手动拖动：现场把「Φ 变化 → B′ → 电流 → 安培力」四步连起来
      const vx = s.t1.vx || 0
      const moving = Math.abs(vx) > 15
      const res = lenzJudge({ polarity: pol, motion: !moving ? 'hold' : (vx > 0 ? 'approach' : 'leave') })
      const origB = pol === 'N' ? 1 : -1
      const inc = res.fluxChange === '增加'
      drawInnerB(ctx, ringCX + 6, ringCY - 34, 84, 'rgba(198,40,40,0.92)', origB, 'B 原磁场')
      if (moving) {
        drawInnerB(ctx, ringCX + 6, ringCY + 40, 84, inc ? C.tealDark : C.blue, res.inducedB, inc ? 'B′ 反向' : 'B′ 同向')
        drawRingCurrent(ctx, ringCX, ringCY, ringRx, ringRy, res.inducedCurrent === 'CCW', Math.min(1, 0.5 + Math.abs(vx) / 240), swing)
        arrow(ctx, ringCX + ringRx + 14, ringCY + 44, ringCX + ringRx + 14 + (vx > 0 ? 54 : -54), ringCY + 44, vx > 0 ? C.red : C.blue, 2.8, 11)
      }
      setFont(ctx, 16, 'bold')
      ctx.fillStyle = !moving ? C.sub : (inc ? C.red : C.blue)
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(moving ? `${vx > 0 ? '靠近' : '远离'} → Φ ${inc ? '增大 ↑' : '减小 ↓'}` : '磁铁静止 → Φ 不变', annX, ringY - 58)
      setFont(ctx, 13.5, 'bold'); ctx.fillStyle = !moving ? C.sub : (inc ? C.tealDark : C.blue)
      ctx.fillText(moving ? (inc ? 'B′ 与 B 反向 ⇒ 增反' : 'B′ 与 B 同向 ⇒ 减同') : '无感应电动势、无安培力', annX, ringY - 30)
      setFont(ctx, 13.5, 'bold'); ctx.fillStyle = !moving ? C.sub : (vx > 0 ? C.red : C.blue)
      ctx.fillText(moving ? (vx > 0 ? '安培力把环推开（来拒）' : '安培力把环吸回（去留）') : '环自然下垂', annX, ringY - 4)
    } else if (step === 0) {
      // 现象：来拒 / 去留
      const rep = near
      setFont(ctx, 16, 'bold'); ctx.fillStyle = rep ? C.red : C.blue
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(rep ? '环被推开' : '环被吸回', annX, ringY - 58)
      setFont(ctx, 13.5); ctx.fillStyle = C.ink
      ctx.fillText(rep ? '磁铁靠近 → 环远离' : '磁铁远离 → 环靠近', annX, ringY - 30)
      setFont(ctx, 13.5, 'bold'); ctx.fillStyle = rep ? C.red : C.blue
      ctx.fillText(rep ? '（来拒）' : '（去留）', annX, ringY - 6)
      arrow(ctx, ringCX + ringRx + 16, ringCY + 34, ringCX + ringRx + 16 + (rep ? 58 : -58), ringCY + 34, rep ? C.red : C.blue, 2.8, 11)
    } else if (step === 1) {
      // Φ 增 → B′ 反向
      const origB = pol === 'N' ? 1 : -1
      drawInnerB(ctx, ringCX + 6, ringCY - 34, 84, 'rgba(198,40,40,0.92)', origB, 'B 原磁场')
      drawInnerB(ctx, ringCX + 6, ringCY + 34, 84, C.tealDark, -origB, 'B′ 感应磁场')
      setFont(ctx, 14.5, 'bold'); ctx.fillStyle = C.red
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('靠近 → Φ 增大', annX, ringY - 58)
      setFont(ctx, 14.5, 'bold'); ctx.fillStyle = C.tealDark
      ctx.fillText('B′ 与 B 反向', annX, ringY - 32)
      setFont(ctx, 13); ctx.fillStyle = C.sub
      ctx.fillText('⇒ 增反', annX, ringY - 8)
      setFont(ctx, 12.5); ctx.fillStyle = C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText('穿过环的磁感线变多 → Φ ↑', ringX, ringY + ringRy + 18)
    } else if (step === 2) {
      // 右手螺旋定则 → 电流方向
      const res = lenzJudge({ polarity: pol, motion: 'approach', closed: true })
      drawRingCurrent(ctx, ringCX, ringCY, ringRx, ringRy, res.inducedCurrent === 'CCW', 1, swing)
      drawInnerB(ctx, ringCX, ringCY + 42, 84, C.tealDark, res.inducedB, 'B′')
      setFont(ctx, 14.5, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('拇指指 B′', annX, ringY - 58)
      ctx.fillText('四指绕向 = 电流', annX, ringY - 32)
      setFont(ctx, 13.5, 'bold'); ctx.fillStyle = C.ink
      ctx.fillText(res.inducedCurrent === 'CCW' ? '从磁铁侧看：逆时针 ↺' : '从磁铁侧看：顺时针 ↻', annX, ringY - 4)
    } else {
      // 安培力：来拒 / 去留 + 增缩减扩
      const resL = lenzJudge({ polarity: pol, motion: 'leave', closed: true })
      setFont(ctx, 14.5, 'bold'); ctx.fillStyle = C.red
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('远离 → Φ 减小', annX, ringY - 58)
      setFont(ctx, 14.5, 'bold'); ctx.fillStyle = C.blue
      ctx.fillText('B′ 与 B 同向（减同）', annX, ringY - 32)
      setFont(ctx, 14.5, 'bold'); ctx.fillStyle = C.red
      ctx.fillText('安培力把环拉回 → 去留', annX, ringY - 6)
      drawInnerB(ctx, ringCX, ringCY + 42, 84, C.blue, resL.inducedB, 'B′ 同向')
    }

    // 底部一句话
    // 窄屏（手机横屏）图区高度紧、底部被步骤条占满，这句会压在按钮上：省略（顶部 purpose 已说明）
    if (box.w >= 560) {
      setFont(ctx, 13.5, 'bold'); ctx.fillStyle = '#37474F'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      const tips = [
        '现象版：靠近就推开、远离就吸回 —— 俗称「渣男定律」，本质是感应电流在阻碍磁通量的变化',
        '第一步：Φ 增大 → 感应磁场 B′ 与原磁场反向（增反）；Φ 减小 → 同向（减同）',
        '第二步：右手握住铝环，拇指指向 B′，四指环绕方向就是感应电流方向',
        '第三步：再由安培力判断环的受力 —— 靠近被斥、远离被吸，与「来拒去留」完全吻合',
      ]
      ctx.fillText(manual
        ? '手动版：拖磁铁 → Φ 变化 → B′ 阻碍变化 → 感应电流 → 安培力把环推开 / 吸回，松开手环自然下垂'
        : tips[step], FIG.w / 2, FIG.h - 40)
    }
    ctx.restore()
  }

  /** 底部步骤条 + 控制按钮 */
  function drawBoardBar(ctx, box) {
    const s = S.current
    // 窄屏（手机横屏）放不下长标签：换短标签 + 收窄控制区，按钮仍按可用宽均分
    const narrow = box.w < 560
    const y = box.y + box.h - 34
    const steps = narrow
      ? ['① 来拒去留', '② 增反减同', '③ 右手定则', '④ 安培力']
      : ['① 现象：来拒去留', '② 增反减同', '③ 右手定则定电流', '④ 安培力验证']
    const gap = narrow ? 4 : 8
    const ctrlW = narrow ? 150 : 210
    const bw = (box.w - ctrlW - gap * (steps.length + 1)) / steps.length
    const fsLb = narrow ? 10.5 : 12
    steps.forEach((lb, i) => {
      const x = box.x + i * (bw + gap)
      const on = !s.t1.manual && s.step === i
      ctx.beginPath(); ctx.roundRect(x, y, bw, 30, 8)
      ctx.fillStyle = on ? C.teal : '#F4F9FA'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, fsLb, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, x + bw / 2, y + 16)
      pushArea({ n: `boardStep:${i}`, x, y, w: bw, h: 30, onClick: () => { s.step = i; s.boardPlaying = false; s.phase = 0; s.t1.manual = false; s.t1.vx = 0; scrollCardToStep(i) } })
    })
    // 控制按钮
    const cx0 = box.x + box.w - ctrlW
    const bw2 = (ctrlW - gap * 2) / 3
    const plays = [
      [s.boardPlaying ? (narrow ? '⏸ 暂停' : '⏸ 暂停') : '▶ 播放', () => { s.t1.manual = false; s.t1.vx = 0; s.boardPlaying = !s.boardPlaying; s.boardTimer = 0 }],
      ['↺ 重放', () => { s.t1.manual = false; s.t1.vx = 0; s.step = 0; s.phase = 0; s.boardPlaying = true; s.boardTimer = 0; scrollCardToStep(0) }],
      [`磁极 ${s.boardPol}`, () => { s.boardPol = s.boardPol === 'N' ? 'S' : 'N' }],
    ]
    plays.forEach(([lb, fn], i) => {
      const x = cx0 + i * (bw2 + gap)
      ctx.beginPath(); ctx.roundRect(x, y, bw2, 30, 8)
      ctx.fillStyle = i === 0 ? C.tealDark : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = i === 0 ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, fsLb, 'bold'); ctx.fillStyle = i === 0 ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, x + bw2 / 2, y + 16)
      pushArea({ n: `boardBtn:${i}`, x, y, w: bw2, h: 30, onClick: fn })
    })
  }

  function drawBoard(ctx, A) {
    const cardW = clamp(A.stage.w * 0.285, 330, 440)
    const card = { x: A.stage.x + A.stage.w - cardW - 12, y: A.stage.y + 12, w: cardW, h: A.stage.h - 24 }
    const box = {
      x: A.stage.x + 12, y: A.stage.y + 12,
      w: A.stage.w - cardW - 36, h: A.stage.h - 24,
    }
    drawBoardFigure(ctx, box)
    drawBoardBar(ctx, { ...box, y: box.y, h: box.h })
    const out = drawKnowledgeCard(ctx, card, BOARD_SECTIONS, {
      title: '📖 楞次定律知识',
      scroll: S.current.cardScroll,
      touch: card.w < 380 && typeof window !== 'undefined' && window.innerWidth < 980,
    })
    canvasRef.current._cardBox = out
      ? {
        x: card.x, y: card.y + 2, w: card.w, h: out.cardH,
        maxScroll: out.maxScroll, scroll: out.scroll,
        sectionYs: out.sectionYs || [],
      }
      : null
  }

  // ══════════════════════════════════════════════════════════
  //  Tab2：拖动磁铁 · 悬挂环（铜 / 铝 / 塑料 对照）
  // ══════════════════════════════════════════════════════════
  const FIG2 = { w: 1200, h: 640 }
  const T2 = {
    axisY: 230, magW: 320, magH: 84,
    magHome: 300, magMin: 170, magMax: 404,
    ringX: 610, ringRx: 36, ringRy: 150, strLen: 4, pivotY: 76,
    armY: 76, rodX: 760, baseY: 520,
  }
  const MATS = {
    cu: { name: '铜环', cond: 1, g0: '#FFE3C2', g1: '#C9782F', g2: '#8A4A16' },
    al: { name: '铝环', cond: 0.55, g0: '#F8FCFE', g1: '#BAC9D1', g2: '#7E9199' },
    pe: { name: '塑料环', cond: 0, g0: '#EAF4FF', g1: '#A6C9EA', g2: '#6D9BC9' },
  }

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }

  /** 铁架台（底座 + 立杆 + 横臂 + 夹头） */
  function drawT2Stand(ctx) {
    const { rodX, armY, baseY, ringX } = T2
    ctx.beginPath(); ctx.ellipse(rodX, baseY, 72, 13, 0, 0, Math.PI * 2)
    const gb = ctx.createLinearGradient(0, baseY - 13, 0, baseY + 13)
    gb.addColorStop(0, '#6A7C86'); gb.addColorStop(0.45, '#455761'); gb.addColorStop(1, '#2B3941')
    ctx.fillStyle = gb; ctx.fill()
    ctx.strokeStyle = 'rgba(18,28,34,0.4)'; ctx.lineWidth = 1; ctx.stroke()

    const gr = ctx.createLinearGradient(rodX - 7, 0, rodX + 7, 0)
    gr.addColorStop(0, '#8C9BA3'); gr.addColorStop(0.32, '#E6EDF1')
    gr.addColorStop(0.68, '#9EAEB6'); gr.addColorStop(1, '#68787F')
    ctx.fillStyle = gr
    ctx.fillRect(rodX - 6, armY, 12, baseY - armY)
    ctx.beginPath(); ctx.roundRect(ringX - 22, armY - 5, rodX - ringX + 28, 10, 5); ctx.fill()
    ctx.fillStyle = '#3A4A53'
    ctx.beginPath(); ctx.roundRect(rodX - 13, armY - 10, 26, 20, 4); ctx.fill()
    ctx.fillStyle = '#8E9EA6'; ctx.beginPath(); ctx.roundRect(rodX - 4, armY - 6, 8, 12, 3); ctx.fill()
  }

  /** 悬挂环：绕横臂吊点旋转；开口环的缺口朝磁铁一侧 */
  function drawHangRing(ctx, matKey, theta, closed) {
    const m = MATS[matKey] || MATS.al
    const { ringX, pivotY, ringRx, ringRy, strLen } = T2
    const cy = strLen + ringRy
    ctx.save()
    ctx.translate(ringX, pivotY)
    ctx.rotate(theta)
    ctx.strokeStyle = '#A9B7BE'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, strLen + 2); ctx.stroke()
    const a0 = closed ? 0 : Math.PI * 0.68
    const a1 = closed ? Math.PI * 2 : Math.PI * 1.32
    ctx.beginPath(); ctx.ellipse(0, cy, ringRx, ringRy, 0, a0, a1)
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(90,110,120,0.30)'; ctx.lineWidth = 12; ctx.stroke()
    const g = ctx.createLinearGradient(-ringRx, 0, ringRx, cy * 2)
    g.addColorStop(0, m.g0); g.addColorStop(0.45, m.g1); g.addColorStop(1, m.g2)
    ctx.strokeStyle = g; ctx.lineWidth = 8; ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#8E9EA6'
    ctx.beginPath(); ctx.arc(ringX, pivotY - 4, 3.6, 0, Math.PI * 2); ctx.fill()
  }

  /** 左下：一句话现象提示（随状态变化） */
  function drawT2Caption(ctx, t2) {
    const _res = t2.res || {}
    const hold = t2.motion === 'hold'
    const away = t2.theta < -0.015
    const back = t2.theta > 0.015
    let main, sub, col
    if (hold) {
      main = Math.abs(t2.theta) < 0.015 ? '磁铁静止：Φ 不变，环也静止' : '磁铁停下：电流立即消失，环靠惯性摆动'
      sub = '楞次定律只对「正在变化」的磁通量起作用'
      col = C.sub
    } else if (t2.motion === 'approach') {
      main = '靠近 → Φ 增大 → 环被推开（来拒）'
      sub = 'B′ 与原磁场反向（增反），安培力把环往外顶'
      col = C.red
    } else {
      main = '远离 → Φ 减小 → 环被吸回（去留）'
      sub = 'B′ 与原磁场同向（减同），安培力把环往回拉'
      col = C.blue
    }
    if (t2.mat === 'pe') {
      main = '塑料环不导电 → 无感应电流 → 环纹丝不动'
      sub = '换成铜环 / 铝环再试一次，对比一下'
      col = '#8A5A2B'
    } else if (!t2.closed) {
      main = '环开口 → 有感应电动势、没有电流 → 也没有受力'
      sub = '把环合上（闭合），环才会动'
      col = '#8A5A2B'
    }
    const x = 60, y = 424
    setFont(ctx, 19, 'bold'); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(main, x, y)
    setFont(ctx, 13.5); ctx.fillStyle = C.sub
    ctx.fillText(sub, x, y + 32)
    if (away || back) {
      setFont(ctx, 13, 'bold'); ctx.fillStyle = away ? C.red : C.blue
      ctx.fillText(away ? '环的摆动方向：远离磁铁 ↗' : '环的摆动方向：朝向磁铁 ↖', x, y + 58)
    }
  }

  /** 右侧上：实时读数 */
  function drawT2Readout(ctx, t2) {
    const x = 838, y = 70, w = 338, h = 238
    rr(ctx, x, y, w, h, 12)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    const m = MATS[t2.mat] || MATS.al
    setFont(ctx, 14, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('实时读数', x + 16, y + 20)
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
    ctx.fillText(`${m.name} · ${t2.closed ? '闭合' : '开口'}`, x + w - 16, y + 20)
    ctx.beginPath(); ctx.moveTo(x + 14, y + 34); ctx.lineTo(x + w - 14, y + 34)
    ctx.strokeStyle = '#EDF2F4'; ctx.lineWidth = 1; ctx.stroke()

    const res = t2.res || {}
    const hold = t2.motion === 'hold'
    const rows = [
      ['Φ 磁通量', hold ? '不变' : t2.motion === 'approach' ? '增加 ↑' : '减小 ↓', hold ? C.sub : t2.motion === 'approach' ? C.red : C.blue],
      ['B′ 感应磁场', res.inducedB == null ? '—' : res.inducedB > 0 ? '向右 →' : '向左 ←', C.tealDark],
      ['I 感应电流', res.inducedCurrent == null
        ? (t2.mat === 'pe' ? '无（不导电）' : t2.closed ? '无' : '无（环开口）')
        : res.inducedCurrent === 'CCW' ? '逆时针 ↺' : '顺时针 ↻', C.tealDark],
      ['F 环受力', res.forceLabel || '—', res.force === 'repel' ? C.red : res.force === 'attract' ? C.blue : C.sub],
      ['环的状态', Math.abs(t2.theta) < 0.012 ? '静止'
        : t2.theta < 0 ? '被推开（来拒）' : '向磁铁摆回（去留）',
        Math.abs(t2.theta) < 0.012 ? C.sub : t2.theta < 0 ? C.red : C.blue],
    ]
    rows.forEach(([k, v, col], i) => {
      const ry = y + 54 + i * 28
      setFont(ctx, 12.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(k, x + 16, ry)
      setFont(ctx, 13, 'bold'); ctx.fillStyle = col; ctx.textAlign = 'right'
      ctx.fillText(v, x + w - 16, ry)
    })
    const by = y + h - 30, bx = x + 16, bw = w - 96
    setFont(ctx, 12); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('电流强度', bx, by - 12)
    rr(ctx, bx, by, bw, 8, 4); ctx.fillStyle = '#E8EFF2'; ctx.fill()
    const p = clamp(t2.intensity || 0, 0, 1)
    if (p > 0.01) {
      rr(ctx, bx, by, Math.max(6, bw * p), 8, 4)
      const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0)
      gg.addColorStop(0, '#7FC9C2'); gg.addColorStop(1, C.tealDark)
      ctx.fillStyle = gg; ctx.fill()
    }
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
    ctx.fillText(`${Math.round(p * 100)}%`, x + w - 16, by + 3)
  }

  /** 右侧下：四象限记录（当前状态高亮） */
  function drawT2QuadTable(ctx, t2) {
    const x = 838, y = 322, w = 338, h = 238
    rr(ctx, x, y, w, h, 12)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 14, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('四象限规律记录', x + 16, y + 20)
    ctx.beginPath(); ctx.moveTo(x + 14, y + 34); ctx.lineTo(x + w - 14, y + 34)
    ctx.strokeStyle = '#EDF2F4'; ctx.lineWidth = 1; ctx.stroke()

    const colX = [16, 68, 118, 166, 222]
    const head = ['磁极', '运动', 'Φ', '电流', '受力']
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    head.forEach((hd, i) => ctx.fillText(hd, x + colX[i], y + 50))

    lenzTable().forEach((r, i) => {
      const ry = y + 76 + i * 36
      const active = r.pol === t2.pol && r.motion === t2.motion
      if (active) {
        rr(ctx, x + 8, ry - 16, w - 16, 32, 7)
        ctx.fillStyle = 'rgba(18,166,155,0.12)'; ctx.fill()
      }
      const cells = [
        `${r.pol} 极`,
        r.motion === 'approach' ? '靠近' : '远离',
        r.fluxChange === '增加' ? '↑' : '↓',
        r.currentSymbol,
        r.force === 'repel' ? '来拒' : '去留',
      ]
      cells.forEach((v, k) => {
        setFont(ctx, 12.5, active ? 'bold' : ''); ctx.fillStyle = active ? C.tealDark : C.ink
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
        ctx.fillText(v, x + colX[k], ry)
      })
    })
    setFont(ctx, 11.5); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('拖动磁铁，当前状态自动高亮', x + 16, y + h - 16)
  }

  /** 底部控制条（设计坐标内） */
  function drawT2Bar(ctx, t2, P) {
    const x = 24, y = 592, h = 36, w = FIG2.w - 48
    rr(ctx, x, y, w, h, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.98)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()

    const sy = y + 6, sh = 24
    const seg = (sx, sw, items, cur, onPick, name) => {
      const gap = 6
      const bw = (sw - gap * (items.length - 1)) / items.length
      items.forEach(([k, lb], i) => {
        const px = sx + i * (bw + gap)
        const on = cur === k
        rr(ctx, px, sy, bw, sh, 7)
        ctx.fillStyle = on ? C.teal : '#F2F7F9'; ctx.fill()
        ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
        setFont(ctx, 12.5, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(lb, px + bw / 2, sy + sh / 2 + 1)
        pushArea({ n: `${name}:${k}`, ...P(px, sy, bw, sh), onClick: () => onPick(k) })
      })
      return sx + sw
    }
    const label = (lx, text, lw) => {
      setFont(ctx, 12); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(text, lx, sy + sh / 2)
      return lx + lw
    }

    let cx = x + 14
    cx = seg(label(cx, '环材质', 44), 190, [['cu', '铜'], ['al', '铝'], ['pe', '塑料']], t2.mat, (k) => {
      const t = S.current.t2
      t.mat = k; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say(k === 'pe' ? '塑料环：不导电，无感应电流、无受力' : `${MATS[k].name}：导电，可产生感应电流`)
    }, 't2mat') + 22
    cx = seg(label(cx, '回路', 36), 148, [[true, '闭合'], [false, '开口']], t2.closed, (k) => {
      const t = S.current.t2
      t.closed = k; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say(k ? '环闭合：可形成感应电流' : '环开口：有电动势、无电流、无受力')
    }, 't2closed') + 20
    cx = seg(label(cx, '磁极', 36), 148, [['N', 'N 极'], ['S', 'S 极']], t2.pol, (k) => {
      S.current.t2.pol = k
    }, 't2pol') + 24

    const btn = (bx, bw, lb, on, fn, name) => {
      rr(ctx, bx, sy, bw, sh, 7)
      ctx.fillStyle = on ? C.tealDark : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12.5, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, bx + bw / 2, sy + sh / 2 + 1)
      pushArea({ n: name, ...P(bx, sy, bw, sh), onClick: fn })
    }
    btn(cx, 132, t2.auto ? '⏸ 停止演示' : '▶ 自动演示', !!t2.auto, () => {
      const t = S.current.t2
      t.auto = !t.auto; t.autoT = 0
      say(t.auto ? '自动演示：磁铁来回靠近 / 远离' : '已停止自动演示')
    }, 't2auto')
    btn(cx + 142, 92, '↺ 复位', false, () => {
      const t = S.current.t2
      t.magX = T2.magHome; t.auto = false; t.autoT = 0
      t.theta = 0; t.omega = 0; t.dFlux = 0; t.intensity = 0; t.inited = false
    }, 't2reset')

    setFont(ctx, 12); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('👆 拖动磁铁试试', cx + 250, sy + sh / 2)
  }

  // ── 手机横屏紧凑版：左装置卡 + 右数据栏 + 底部控制条（全部 CSS 坐标，字号可读、热区可点） ──
  function drawT2ReadoutCompact(ctx, t2, R) {
    const { x, y, w, h } = R
    rr(ctx, x, y, w, h, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    const m = MATS[t2.mat] || MATS.al
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('实时读数', x + 10, y + 14)
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
    ctx.fillText(`${m.name} · ${t2.closed ? '闭合' : '开口'}`, x + w - 10, y + 14)
    const res = t2.res || {}
    const hold = t2.motion === 'hold'
    const rows = [
      ['Φ 磁通量', hold ? '不变' : t2.motion === 'approach' ? '增加 ↑' : '减小 ↓', hold ? C.sub : t2.motion === 'approach' ? C.red : C.blue],
      ['B′ 感应磁场', res.inducedB == null ? '—' : res.inducedB > 0 ? '向右 →' : '向左 ←', C.tealDark],
      ['I 感应电流', res.inducedCurrent == null
        ? (t2.mat === 'pe' ? '无（不导电）' : t2.closed ? '无' : '无（开口）')
        : res.inducedCurrent === 'CCW' ? '逆时针 ↺' : '顺时针 ↻', C.tealDark],
      ['F 环受力', res.forceLabel || '—', res.force === 'repel' ? C.red : res.force === 'attract' ? C.blue : C.sub],
      ['环的状态', Math.abs(t2.theta) < 0.012 ? '静止'
        : t2.theta < 0 ? '被推开（来拒）' : '向磁铁摆回（去留）',
        Math.abs(t2.theta) < 0.012 ? C.sub : t2.theta < 0 ? C.red : C.blue],
    ]
    const rh = (h - 26 - 20) / rows.length
    rows.forEach(([k, v, col], i) => {
      const ry = y + 26 + rh * (i + 0.5)
      setFont(ctx, 10.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(k, x + 10, ry)
      setFont(ctx, 10.5, 'bold'); ctx.fillStyle = col; ctx.textAlign = 'right'
      ctx.fillText(v, x + w - 10, ry)
    })
    const by = y + h - 15, bw = w - 56
    rr(ctx, x + 10, by, bw, 6, 3); ctx.fillStyle = '#E8EFF2'; ctx.fill()
    const p = clamp(t2.intensity || 0, 0, 1)
    if (p > 0.01) {
      rr(ctx, x + 10, by, Math.max(5, bw * p), 6, 3)
      const gg = ctx.createLinearGradient(x + 10, 0, x + 10 + bw, 0)
      gg.addColorStop(0, '#7FC9C2'); gg.addColorStop(1, C.tealDark)
      ctx.fillStyle = gg; ctx.fill()
    }
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
    ctx.fillText(`${Math.round(p * 100)}%`, x + w - 10, by + 3)
  }

  function drawT2QuadCompact(ctx, t2, R) {
    const { x, y, w, h } = R
    rr(ctx, x, y, w, h, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('四象限规律记录', x + 10, y + 13)
    const k = w / 338
    const colX = [16, 68, 118, 166, 222].map((v) => Math.round(v * k))
    const head = ['磁极', '运动', 'Φ', '电流', '受力']
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    head.forEach((hd, i) => ctx.fillText(hd, x + colX[i], y + 30))
    const rh = (h - 40 - 14) / 4
    lenzTable().forEach((r, i) => {
      const ry = y + 40 + rh * (i + 0.5)
      const active = r.pol === t2.pol && r.motion === t2.motion
      if (active) {
        rr(ctx, x + 6, ry - rh / 2 + 1, w - 12, rh - 2, 6)
        ctx.fillStyle = 'rgba(18,166,155,0.12)'; ctx.fill()
      }
      const cells = [
        `${r.pol} 极`,
        r.motion === 'approach' ? '靠近' : '远离',
        r.fluxChange === '增加' ? '↑' : '↓',
        r.currentSymbol,
        r.force === 'repel' ? '来拒' : '去留',
      ]
      cells.forEach((v, kk) => {
        setFont(ctx, 10.5, active ? 'bold' : ''); ctx.fillStyle = active ? C.tealDark : C.ink
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
        ctx.fillText(v, x + colX[kk], ry)
      })
    })
    setFont(ctx, 9.5); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('拖动磁铁，当前状态自动高亮', x + 10, y + h - 9)
  }

  function drawT2BarCompact(ctx, t2, R) {
    const { x, y, w, h } = R
    rr(ctx, x, y, w, h, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.98)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    const bh = h - 6, by = y + 3
    let cx = x + 8
    const lab = (t) => {
      setFont(ctx, 10.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(t, cx, by + bh / 2)
      cx += 28
    }
    const chip = (bw, lb, on, fn, name) => {
      rr(ctx, cx, by, bw, bh, 6)
      ctx.fillStyle = on ? C.teal : '#F2F7F9'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 10.5, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, cx + bw / 2, by + bh / 2 + 0.5)
      pushArea({ n: name, x: cx, y: by, w: bw, h: bh, onClick: fn })
      cx += bw + 5
    }
    const btn = (bw, lb, on, fn, name) => {
      rr(ctx, cx, by, bw, bh, 6)
      ctx.fillStyle = on ? C.tealDark : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 10.5, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, cx + bw / 2, by + bh / 2 + 0.5)
      pushArea({ n: name, x: cx, y: by, w: bw, h: bh, onClick: fn })
      cx += bw + 5
    }
    lab('材质')
    chip(46, '铜', t2.mat === 'cu', () => {
      const t = S.current.t2
      t.mat = 'cu'; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say('铜环：导电，可产生感应电流')
    }, 't2mat:cu')
    chip(46, '铝', t2.mat === 'al', () => {
      const t = S.current.t2
      t.mat = 'al'; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say('铝环：导电，可产生感应电流')
    }, 't2mat:al')
    chip(46, '塑料', t2.mat === 'pe', () => {
      const t = S.current.t2
      t.mat = 'pe'; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say('塑料环：不导电，无感应电流、无受力')
    }, 't2mat:pe')
    lab('回路')
    chip(50, '闭合', t2.closed, () => {
      const t = S.current.t2
      t.closed = true; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say('环闭合：可形成感应电流')
    }, 't2closed:true')
    chip(50, '开口', !t2.closed, () => {
      const t = S.current.t2
      t.closed = false; t.theta = 0; t.omega = 0; t.intensity = 0; t.dFlux = 0
      say('环开口：有电动势、无电流、无受力')
    }, 't2closed:false')
    lab('磁极')
    chip(44, 'N 极', t2.pol === 'N', () => { S.current.t2.pol = 'N' }, 't2pol:N')
    chip(44, 'S 极', t2.pol === 'S', () => { S.current.t2.pol = 'S' }, 't2pol:S')
    btn(78, t2.auto ? '⏸ 停止' : '▶ 自动演示', !!t2.auto, () => {
      const t = S.current.t2
      t.auto = !t.auto; t.autoT = 0
      say(t.auto ? '自动演示：磁铁来回靠近 / 远离' : '已停止自动演示')
    }, 't2auto')
    btn(56, '↺ 复位', false, () => {
      const t = S.current.t2
      t.magX = T2.magHome; t.auto = false; t.autoT = 0
      t.theta = 0; t.omega = 0; t.dFlux = 0; t.intensity = 0; t.inited = false
      say('已复位')
    }, 't2reset')
    if (cx + 96 < x + w) {
      setFont(ctx, 10); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('👆 拖动磁铁试试', cx + 4, by + bh / 2)
    }
  }

  /** Tab2 手机横屏紧凑版 */
  function drawDeviceCompact(ctx, A) {
    const t2 = S.current.t2
    const st = A.stage
    const barH = 32
    const gap = 8
    const palW = clamp(st.w * 0.335, 246, 292)
    const devRect = { x: st.x, y: st.y, w: st.w - palW - gap, h: st.h - barH - gap }
    const barRect = { x: st.x, y: st.y + st.h - barH, w: st.w, h: barH }
    const px = st.x + devRect.w + gap
    const readRect = { x: px, y: st.y, w: palW, h: Math.round((st.h - barH - gap) * 0.52) }
    const quadRect = { x: px, y: st.y + readRect.h + 6, w: palW, h: st.h - barH - gap - readRect.h - 6 }

    // 左：装置卡
    rr(ctx, devRect.x, devRect.y, devRect.w, devRect.h, 12)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()

    const DEV = { x: -10, y: 22, w: 848, h: 522 }
    const sc = Math.min(devRect.w / DEV.w, devRect.h / DEV.h)
    const x0 = devRect.x + (devRect.w - DEV.w * sc) / 2 - DEV.x * sc
    const y0 = devRect.y + (devRect.h - DEV.h * sc) / 2 - DEV.y * sc
    canvasRef.current._t2map = { x0, y0, sc }
    ctx.save()
    ctx.translate(x0, y0); ctx.scale(sc, sc)
    drawFieldLines(ctx, t2.magX, T2.axisY, T2.magW, T2.magH, t2.pol, 0.95, {
      clip: { x: 4, y: 94, w: 802, h: 306 }, room: T2.axisY - 94 - 8,
    })
    drawT2Stand(ctx)
    drawHangRing(ctx, t2.mat, t2.theta, t2.closed)
    drawBarMagnet(ctx, t2.magX, T2.axisY, T2.magW, T2.magH, t2.pol)
    // 标签用 CSS 字号（÷sc 换回设计坐标），保证手机上看得清
    const k = 1 / sc
    {
      const lb = '条形磁铁（可拖动）'
      setFont(ctx, 10.5 * k, 'bold')
      const tw = ctx.measureText(lb).width + 14 * k
      const ly = T2.axisY + T2.magH / 2 + 8 * k
      rr(ctx, t2.magX - tw / 2, ly, tw, 17 * k, 5 * k)
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill()
      ctx.fillStyle = '#7A8790'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, t2.magX, ly + 8.5 * k)
    }
    {
      const pw = 62 * k, ph = 18 * k
      const px2 = t2.magX - pw / 2, py2 = T2.axisY - T2.magH / 2 - 26 * k
      rr(ctx, px2, py2, pw, ph, 9 * k)
      ctx.fillStyle = t2.dragging ? 'rgba(18,166,155,0.95)' : 'rgba(255,255,255,0.9)'
      ctx.fill(); ctx.strokeStyle = t2.dragging ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 10 * k, 'bold'); ctx.fillStyle = t2.dragging ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('⇄ 拖动', t2.magX, py2 + ph / 2 + 0.5)
    }
    {
      const lb = `${MATS[t2.mat].name} · ${t2.closed ? '闭合' : '开口'}`
      setFont(ctx, 10.5 * k, 'bold')
      const tw = ctx.measureText(lb).width + 18 * k
      const bx = T2.ringX - tw / 2, by = 24
      rr(ctx, bx, by, tw, 19 * k, 9 * k)
      ctx.fillStyle = '#FFF6E8'; ctx.fill()
      ctx.strokeStyle = '#EBD3AC'; ctx.lineWidth = 1; ctx.stroke()
      ctx.fillStyle = '#8A5A2B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, T2.ringX, by + 9.5 * k)
    }
    ctx.restore()

    drawT2ReadoutCompact(ctx, t2, readRect)
    drawT2QuadCompact(ctx, t2, quadRect)
    drawT2BarCompact(ctx, t2, barRect)
  }

  /** Tab2 主绘制：整页舞台 */
  function drawDevice(ctx, A) {
    if (A.stage.h < 320 || A.W < 980) { drawDeviceCompact(ctx, A); return }
    const t2 = S.current.t2
    const box = { x: A.stage.x + 8, y: A.stage.y + 8, w: A.stage.w - 16, h: A.stage.h - 16 }
    const sc = Math.min(box.w / FIG2.w, box.h / FIG2.h)
    const x0 = box.x + (box.w - FIG2.w * sc) / 2
    const y0 = box.y + (box.h - FIG2.h * sc) / 2
    canvasRef.current._t2map = { x0, y0, sc }
    const P = (dx, dy, dw, dh) => ({ x: x0 + dx * sc, y: y0 + dy * sc, w: dw * sc, h: dh * sc })

    ctx.save()
    ctx.translate(x0, y0); ctx.scale(sc, sc)
    rr(ctx, 0, 0, FIG2.w, FIG2.h, 16)
    const gbg = ctx.createLinearGradient(0, 0, 0, FIG2.h)
    gbg.addColorStop(0, '#FFFFFF'); gbg.addColorStop(1, '#F4F8FA')
    ctx.fillStyle = gbg; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()

    drawFieldLines(ctx, t2.magX, T2.axisY, T2.magW, T2.magH, t2.pol, 0.95, {
      clip: { x: 4, y: 94, w: 802, h: 306 }, room: T2.axisY - 94 - 8,
    })
    drawT2Stand(ctx)
    drawHangRing(ctx, t2.mat, t2.theta, t2.closed)
    drawBarMagnet(ctx, t2.magX, T2.axisY, T2.magW, T2.magH, t2.pol)

    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#7A8790'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    {
      const lb = '条形磁铁（可拖动）'
      const tw = ctx.measureText(lb).width + 12
      const ly = T2.axisY + T2.magH / 2 + 12
      rr(ctx, t2.magX - tw / 2, ly - 3, tw, 22, 6)
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill()
      setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#7A8790'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(lb, t2.magX, ly)
    }
    {
      const pw = 96, ph = 22, px = t2.magX - pw / 2, py = T2.axisY - T2.magH / 2 - 34
      rr(ctx, px, py, pw, ph, 11)
      ctx.fillStyle = t2.dragging ? 'rgba(18,166,155,0.95)' : 'rgba(255,255,255,0.9)'
      ctx.fill(); ctx.strokeStyle = t2.dragging ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12, 'bold'); ctx.fillStyle = t2.dragging ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('⇄ 拖动', t2.magX, py + ph / 2 + 1)
    }
    {
      const lb = `${MATS[t2.mat].name} · ${t2.closed ? '闭合' : '开口'}`
      setFont(ctx, 12.5, 'bold')
      const tw = ctx.measureText(lb).width + 22
      const px = T2.ringX - tw / 2, py = 30
      rr(ctx, px, py, tw, 24, 12)
      ctx.fillStyle = '#FFF6E8'; ctx.fill()
      ctx.strokeStyle = '#EBD3AC'; ctx.lineWidth = 1; ctx.stroke()
      ctx.fillStyle = '#8A5A2B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, T2.ringX, py + 13)
    }

    drawT2Caption(ctx, t2)
    drawT2Readout(ctx, t2)
    drawT2QuadTable(ctx, t2)
    drawT2Bar(ctx, t2, P)
    ctx.restore()
  }

  // ── 主渲染 ────────────────────────────────────────────────
  function render(R2) {
    const ctx = R2.ctx, W = R2.W, H = R2.H
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    const A = layout(W, H)

    if (s.tab === 1) drawBoard(ctx, A)
    else drawDevice(ctx, A)

    // Toast
    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + 12
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }

    canvasRef.current._dbg = (() => {
      const dbg = { tab: s.tab, areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
      if (s.tab === 1) dbg.board = { step: s.step, pol: s.boardPol, playing: s.boardPlaying }
      if (s.tab === 2) {
        const t2 = s.t2
        dbg.t2 = {
          magX: Math.round(t2.magX), mat: t2.mat, closed: t2.closed, pol: t2.pol,
          theta: +(t2.theta * 57.3).toFixed(1), dFlux: +t2.dFlux.toFixed(2),
          intensity: +t2.intensity.toFixed(2), motion: t2.motion,
          areas: canvasRef.current._clickAreas.filter((a) => String(a.n).startsWith('t2')).map((a) => a.n),
        }
      }
      return dbg
    })()
  }

  const renderRef = useRef(null)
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
    let last = performance.now()
    let raf = 0
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now
      const s = S.current
      // Tab1 动画相位（磁铁往复）
      s.phase = (s.phase + dt / 3.6) % 1
      // 铝环摆角平滑跟随：靠近被推开(+)、远离被吸回(-)
      {
        const t1 = s.t1
        // 手动拖动：用磁铁位移算速度，速度决定 Φ 变化快慢与环的摆幅
        if (t1.manual) {
          const v = dt > 0 ? (t1.magX - t1.prevX) / dt : 0
          t1.prevX = t1.magX
          // 时间常数约 0.3s：手停下后推力缓慢消失，环先被推着、再晃回来
          const k = Math.min(1, dt / 0.3)
          t1.vx += (v - t1.vx) * k
          if (!t1.dragging && Math.abs(t1.vx) < 8) t1.vx = 0
        }
        const near = s.step === 0 ? Math.sin(s.phase * Math.PI * 2) >= 0 : s.step <= 2
        let target = 0
        if (t1.manual) target = Math.abs(t1.vx) > 15 ? clamp(t1.vx / 200, -1, 1) * 9.6 : 0
        else if (s.boardPlaying) target = s.step === 0 ? (near ? 9.2 : -7.6) : (s.step === 3 ? -8.4 : 9.6)
        // 吊点不动，环绕吊点做阻尼摆动（有一点惯性和回摆，像真的摆锤）
        s.ringVel += (-34 * (s.ringSwing - target) - 6.2 * s.ringVel) * dt
        s.ringSwing += s.ringVel * dt
      }
      // Tab1 分步自动播放：每步停留 1.6s，走完停在最后一步
      if (s.boardPlaying) {
        s.boardTimer += dt
        if (s.boardTimer >= 1.6) {
          s.boardTimer = 0
          if (s.step < 3) s.step += 1
          else s.boardPlaying = false
        }
      }
      // Tab2：拖动 / 自动演示 → Φ 变化 → 感应电流 → 安培力 → 环摆动
      if (s.tab === 2) {
        const t2 = s.t2
        if (t2.auto && !t2.dragging) {
          t2.autoT += dt
          const u = (t2.autoT % 3.4) / 3.4
          const amp = Math.min(T2.magMax - T2.magHome, T2.magHome - T2.magMin)
          t2.magX = T2.magHome - Math.cos(u * Math.PI * 2) * amp
        }
        const gap = Math.max(10, T2.ringX - (t2.magX + T2.magW / 2))
        const flux = 1 / (1 + Math.pow(gap / 150, 1.5))
        if (!t2.inited) { t2.flux = flux; t2.inited = true }
        const raw = (flux - t2.flux) / Math.max(dt, 0.001)
        t2.flux = flux
        t2.dFlux += (raw - t2.dFlux) * Math.min(1, dt * 14)
        const d = Math.abs(t2.dFlux) < 0.035 ? 0 : t2.dFlux
        const condEff = (MATS[t2.mat] ? MATS[t2.mat].cond : 0) * (t2.closed ? 1 : 0)
        // 安培力阻碍磁通变化：Φ 增大把环推开（θ<0，远离磁铁），Φ 减小把环吸回（θ>0）
        const F = clamp(-d * 8.5 * condEff, -3.2, 3.2)
        t2.omega += (-15 * Math.sin(t2.theta) - 1.7 * t2.omega + F) * dt
        t2.theta = clamp(t2.theta + t2.omega * dt, -0.55, 0.55)
        t2.motion = d === 0 ? 'hold' : d > 0 ? 'approach' : 'leave'
        t2.intensity = clamp(Math.abs(d) * 1.8 * condEff, 0, 1)
        const conductive = (MATS[t2.mat] ? MATS[t2.mat].cond : 0) > 0
        t2.res = lenzJudge({ polarity: t2.pol, motion: t2.motion, closed: t2.closed && conductive, speed: 1 })
      }
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    let tipT = 0
    if (window.innerHeight > window.innerWidth) {
      tipT = setTimeout(() => {
        setPortraitTip(true)
        setTimeout(() => setPortraitTip(false), 3200)
      }, 700)
    }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(tipT) }
  }, [])

  function getPos(e) { return eventToCanvas(canvasRef.current, e) }

  /** 点底部步骤条时，把知识卡滚到对应小节（手机无滚轮也能看到全文） */
  function scrollCardToStep(i) {
    const box = canvasRef.current && canvasRef.current._cardBox
    if (!box || !box.maxScroll) return
    const sec = (box.sectionYs || [])[i]
    if (!sec) return
    S.current.cardScroll = clamp(sec.y - 4, 0, box.maxScroll)
  }
  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  /** 磁铁命中（返回设计坐标 x） */
  function magnetHit(px, py) {
    const m = canvasRef.current && canvasRef.current._t2map
    if (!m) return null
    const dx = (px - m.x0) / m.sc
    const dy = (py - m.y0) / m.sc
    if (Math.abs(dy - T2.axisY) > T2.magH / 2 + 22) return null
    if (Math.abs(dx - S.current.t2.magX) > T2.magW / 2 + 20) return null
    return dx
  }

  /** Tab1 板书磁铁命中（含上方拖动把手） */
  function magnetHit1(px, py) {
    const m = canvasRef.current && canvasRef.current._t1map
    if (!m) return null
    const dx = (px - m.x0) / m.sc
    const dy = (py - m.y0) / m.sc
    if (dy < 150 || dy > 300) return null
    const cur = canvasRef.current._t1mx != null ? canvasRef.current._t1mx : 300
    if (Math.abs(dx - cur) > 160 + 24) return null
    return dx
  }

  function handleDown(e) {
    if (e.button !== 0) return
    const { x, y } = getPos(e)
    if (S.current.tab === 2) {
      const dx = magnetHit(x, y)
      if (dx != null) {
        const t2 = S.current.t2
        t2.dragging = true; t2.grabDX = dx - t2.magX; t2.auto = false
        return
      }
    }
    if (S.current.tab === 1) {
      const dx = magnetHit1(x, y)
      if (dx != null) {
        const t1 = S.current.t1
        const cur = canvasRef.current._t1mx != null ? canvasRef.current._t1mx : 300
        S.current.boardPlaying = false
        t1.manual = true; t1.dragging = true
        t1.magX = cur; t1.prevX = cur; t1.vx = 0
        t1.grabDX = dx - cur
        canvasRef.current.style.cursor = 'grabbing'
        return
      }
    }
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.onClick) { a.onClick(); return }
    }
  }

  function handleMove(e) {
    const { x, y } = getPos(e)
    if (S.current.tab === 1) {
      const t1 = S.current.t1
      const m = canvasRef.current._t1map
      if (t1.dragging && m) {
        t1.magX = clamp((x - m.x0) / m.sc - t1.grabDX, 150, 470)
        return
      }
      if (m && canvasRef.current) {
        canvasRef.current.style.cursor = magnetHit1(x, y) != null ? 'grab' : 'default'
      }
    }
    const t2 = S.current.t2
    if (!t2.dragging) return
    const m = canvasRef.current._t2map
    if (!m) return
    t2.magX = clamp((x - m.x0) / m.sc - t2.grabDX, T2.magMin, T2.magMax)
  }

  const narrowUI = typeof window !== 'undefined' && window.innerWidth < 980
  const dragWord = narrowUI ? '用手指按住磁铁左右拖' : '用鼠标拖着磁铁左右移动'
  const purposeText = S.current.tab === 1
    ? `一根磁铁、一个悬挂的铝环：${dragWord}，Φ 变化 → B′ → 感应电流 → 安培力四步实时走一遍；点底部①②③④看分步讲解${narrowUI ? '，右侧知识卡可上下滑动' : '，也可以点「播放」'}。`
    : `${narrowUI ? '用手指按住磁铁拖动' : '用鼠标拖动磁铁'}靠近或远离悬挂的环，看环怎么躲、怎么追；换材质、切开环，验证楞次定律。`

  const desc = S.current.tab === 1
    ? '楞次定律：感应电流的磁场总要阻碍引起感应电流的磁通量的变化。磁铁靠近 → Φ 增大 → B′ 反向（增反）→ 右手螺旋定则定电流 → 安培力把环推开；远离则减同、被吸回。'
    : '拖动磁铁 → Φ 变化 → 感应电流 → 安培力 → 环被推开（来拒）或被吸回（去留）；塑料环、开口环则纹丝不动。'

  return (
    <>
      <SceneShell
        title="楞次定律探究"
        tab={S.current.tab}
        onTabChange={(t) => { S.current.tab = t; S.current.step = 0; setTab(t); forceUpdate((n) => n + 1) }}
        tab1Label="📈 分步演示"
        tab2Label="🔧 设备操作"
        onReset={reset}
        purpose={purposeText}
        desc={desc}
        conclusionOpen={conclusionOpen}
        onConclusionToggle={() => setConclusionOpen((o) => !o)}
        conclusion={{
          phenomenon: '靠近时环被推开（来拒），远离时被吸回（去留）；换磁极只改电流旋向，不改「来拒去留」。',
          formula: 'ε = −dΦ/dt；感应电流磁场 B′ 阻碍 Φ 的变化（增反减同）。',
          summary: '感应电流的磁场总要阻碍引起感应电流的磁通量变化——这就是楞次定律。',
          // 手机横屏可视高度只有 ~300px，限高内滚，别盖住装置与知识板
          maxHeight: (typeof window !== 'undefined' && window.innerHeight < 520) ? '172px' : '55vh',
        }}
      >
        {/* 手机端「⤢ 全览」与「查看结论」按钮重叠、且点后画布反而缩到 0.7×，窄屏隐藏 */}
        <style>{'.mz-fit{display:none!important}'}</style>
        <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        onMouseDown={handleDown}
        onWheel={(e) => {
          const box = canvasRef.current && canvasRef.current._cardBox
          if (!box || !box.maxScroll) return
          const { x, y } = getPos(e)
          if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) return
          S.current.cardScroll = clamp(S.current.cardScroll + e.deltaY * 0.5, 0, box.maxScroll)
        }}
        onMouseMove={handleMove}
        onMouseUp={() => { S.current.t2.dragging = false; S.current.t1.dragging = false; if (canvasRef.current) canvasRef.current.style.cursor = 'default' }}
        onMouseLeave={() => { S.current.t2.dragging = false; S.current.t1.dragging = false; if (canvasRef.current) canvasRef.current.style.cursor = 'default' }}
        onTouchStart={(e) => {
          // 手机端知识卡上下滑动（canvas 已 touchAction:none，不会触发页面滚动）
          const box = canvasRef.current && canvasRef.current._cardBox
          if (!box || !box.maxScroll) return
          const p = getPos(e)
          if (p.x < box.x || p.x > box.x + box.w || p.y < box.y || p.y > box.y + box.h) return
          canvasRef.current._cardTouch = { y0: p.y, scroll0: S.current.cardScroll || 0 }
        }}
        onTouchMove={(e) => {
          const cvs = canvasRef.current
          const t = cvs && cvs._cardTouch
          if (!t || !cvs._cardBox) return
          const p = getPos(e)
          S.current.cardScroll = clamp(t.scroll0 + (t.y0 - p.y), 0, cvs._cardBox.maxScroll)
        }}
        onTouchEnd={() => { if (canvasRef.current) canvasRef.current._cardTouch = null }}
        onTouchCancel={() => { if (canvasRef.current) canvasRef.current._cardTouch = null }}
        />
      </SceneShell>
      {portraitTip && createPortal(
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999, display: 'flex',
          alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
        }}>
          <div style={{
            background: 'rgba(13,22,28,0.94)', color: '#EAF6FA',
            border: '1px solid rgba(110,205,220,0.45)', borderRadius: 14,
            padding: '16px 20px', textAlign: 'center', lineHeight: 1.6,
            boxShadow: '0 12px 34px rgba(0,0,0,0.6)', fontSize: 15, fontWeight: 800,
          }}>
            📱 请把手机横过来
            <div style={{ fontSize: 12, fontWeight: 400, color: '#A9C2CD', marginTop: 4 }}>
              画面已转成横版：装置在左、知识/读数在右、控制条在底部
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
