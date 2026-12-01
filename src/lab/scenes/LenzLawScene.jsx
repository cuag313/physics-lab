import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { lenzJudge, lenzTable } from '../physics/lenzLaw'
import { eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'

/**
 * LenzLawScene — 楞次定律探究
 *
 * 教学结构（Tab2 是 Tab1 板书要在真实装置上复现的结果）：
 *  Tab1「符号板书」：黑板式符号图 + 目的 / 原理分步推导 / 结论 / 注意事项，不可调参。
 *    GGB 式分步：① 原磁场穿过线圈 → ② Φ 增/减 → ③ 感应磁场增反减同 → ④ 右手螺旋定则定电流 → 来拒去留。
 *  Tab2「实物装置」：一台接好线的闭合回路——立式灵敏电流计 G、铜绕螺线管、条形磁铁、红黑导线；
 *    选磁铁极性、靠近/远离、回路通断，每个操作即时给出 Φ 变化、感应电流旋向、近端感应极性、
 *    受力（来拒/去留）、检流计偏转；右侧四象限记录表。
 *
 *  物理口径：感应电流磁场阻碍引起感应电流的磁通量变化（增反减同、来拒去留）；
 *  回路断开时只有感应电动势、无感应电流与作用力。判定内核见 physics/lenzLaw.js（单测覆盖）。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  pos: '#DE453F', neg: '#2C6FAF', gold: '#E2A33C', ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', red: '#C62828', green: '#2E7D32', coil: '#B97A3A',
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function wrap(ctx, text, maxW) {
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
    t: '② 装置与现象', c: '#8A5A2B',
    items: [
      [['条形磁铁 + 悬挂的铝环（可自由摆动）：磁铁不动时，环纹丝不动。']],
      [['磁铁靠近 → 环', ], ['向远离方向摆开', '#B3261E', 1], ['（来拒）；磁铁远离 → 环', ], ['被吸回来', '#0E4B86', 1], ['（去留）。']],
      [['网友戏称「渣男定律」：你靠近它就躲，你离开它又追。']],
    ],
  },
  {
    t: '③ 判断四步法', c: '#1E6B3B',
    items: [
      [['1）定原磁场：磁铁外部磁感线从 ', ], ['N 出、S 入', '#B3261E', 1], ['，画出穿过环的原磁场 B。']],
      [['2）看 Φ 变化：靠近 → Φ ', ], ['增大', '#B3261E', 1], ['；远离 → Φ ', ], ['减小', '#0E4B86', 1], ['。']],
      [['3）定 B′：', ], ['增反减同', '#1E6B3B', 1], ['——B′ 总要阻碍 Φ 的变化。']],
      [['4）定 I 与 F：右手螺旋定则得电流方向，再由安培力判断环的受力。']],
    ],
  },
  {
    t: '④ 增反减同', c: '#0E4B86',
    items: [
      [['Φ 增大：B′ 与原磁场 ', ], ['反向', '#B3261E', 1], ['（增反）——好像要"顶回去"。']],
      [['Φ 减小：B′ 与原磁场 ', ], ['同向', '#0E4B86', 1], ['（减同）——好像要"补上来"。']],
      [['口诀本质：感应磁场永远和"磁通量的变化"对着干，而不是和原磁场对着干。']],
    ],
  },
  {
    t: '⑤ 右手螺旋定则', c: '#8A5A2B',
    items: [
      [['右手握住环，让', ], ['大拇指指向 B′', '#B3261E', 1], ['，四指环绕的方向就是感应电流方向。']],
      [['从磁铁这一侧看：B′ 指向观察者 → 电流 ', ], ['逆时针 ↺', '#1E6B3B', 1], ['；B′ 背离观察者 → 顺时针 ↻。']],
      [['判定时先定 B′，再定电流，顺序不能颠倒。']],
    ],
  },
  {
    t: '⑥ 来拒去留与增缩减扩', c: '#1E6B3B',
    items: [
      [['靠近被斥（来拒）、远离被吸（去留）：环受到的安培力总在', ], ['阻碍相对运动', '#B3261E', 1], ['。']],
      [['增缩减扩：Φ 增大时环有', ], ['收缩', '#0E4B86', 1], ['趋势，Φ 减小时有', ], ['扩张', '#8A5A2B', 1], ['趋势（对可变形线圈）。']],
      [['本质一致：一切表现都在阻碍磁通量的变化。']],
    ],
  },
  {
    t: '⑦ 注意', c: '#B3261E',
    items: [
      [['环必须闭合才有感应电流；铝环电阻小、电流大，现象明显（换成塑料环则无此现象）。']],
      [['电流是', ], ['短暂脉冲', '#B3261E', 1], ['：磁铁停下，电流立即消失；来回运动则输出交变电流。']],
      [['因果链：Φ 变化 → 感应电动势 → 感应电流 → 感应磁场 → 阻碍变化，不可颠倒。']],
      [['ε = −dΦ/dt 的负号，就是"阻碍"的数学表达。']],
    ],
  },
]

export default function LenzLawScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTab] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)

  const S = useRef({
    tab: 1,
    phase: 0,
    // Tab1 分步：0 原磁场 → 1 Φ 变化 → 2 感应磁场 → 3 电流与受力
    step: 0,
    boardPlaying: false,
    boardTimer: 0,
    boardPol: 'N', // 板书演示用磁极
    ringSwing: 0,  // 铝环摆角（度，平滑跟随）
    cardScroll: 0, // 知识卡滚动
    toast: null,
    // Tab2 设备状态
    polarity: 'N',      // 磁铁朝向线圈的一端
    motion: 'approach', // approach | leave | hold
    closed: true,
    speed: 1,
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, {
      polarity: 'N', motion: 'approach', closed: true, speed: 1,
      step: 0, boardPlaying: false, boardTimer: 0, boardPol: 'N', phase: 0, ringSwing: 0, cardScroll: 0,
    })
    say('参数已复位')
  }

  // ── 布局：舞台铺满整页；Tab1 的卡片画在舞台内右侧 ──────
  function layout(W, H) {
    const PAD = 10
    const s = S.current
    // Tab2 仍用右侧控制面板（待按新方案重做）；Tab1 铺满整个页面
    const palW = s.tab === 2 ? clamp(W * 0.21, 210, 250) : 0
    const top = 10
    const stage = { x: PAD, y: top, w: W - palW - PAD * (palW ? 3 : 2), h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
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

  /* 三次贝塞尔取点与切向（用于磁感线箭头的正确定向） */
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
    return { x, y, dx, dy }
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

  /** 磁感线：从 N 极面出发、绕过外侧回到 S 极面（箭头指向 S 极面） */
  function drawFieldLines(ctx, mx, my, mw, pol = 'N', alpha = 1) {
    ctx.save()
    ctx.globalAlpha = alpha
    const halfM = mw / 2
    for (let k = 1; k <= 5; k++) {
      const dy = 14 + k * 4
      const cxc = 150 + k * 55
      const cyc = 66 + k * 26
      for (const sg of [-1, 1]) {
        const p0 = [mx + halfM - 6, my + sg * dy]
        const p1 = [mx + halfM + cxc * 0.8, my + sg * cyc]
        const p2 = [mx - halfM - cxc * 0.8, my + sg * cyc]
        const p3 = [mx - halfM + 6, my + sg * dy]
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1])
        ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1])
        ctx.strokeStyle = sg > 0 ? 'rgba(214,164,60,0.85)' : 'rgba(214,164,60,0.85)'
        ctx.lineWidth = 1.5; ctx.stroke()
        // 箭头：由 N 极面出发、指向 S 极面（pol='N' 时 N 在右，箭头向左）
        const fdir = pol === 'N' ? -1 : 1
        for (const tt of [0.34, 0.62]) {
          const q = bez(p0, p1, p2, p3, tt)
          const len = Math.hypot(q.dx, q.dy) || 1
          const ux = (fdir * q.dx) / len, uy = (fdir * q.dy) / len
          const h = 7
          ctx.beginPath()
          ctx.moveTo(q.x, q.y)
          ctx.lineTo(q.x - ux * h - uy * h * 0.55, q.y - uy * h + ux * h * 0.55)
          ctx.lineTo(q.x - ux * h + uy * h * 0.55, q.y - uy * h - ux * h * 0.55)
          ctx.closePath(); ctx.fillStyle = 'rgba(198,146,42,0.95)'; ctx.fill()
        }
      }
    }
    ctx.restore()
  }

  /** 悬挂铝环：正视细椭圆环 + 吊线 + 支架 */
  function drawRing(ctx, cx, cy, rx, ry, swing) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(swing)
    // 支架吊线
    ctx.strokeStyle = '#9FB0B8'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(0, -ry); ctx.lineTo(0, -ry - 62); ctx.stroke()
    // 环体（金属渐变）
    for (const [ox, w] of [[-2.6, 5.2]]) {
      ctx.beginPath(); ctx.ellipse(ox, 0, rx, ry, 0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(120,140,150,0.55)'; ctx.lineWidth = w + 2.2; ctx.stroke()
      ctx.beginPath(); ctx.ellipse(ox, 0, rx, ry, 0, 0, Math.PI * 2)
      const g = ctx.createLinearGradient(-rx, -ry, rx, ry)
      g.addColorStop(0, '#F4F8FA'); g.addColorStop(0.45, '#B9C8D0'); g.addColorStop(1, '#7E9199')
      ctx.strokeStyle = g; ctx.lineWidth = w; ctx.stroke()
    }
    ctx.restore()
  }

  /** 环上的感应电流箭头（从磁铁一侧看 CCW → 上端向左、下端向右） */
  function drawRingCurrent(ctx, cx, cy, rx, ry, ccw, alpha = 1) {
    ctx.save()
    ctx.globalAlpha = alpha
    const dir = ccw ? -1 : 1
    const arcs = [
      [-Math.PI * 0.72, -Math.PI * 0.18],
      [Math.PI * 0.18, Math.PI * 0.72],
    ]
    for (const [a0, a1] of arcs) {
      const s0 = dir > 0 ? a0 : a1
      const s1 = dir > 0 ? a1 : a0
      ctx.beginPath(); ctx.ellipse(cx, cy, rx + 8, ry + 8, 0, s0, s1, dir < 0)
      ctx.strokeStyle = C.tealDark; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke()
      // 箭头在末端
      const ae = s1
      const px = cx + (rx + 8) * Math.cos(ae), py = cy + (ry + 8) * Math.sin(ae)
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

    // 磁铁位置：step0 来回运动；step1/2 靠近；step3 远离
    let mx = mxHome
    if (step === 0) mx = mxHome + 46 * Math.sin(ph * Math.PI * 2)
    else if (step <= 2) mx = mxHome + 62
    else mx = mxHome - 34

    const near = step === 0 ? Math.sin(ph * Math.PI * 2) >= 0 : step <= 2
    // 环的目标摆角：靠近被推开（右）、远离被吸回（左）
    const swing = ((s.ringSwing || 0) * Math.PI) / 180

    ctx.save()
    ctx.translate(box.x, box.y)
    const sc = Math.min(box.w / FIG.w, box.h / FIG.h)
    ctx.translate((box.w - FIG.w * sc) / 2, (box.h - FIG.h * sc) / 2)
    ctx.scale(sc, sc)

    // 顶部支架横梁
    ctx.strokeStyle = '#B7C6CD'; ctx.lineWidth = 6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ringX - 116, 54); ctx.lineTo(ringX + 74, 54); ctx.stroke()
    ctx.strokeStyle = '#D6E0E4'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(ringX - 116, 58); ctx.lineTo(ringX + 74, 58); ctx.stroke()

    // 磁感线（在磁铁下层）
    drawFieldLines(ctx, mx, my, magW, pol, 1)

    // 铝环（吊线从横梁到环顶）
    drawRing(ctx, ringX + swing * 30, ringY, ringRx, ringRy, swing)

    // 磁铁
    drawBarMagnet(ctx, mx, my, magW, magH, pol)
    // 磁铁标签
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#7A8790'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('条形磁铁', mx, my + magH / 2 + 16)
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#8A5A2B'
    ctx.textBaseline = 'bottom'
    ctx.fillText('悬挂铝环', ringX, ringY - ringRy - 16)

    // 运动方向箭头
    if (step === 0 || step === 3) {
      const dir = step === 3 ? -1 : (near ? 1 : -1)
      const from = mx + dir * (magW / 2 + 16)
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 9; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(from, my - magH / 2 - 46); ctx.lineTo(from + dir * 56, my - magH / 2 - 46); ctx.stroke(); ctx.restore()
      arrow(ctx, from, my - magH / 2 - 46, from + dir * 56, my - magH / 2 - 46, C.gold, 2.6, 10)
      setFont(ctx, 12, 'bold'); ctx.fillStyle = '#B07E1E'
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
      ctx.fillText(dir > 0 ? '靠近' : '远离', from + dir * 27, my - magH / 2 - 52)
    }

    // ── 按步骤叠加标注（右侧说明区，x 从 ringX+96 起） ──
    const annX = ringX + 96
    if (step === 0) {
      // 现象：来拒 / 去留
      const rep = near
      setFont(ctx, 16, 'bold'); ctx.fillStyle = rep ? C.red : C.blue
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(rep ? '环被推开' : '环被吸回', annX, ringY - 58)
      setFont(ctx, 13.5); ctx.fillStyle = C.ink
      ctx.fillText(rep ? '磁铁靠近 → 环远离' : '磁铁远离 → 环靠近', annX, ringY - 30)
      setFont(ctx, 13.5, 'bold'); ctx.fillStyle = rep ? C.red : C.blue
      ctx.fillText(rep ? '（来拒）' : '（去留）', annX, ringY - 6)
      arrow(ctx, ringX + ringRx + 16, ringY + 30, ringX + ringRx + 16 + (rep ? 58 : -58), ringY + 30, rep ? C.red : C.blue, 2.8, 11)
    } else if (step === 1) {
      // Φ 增 → B′ 反向
      const origB = pol === 'N' ? 1 : -1
      drawInnerB(ctx, ringX + 14, ringY - 8, 128, 'rgba(198,40,40,0.92)', origB, 'B（原磁场）')
      drawInnerB(ctx, ringX + 14, ringY + 78, 128, C.tealDark, -origB, 'B′（感应磁场）')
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
      drawRingCurrent(ctx, ringX + swing * 30, ringY, ringRx, ringRy, res.inducedCurrent === 'CCW')
      drawInnerB(ctx, ringX, ringY + 84, 120, C.tealDark, res.inducedB, "B′")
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
      drawInnerB(ctx, ringX, ringY + 84, 120, C.blue, resL.inducedB, 'B′（同向）')
    }

    // 底部一句话
    setFont(ctx, 13.5, 'bold'); ctx.fillStyle = '#37474F'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    const tips = [
      '现象版：靠近就推开、远离就吸回 —— 俗称「渣男定律」，本质是感应电流在阻碍磁通量的变化',
      '第一步：Φ 增大 → 感应磁场 B′ 与原磁场反向（增反）；Φ 减小 → 同向（减同）',
      '第二步：右手握住铝环，拇指指向 B′，四指环绕方向就是感应电流方向',
      '第三步：再由安培力判断环的受力 —— 靠近被斥、远离被吸，与「来拒去留」完全吻合',
    ]
    ctx.fillText(tips[step], FIG.w / 2, FIG.h - 40)
    ctx.restore()
  }

  /** 底部步骤条 + 控制按钮 */
  function drawBoardBar(ctx, box) {
    const s = S.current
    const y = box.y + box.h - 34
    const steps = ['① 现象：来拒去留', '② 增反减同', '③ 右手定则定电流', '④ 安培力验证']
    const gap = 8
    const ctrlW = 210
    const bw = (box.w - ctrlW - gap * (steps.length + 1)) / steps.length
    steps.forEach((lb, i) => {
      const x = box.x + i * (bw + gap)
      const on = s.step === i
      ctx.beginPath(); ctx.roundRect(x, y, bw, 30, 8)
      ctx.fillStyle = on ? C.teal : '#F4F9FA'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, x + bw / 2, y + 16)
      pushArea({ n: `boardStep:${i}`, x, y, w: bw, h: 30, onClick: () => { s.step = i; s.boardPlaying = false; s.phase = 0 } })
    })
    // 控制按钮
    const cx0 = box.x + box.w - ctrlW
    const bw2 = (ctrlW - gap * 2) / 3
    const plays = [
      [s.boardPlaying ? '⏸ 暂停' : '▶ 播放', () => { s.boardPlaying = !s.boardPlaying; s.boardTimer = 0 }],
      ['↺ 重放', () => { s.step = 0; s.phase = 0; s.boardPlaying = true; s.boardTimer = 0 }],
      [`磁极 ${s.boardPol}`, () => { s.boardPol = s.boardPol === 'N' ? 'S' : 'N' }],
    ]
    plays.forEach(([lb, fn], i) => {
      const x = cx0 + i * (bw2 + gap)
      ctx.beginPath(); ctx.roundRect(x, y, bw2, 30, 8)
      ctx.fillStyle = i === 0 ? C.tealDark : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = i === 0 ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12, 'bold'); ctx.fillStyle = i === 0 ? '#fff' : '#5D7079'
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
    })
    canvasRef.current._cardBox = out
      ? { x: card.x, y: card.y + 2, w: card.w, h: out.cardH, maxScroll: out.maxScroll, scroll: out.scroll }
      : null
  }

  // ══════════════════════════════════════════════════════════
  //  Tab2：一台接好线的可操作设备
  // ══════════════════════════════════════════════════════════
  function deviceGeom(A) {
    const org = { x: A.stage.x + 14, y: A.stage.y + 52 }
    const aw = A.stage.w - 28, ah = A.stage.h - 66
    const sc = clamp(Math.min(aw / 920, ah / 500), 1, 1.3)
    return { org, aw, ah, sc }
  }

  // 立式灵敏电流计（参考实物：白底表盘、G 标、左右刻度、红黑接线柱）
  function drawGalvanometer(ctx, gx, gy, needle, galv) {
    const gw = 150, gh = 128
    // 底座外壳
    ctx.fillStyle = '#F2F5F7'
    ctx.beginPath(); ctx.roundRect(gx - gw / 2, gy, gw, gh, 10); ctx.fill()
    ctx.strokeStyle = '#C8D4DA'; ctx.lineWidth = 1; ctx.stroke()
    // 表盘
    const cx = gx, cy = gy + 46, R = 38
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 0); ctx.fill()
    ctx.strokeStyle = '#C8D4DA'; ctx.lineWidth = 1; ctx.stroke()
    // 刻度
    ctx.strokeStyle = '#93A5AD'; ctx.lineWidth = 1
    for (let i = -5; i <= 5; i++) {
      const a = Math.PI + (i + 5) * (Math.PI / 10)
      ctx.beginPath()
      ctx.moveTo(cx + (R - 6) * Math.cos(a), cy - (R - 6) * Math.sin(a))
      ctx.lineTo(cx + R * Math.cos(a), cy - R * Math.sin(a))
      ctx.stroke()
    }
    // 中心 G
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.sub; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('G', cx, cy - 4)
    // 指针：右偏 / 左偏 / 居中
    const needleAngle = galv === 'right' ? Math.PI * 1.15 : galv === 'left' ? Math.PI * 1.85 : Math.PI * 1.5
    ctx.strokeStyle = C.red; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(cx, cy)
    ctx.lineTo(cx + (R - 8) * Math.cos(needleAngle), cy - (R - 8) * Math.sin(needleAngle)); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fillStyle = '#333'; ctx.fill()
    // 接线柱（红 / 黑）
    const postY = gy + gh - 16
    ctx.fillStyle = C.pos; ctx.beginPath(); ctx.arc(gx - 26, postY, 6, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(gx + 26, postY, 6, 0, Math.PI * 2); ctx.fill()
    setFont(ctx, 8.5); ctx.fillStyle = C.sub; ctx.textAlign = 'center'
    ctx.fillText('灵敏电流计', gx, gy + gh - 4)
  }

  // 铜绕螺线管（黑底座 + 铜色环）
  function drawCoil(ctx, cx, cy, res) {
    const h = 74
    // 底座
    ctx.fillStyle = '#2E3A40'
    ctx.beginPath(); ctx.roundRect(cx - 40, cy + h / 2, 80, 14, 4); ctx.fill()
    // 绕组
    ctx.strokeStyle = C.coil; ctx.lineWidth = 2.2
    for (let i = 0; i < 9; i++) {
      const lx = cx - 28 + i * 7
      ctx.beginPath(); ctx.ellipse(lx, cy, 7, h / 2, 0, 0, Math.PI * 2); ctx.stroke()
    }
    // 绕组标签
    setFont(ctx, 8.5); ctx.fillStyle = C.sub; ctx.textAlign = 'center'
    ctx.fillText('螺线管（闭合回路）', cx, cy + h / 2 + 26)
    // 感应电流旋向（有电流时）
    if (res.inducedCurrent) {
      setFont(ctx, 13, 'bold'); ctx.fillStyle = C.tealDark
      ctx.fillText(res.currentSymbol, cx, cy - h / 2 - 8)
    }
    // 近端感应极性：磁铁在左，近端为线圈左端；标在绕组内部左侧，不压外轮廓
    if (res.inducedPole) {
      const nColor = C.pos, sColor = C.neg
      const px = cx - 20
      ctx.fillStyle = res.inducedPole === 'N' ? nColor : sColor
      ctx.beginPath(); ctx.roundRect(px - 11, cy - 12, 22, 24, 5); ctx.fill()
      setFont(ctx, 10, 'bold'); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'
      ctx.fillText(res.inducedPole, px, cy + 1)
    }
  }

  // 条形磁铁（左侧可移动示意）
  function drawMagnet(ctx, mx, cy, polarity, motion, closed) {
    const magW = 64, magH = 22
    const nColor = C.pos, sColor = C.neg
    const nearColor = polarity === 'N' ? nColor : sColor
    const farColor = polarity === 'N' ? sColor : nColor
    const nearLabel = polarity, farLabel = polarity === 'N' ? 'S' : 'N'
    ctx.fillStyle = farColor
    ctx.beginPath(); ctx.roundRect(mx - magW / 2, cy - magH / 2, magW / 2, magH, 3); ctx.fill()
    ctx.fillStyle = nearColor
    ctx.beginPath(); ctx.roundRect(mx, cy - magH / 2, magW / 2, magH, 3); ctx.fill()
    setFont(ctx, 11, 'bold'); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(farLabel, mx - magW / 4, cy + 1)
    ctx.fillText(nearLabel, mx + magW / 4, cy + 1)
    // 运动方向箭头
    if (motion !== 'hold') {
      const dir = motion === 'approach' ? 1 : -1
      const ay = cy - magH / 2 - 14
      arrow(ctx, mx, ay, mx + dir * 26, ay, C.gold, 2, 7)
    }
    if (!closed) {
      setFont(ctx, 8.5); ctx.fillStyle = C.red; ctx.textAlign = 'center'
      ctx.fillText('回路断开：无感应电流', mx, cy + magH / 2 + 14)
    }
  }

  function drawDeviceStage(ctx, A, dy) {
    const G = deviceGeom(A)
    const dw = G.aw / G.sc, dh = G.ah / G.sc
    ctx.save(); ctx.translate(G.org.x, G.org.y); ctx.scale(G.sc, G.sc)
    ctx.beginPath(); ctx.roundRect(0, 0, dw, dh, 12)
    ctx.fillStyle = '#EEF2F4'; ctx.fill(); ctx.strokeStyle = '#D5DEE3'; ctx.lineWidth = 1; ctx.stroke()

    const res = lenzJudge(dy)

    // 坐标：磁铁左、线圈中、电流计右
    const magX = dw * 0.18, coilX = dw * 0.46, galvX = dw * 0.8, cy = dh * 0.46

    // 导线（红/黑）：线圈两端 → 电流计两接线柱（走线在设备下方，不压绕组）
    const wireY = cy + 64
    ctx.strokeStyle = C.neg; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(coilX - 28, cy + 18); ctx.lineTo(coilX - 28, wireY)
    ctx.lineTo(galvX - 26, wireY); ctx.lineTo(galvX - 26, cy + 20); ctx.stroke()
    ctx.strokeStyle = C.pos; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(coilX + 28, cy + 18); ctx.lineTo(coilX + 28, wireY + 10)
    ctx.lineTo(galvX + 26, wireY + 10); ctx.lineTo(galvX + 26, cy + 20); ctx.stroke()

    drawMagnet(ctx, magX, cy, dy.polarity, dy.motion, dy.closed)
    drawCoil(ctx, coilX, cy, res)
    drawGalvanometer(ctx, galvX, cy - 56, res.inducedCurrent, res.galv)

    // 中部状态条
    const statusY = dh - 46
    ctx.fillStyle = '#F5F9F5'
    ctx.beginPath(); ctx.roundRect(16, statusY, dw - 32, 34, 8); ctx.fill()
    ctx.strokeStyle = '#D7E4DA'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10, 'bold'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    if (!dy.closed) {
      ctx.fillStyle = C.red
      ctx.fillText('回路断开：Φ 虽变化，但无感应电流、无磁场作用力，检流计不偏转。', 28, statusY + 17)
    } else if (dy.motion === 'hold') {
      ctx.fillStyle = C.sub
      ctx.fillText('磁铁静止：Φ 不变，无感应电流，检流计指针居中。', 28, statusY + 17)
    } else {
      ctx.fillStyle = C.ink
      const txt = `${dy.polarity} 极${dy.motion === 'approach' ? '靠近' : '远离'} → Φ ${res.fluxChange} → 感应${res.inducedPole}极 ${res.currentSymbol} → ${res.forceLabel} → 检流计${res.galvLabel}`
      ctx.fillText(txt, 28, statusY + 17)
    }
    ctx.restore()
  }

  function drawSegmented(ctx, x, y, w, options, value, onPick, name) {
    const gap = 6
    const bw = (w - gap * (options.length - 1)) / options.length
    options.forEach(([k, label], i) => {
      const px = x + i * (bw + gap)
      const on = value === k
      ctx.beginPath(); ctx.roundRect(px, y, bw, 26, 7)
      ctx.fillStyle = on ? C.teal : '#F3F8F9'
      ctx.fill(); ctx.strokeStyle = on ? C.tealDark : '#D2E1E6'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + bw / 2, y + 13)
      pushArea({ n: `${name}:${k}`, x: px, y, w: bw, h: 26, onClick: () => onPick(k) })
    })
  }

  function drawDevicePanel(ctx, A, dy) {
    const x = A.pal.x, w = A.pal.w, y = A.pal.y, h = A.pal.h
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    let ky = y + 14
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('设备面板', x + 12, ky); ky += 26

    // 磁铁极性
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('磁铁朝向线圈的一端', x + 12, ky); ky += 16
    drawSegmented(ctx, x + 12, ky, w - 24, [['N', 'N 极'], ['S', 'S 极']], dy.polarity, (k) => { dy.polarity = k; say(`${k} 极朝线圈`) }, 'diyPol')
    ky += 38

    // 运动方式
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('运动方式', x + 12, ky); ky += 16
    drawSegmented(ctx, x + 12, ky, w - 24, [['approach', '靠近'], ['hold', '静止'], ['leave', '远离']], dy.motion, (k) => { dy.motion = k }, 'diyMotion')
    ky += 38

    // 回路通断
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('回路', x + 12, ky); ky += 16
    drawSegmented(ctx, x + 12, ky, w - 24, [[true, '闭合'], [false, '断开']], dy.closed, (k) => { dy.closed = k; say(k ? '回路闭合，可产生感应电流' : '回路断开，无感应电流') }, 'diyClosed')
    ky += 38

    // 四象限记录表
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('四象限规律记录', x + 12, ky); ky += 14
    const rows = lenzTable()
    const colW = (w - 24) / 5
    const head = ['磁铁', '运动', 'Φ', '电流', '受力']
    ctx.font = '8px ' + FONT; ctx.fillStyle = C.faint
    head.forEach((hd, i) => ctx.fillText(hd, x + 12 + i * colW, ky))
    ky += 14
    rows.forEach((r) => {
      const active = r.pol === dy.polarity && r.motion === dy.motion
      ctx.fillStyle = active ? '#E8F4F1' : 'transparent'
      ctx.fillRect(x + 8, ky - 9, w - 16, 16)
      setFont(ctx, 8.5, active ? 'bold' : '')
      ctx.fillStyle = active ? C.tealDark : C.ink
      const cells = [
        `${r.pol}极`,
        r.motion === 'approach' ? '靠近' : '远离',
        r.fluxChange,
        r.currentSymbol,
        r.force === 'repel' ? '排斥' : '吸引',
      ]
      cells.forEach((v, i) => ctx.fillText(v, x + 12 + i * colW, ky))
      ky += 16
    })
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
    else { drawDeviceStage(ctx, A, S.current); drawDevicePanel(ctx, A, S.current) }

    // Toast
    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + A.stage.h - 34
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }

    canvasRef.current._dbg = (() => {
      const dbg = { tab: s.tab, areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
      if (s.tab === 1) dbg.board = { step: s.step, pol: s.boardPol, playing: s.boardPlaying }
      if (s.tab === 2) {
        const r = lenzJudge(S.current)
        dbg.diy = { polarity: s.polarity, motion: s.motion, closed: s.closed, result: { fluxChange: r.fluxChange, current: r.inducedCurrent, pole: r.inducedPole, force: r.force, galv: r.galv } }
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
        const near = s.step === 0 ? Math.sin(s.phase * Math.PI * 2) >= 0 : s.step <= 2
        const target = s.step === 0 ? (near ? 4.2 : -3.4) : (s.step === 3 ? -3.2 : 4.6)
        s.ringSwing += (target - s.ringSwing) * Math.min(1, dt * 4)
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
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  function getPos(e) { return eventToCanvas(canvasRef.current, e) }
  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  function handleDown(e) {
    if (e.button !== 0) return
    const { x, y } = getPos(e)
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.onClick) { a.onClick(); return }
    }
  }

  const purposeText = S.current.tab === 1
    ? '一根磁铁、一个悬挂的铝环：靠近它就躲、离开它就追——把「来拒去留」拆成 Φ 变化、感应磁场、感应电流、安培力四步看清楚。'
    : '把设备接成闭合回路：选磁铁极性与运动方式，观察检流计偏转、感应电流方向与线圈受力，验证楞次定律。'

  const desc = S.current.tab === 1
    ? '磁铁靠近 → Φ 增大 → B′ 反向（增反）→ 右手螺旋定则定电流 → 安培力把环推开；远离则减同、被吸回。'
    : '操作设备：换磁极、靠近/远离、通断回路，即时读 Φ 变化、感应电流旋向、感应极性、受力与检流计偏转。'

  return (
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
        phenomenon: '靠近时线圈被推开（来拒），远离时被吸回（去留）；检流计偏转方向随磁极与运动翻转。',
        formula: 'ε = −dΦ/dt；感应电流磁场 B′ 阻碍 Φ 的变化（增反减同）。',
        summary: '感应电流的磁场总要阻碍引起感应电流的磁通量变化——这就是楞次定律。',
      }}
    >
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
        onMouseMove={() => {}}
        onMouseUp={() => {}}
        onMouseLeave={() => {}}
      />
    </SceneShell>
  )
}
