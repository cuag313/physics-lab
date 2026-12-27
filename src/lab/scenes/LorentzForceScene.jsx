import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { createPortal } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { beamPhysicsT, I_ON, U_ON, maxFitRadius, plateDeflect, PLATE, UD_MAX } from '../physics/lorentz'

// 3D 演示仪按懒加载挂进 Tab2，不拖慢首屏
const Lorentz3DView = lazy(() => import('./Lorentz3DView'))

/**
 * LorentzForceScene — ⚡ 洛伦兹力与带电粒子偏转（J2433-1 洛伦兹力演示仪）
 *
 * Tab1「演示」：纸面符号图——磁场区 + 电子枪 + v/F/r；右侧三栏「三类运动」是按钮，
 *    点 ①②③ 就把左边大图切成对应动画（圆周 / 直线 / 等距螺旋的轴测线圈）；底部 r、T 公式与电场力对照。
 * Tab2「设备操作」：3D 演示仪 + 面板。合电源→预热→出束；调加速电压 U、励磁电流 I，
 *    看圆环随 r=mv/(qB) 变大变小；读数给 r、D、v、B、T。
 *
 * 物理口径（src/lab/physics/lorentz.js）：v=√(2eU/m)，B=1.5 mT/A·I（特斯拉计实测），r=mv/(qB)，T=2πm/(qB)。
 * 电子从右向左射入，B 垂直纸面向里（⊗）→ 受力向上、圆在入射点上方。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', magenta: '#C2185B', green: '#2E7D32', violet: '#8E44AD',
  orange: '#D98324', red: '#C62828',
}

// 玻璃泡几何（与 Lorentz3DView 里的 G 保持一致）
const TUBE = { R: 11, gunX: 1.4, margin: 0.6 }
const R_MAX = maxFitRadius(TUBE) // ≈ 4.1 cm：泡内能画整圆的最大半径
const TUBE_D = TUBE.R * 2 // 泡内直径（cm），螺距超过它就绕不满一圈

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function fitFont(ctx, text, maxW, size, weight = '') {
  let fs = size
  setFont(ctx, fs, weight)
  while (ctx.measureText(text).width > maxW && fs > 7) { fs -= 0.5; setFont(ctx, fs, weight) }
  return fs
}
function wrapText(ctx, text, maxW) {
  const lines = []; let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch } else cur += ch
  }
  if (cur) lines.push(cur)
  return lines
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
const sup = (n) => String(n).split('').map((ch) => SUP[ch] || ch).join('')
function sci(v, d = 2) {
  if (!Number.isFinite(v)) return '∞'
  if (Math.abs(v) < 1e-12) return '0'
  const sg = v < 0 ? '−' : ''
  const a = Math.abs(v), e = Math.floor(Math.log10(a)), m = a / 10 ** e
  return `${sg}${m.toFixed(d)}×10${sup(e)}`
}

function fitText(ctx, txt, maxW) {
  if (ctx.measureText(txt).width <= maxW) return txt
  let t = txt
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
  return `${t}…`
}

function arrow(ctx, x1, y1, x2, y2, color, width = 1.8, head = 8) {
  ctx.strokeStyle = color; ctx.lineWidth = width
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  const ang = Math.atan2(y2 - y1, x2 - x1)
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42))
  ctx.closePath(); ctx.fillStyle = color; ctx.fill()
}

/** 磁场 ×（垂直纸面向里） */
function cross(ctx, x, y, s, color, lw = 1.5) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s)
  ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s)
  ctx.stroke()
  ctx.lineCap = 'butt'
}

/** 带白底的标注（压在 × 阵列上也读得清） */
function tag(ctx, text, x, y, o = {}) {
  const { size = 12, color = '#5D7079', weight = '', align = 'left', bg = 'rgba(255,255,255,0.94)' } = o
  setFont(ctx, size, weight)
  const tw = ctx.measureText(text).width
  const th = size * 1.25
  const bx = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x
  ctx.beginPath(); ctx.roundRect(bx - 5, y - th / 2 - 3, tw + 10, th + 6, 4)
  ctx.fillStyle = bg; ctx.fill()
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText(text, bx, y + 0.5)
}

/** tag 的限宽版：手机紧凑主图窄，长句按 maxW 截断加省略号，避免压出边框 */
function tagFit(ctx, text, x, y, maxW, o = {}) {
  setFont(ctx, o.size || 12, o.weight || '')
  tag(ctx, fitText(ctx, text, Math.max(60, maxW)), x, y, o)
}

/**
 * 等距螺旋的轴测投影（照课本/抖音那三张示意的画法）：
 * 轴水平向左（沿 B），圈在竖直平面内，每圈前进 pitch；
 * cosφ>0 那半圈朝观察者这边（近侧实线），另一半绕到后面（虚线）。
 */
function helixPts({ x, y, R, k = 0.5, pitch, turns, per = 96 }) {
  const n = Math.max(32, Math.round(turns * per))
  const pts = []
  for (let i = 0; i <= n; i += 1) {
    const t = i / n
    const phi = t * Math.PI * 2 * turns
    const adv = t * pitch * turns
    pts.push({
      t,
      phi,
      x: x - adv - k * R * Math.cos(phi), // 近侧往左鼓，远侧往里收
      y: y - R * Math.sin(phi),
      near: Math.cos(phi) >= 0,
    })
  }
  return pts
}

/** 把点按“近/远”拆成几段连续折线分别描边（远侧虚线，近侧实线，近侧后画自然压住远侧） */
function strokeRuns(ctx, pts, near, o) {
  const { color, width, dash } = o
  ctx.setLineDash(dash || [])
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  let drawing = false
  pts.forEach((p) => {
    if (p.near !== near) { drawing = false; return }
    if (!drawing) { ctx.moveTo(p.x, p.y); drawing = true } else ctx.lineTo(p.x, p.y)
  })
  ctx.stroke()
}

/**
 * 立体螺旋的描边：远侧虚线（绕到后面去了）+ 近侧实心管 + 一道偏法线的浅色高光，
 * 远侧线宽也按透视收一点，看起来才像一根有粗细的线圈。
 */
function strokeHelix(ctx, pts, o = {}) {
  const {
    near = '#22313A', far = 'rgba(74,92,102,0.60)', hl = 'rgba(215,229,235,0.95)',
    nearW = 5, farW = 1.6, dash = [6, 5], hlW = 1.7,
  } = o
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'

  // 1) 后面那半圈：细虚线
  strokeRuns(ctx, pts, false, { color: far, width: farW, dash })
  // 2) 前面那半圈：粗实线（后画，自然压住后面那半圈）
  strokeRuns(ctx, pts, true, { color: near, width: nearW })

  // 3) 高光：沿法线方向偏一点，模拟圆柱受光面
  ctx.setLineDash([])
  ctx.strokeStyle = hl
  ctx.lineWidth = hlW
  ctx.beginPath()
  let drawing = false
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]
    if (!p.near) { drawing = false; continue }
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b.x - a.x, dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const ox = p.x + (dy / len) * nearW * 0.3, oy = p.y - (dx / len) * nearW * 0.3
    if (!drawing) { ctx.moveTo(ox, oy); drawing = true } else ctx.lineTo(ox, oy)
  }
  ctx.stroke()
  ctx.restore()
}

/** 螺旋上 t∈[0,1] 处的点（电子位置用） */
function helixAt(pts, t) {
  const i = clamp(Math.round(t * (pts.length - 1)), 0, pts.length - 1)
  return pts[i]
}

export default function LorentzForceScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTab] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)

  // 可变工作状态：canvas 每帧直接读，改完再 push() 成不可变快照喂给 3D
  const S = useRef({
    tab: 1,
    mode: 0, // Tab1 主图演示：0 圆周 / 1 直线 / 2 螺旋
    phase: 0,
    toast: null,
    closed: false,
    warm: 0,
    U: 200,
    Ud: 0, // 偏转极电压（0–300 V）
    pol: 1, // 偏转极电压方向：+1 上正 / 0 断路 / −1 下正
    I: 0.8,
    theta: 90, // 速度与 B 的夹角（°）
    dir: 'in', // 磁场方向：in = 垂直纸面向里 ⊗，out = 向外 ⊙
    dragSlider: null,
    lastTouched: 'diyUd',
  })
  const [snap, setSnap] = useState({ closed: false, warm: 0, U: 200, Ud: 0, pol: 1, I: 0.8, theta: 90, dir: 'in' })
  const [frame, setFrame] = useState({ compact: false, palW: 240 })
  const [portraitTip, setPortraitTip] = useState(false)
  const lastPush = useRef(0)

  function push() {
    lastPush.current = performance.now()
    const s = S.current
    setSnap({ closed: s.closed, warm: s.warm, U: s.U, Ud: s.Ud, pol: s.pol, I: s.I, theta: s.theta, dir: s.dir })
  }
  function pushSoon() {
    if (performance.now() - lastPush.current > 90) push()
  }

  function say(text) { S.current.toast = { text, until: Date.now() + 2200 } }

  function reset() {
    Object.assign(S.current, { closed: false, warm: 0, U: 200, Ud: 0, pol: 1, I: 0.8, theta: 90, dir: 'in', mode: 0, phase: 0, dragSlider: null, lastTouched: 'diyUd' })
    push()
    say('参数已复位')
  }

  // 状态判定
  function beamState(s) {
    if (!s.closed) return 'off'
    if (s.warm < 1) return 'warm'
    if (s.U < U_ON) return 'still'
    const hasB = s.I > I_ON
    const hasE = s.Ud > 0 && s.pol !== 0
    if (hasE && hasB) return 'mixed'
    if (hasE) return 'edeflect'
    if (!hasB) return 'straight'
    if (s.theta >= 88) return 'circle'
    if (s.theta <= 2) return 'line'
    return 'helix'
  }

  function measure(s) {
    const ph = beamPhysicsT(s.U, s.I, s.theta)
    const pl = plateDeflect(s.U, s.Ud, s.pol)
    return { ...ph, pl, D: ph.rCm * 2, live: s.closed && s.warm >= 1, fit: ph.rCm <= R_MAX }
  }

  function layout(W, H) {
    const PAD = 10
    const compact = H < 360 || W < 900 // 手机横屏 / 强制横屏：面板与画布都换紧凑姿态
    // 手机上面板要放得下「一行一控件」的大热区，宽一点：244–272（原 232–276 时按钮只有 20px 高）
    const palW = compact ? clamp(Math.round(W * 0.30), 244, 272) : clamp(W * 0.19, 220, 260)
    const top = 50
    const stage = { x: PAD, y: top, w: W - palW - PAD * 3, h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW, compact }
  }

  // ══════════════════════════════════════════════════════════════
  //  Tab1：演示
  // ══════════════════════════════════════════════════════════════

  function drawBoard(ctx, A, s) {
    ctx.beginPath(); ctx.roundRect(A.x, A.y, A.w, A.h, 12)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const pad = 22
    const x0 = A.x + pad, y0 = A.y + pad
    const w = A.w - pad * 2, h = A.h - pad * 2
    // 手机横屏（画布高 ~280）：改用紧凑版式，桌面版式原样保留
    s._compact = A.h < 360 || A.w < 780
    if (s._compact) {
      drawBoardCompact(ctx, { x: A.x + 10, y: A.y + 8, w: A.w - 20, h: A.h - 16 }, s)
      return
    }
    const footH = 76
    const leftW = Math.round(w * 0.555)
    const rightX = x0 + leftW + 18, rightW = w - leftW - 18
    const figH = h - footH - 14
    const gap = 12
    const ch = (figH - gap * 2) / 3

    drawLorentzFigure(ctx, { x: x0, y: y0, w: leftW, h: figH }, s)
    for (let i = 0; i < 3; i += 1) {
      drawCaseCard(ctx, { x: rightX, y: y0 + i * (ch + gap), w: rightW, h: ch }, i, s)
    }
    drawFormulaBar(ctx, { x: x0, y: y0 + figH + 14, w: leftW, h: footH },
      { x: rightX, y: y0 + figH + 14, w: rightW, h: footH })
  }

  /** 手机紧凑板：左主图 · 右三卡（省掉小图与长正文）· 底部一条公式 + 电场对照 */
  function drawBoardCompact(ctx, B0, s) {
    const gap = 6
    const footH = 30
    const RESERVE_R = 104 // 右下「查看结论」浮钮占位
    const figH = B0.h - footH - 6
    const leftW = Math.round(B0.w * 0.52)
    const rightX = B0.x + leftW + 8
    const rightW = B0.w - leftW - 8
    const ch = (figH - gap * 2) / 3

    drawLorentzFigure(ctx, { x: B0.x, y: B0.y, w: leftW, h: figH }, s)
    for (let i = 0; i < 3; i += 1) {
      drawCaseCard(ctx, { x: rightX, y: B0.y + i * (ch + gap), w: rightW, h: ch }, i, s, { compact: true })
    }

    // 公式条：左 r/T，右电场对照；右端留出浮钮位置
    const by = B0.y + figH + 6
    const barW = Math.max(180, B0.w - RESERVE_R)
    const halfW = Math.round((barW - 6) * 0.56)
    ctx.beginPath(); ctx.roundRect(B0.x, by, halfW, footH, 8)
    ctx.fillStyle = '#F5FAFA'; ctx.fill(); ctx.strokeStyle = '#DCEBE9'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('r = mv/(qB)', B0.x + 10, by + footH / 2)
    setFont(ctx, 11); ctx.fillStyle = C.sub
    ctx.fillText(fitText(ctx, 'T = 2πm/(qB)　与 v 无关　v = √(2eU/m)', halfW - 120), B0.x + 96, by + footH / 2 + 1)

    const rx = B0.x + halfW + 6, rw = barW - halfW - 6
    ctx.beginPath(); ctx.roundRect(rx, by, rw, footH, 8)
    ctx.fillStyle = '#FBF8F9'; ctx.fill(); ctx.strokeStyle = '#EEDDE4'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10.6); ctx.fillStyle = C.magenta; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText(fitText(ctx, '对照：电场力做功 → 类平抛；洛伦兹力不做功 → 圆 / 螺旋', rw - 16), rx + 8, by + footH / 2)
  }

  /** 磁场区：虚线边界 + 场符号（① 里向 ×；②③ 沿轴指向左的箭头） */
  function drawField(ctx, B, mode, avoid, compact = false) {
    ctx.save()
    ctx.setLineDash([7, 5]); ctx.strokeStyle = 'rgba(142,68,173,0.42)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.roundRect(B.x, B.y, B.w, B.h, 10); ctx.stroke()
    ctx.setLineDash([]); ctx.restore()
    if (mode === 0) {
      const step = compact ? 38 : 46
      for (let y = B.y + 34; y < B.y + B.h - 10; y += step) {
        for (let x = B.x + 30; x < B.x + B.w - 10; x += step) cross(ctx, x, y, 4.6, 'rgba(142,68,173,0.5)', 1.4)
      }
      cross(ctx, B.x + 22, B.y + 24, 5.5, C.violet, 1.8)
      tag(ctx, compact ? 'B 向里（匀强磁场）' : 'B 垂直纸面向里（匀强磁场）', B.x + 36, B.y + 24, { size: 12.5, color: C.violet })
      return
    }
    const skip = (yy) => avoid && yy > avoid[0] && yy < avoid[1]
    for (let y = B.y + 30; y < B.y + B.h - 6; y += 44) {
      if (skip(y)) continue
      arrow(ctx, B.x + B.w - 18, y, B.x + 16, y, 'rgba(142,68,173,0.26)', 1.2, 7)
    }
    tag(ctx, mode === 1 ? 'B ∥ v：磁场沿束流方向' : 'B 沿螺旋轴（与 v∥ 同向）', B.x + 18, B.y + 18, { size: 12.5, color: C.violet })
  }

  /** 电子枪：枪口在 (tipX, tipY)，枪身朝右 */
  function drawGun(ctx, tipX, tipY) {
    ctx.fillStyle = '#8C9AA2'
    ctx.beginPath(); ctx.roundRect(tipX + 6, tipY - 11, 76, 22, 5); ctx.fill()
    ctx.strokeStyle = '#6E7C84'; ctx.lineWidth = 1; ctx.stroke()
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = '#B08348'
      ctx.beginPath(); ctx.roundRect(tipX + 20 + i * 16, tipY - 13, 5, 26, 2); ctx.fill()
    }
    ctx.fillStyle = '#2E373E'
    ctx.beginPath()
    ctx.moveTo(tipX, tipY - 5)
    ctx.lineTo(tipX + 11, tipY - 9)
    ctx.lineTo(tipX + 11, tipY + 9)
    ctx.lineTo(tipX, tipY + 5)
    ctx.closePath(); ctx.fill()
    tag(ctx, '电子枪', tipX + 46, tipY + 27, { size: 11.5, color: C.sub, align: 'center' })
  }

  /** 主图：按 s.mode 切 ① 圆周 / ② 直线 / ③ 螺旋 */
  function drawLorentzFigure(ctx, F, s) {
    const B = { x: F.x + 4, y: F.y + 4, w: F.w - 8, h: F.h - 8 }
    const mode = s.mode || 0
    // 螺旋演示时给线圈让出中带，磁场箭头只画在上、下两条带里
    const R0 = clamp(B.h * 0.135, 52, 84)
    const avoid = mode === 2 ? [B.y + B.h * 0.5 - R0 - 22, B.y + B.h * 0.5 + R0 + 22] : null
    drawField(ctx, B, mode, avoid, !!s._compact)
    if (mode === 1) drawFigLine(ctx, B, s)
    else if (mode === 2) drawFigHelix(ctx, B, s)
    else drawFigCircle(ctx, F, B, s)
  }

  /** ① v ⊥ B：圆周（轨迹从枪口起笔，一圈画完 → 连成整圆 → 下一周期重来） */
  function drawFigCircle(ctx, F, B, s) {
    const r = Math.max(4, Math.min(F.h * 0.30, F.w * 0.235))
    const O = { x: F.x + F.w * 0.46, y: F.y + F.h * 0.34 }
    const E = { x: O.x, y: O.y + r } // 入射点：圆的最低点
    const a0 = Math.PI / 2 // 入射点角度（屏幕上圆的最低点，canvas 角度顺时针为正）
    const p = clamp((s.phase || 0) / 0.82, 0, 1) // 0→1 画完一圈，余下 18% 停在整圆上喘口气
    const head = a0 + Math.PI * 2 * p // 从枪口向左起步 ⇒ 顺时针
    const done = p >= 1

    // 已扫过的那段轨迹：白色描边压住 × 阵列，再压墨线；画完后整圆显示
    if (p > 0.001) {
      ctx.beginPath(); ctx.arc(O.x, O.y, r, a0, head, false)
      ctx.strokeStyle = 'rgba(255,255,255,0.94)'; ctx.lineWidth = 9; ctx.stroke()
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.2; ctx.stroke()
    }

    // 电子枪：枪身放在圆周外（右下），画在圆之后才不会被白描边盖住枪口
    drawGun(ctx, E.x + 4, E.y + 4)

    // 运动中的电子 + 拖尾（拖尾贴着已画的弧，方向也是顺时针）
    if (!done) {
      ctx.beginPath(); ctx.arc(O.x, O.y, r, head - 0.55, head, false)
      ctx.strokeStyle = 'rgba(44,111,175,0.42)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt'
      const px = O.x + Math.cos(head) * r, py = O.y + Math.sin(head) * r
      ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2)
      ctx.fillStyle = C.blue; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()
    } else {
      // 停顿时电子回到入射点，表示这一圈已经跑完
      ctx.beginPath(); ctx.arc(E.x, E.y, 7, 0, Math.PI * 2)
      ctx.fillStyle = C.blue; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()
    }

    // v：入射点水平向左
    arrow(ctx, E.x, E.y, E.x - r * 0.92, E.y, C.magenta, 2.2, 10)
    tag(ctx, 'v', E.x - r * 0.92 + 8, E.y - 16, { size: 14, color: C.magenta, weight: 'bold', align: 'center' })

    // F：入射点指向圆心（向上）
    arrow(ctx, E.x, E.y, E.x, E.y - r * 0.62, C.green, 2.2, 10)
    tag(ctx, 'F = qvB', E.x - 12, E.y - r * 0.62 - 12, { size: 13, color: C.green, weight: 'bold', align: 'right' })

    // r：圆心到入射点（虚线）
    ctx.save()
    ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(93,112,121,0.85)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(E.x, E.y); ctx.stroke()
    ctx.setLineDash([]); ctx.restore()
    tag(ctx, 'r', E.x + 8, O.y + r * 0.17, { size: 12.5, color: C.sub })
    tagFit(ctx, 'r = mv/(qB)', E.x + 8, O.y + r * 0.17 + 19, B.x + B.w - E.x - 16, { size: 11.5, color: C.sub })

    // 圆心
    ctx.beginPath(); ctx.arc(O.x, O.y, 4.5, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill()
    tag(ctx, '圆心 O', O.x + 8, O.y - 14, { size: 12, color: C.ink })

    // v ⊥ F 的直角标记
    ctx.strokeStyle = 'rgba(44,49,58,0.5)'; ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(E.x - 15, E.y); ctx.lineTo(E.x - 15, E.y - 15); ctx.lineTo(E.x, E.y - 15)
    ctx.stroke()

    if (!s._compact) tagFit(ctx, '洛伦兹力 F ⊥ v：只改方向、不做功 ⇒ 速率不变，轨迹是圆', B.x + 16, B.y + B.h - 16, B.w - 32, { size: 12, color: C.sub })
  }

  /** ② v ∥ B：匀速直线（F = 0） */
  function drawFigLine(ctx, B, s) {
    const y = B.y + B.h * 0.54
    const tipX = B.x + B.w - 92
    drawGun(ctx, tipX, y)
    const x1 = B.x + 44

    // 轨迹：白描边压住 B 箭头
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(tipX - 2, y)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 7; ctx.stroke()
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke()

    // 已走过的拖尾 + 电子
    const p = s.phase || 0
    const px = tipX - 8 - (tipX - 8 - x1) * p
    ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(tipX - 8, y)
    ctx.strokeStyle = 'rgba(44,111,175,0.5)'; ctx.lineWidth = 4.4; ctx.stroke()
    ctx.beginPath(); ctx.arc(px, y, 7, 0, Math.PI * 2); ctx.fillStyle = C.blue; ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()

    // v 与 B 同向的两支箭头 + 平行标记
    arrow(ctx, px, y - 30, px - 96, y - 30, C.magenta, 2.2, 10)
    tag(ctx, 'v', px - 100, y - 31, { size: 14, color: C.magenta, weight: 'bold', align: 'right' })
    arrow(ctx, px, y - 58, px - 96, y - 58, C.violet, 2.2, 10)
    tag(ctx, 'B', px - 100, y - 59, { size: 14, color: C.violet, weight: 'bold', align: 'right' })
    tag(ctx, 'v ∥ B', px - 48, y - 44, { size: 12.5, color: C.violet, weight: 'bold', align: 'center' })

    tag(ctx, 'F = 0', px + 22, y + 24, { size: 14, color: C.green, weight: 'bold' })
    if (!s._compact) tagFit(ctx, 'v ∥ B 时不受洛伦兹力 ⇒ 匀速直线，不转弯', B.x + 16, B.y + B.h - 16, B.w - 32, { size: 12, color: C.sub })
  }

  /** ③ v 与 B 斜交：等距螺旋（课本画法：大圈、前后半圈实/虚分画） */
  function drawFigHelix(ctx, B, s) {
    const R = clamp(B.h * 0.135, 52, 84)  // 圈半径（半高）
    const cy = B.y + B.h * 0.5
    const k = 0.42                         // 圈的横向张开量（窄一点更像弹簧）
    const pitch = R * 0.95                 // 螺距 < 直径 ⇒ 相邻圈互相套住
    const span = B.w - 200
    const turns = Math.max(3, Math.round(span / pitch))
    const x0 = B.x + B.w - 120
    const pts = helixPts({ x: x0, y: cy, R, k, pitch, turns })

    // 轴线（B 方向，虚线）
    ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(142,68,173,0.45)'; ctx.lineWidth = 1.1
    ctx.beginPath(); ctx.moveTo(x0 + 16, cy); ctx.lineTo(x0 - span - 16, cy); ctx.stroke(); ctx.setLineDash([]); ctx.restore()

    // 电子枪：近端，枪口对着入点
    drawGun(ctx, x0 + 6, cy)

    // 线圈：前半圈（近侧）实心粗线，后半圈（绕到后面）虚线
    strokeHelix(ctx, pts, { near: C.ink, far: 'rgba(74,92,102,0.62)', nearW: 6, farW: 2, dash: [8, 6], hlW: 2.1 })

    // 电子 + 拖尾（跑到后半圈时画成空心，和虚线一致）
    const p = s.phase || 0
    const i0 = clamp(Math.round((p - 0.07) * (pts.length - 1)), 0, pts.length - 1)
    const i1 = clamp(Math.round(p * (pts.length - 1)), 0, pts.length - 1)
    const cur = pts[i1]
    ctx.beginPath(); ctx.moveTo(pts[i0].x, pts[i0].y)
    for (let i = i0; i <= i1; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.strokeStyle = 'rgba(44,111,175,0.55)'; ctx.lineWidth = 4.4; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt'
    ctx.beginPath(); ctx.arc(cur.x, cur.y, 7.5, 0, Math.PI * 2)
    if (cur.near) { ctx.fillStyle = C.blue; ctx.fill() } else { ctx.fillStyle = '#fff'; ctx.fill() }
    ctx.strokeStyle = cur.near ? '#fff' : C.blue; ctx.lineWidth = 2.2; ctx.stroke()

    // 入点处把 v 拆成 v∥（沿 B）与 v⊥（垂直 B）
    const vx = x0 + 8, vy = cy
    const vdx = pitch * 1.6, vdy = R * 0.95
    arrow(ctx, vx, vy, vx - vdx, vy, C.magenta, 2.2, 9)                                // v∥
    tag(ctx, 'v∥', vx - vdx / 2, vy + 13, { size: 13, color: C.magenta, weight: 'bold', align: 'center' })
    ctx.save(); ctx.setLineDash([4, 4])
    arrow(ctx, vx, vy, vx, vy - vdy, 'rgba(194,24,91,0.7)', 1.8, 8)                    // v⊥（虚线）
    ctx.restore()
    tag(ctx, 'v⊥', vx + 11, vy - vdy + 6, { size: 12.5, color: C.magenta })
    arrow(ctx, vx, vy, vx - vdx, vy - vdy, C.magenta, 2.4, 10)                         // v 合速度
    tag(ctx, 'v', vx - vdx + 24, vy - vdy + 6, { size: 13, color: C.magenta, weight: 'bold', align: 'right' })

    // 螺距 d：相邻两个波峰之间的括号（放在中段，避开右端的 v 分解）
    const m0 = Math.max(1, Math.round(turns * 0.42))
    const c1x = x0 - pitch * (0.25 + m0), c2x = c1x - pitch
    const by = cy - R - 34
    ctx.strokeStyle = 'rgba(217,131,36,0.9)'; ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(c1x, by + 8); ctx.lineTo(c1x, by); ctx.lineTo(c2x, by); ctx.lineTo(c2x, by + 8)
    ctx.stroke()
    tag(ctx, '螺距 d = v∥·T', (c1x + c2x) / 2, by - 11, { size: 12, color: C.orange, weight: 'bold', align: 'center' })

    // r：轴到波峰的半径
    arrow(ctx, c1x, cy, c1x, cy - R + 6, 'rgba(46,125,50,0.85)', 1.4, 7)
    arrow(ctx, c1x, cy - R + 16, c1x, cy - 4, 'rgba(46,125,50,0.85)', 1.4, 7)
    tag(ctx, 'r', c1x + 10, cy - R / 2, { size: 12.5, color: C.green, weight: 'bold' })

    // 结论
    if (!s._compact) tagFit(ctx, 'v∥ 匀速前进 + v⊥ 绕圆 ⇒ 一边转圈一边沿 B 走', B.x + 16, B.y + B.h - 46, B.w - 32, { size: 12, color: C.ink })
    if (!s._compact) tagFit(ctx, '等距螺旋：后半圈用虚线，相邻两峰间距就是螺距 d', B.x + 16, B.y + B.h - 16, B.w - 32, { size: 12, color: C.sub })
  }

  /** 右侧三类运动卡片：点一下就在左边大图里播对应的动画 */
  function drawCaseCard(ctx, K, idx, s, o = {}) {
    const compact = !!o.compact
    const active = (s.mode || 0) === idx
    ctx.beginPath(); ctx.roundRect(K.x, K.y, K.w, K.h, 10)
    ctx.fillStyle = active ? '#FFFFFF' : '#FAFCFC'; ctx.fill()
    ctx.strokeStyle = active ? [C.green, C.blue, C.orange][idx] : '#E3EDEC'; ctx.lineWidth = active ? 1.8 : 1; ctx.stroke()

    const title = ['① v ⊥ B：匀速圆周运动', '② v ∥ B：匀速直线运动', '③ v 与 B 斜交：等距螺旋'][idx]
    const tone = [C.green, C.blue, C.orange][idx]
    const body = [
      'F = qvB 始终指向圆心、不做功；半径 r = mv/(qB)，周期 T = 2πm/(qB)，与速度大小无关。',
      'v 与 B 平行时不受洛伦兹力（F = 0），电子按原速度做匀速直线运动。',
      '把 v 分成 v∥（不变）与 v⊥（绕圆），合成螺距 d = v∥·T 的等距螺旋：侧看是圆，正看是正弦。',
    ][idx]

    if (compact) {
      // 手机紧凑卡：只有标题 + 状态 + 两行正文（小图省掉，点卡看左边大图）
      setFont(ctx, 11.8, 'bold'); ctx.fillStyle = tone; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(fitText(ctx, title, K.w - 86), K.x + 11, K.y + 7)
      const chip = active ? '▶ 播放中' : '▶ 看动画'
      setFont(ctx, 9.5, 'bold')
      const cw = ctx.measureText(chip).width + 12
      ctx.beginPath(); ctx.roundRect(K.x + K.w - cw - 9, K.y + 6, cw, 15, 7.5)
      ctx.fillStyle = active ? tone : 'rgba(255,255,255,0.9)'; ctx.fill()
      if (!active) { ctx.strokeStyle = '#D7E3E8'; ctx.lineWidth = 1; ctx.stroke() }
      ctx.fillStyle = active ? '#fff' : C.faint; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(chip, K.x + K.w - cw / 2 - 9, K.y + 13.8)

      setFont(ctx, 10.4); ctx.fillStyle = '#3B4A52'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      const lines = wrapText(ctx, body, K.w - 22).slice(0, 2)
      const ty0 = K.y + 24
      const lh = Math.min(15, (K.h - 26) / 2)
      lines.forEach((ln, i) => ctx.fillText(fitText(ctx, ln, K.w - 22), K.x + 11, ty0 + i * lh))
      pushArea({
        n: `case${idx}`, x: K.x, y: K.y, w: K.w, h: K.h,
        onClick: () => {
          s.mode = idx
          s.phase = 0
          say(['看圆周：F ⊥ v，轨迹是圆', '看直线：v ∥ B，F = 0', '看螺旋：v 拆成 v∥ 与 v⊥'][idx])
        },
      })
      return
    }

    setFont(ctx, 13, 'bold'); ctx.fillStyle = tone; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(title, K.x + 16, K.y + 11)

    // 右上角状态标记：播放中 / 点我播放
    const chip = active ? '▶ 播放中' : '▶ 看动画'
    setFont(ctx, 10.5, 'bold')
    const cw = ctx.measureText(chip).width + 16
    ctx.beginPath(); ctx.roundRect(K.x + K.w - cw - 12, K.y + 9, cw, 18, 9)
    ctx.fillStyle = active ? tone : 'rgba(255,255,255,0.9)'; ctx.fill()
    if (!active) { ctx.strokeStyle = '#D7E3E8'; ctx.lineWidth = 1; ctx.stroke() }
    ctx.fillStyle = active ? '#fff' : C.faint; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(chip, K.x + K.w - cw / 2 - 12, K.y + 18.5)

    const fig = { x: K.x + 16, y: K.y + 40, w: Math.round(K.w * 0.44), h: K.h - 52 }
    const tx = fig.x + fig.w + 16, tw = K.x + K.w - tx - 14

    if (idx === 0) drawMiniCircle(ctx, fig, s)
    if (idx === 1) drawMiniLine(ctx, fig, s)
    if (idx === 2) drawMiniHelix(ctx, fig, s)

    setFont(ctx, 11.8); ctx.fillStyle = '#3B4A52'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    let ty = fig.y + 12
    for (const ln of wrapText(ctx, body, tw)) { ctx.fillText(ln, tx, ty); ty += 17 }

    pushArea({
      n: `case${idx}`, x: K.x, y: K.y, w: K.w, h: K.h,
      onClick: () => {
        s.mode = idx
        s.phase = 0
        say(['看圆周：F ⊥ v，轨迹是圆', '看直线：v ∥ B，F = 0', '看螺旋：v 拆成 v∥ 与 v⊥'][idx])
      },
    })
  }

  function drawMiniCircle(ctx, A, _s) {
    ctx.beginPath(); ctx.roundRect(A.x, A.y, A.w, A.h, 8)
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#E6EEF0'; ctx.lineWidth = 1; ctx.stroke()
    for (let y = A.y + 16; y < A.y + A.h - 6; y += 26) {
      for (let x = A.x + 16; x < A.x + A.w - 6; x += 26) cross(ctx, x, y, 3, 'rgba(142,68,173,0.45)', 1.1)
    }
    const r = Math.max(4, Math.min(A.h * 0.32, A.w * 0.28))
    const O = { x: A.x + A.w * 0.5, y: A.y + A.h * 0.48 }
    ctx.beginPath(); ctx.arc(O.x, O.y, r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.stroke()
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke()
    const E = { x: O.x, y: O.y + r }
    arrow(ctx, E.x, E.y, E.x - r * 0.85, E.y, C.magenta, 1.6, 6)
    arrow(ctx, E.x, E.y, E.x, E.y - r * 0.66, C.green, 1.6, 6)
    ctx.beginPath(); ctx.arc(E.x, E.y, 4.2, 0, Math.PI * 2); ctx.fillStyle = C.blue; ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke()
  }

  function drawMiniLine(ctx, A, s) {
    ctx.beginPath(); ctx.roundRect(A.x, A.y, A.w, A.h, 8)
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#E6EEF0'; ctx.lineWidth = 1; ctx.stroke()
    const n = 5
    for (let i = 0; i < n; i += 1) {
      const y = A.y + 14 + (i * (A.h - 28)) / (n - 1)
      arrow(ctx, A.x + 10, y, A.x + A.w - 10, y, 'rgba(142,68,173,0.55)', 1.3, 5)
    }
    const my = A.y + A.h / 2
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(34,49,58,0.5)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(A.x + 22, my); ctx.lineTo(A.x + A.w - 14, my); ctx.stroke(); ctx.restore()
    arrow(ctx, A.x + 24, my, A.x + 24 + A.w * 0.5, my, C.magenta, 2, 7)
    const p = s && s.phase ? s.phase : 0
    const dx = A.x + 24 + (A.w - 46) * p
    ctx.beginPath(); ctx.arc(dx, my, 4.6, 0, Math.PI * 2); ctx.fillStyle = C.blue; ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke()
    setFont(ctx, 10.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'
    ctx.fillText('F = 0', A.x + 30, my - 8)
  }

  /** ③ 小图：轴测线圈（沿 B 前进的等距螺旋），远侧淡、近侧深 */
  function drawMiniHelix(ctx, A, s) {
    ctx.beginPath(); ctx.roundRect(A.x, A.y, A.w, A.h, 8)
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#E6EEF0'; ctx.lineWidth = 1; ctx.stroke()
    const n = 5
    for (let i = 0; i < n; i += 1) {
      const y = A.y + 14 + (i * (A.h - 28)) / (n - 1)
      arrow(ctx, A.x + A.w - 8, y, A.x + 8, y, 'rgba(142,68,173,0.45)', 1.2, 5)
    }
    const cy = A.y + A.h / 2
    const R = Math.min(15, A.h * 0.26)
    const x0 = A.x + A.w - 22
    const span = A.w - 46
    const pitch = R * 1.6
    const turns = Math.max(3, Math.round(span / pitch))

    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(34,49,58,0.35)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(x0 + 6, cy); ctx.lineTo(x0 - span - 6, cy); ctx.stroke(); ctx.restore()

    const pts = helixPts({ x: x0, y: cy, R, k: 0.5, pitch, turns, per: 56 })
    strokeHelix(ctx, pts, { far: 'rgba(44,49,58,0.55)', near: C.ink, farW: 1.1, nearW: 1.9, dash: [4, 3] })

    const p = s && s.phase ? s.phase : 0
    const cur = helixAt(pts, p)
    ctx.beginPath(); ctx.arc(cur.x, cur.y, 4.6, 0, Math.PI * 2)
    if (cur.near) { ctx.fillStyle = C.blue; ctx.fill() } else { ctx.fillStyle = '#fff'; ctx.fill() }
    ctx.strokeStyle = cur.near ? '#fff' : C.blue; ctx.lineWidth = 1.6; ctx.stroke()
  }

  function drawFormulaBar(ctx, L, R) {
    ctx.beginPath(); ctx.roundRect(L.x, L.y, L.w, L.h, 10)
    ctx.fillStyle = '#F5FAFA'; ctx.fill(); ctx.strokeStyle = '#DCEBE9'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 19, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('r = mv/(qB)', L.x + 20, L.y + 26)
    setFont(ctx, 12.5); ctx.fillStyle = C.sub
    ctx.fillText('T = 2πm/(qB)　与 v 无关，只由 B 和荷质比决定', L.x + 200, L.y + 26)
    setFont(ctx, 11.5); ctx.fillStyle = C.faint
    ctx.fillText('v = √(2eU/m)：加速电压越高，入射速度越大', L.x + 20, L.y + 52)

    ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, 10)
    ctx.fillStyle = '#FBF8F9'; ctx.fill(); ctx.strokeStyle = '#EEDDE4'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 11.8); ctx.fillStyle = C.magenta; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('对照上一节：电场力 F = qE 可做功、改变速率 → 类平抛（抛物线）', R.x + 16, R.y + 16)
    ctx.fillStyle = C.sub
    ctx.fillText('洛伦兹力 F = qv×B 永不做功 → 只改方向，轨迹是圆 / 螺旋', R.x + 16, R.y + 40)
  }

  // ══════════════════════════════════════════════════════════════
  //  Tab2：整机演示仪（3D 嵌入舞台）+ 右侧参数面板
  // ══════════════════════════════════════════════════════════════

  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  function drawBtn(ctx, x, y, w, h, label, tone, onClick, name, size = 12) {
    const t = {
      primary: { bg: C.teal, bd: C.tealDark, fg: '#fff' },
      plain: { bg: '#F3F8F9', bd: '#D2E1E6', fg: '#205863' },
    }[tone] || { bg: '#fff', bd: '#ddd', fg: '#333' }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7)
    ctx.fillStyle = t.bg; ctx.fill(); ctx.strokeStyle = t.bd; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, size, 'bold'); ctx.fillStyle = t.fg
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    fitFont(ctx, label, w - 8, size, 'bold')
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5)
    pushArea({ n: name || 'btn', x, y, w, h, onClick })
  }

  function drawSlider(ctx, { x, y, w, ratio, onChange, name, hitH = 28, knob = 7 }) {
    ctx.beginPath(); ctx.roundRect(x, y - 3, w, 6, 3); ctx.fillStyle = '#DCE4E8'; ctx.fill()
    ctx.beginPath(); ctx.roundRect(x, y - 3, Math.max(3, clamp(ratio, 0, 1) * w), 6, 3); ctx.fillStyle = C.teal; ctx.fill()
    const kx = x + clamp(ratio, 0, 1) * w
    ctx.beginPath(); ctx.arc(kx, y, knob, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
    ctx.strokeStyle = C.teal; ctx.lineWidth = 1.8; ctx.stroke()
    pushArea({ n: name, x: x - 10, y: y - hitH / 2, w: w + 20, h: hitH, drag: 'slider', setX: (mx) => onChange(clamp((mx - x) / w, 0, 1)) })
  }

  /** 四根滑块的参数表（桌面/手机共用） */
  function sliderRows(s) {
    return [
      { name: 'diyUd', label: '偏转极电压 U_d', val: s.Ud, min: 0, max: UD_MAX, step: 10, fmt: (v) => `${Math.round(v)} V`, tone: C.orange,
        set: (v) => { s.Ud = v }, hint: 'U_d ↑ ⇒ 板间 E ↑ ⇒ 电子偏得更多（类平抛）' },
      { name: 'diyU', label: '加速极电压 U', val: s.U, min: 60, max: 250, step: 10, fmt: (v) => `${Math.round(v)} V`, tone: C.teal,
        set: (v) => { s.U = v }, hint: 'U ↑ ⇒ v ↑ ⇒ 轨迹变大' },
      { name: 'diyI', label: '励磁电流 I', val: s.I, min: 0, max: 2.5, step: 0.1, fmt: (v) => `${v.toFixed(2)} A`, tone: C.teal,
        set: (v) => { s.I = v }, hint: 'I ↑ ⇒ B ↑ ⇒ 轨迹变小' },
      { name: 'diyTh', label: '速度与 B 的夹角 θ', val: s.theta, min: 60, max: 90, step: 5, fmt: (v) => `${Math.round(v)}°`, tone: C.teal,
        set: (v) => { s.theta = v }, hint: '90° 圆周 · 越小越扁长（螺距变长）' },
    ]
  }

  /** 手机紧凑面板：电源 + 四滑块 + 两行方向键 + 提示，一行一控件、热区撑满行高 */
  function drawDevicePanelCompact(ctx, A, s) {
    const px = A.pal.x, pw = A.pal.w, py = A.pal.y, ph = A.pal.h
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const x = px + 10, w = pw - 20
    let ky = py + 5
    // 电源：26 高（原 24）——手机上手指目标越大越好
    drawBtn(ctx, x, ky, w, 26, s.closed ? '⏻ 断开电源' : '⏻ 合上电源', s.closed ? 'plain' : 'primary', () => {
      s.closed = !s.closed
      if (!s.closed) s.warm = 0
      say(s.closed ? '电源接通，预热后电子束射出' : '电源断开，束熄灭')
      push()
    }, 'diyPower', 12)
    ky += 28

    // 四行滑块：行距 30（原 26）、滑块热区 24（原 21），标签与数值同行
    sliderRows(s).forEach((r) => {
      setFont(ctx, 10.8, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(fitText(ctx, r.label, w - 62), x + 1, ky + 8)
      setFont(ctx, 11, 'bold'); ctx.fillStyle = r.tone === C.orange ? C.orange : C.tealDark
      ctx.textAlign = 'right'
      ctx.fillText(r.fmt(r.val), x + w - 1, ky + 8); ctx.textAlign = 'left'
      drawSlider(ctx, {
        x: x + 7, y: ky + 20, w: w - 14, ratio: (r.val - r.min) / (r.max - r.min), name: r.name, hitH: 24, knob: 6,
        onChange: (ratio) => {
          const raw = r.min + ratio * (r.max - r.min)
          const v = Math.round(raw / r.step) * r.step
          r.set(clamp(+v.toFixed(4), r.min, r.max))
          s.lastTouched = r.name
          pushSoon()
        },
      })
      ky += 30
    })

    // 极性一行 + 磁场方向一行：按钮 26 高（原 20），标签左置
    const labW = 26
    const setPol = (v) => {
      if (s.pol === v) { say(`极性已经是「${v === 0 ? '断路' : v > 0 ? '上正 +' : '下正 −'}」`); return }
      s.pol = v
      say(v === 0 ? '偏转极断路：板间无电场' : v > 0 ? '上板为正：E 向下，电子向上偏' : '下板为正：E 向上，电子向下偏')
      push()
    }
    setFont(ctx, 10); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('极性', x + 1, ky + 13)
    const b3 = (w - labW - 6) / 3
    ;[
      { v: 1, label: '上正 +', name: 'diyPolUp' },
      { v: 0, label: '断路', name: 'diyPolOff' },
      { v: -1, label: '下正 −', name: 'diyPolDown' },
    ].forEach((o, i) => {
      drawBtn(ctx, x + labW + i * (b3 + 3), ky, b3, 26, o.label, s.pol === o.v ? 'primary' : 'plain', () => setPol(o.v), o.name, 10.6)
    })
    ky += 28

    const setDir = (d) => {
      if (s.dir === d) { say(`磁场已经是「${d === 'in' ? '顺时 ⊗ 向里' : '逆时 ⊙ 向外'}」`); return }
      s.dir = d
      say(d === 'in' ? '顺时：B 向里，电子向上偏' : '逆时：B 向外，电子向下偏')
      push()
    }
    setFont(ctx, 10); ctx.fillStyle = C.sub
    ctx.fillText('磁场', x + 1, ky + 13)
    const b2 = (w - labW - 4) / 2
    drawBtn(ctx, x + labW, ky, b2, 26, '顺时 ⊗ 向里', s.dir === 'in' ? 'primary' : 'plain', () => setDir('in'), 'diyDirIn', 10.6)
    drawBtn(ctx, x + labW + b2 + 4, ky, b2, 26, '逆时 ⊙ 向外', s.dir === 'out' ? 'primary' : 'plain', () => setDir('out'), 'diyDirOut', 10.6)
    ky += 28

    // 读数搬到 3D 区左侧的 DOM 卡（这里只补一行操作提示，读数不重复占地方）
    const st = beamState(s)
    const tip = st === 'off'
      ? '合上电源 → 预热 2 s → 出束'
      : st === 'warm' ? '灯丝预热中，束还没出来…'
        : s.Ud > 0 && s.pol !== 0 ? '电子带负电：受力与 E 反向，极性翻则上下互换'
          : 'θ 调小成螺旋；I↑ 环变小；U↑ 环变大'
    if (py + ph - 4 - ky >= 12) {
      setFont(ctx, 9.4); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(fitText(ctx, tip, w - 4), x, ky + 2)
    }
  }

  /** 紧凑态读数（画在 3D 区右上角 DOM 卡，口径与桌面读数卡一致） */
  function readoutInfo(st, s) {
    const m = measure(s)
    const dsign = s.dir === 'in' ? '⊗ 向里' : '⊙ 向外'
    const title = liveLabel(st, s.dir, s.pol)
    if (!m.live) {
      return {
        title,
        l1: st === 'warm' ? `预热 ${Math.round(Math.min(1, s.warm) * 100)}%` : st === 'still' ? '加速电压太低' : '',
        l2: st === 'off' ? '合电源后阴极炽热，约 2 s 出束' : st === 'warm' ? '灯丝还没烧到发白，束出不来' : '把 U 调到 120 V 以上',
        bad: false,
      }
    }
    if (st === 'circle') {
      return {
        title,
        l1: `r = ${m.rCm.toFixed(2)} cm　v = ${sci(m.v)} m/s`,
        l2: `B = ${(m.B * 1000).toFixed(2)} mT ${dsign}　T = ${(m.T * 1e9).toFixed(1)} ns`,
        bad: !m.fit,
      }
    }
    if (st === 'helix') {
      return {
        title,
        l1: `r = ${m.rCm.toFixed(2)} cm　h = ${m.hCm.toFixed(2)} cm`,
        l2: `θ = ${Math.round(s.theta)}°　B = ${(m.B * 1000).toFixed(2)} mT ${dsign}`,
        bad: m.hCm > TUBE_D,
      }
    }
    if (st === 'line') {
      return { title, l1: 'θ = 0°：v ∥ B ⇒ F = 0', l2: `v = ${sci(m.v)} m/s　B = ${(m.B * 1000).toFixed(2)} mT ${dsign}`, bad: false }
    }
    if (st === 'edeflect' || st === 'mixed') {
      const pl = m.pl
      return {
        title,
        l1: `E = ${Math.abs(pl.E).toFixed(1)} V/cm　B = ${(m.B * 1000).toFixed(2)} mT ${dsign}`,
        l2: pl.hit !== 'none' ? 'y₁ 已超板间隙，电子撞到极板' : `y₁ = ${pl.y1Cm.toFixed(2)} cm　出板 θ = ${pl.thetaDeg.toFixed(1)}°`,
        bad: pl.hit !== 'none',
      }
    }
    return { title, l1: `v = ${sci(m.v)} m/s`, l2: '未加磁场、也没加偏转电压 → 直线', bad: false }
  }

  function drawDevicePanel(ctx, A, s) {
    if (A.compact) { drawDevicePanelCompact(ctx, A, s); return }
    const x = A.pal.x, w = A.pal.w, y = A.pal.y, h = A.pal.h
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    let ky = y + 14
    const compact = h <= 700 // 720p 高度紧张：省掉每行提示与后两步
    setFont(ctx, 13, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('设备面板', x + 12, ky); ky += 28

    drawBtn(ctx, x + 12, ky, w - 24, 32, s.closed ? '⏻ 断开电源' : '⏻ 合上电源', s.closed ? 'plain' : 'primary',
      () => {
        s.closed = !s.closed
        if (!s.closed) s.warm = 0
        say(s.closed ? '电源接通，预热后电子束射出' : '电源断开，束熄灭')
        push()
      }, 'diyPower')
    ky += 44

    const rows = [
      { name: 'diyUd', label: '偏转极电压 U_d', val: s.Ud, min: 0, max: UD_MAX, step: 10, fmt: (v) => `${Math.round(v)} V`, tone: C.orange,
        set: (v) => { s.Ud = v }, hint: 'U_d ↑ ⇒ 板间 E ↑ ⇒ 电子偏得更多（类平抛）' },
      { name: 'diyU', label: '加速极电压 U', val: s.U, min: 60, max: 250, step: 10, fmt: (v) => `${Math.round(v)} V`, tone: C.teal,
        set: (v) => { s.U = v }, hint: 'U ↑ ⇒ v ↑ ⇒ 轨迹变大' },
      { name: 'diyI', label: '励磁电流 I', val: s.I, min: 0, max: 2.5, step: 0.1, fmt: (v) => `${v.toFixed(2)} A`, tone: C.teal,
        set: (v) => { s.I = v }, hint: 'I ↑ ⇒ B ↑ ⇒ 轨迹变小' },
      { name: 'diyTh', label: '速度与 B 的夹角 θ', val: s.theta, min: 60, max: 90, step: 5, fmt: (v) => `${Math.round(v)}°`, tone: C.teal,
        set: (v) => { s.theta = v }, hint: '90° 圆周 · 越小越扁长（螺距变长）' },
    ]
    rows.forEach((r) => {
      setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(r.label, x + 12, ky)
      setFont(ctx, 12, 'bold'); ctx.fillStyle = r.tone === C.orange ? C.orange : C.tealDark
      ctx.textAlign = 'right'
      ctx.fillText(r.fmt(r.val), x + w - 12, ky); ctx.textAlign = 'left'
      ky += 16
      drawSlider(ctx, {
        x: x + 14, y: ky + 9, w: w - 28, ratio: (r.val - r.min) / (r.max - r.min), name: r.name,
        onChange: (ratio) => {
          const raw = r.min + ratio * (r.max - r.min)
          const v = Math.round(raw / r.step) * r.step
          r.set(clamp(+v.toFixed(4), r.min, r.max))
          s.lastTouched = r.name
          pushSoon()
        },
      })
      ky += 26
    })

    // 一行提示：跟着最近动过的那个滑块走（省地方，四个滑块都能有解释）
    const lastRow = rows.find((r) => r.name === s.lastTouched) || rows[0]
    if (!compact) {
      setFont(ctx, 10.5); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(lastRow.hint, x + 12, ky)
      ky += 20
    }

    // 偏转极电压方向：上正 / 断路 / 下正（实物三档跷跷板）
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('偏转极电压方向', x + 12, ky)
    ky += 16
    const thirdW = (w - 24 - 12) / 3
    ;[
      { v: 1, label: '上正 +', name: 'diyPolUp' },
      { v: 0, label: '断路', name: 'diyPolOff' },
      { v: -1, label: '下正 −', name: 'diyPolDown' },
    ].forEach((o, i) => {
      drawBtn(ctx, x + 12 + i * (thirdW + 6), ky, thirdW, 26, o.label, s.pol === o.v ? 'primary' : 'plain', () => {
        if (s.pol === o.v) return
        s.pol = o.v
        say(o.v === 0 ? '偏转极断路：板间无电场' : o.v > 0 ? '上板为正：E 向下，电子向上偏' : '下板为正：E 向上，电子向下偏')
        push()
      }, o.name)
    })
    ky += 32
    if (!compact) {
      setFont(ctx, 10.2); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText('电子带负电 ⇒ 受力与 E 反向，极性一翻，偏转上下互换', x + 12, ky)
      ky += 20
    }

    // 励磁电流方向：顺时 / 逆时（对应实物面板的方向开关）
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('励磁电流方向', x + 12, ky)
    ky += 18
    const halfW = (w - 24 - 8) / 2
    drawBtn(ctx, x + 12, ky, halfW, 28, '顺时 ⊗ 向里', s.dir === 'in' ? 'primary' : 'plain', () => {
      if (s.dir === 'in') return
      s.dir = 'in'; say('顺时：B 向里，电子向上偏'); push()
    }, 'diyDirIn')
    drawBtn(ctx, x + 12 + halfW + 8, ky, halfW, 28, '逆时 ⊙ 向外', s.dir === 'out' ? 'primary' : 'plain', () => {
      if (s.dir === 'out') return
      s.dir = 'out'; say('逆时：B 向外，电子向下偏'); push()
    }, 'diyDirOut')
    ky += 32

    // 操作步骤（窄窗时让位给读数卡，步骤气泡里已有完整引导）
    const reserve = 48 // 右下「查看结论」悬浮按钮占位
    const stepsFit = y + h - reserve - ky >= 214
    if (stepsFit) {
      setFont(ctx, 11, 'bold'); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText('操作步骤', x + 12, ky + 2); ky += 20
      const steps = [
        '① 合电源 → ② 加 U 出束 → ③ 顺/逆 换向',
        '④ I↑ 环变小、θ↓ 拉成螺旋',
        '⑤ U_d↑ 看电场偏转（类平抛）',
      ]
      setFont(ctx, 10.6); ctx.fillStyle = '#46565F'
      if (compact) {
        ctx.fillText(fitText(ctx, steps[0], w - 24), x + 12, ky)
        ky += 20
      } else {
        steps.forEach((t, i) => { ctx.fillText(t, x + 12, ky + i * 16) })
        ky += steps.length * 16 + 4
      }
    }

    // 不同 U 下的 r 对照（I 固定为当前值）—— 说明 r ∝ √U（没加励磁时谈不到半径）
    if (h >= 775 && s.I > I_ON) {
      setFont(ctx, 11, 'bold'); ctx.fillStyle = C.sub
      ctx.fillText('同一 I 下不同 U 的半径', x + 12, ky); ky += 20
      setFont(ctx, 10.4); ctx.fillStyle = C.faint
      ctx.fillText('U / V', x + 18, ky)
      ctx.textAlign = 'right'; ctx.fillText('r / cm', x + w - 18, ky); ctx.textAlign = 'left'
      ky += 15
      ;[100, 150, 200, 250].forEach((u, i) => {
        const rr = beamPhysicsT(u, s.I, 90).rCm
        const near = Math.abs(u - s.U) < 26
        if (near) {
          ctx.beginPath(); ctx.roundRect(x + 12, ky + i * 16 - 2, w - 24, 15, 4)
          ctx.fillStyle = 'rgba(18,166,155,0.10)'; ctx.fill()
        }
        setFont(ctx, 10.8, near ? 'bold' : ''); ctx.fillStyle = near ? C.tealDark : '#46565F'
        ctx.fillText(String(u), x + 18, ky + i * 16)
        ctx.textAlign = 'right'
        ctx.fillText(Number.isFinite(rr) ? rr.toFixed(2) : '∞', x + w - 18, ky + i * 16)
        ctx.textAlign = 'left'
      })
      ky += 4 * 16 + 6
    }

    // 读数卡
    const st = beamState(s)
    const m = measure(s)
    // 读数卡（高度随剩余空间收，放不下的行自动不画）
    const room = y + h - reserve - (ky + 10)
    const nLines = st === 'off' || st === 'warm' || st === 'still' ? 2 : st === 'straight' ? 3 : 5
    const rh = Math.max(104, Math.min(58 + nLines * 19 + 14, room))
    const ry = Math.max(ky + 8, y + h - reserve - rh)
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, rh, 9)
    ctx.fillStyle = 'rgba(246,251,249,0.98)'; ctx.fill()
    ctx.strokeStyle = '#CFE5E0'; ctx.lineWidth = 1; ctx.stroke()

    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(fitText(ctx, liveLabel(st, s.dir, s.pol), w - 44), x + 22, ry + 12)

    const line = (i, txt, color = C.sub, size = 11.8) => {
      const ly = ry + 58 + i * 19
      if (ly + size + 3 > ry + rh) return // 空间不够就不画，避免压出卡片
      setFont(ctx, size); ctx.fillStyle = color
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(fitText(ctx, txt, w - 44), x + 22, ly)
    }
    const dsign = s.dir === 'in' ? '⊗ 向里' : '⊙ 向外'

    if (st === 'off' || st === 'warm' || st === 'still') {
      if (st === 'warm') {
        ctx.beginPath(); ctx.roundRect(x + 22, ry + 42, w - 44, 6, 3); ctx.fillStyle = '#E3EDEC'; ctx.fill()
        ctx.beginPath(); ctx.roundRect(x + 22, ry + 42, (w - 44) * Math.min(1, s.warm), 6, 3); ctx.fillStyle = C.teal; ctx.fill()
      }
      const tip = st === 'off'
        ? '合上电源后阴极炽热，约 2 s 后电子束射出。'
        : st === 'warm' ? '灯丝预热中（实物要数分钟，此处 2 s）…' : '加速电压太低，电子没打出来。'
      setFont(ctx, 11.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      wrapText(ctx, tip, w - 48).forEach((ln, i) => ctx.fillText(ln, x + 22, ry + 64 + i * 17))
      return
    }

    if (st === 'circle' || st === 'helix') {
      const bad = st === 'circle' && !m.fit
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      if (st === 'circle') {
        setFont(ctx, 17, 'bold'); ctx.fillStyle = bad ? C.orange : C.red
        ctx.fillText(`r = ${Number.isFinite(m.rCm) ? m.rCm.toFixed(2) : '—'} cm`, x + 22, ry + 32)
        line(0, `v = ${sci(m.v)} m/s`)
        line(1, `B = ${(m.B * 1000).toFixed(2)} mT　${dsign}`)
        line(2, `T = ${(m.T * 1e9).toFixed(1)} ns　与 v 无关`)
        if (bad) {
          line(3, `整圆需 r ≤ ${R_MAX.toFixed(1)} cm`, C.orange, 10.8)
          line(4, '调大励磁电流 I，把轨迹收进泡里', C.orange, 10.8)
        } else {
          line(3, 'F 作向心力：轨迹是圆，速率不变', C.green, 10.8)
        }
      } else {
        const longPitch = m.hCm > TUBE_D
        setFont(ctx, 15, 'bold'); ctx.fillStyle = longPitch ? C.orange : C.red
        ctx.fillText(`r = ${m.rCm.toFixed(2)} cm ｜ h = ${m.hCm.toFixed(2)} cm`, x + 22, ry + 32)
        line(0, `θ = ${Math.round(s.theta)}°　${dsign}`)
        line(1, 'v⊥ 绕圆转，v∥ 沿 B 平移')
        line(2, `一圈前进一个螺距 h = v∥T = ${m.hCm.toFixed(2)} cm`)
        if (longPitch) line(3, `螺距已超泡径 ${TUBE_D.toFixed(1)} cm：没绕满就打壁`, C.orange, 10.8)
        else line(3, 'θ 越小螺距越长，螺旋越扁长', C.green, 10.8)
      }
      return
    }

    if (st === 'line') {
      setFont(ctx, 17, 'bold'); ctx.fillStyle = C.red; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText('θ = 0°：v ∥ B', x + 22, ry + 32)
      line(0, `v = ${sci(m.v)} m/s`)
      line(1, `B = ${(m.B * 1000).toFixed(2)} mT　${dsign}`)
      line(2, 'v 与 B 平行 ⇒ F = 0，沿磁感线匀速直线')
      line(3, '把 θ 调回 90° 才绕成圆', C.green, 10.8)
      return
    }

    if (st === 'edeflect') {
      const pl = m.pl
      const esign = pl.E >= 0 ? '↓' : '↑'
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      setFont(ctx, 17, 'bold'); ctx.fillStyle = pl.hit !== 'none' ? C.orange : C.red
      ctx.fillText(pl.hit !== 'none' ? '打在偏转板上' : `y₁ = ${pl.y1Cm.toFixed(2)} cm`, x + 22, ry + 32)
      line(0, `E = U_d/d = ${Math.abs(pl.E).toFixed(1)} V/cm ${esign}`)
      line(1, `a = eE/m = ${sci(Math.abs(pl.a))} m/s²`, C.sub, 11.2)
      line(2, `θ = ${pl.thetaDeg.toFixed(1)}°　出板后沿此方向直线`)
      if (pl.hit !== 'none') {
        line(3, `y₁ 已超板间隙 d/2 = ${PLATE.halfGap} cm`, C.orange, 10.8)
        line(4, '加大加速极电压 U 或减小 U_d', C.orange, 10.8)
      } else {
        line(3, '板内类平抛：y₁ ∝ U_d·L²/v₀²', C.green, 10.8)
      }
      return
    }

    if (st === 'mixed') {
      const pl = m.pl
      // 两种力是否反向：E 让电子向上（上正）⇔ F_E 向上；B 向里（顺时）也让电子向上
      const fE = pl.E > 0 ? 1 : -1
      const fB = s.dir === 'in' ? 1 : -1
      const oppose = fE !== fB
      const Eabs = Math.abs(pl.E) * 100 // V/m
      const vMatch = Eabs / Math.max(m.B, 1e-12)
      const near = oppose && Math.abs(vMatch / m.v - 1) < 0.1
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      setFont(ctx, 14, 'bold'); ctx.fillStyle = near ? C.green : oppose ? C.red : C.orange
      ctx.fillText(near ? '速度选择器：几乎直线穿过' : '电场 + 磁场 同时作用', x + 22, ry + 32)
      line(0, `E = ${Math.abs(pl.E).toFixed(1)} V/cm　B = ${(m.B * 1000).toFixed(2)} mT ${dsign}`, C.sub, 11.2)
      if (oppose) {
        line(1, '两种力方向相反 → 可互相抵消', C.sub, 11.2)
        line(2, `v = E/B = ${sci(vMatch)} m/s 时合力为零`)
        if (m.pl.hit !== 'none') {
          line(3, '仍偏出板外撞板：把 U_d 或 I 再调一点', C.orange, 10.8)
        } else {
          line(3, near ? `当前 v₀ = ${sci(m.v)} m/s ≈ E/B：直着穿过` : `当前 v₀ = ${sci(m.v)} m/s，仍偏 ${fE > 0 ? '上' : '下'}`, near ? C.green : C.sub, 10.8)
        }
      } else {
        line(1, '两力同向 → 叠加，束偏得更快', C.orange, 11.2)
        line(2, m.pl.hit !== 'none' ? '所以板间几厘米内就撞到极板了' : '板间轨迹比单开一种场更弯', C.sub, 10.8)
        line(3, `扳到${s.dir === 'in' ? '逆时 ⊙' : '顺时 ⊗'} 反一把，两力就抵消`, C.green, 10.8)
      }
      return
    }

    // straight：没加励磁、也没加偏转电压
    setFont(ctx, 17, 'bold'); ctx.fillStyle = C.red; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('匀速直线', x + 22, ry + 32)
    line(0, `v = ${sci(m.v)} m/s`)
    line(1, '未加磁场、也没加偏转电压 → 直线')
    line(2, '加 I → 圆周；加 U_d → 类平抛')
  }

  function liveLabel(st, dir = 'in', pol = 1) {
    const d = dir === 'in' ? '⊗' : '⊙'
    return {
      off: '未通电', warm: '预热中', still: '电压过低', straight: '无场 · 匀速直线',
      line: 'v ∥ B · 匀速直线', circle: `磁场 ${d} 圆周`, helix: `磁场 ${d} 等距螺旋`,
      edeflect: pol > 0 ? '电场偏转 · 上板为正（E 向下）' : '电场偏转 · 下板为正（E 向上）',
      mixed: '电场 + 磁场 · 复合场',
    }[st]
  }

  // ── 主渲染 ─────────────────────────────────────────────────
  function render(R2) {
    const ctx = R2.ctx, W = R2.W, H = R2.H
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    const A = layout(W, H)

    if (s.tab === 1) {
      drawBoard(ctx, { x: 10, y: 50, w: W - 20, h: H - 64 }, s)
    } else {
      drawDevicePanel(ctx, A, s)
    }

    if (s.toast && Date.now() < s.toast.until && s.tab === 2) { // Tab1 的点击反馈靠卡片高亮，不弹提示条
      setFont(ctx, 11.5, 'bold')
      const tw = Math.min(A.pal.w - 24, ctx.measureText(s.toast.text).width + 24)
      // 手机紧凑板：面板里没空地，提示条落到画布顶部那条空白带（3D 舞台上方，不压控件）
      const x = A.compact ? (W - tw) / 2 : A.pal.x + A.pal.w / 2 - tw / 2
      const y = A.compact ? 12 : A.pal.y + A.pal.h - 96
      ctx.beginPath(); ctx.roundRect(x, y, tw, 26, 13)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      fitFont(ctx, s.toast.text, tw - 12, 11.5, 'bold')
      ctx.fillText(s.toast.text, x + tw / 2, y + 13)
    }

    canvasRef.current._dbg = (() => {
      const st = beamState(s)
      const dbg = {
        tab: s.tab, mode: s.mode, phase: s.phase, state: st,
        areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })),
      }
      if (s.tab === 2) {
        const m = measure(s)
        dbg.diy = {
          closed: s.closed, warm: s.warm,
          params: { U: s.U, Ud: s.Ud, pol: s.pol, I: s.I, theta: s.theta, dir: s.dir },
          result: { rCm: m.rCm, v: m.v, B: m.B, T: m.T, hCm: m.hCm, y1Cm: m.pl.y1Cm, thetaE: m.pl.thetaDeg, E: m.pl.E, hit: m.pl.hit },
          fit: m.fit,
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
      const L = layout(cvs.clientWidth, cvs.clientHeight)
      setFrame((p) => (p.compact === L.compact && Math.abs(p.palW - L.palW) < 1 ? p : { compact: L.compact, palW: L.palW }))
    }
    resize(); cvs._R = R2
    let last = performance.now(), raf = 0
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now
      const s = S.current
      const before = s.warm
      if (s.closed) s.warm = Math.min(1, s.warm + dt / 2)
      else s.warm = Math.max(0, s.warm - dt / 0.4)
      if (before < 1 && s.warm >= 1) push() // 预热完成：让 3D 开始出束
      s.phase = (s.phase + dt / 2.4) % 1
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    // 竖持时页面已把画面旋转成横的（#root rotate 90°），手指容易点偏、方向错乱：
    // 用 portal 挂到 body（在旋转树之外）正着提示一次「把手机横过来」
    let tipT = 0
    if (window.innerHeight > window.innerWidth) {
      tipT = setTimeout(() => {
        setPortraitTip(true)
        setTimeout(() => setPortraitTip(false), 3200)
      }, 700)
    }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(tipT) }
  }, [])

  function getPos(e) {
    const r = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  function handleDown(e) {
    if (e.button !== 0) return
    const s = S.current
    const { x, y } = getPos(e)
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.drag === 'slider') { s.dragSlider = a; a.setX(x); return }
      if (a.onClick) { a.onClick(); return }
    }
  }
  function handleMove(e) {
    const s = S.current
    if (!s.dragSlider) return
    const { x } = getPos(e)
    s.dragSlider.setX(x)
  }
  function handleUp() {
    if (S.current.dragSlider) { S.current.dragSlider = null; push() }
  }

  const purposeText = S.current.tab === 1
    ? '电子垂直射入匀强磁场，受洛伦兹力 F=qvB 做匀速圆周运动；点右侧 ①②③ 切换演示：v⊥B 圆周、v∥B 直线、斜射等距螺旋，得 r=mv/(qB)、T=2πm/(qB)。'
    : '操作演示仪：θ=90° 时速度垂直 B，绕成圆；把 θ 调小，v 拆成绕圆的 v⊥ 与沿 B 的 v∥，轨迹拉成等距螺旋；磁场换向，绕行方向随之反向。把励磁归零、加偏转极电压，同一束电子改走电场偏转（类平抛）——两种力可对照。'
  const desc = S.current.tab === 1
    ? '洛伦兹力始终垂直于速度：不做功、速率不变，只把方向扳成圆；r 与 v 成正比、与 B 成反比，T 与 v 无关。'
    : '合电源 → 预热 → 加 U 出束：方向开关打「顺」B 向里、束向上偏，打「逆」偏转反向；U↑ 环变大、I↑ 环变小，θ 变小成螺旋；U_d↑ 板间 E 变强，电子在板间走类平抛，极性一翻偏转上下互换。'

  return (
    <>
    <SceneShell
      title="洛伦兹力与带电粒子偏转"
      tab={S.current.tab}
      onTabChange={(t) => { S.current.tab = t; S.current.phase = 0; setTab(t); forceUpdate((n) => n + 1) }}
      tab1Label="🧪 演示"
      tab2Label="🔧 设备操作"
      onReset={reset}
      purpose={purposeText}
      desc={desc}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={{
        phenomenon: '顺时针电流（顺时灯亮）→ B 垂直纸面向里，电子向上偏；扳到逆时偏转立即反向。θ=90° 轨迹是圆，θ 变小拉成等距螺旋。加偏转极电压则是另一种力：板间走类平抛，出板沿直线。',
        formula: '磁场：r = m·v⊥/(qB)，h = v∥·T，T = 2πm/(qB)（与 v 无关）；电场：E = U_d/d，a = eE/m，y₁ = ½at²',
        summary: '洛伦兹力永不做功：只把 v⊥ 扳成圆周；电场力做功、改变速率，轨迹是抛物线——同一台仪器换一路电源就能对照。',
        anchor: frame.compact && S.current.tab === 2 ? 'bl' : 'br',
        compact: frame.compact,
      }}
    >
      {/* 手机：全览按钮压在「查看结论」上（重叠 1800px²）、提示条横在公式条上。
          本场景画布本来就整屏，全览没有意义；双指缩放与放大后的「复位」保留。 */}
      {frame.compact && (
        <style>{'.mz-fit{display:none!important}.mz-hint{display:none!important}'}</style>
      )}
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        onMouseDown={handleDown}
        onMouseMove={handleMove}
        onMouseUp={handleUp}
        onMouseLeave={handleUp}
      />
      {S.current.tab === 2 && (
        <div style={{
          position: 'absolute', left: 10, top: 50, bottom: 14,
          right: frame.palW + 20,
          borderRadius: 12, overflow: 'hidden', background: '#101519',
          border: '1px solid #2b363d',
        }}>
          <Suspense fallback={<div style={{ color: '#8fa4b4', fontSize: 12, padding: 16 }}>3D 演示仪加载中…</div>}>
            <Lorentz3DView
              embed
              compact={frame.compact}
              onClose={() => {}}
              onToggleDir={() => {
                const s = S.current
                s.dir = s.dir === 'in' ? 'out' : 'in'
                say(s.dir === 'in' ? '顺时电流：B 向里，电子向上偏' : '逆时电流：B 向外，电子向下偏')
                push()
              }}
              onTogglePol={() => {
                const s = S.current
                s.pol = s.pol === 1 ? 0 : s.pol === 0 ? -1 : 1
                say(s.pol === 0 ? '偏转极断路：板间无电场' : s.pol > 0 ? '上板为正：E 向下，电子向上偏' : '下板为正：E 向上，电子向下偏')
                push()
              }}
              st={{
                ...snap,
                eOn: snap.closed && snap.warm >= 1 && snap.Ud > 0 && snap.pol !== 0,
                bOn: snap.closed && snap.warm >= 1 && snap.I > I_ON,
              }}
            />
          </Suspense>
          {frame.compact && (() => {
            const st = beamState(snap)
            const info = readoutInfo(st, snap)
            return (
              <div style={{
                position: 'absolute', left: 6, top: 40, width: 190, zIndex: 3,
                background: 'rgba(12,18,23,0.88)', border: '1px solid rgba(110,205,220,0.28)',
                borderRadius: 10, padding: '6px 9px 7px', pointerEvents: 'none',
                boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
              }}>
                <div style={{ fontSize: 9.8, fontWeight: 800, color: '#6FD3C8', letterSpacing: 0.3 }}>{info.title}</div>
                <div style={{ fontSize: 10.6, color: '#E6F3F7', marginTop: 3 }}>{info.l1}</div>
                {info.l2 && (
                  <div style={{ fontSize: 10, color: info.bad ? '#F0A35E' : '#A9C2CD', marginTop: 2 }}>{info.l2}</div>
                )}
              </div>
            )
          })()}
        </div>
      )}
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
            画面已转成横版，所有控件都在右侧面板
          </div>
        </div>
      </div>,
      document.body,
    )}
    </>
  )
}

