import OpticsStepDemo from './OpticsStepDemo'
import NbLightPolarizationLab from './NbLightPolarizationLab'
import { chip } from './brownianRig'
import { drawBeam } from './nbOpticsKit'
import {
  T1, NATURAL_AFTER_POLARIZER, malusI, transmitDir,
} from './lightPolarizationModel'

/**
 * LightPolarizationScene — 光的偏振（人教版选择性必修一 第四章）
 *
 * Tab1 四步演示（620×380，原点在画布中心）：
 *   ① 起偏器：自然光（各方向振动）→ 通过透振方向竖直的起偏器 P → 只剩竖直方向振动（线偏振光），I₁ = I₀/2
 *   ② 平行通过：放上检偏器 A，透振方向与 P 平行（θ = 0°）→ 线偏振光全部通过，光强 I = I₁（最亮）
 *   ③ 旋转检偏器：θ 从 0° 转到 90°，光强 I = I₁cos²θ 逐渐变暗，θ = 90° 时完全消光（马吕斯定律）
 *   ④ 横波与偏振：绳波（上下振动的横波）通过竖直狭缝；狭缝转到水平时被挡住 → 只有横波才有偏振现象 → 光是横波
 * Tab2 自己动手：NbLightPolarizationLab（白光光源 → 起偏器 P → 检偏器 A → 光强计，3 组不同 θ 验证 I = I₁cos²θ）。
 * 所有光强、透射振幅均由 cos²θ 实时计算（无夸张）。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const RED = '#C62828'
const NAVY = '#39536B'
const BLUE = '#1565C0'
const AMBER = '#B45309'
const GREEN = '#2E7D32'

const DUR = [2.6, 2.8, 4.0, 4.6]
const STEPS = [
  { short: '① 起偏器', name: '① 自然光通过起偏器：只剩一个方向的振动，成为线偏振光' },
  { short: '② 平行通过', name: '② 放上检偏器且透振方向平行（θ = 0°）：光全部通过，最亮' },
  { short: '③ 旋转检偏器', name: '③ 旋转检偏器：θ 增大光强按 I = I₁cos²θ 减弱，θ = 90° 消光' },
  { short: '④ 横波与偏振', name: '④ 绳波过狭缝：只有横波才有偏振现象，光是横波' },
]

const STEP_GUIDE = {
  0: [
    '白光光源发出的是自然光：光振动沿垂直于传播方向的各个方向均匀分布（图中各方向的「双向箭头」）。',
    '自然光通过透振方向竖直的起偏器 P，只有竖直方向的光振动能通过，成为线偏振光。',
    '各方向振动平均一半能通过，所以透射光强减半：I₁ = I₀ / 2。',
  ],
  1: [
    '在起偏器后面放检偏器 A，让它的透振方向也与竖直方向平行（θ = 0°）。',
    '线偏振光的振动方向与 A 的透振方向一致，光全部通过。',
    '光强计示数 I = I₁（最亮），说明起偏器后的光沿竖直方向振动。',
  ],
  2: [
    '绕光轴旋转检偏器 A，透振方向与竖直方向的夹角 θ 从 0° 增大到 90°。',
    '透过 A 的只有沿 A 透振方向的分量：振幅 ∝ cosθ，光强 I = I₁cos²θ（马吕斯定律）。',
    'θ = 45° 时 I = 0.50 I₁；θ = 90° 时两透振方向垂直，I = 0，光屏最暗（消光）。',
  ],
  3: [
    '用绳波类比光波：上下振动的横波向右传播，遇到竖直狭缝能顺利通过。',
    '把狭缝绕光路转 90° 变成水平狭缝：上下振动被挡住，右侧不再有波（振幅 A·cosφ → 0）。',
    '只有横波才有偏振现象；光能发生偏振，说明光是一种横波。',
  ],
}

const STEP_NOTES = {
  0: ['自然光里各方向振动都有，不是偏振光。', '起偏器透振方向竖直，所以透出的是竖直振动的线偏振光。', '自然光过单个偏振片，光强总减半为 I₁ = I₀/2。'],
  1: ['检偏器不是「起偏」而是「检验」：它只让平行于自己透振方向的振动通过。', 'θ 是两偏振片透振方向的夹角。', 'θ = 0° 时 I = I₁。'],
  2: ['I = I₁cos²θ 只对「线偏振光入射 + 检偏器」成立。', 'θ = 90° 时并非光被吸收，而是振动方向与透振方向垂直，全部被挡住。', '旋转一周，光强出现两次最亮、两次消光。'],
  3: ['纵波（如声波）无论狭缝怎样转都能通过，不会出现偏振。', '偏振现象是横波独有的特征。', '光波的振动方向垂直于传播方向 → 光是横波。'],
}

const CONCLUSIONS = {
  0: '自然光通过起偏器后只剩沿透振方向的振动，成为线偏振光，光强减半：I₁ = I₀/2。',
  1: '起偏器与检偏器透振方向平行（θ = 0°）时，线偏振光全部通过，光强最亮 I = I₁。',
  2: '检偏器与起偏器透振方向夹角为 θ 时，透射光强 I = I₁cos²θ（马吕斯定律）：θ = 45° → 0.5I₁，θ = 90° → 0（消光）。',
  3: '横波通过狭缝会有偏振现象（缝与振动方向垂直时被挡住），纵波不会；光能偏振，说明光是一种横波。',
}

const LESSON = {
  purpose: '观察自然光通过偏振片后的变化，理解线偏振光与马吕斯定律，认识光是横波。',
  principle: '自然光各方向振动均匀，通过起偏器后只剩透振方向的振动（线偏振光），光强减半 I₁ = I₀/2；再通过检偏器时只有沿其透振方向的分量能通过，振幅 ∝ cosθ，光强 I = I₁cos²θ（θ 为两透振方向夹角）。偏振是横波特有的现象。',
  apparatus: '白光光源（带开关，发出自然光）、起偏器 P（透振方向竖直）、检偏器 A（可绕光轴旋转，带角度盘）、光强计（相对光强读数）。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把白光光源、起偏器 P、检偏器 A、光强计装到左边实验台上（放在光具座上、沿同一光轴）→ 打开光源开关 → 光强计示数即为过起偏器后的光强 I₁（记为 100%）→ 在左边拖动检偏器 A 圆盘旋转夹角 θ（0°~90°，每档 5°）→ 读光强计示数 → 在 3 个不同夹角各记录一组（θ、cos²θ、I/I₁）→ 验证 I = I₁cos²θ，观察 θ = 0° 最亮、θ = 90° 消光。',
  apparatus: '白光光源（带按钮开关）、起偏器 P（透振方向竖直固定）、检偏器 A（透振方向可绕光轴旋转，刻度盘 0°~90°）、数字光强计（以 I₁ 为 100% 的相对光强读数）、光具座。',
  tips: '光源不要直射眼睛；检偏器 A 圆盘中间的双箭头就是它的透振方向，θ 是 A 与 P（竖直）透振方向的夹角；θ = 0° 两透振方向平行、最亮，θ = 90° 垂直、消光；换 3 个不同的 θ 各测一次，记录 cos²θ 与 I/I₁ 并比较；关灯后光强计不显示读数。',
}

const clamp01 = v => Math.max(0, Math.min(1, v))
const lerp = (a, b, t) => a + (b - a) * t

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? t : dur
  const st = {
    done, running, step, tt,
    mode: 'pol',
    thetaA: 0, I: 1, showA: false, wavePhi: 0,
    chipText: '', chip2: '',
  }
  if (step === 0) {
    st.showA = false
    if (tt >= 0.6) st.chipText = '自然光各方向都振动 → 通过起偏器后只剩竖直方向振动（线偏振光）'
    if (tt >= 1.5) st.chip2 = `过起偏器后光强减半：I₁ = I₀ / 2 = ${NATURAL_AFTER_POLARIZER.toFixed(1)} I₀`
  } else if (step === 1) {
    st.showA = true
    st.thetaA = 0
    st.I = 1
    if (tt >= 0.5) st.chipText = '放上检偏器 A，透振方向与起偏器平行（θ = 0°）'
    if (tt >= 1.3) st.chip2 = '线偏振光全部通过 → 光强 I = I₁（最亮）'
  } else if (step === 2) {
    st.showA = true
    st.thetaA = tt < 0.6 ? 0 : tt < 2.6 ? lerp(0, 90, (tt - 0.6) / 2.0) : 90
    st.I = malusI(st.thetaA)
    if (tt >= 0.5) st.chipText = '旋转检偏器：透振方向夹角 θ 增大 → 光强减弱'
    if (tt >= 2.6) st.chip2 = '马吕斯定律 I = I₁cos²θ：θ = 90° 时透振方向垂直 → I = 0，完全消光'
  } else {
    st.mode = 'wave'
    st.wavePhi = tt < 1.4 ? 0 : tt < 3.0 ? lerp(0, 90, clamp01((tt - 1.4) / 1.6)) : 90
    if (tt >= 0.5) st.chipText = '绳波上下振动（横波）：狭缝竖直时能顺利通过'
    if (tt >= 2.8) st.chip2 = '把狭缝转 90° 成水平 → 上下振动被挡住：只有横波才有偏振现象'
  }
  return st
}

/* ================= Tab1 绘制 ================= */

function tag(ctx, x, y, text) {
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const w = ctx.measureText(text).width + 18
  ctx.beginPath(); ctx.roundRect(x, y, w, 21, 10.5)
  ctx.fillStyle = '#FFF8E7'; ctx.fill()
  ctx.strokeStyle = '#E6C37A'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#8A5A00'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 9, y + 11)
  ctx.restore()
}

function outlined(ctx, text, x, y, color, fs = 10, align = 'center') {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y)
  ctx.restore()
}

/** 双向箭头（两端带箭头），(dx,dy) 为单位方向 */
function doubleArrow(ctx, x, y, dx, dy, half, color, lw = 2.4, head = 5) {
  if (half < 2.4) return
  ctx.save()
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - dx * half, y - dy * half); ctx.lineTo(x + dx * half, y + dy * half); ctx.stroke()
  const nx = -dy, ny = dx
  for (const s of [1, -1]) {
    const px = x + s * dx * half, py = y + s * dy * half
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px - s * dx * (head + 0.5) + nx * head * 0.62, py - s * dy * (head + 0.5) + ny * head * 0.62)
    ctx.lineTo(px - s * dx * (head + 0.5) - nx * head * 0.62, py - s * dy * (head + 0.5) - ny * head * 0.62)
    ctx.closePath(); ctx.fill()
  }
  ctx.restore()
}

/** 自然光的「各方向振动」符号：4 个方向的双向箭头交叉 */
function naturalStar(ctx, x, y, color) {
  for (const a of [0, 45, 90, 135]) {
    const r = (a * Math.PI) / 180
    doubleArrow(ctx, x, y, Math.cos(r), Math.sin(r), 11, color, 1.7, 3.6)
  }
}

function drawLamp(ctx, sx, cy, clock) {
  ctx.save()
  /* 光晕 */
  const pulse = 0.85 + 0.15 * Math.sin(clock * 3)
  const g = ctx.createRadialGradient(sx, cy, 4, sx, cy, 46)
  g.addColorStop(0, `rgba(255,204,80,${0.55 * pulse})`)
  g.addColorStop(0.5, 'rgba(255,204,80,0.20)')
  g.addColorStop(1, 'rgba(255,204,80,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(sx, cy, 46, 0, Math.PI * 2); ctx.fill()
  /* 螺口灯头 */
  const bg = ctx.createLinearGradient(0, cy - 9, 0, cy + 9)
  bg.addColorStop(0, '#E8EDF1'); bg.addColorStop(0.5, '#9AA7B2'); bg.addColorStop(1, '#5E6A75')
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.roundRect(sx - 34, cy - 9, 16, 18, 3); ctx.fill()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 1.1; ctx.stroke()
  /* 玻璃泡 */
  const bg2 = ctx.createRadialGradient(sx - 6, cy - 6, 2, sx, cy, 23)
  bg2.addColorStop(0, '#FFFDF0'); bg2.addColorStop(0.45, '#FFE082'); bg2.addColorStop(0.85, '#FFC107'); bg2.addColorStop(1, '#F9A825')
  ctx.fillStyle = bg2
  ctx.beginPath(); ctx.arc(sx, cy, 21, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 1.5; ctx.stroke()
  /* 灯丝 */
  ctx.strokeStyle = '#C77C02'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(sx - 13, cy + 2); ctx.lineTo(sx - 8, cy - 5); ctx.lineTo(sx - 3, cy + 4); ctx.lineTo(sx + 2, cy - 5); ctx.lineTo(sx + 7, cy + 4); ctx.lineTo(sx + 11, cy - 2)
  ctx.stroke()
  /* 玻璃高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.arc(sx, cy, 15, -2.5, -1.6); ctx.stroke()
  ctx.restore()
}

/** 偏振片圆盘（正面圆盘：玻璃 + 透振方向条纹 + 双箭头） */
function drawDisc(ctx, cx, cy, R, thetaDeg, scheme, showDial = false) {
  const th = (thetaDeg * Math.PI) / 180
  const dx = Math.sin(th), dy = -Math.cos(th)
  const nx = Math.cos(th), ny = Math.sin(th)
  const pal = scheme === 'P'
    ? { rim: '#1565C0', tint0: 'rgba(144,202,249,0.46)', tint1: 'rgba(66,165,245,0.22)', line: 'rgba(13,71,161,0.42)', arrow: '#0D47A1', ring: '#90A4AE' }
    : { rim: '#2E7D32', tint0: 'rgba(165,214,167,0.48)', tint1: 'rgba(67,160,71,0.20)', line: 'rgba(27,94,32,0.42)', arrow: '#1B5E20', ring: '#90A4AE' }
  ctx.save()
  /* 金属外框 */
  ctx.beginPath(); ctx.arc(cx, cy, R + 5, 0, Math.PI * 2)
  ctx.fillStyle = '#E7ECEF'; ctx.fill()
  ctx.strokeStyle = pal.ring; ctx.lineWidth = 1.8; ctx.stroke()
  /* 玻璃面 */
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 2, cx, cy, R)
  g.addColorStop(0, pal.tint0); g.addColorStop(1, pal.tint1)
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  /* 透振方向条纹（裁在圆内） */
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, Math.PI * 2); ctx.clip()
  ctx.strokeStyle = pal.line; ctx.lineWidth = 1.6
  for (let k = -6; k <= 6; k++) {
    const off = k * 8.4
    ctx.beginPath()
    ctx.moveTo(cx + nx * off - dx * R, cy + ny * off - dy * R)
    ctx.lineTo(cx + nx * off + dx * R, cy + ny * off + dy * R)
    ctx.stroke()
  }
  ctx.restore()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.strokeStyle = pal.rim; ctx.lineWidth = 2.2; ctx.stroke()
  /* 透振方向双箭头 */
  doubleArrow(ctx, cx, cy, dx, dy, R - 15, pal.arrow, 3.2, 6.4)
  /* 检偏器刻度盘：0°(竖直) ~ 90°(水平) */
  if (showDial) {
    ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.4
    for (let a = 0; a <= 90; a += 15) {
      const r = (a * Math.PI) / 180
      const ux = Math.sin(r), uy = -Math.cos(r)
      ctx.beginPath()
      ctx.moveTo(cx + ux * (R + 6), cy + uy * (R + 6))
      ctx.lineTo(cx + ux * (R + (a % 45 === 0 ? 12 : 9)), cy + uy * (R + (a % 45 === 0 ? 12 : 9)))
      ctx.stroke()
    }
    ctx.fillStyle = '#607D8B'; ctx.font = `800 7.2px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('0°', cx, cy - R - 20)
    ctx.fillText('90°', cx + R + 18, cy + 14)
    /* 夹角弧：从竖直方向到 A 的透振方向 */
    if (thetaDeg > 0.5) {
      ctx.strokeStyle = '#1B5E20'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(cx, cy, 26, -Math.PI / 2, -Math.PI / 2 + th, false); ctx.stroke()
    }
    if (thetaDeg > 6) {
      const mid = th / 2
      const lx = cx + Math.sin(mid) * 41, ly = cy - Math.cos(mid) * 41
      outlined(ctx, `θ=${Math.round(thetaDeg)}°`, lx, ly, '#1B5E20', 9)
    }
  }
  ctx.restore()
}

function drawMeter(ctx, cx, cy, R, I, th) {
  ctx.save()
  if (I > 0.02) {
    const gl = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R + 26)
    gl.addColorStop(0, `rgba(255,200,70,${0.35 * I})`)
    gl.addColorStop(1, 'rgba(255,200,70,0)')
    ctx.fillStyle = gl
    ctx.beginPath(); ctx.arc(cx, cy, R + 26, 0, Math.PI * 2); ctx.fill()
  }
  /* 外框 */
  ctx.beginPath(); ctx.arc(cx, cy, R + 3, 0, Math.PI * 2)
  ctx.fillStyle = '#ECEFF1'; ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 3; ctx.stroke()
  /* 感光面（亮度随 I） */
  const c = [Math.round(lerp(38, 255, I)), Math.round(lerp(46, 219, I)), Math.round(lerp(54, 110, I))]
  const g = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, 2, cx, cy, R - 3)
  const hi = `rgb(${Math.min(255, c[0] + 26)},${Math.min(255, c[1] + 22)},${Math.min(255, c[2] + 16)})`
  const lo = `rgb(${c[0]},${c[1]},${c[2]})`
  g.addColorStop(0, hi); g.addColorStop(1, lo)
  ctx.beginPath(); ctx.arc(cx, cy, R - 3, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.restore()
  outlined(ctx, '光强计', cx, cy - R - 16, '#37474F', 9.6)
  outlined(ctx, `I = ${I.toFixed(2)} I₁`, cx, cy + R + 16, I > 0.02 ? AMBER : '#78909C', 10)
  void th
}

function drawPolScene(ctx, st, step) {
  const cy = T1.cy
  const { srcX, polX, anaX, meterX, discR, meterR } = T1
  /* --- 光路（在器件下层） --- */
  /* 自然光：光源 → 起偏器（宽光束 + 多方向振动符号） */
  const nb0 = srcX + 20, nb1 = polX - 4
  const ng = ctx.createLinearGradient(nb0, 0, nb1, 0)
  ng.addColorStop(0, 'rgba(255,198,84,0.44)'); ng.addColorStop(1, 'rgba(255,198,84,0.30)')
  ctx.fillStyle = ng
  ctx.fillRect(nb0, cy - 16, nb1 - nb0, 32)
  ctx.save()
  ctx.strokeStyle = 'rgba(255,198,84,0.55)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(nb0, cy - 16); ctx.lineTo(nb1, cy - 16); ctx.moveTo(nb0, cy + 16); ctx.lineTo(nb1, cy + 16); ctx.stroke()
  ctx.restore()
  naturalStar(ctx, srcX + 46, cy, '#B45309')
  naturalStar(ctx, srcX + 82, cy, '#B45309')

  /* 起偏器之后：线偏振光（竖直振动） */
  const endX = st.showA ? anaX : meterX - meterR - 4
  ctx.save()
  const pg = ctx.createLinearGradient(polX, 0, endX, 0)
  pg.addColorStop(0, 'rgba(255,190,60,0.36)'); pg.addColorStop(1, 'rgba(255,190,60,0.26)')
  ctx.fillStyle = pg
  ctx.fillRect(polX, cy - 7, endX - polX, 14)
  ctx.restore()
  /* 竖直双箭头：沿线偏振光束多个位置 */
  if (st.showA) {
    for (const x of [polX + 34, anaX - 34]) doubleArrow(ctx, x, cy, 0, -1, 16, '#B45309', 2.5, 5.2)
  } else {
    for (let x = polX + 40; x <= endX - 16; x += 40) doubleArrow(ctx, x, cy, 0, -1, 16, '#B45309', 2.5, 5.2)
  }

  /* 检偏器之后：透射光，亮度随 I，振幅 ∝ cosθ */
  if (st.showA) {
    const I = st.I
    const mEnd = meterX - meterR - 6
    if (I > 0.004) {
      drawBeam(ctx, { x: anaX, y: cy }, { x: mEnd, y: cy }, 1, Math.min(1, 0.20 + 0.80 * I), {
        color: '#F59E0B', glow: '255,190,60', width: 2.6, arrow: false,
      })
    }
    const th = (st.thetaA * Math.PI) / 180
    const dir = transmitDir(st.thetaA)
    const amp = Math.abs(Math.cos(th))
    if (amp > 0.06) doubleArrow(ctx, anaX + 70, cy, dir.x, dir.y, Math.max(3, 16 * amp), '#1B5E20', 2.6, 5.4)
  }

  /* --- 器件 --- */
  drawLamp(ctx, srcX, cy, st.tt || 0)
  outlined(ctx, '白光光源', srcX - 4, cy + 40, '#5D4037', 9.6)
  outlined(ctx, '（自然光）', srcX - 4, cy + 54, '#8D6E63', 8.6)

  drawDisc(ctx, polX, cy, discR, 0, 'P', false)
  outlined(ctx, '起偏器 P', polX, cy - discR - 34, '#0D47A1', 10)
  outlined(ctx, '透振方向竖直', polX, cy + discR + 22, '#1565C0', 9)

  if (st.showA) {
    drawDisc(ctx, anaX, cy, discR, st.thetaA, 'A', true)
    outlined(ctx, '检偏器 A', anaX, cy - discR - 38, '#1B5E20', 10)
    outlined(ctx, '透振方向可旋转', anaX, cy + discR + 24, '#2E7D32', 9)
  }

  drawMeter(ctx, meterX, cy, meterR, st.showA ? st.I : 1, st.thetaA)

  /* 光束说明文字 */
  if (!st.showA) {
    outlined(ctx, '线偏振光（竖直振动）  I₁ = I₀ / 2', (polX + meterX - meterR) / 2, cy + 40, '#B45309', 9.6)
  }
  void step
}

function drawRope(ctx, x0, x1, wy, amp, k, omega, clock, color, lw) {
  ctx.save()
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  ctx.beginPath()
  for (let x = x0; x <= x1; x += 2) {
    const y = wy + amp * Math.sin(k * (x - T1.waveL) - omega * clock)
    if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

function drawWaveScene(ctx, st) {
  const wy = T1.wy
  const R = T1.slitR
  const k = (Math.PI * 2) / T1.waveLen
  const cosP = Math.cos((st.wavePhi * Math.PI) / 180)
  const ampOut = T1.waveAmp * Math.max(0, cosP)
  /* 平衡位置虚线 */
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.45)'; ctx.lineWidth = 1; ctx.setLineDash([5, 5])
  ctx.beginPath(); ctx.moveTo(T1.waveL, wy); ctx.lineTo(T1.waveR, wy); ctx.stroke()
  ctx.restore()
  /* 左侧横波（上下振动） */
  drawRope(ctx, T1.waveL, -R - 2, wy, T1.waveAmp, k, 3.1, st.tt, '#8D6E63', 3.6)
  /* 右侧透射波：振幅 A·cosφ */
  drawRope(ctx, R + 2, T1.waveR, wy, ampOut, k, 3.1, st.tt, ampOut > 1.2 ? '#6D4C41' : 'rgba(120,144,156,0.85)', 3.6)

  /* 左侧振动方向符号 */
  doubleArrow(ctx, T1.waveL + 14, wy, 0, -1, 26, '#5D4037', 2.6, 5.6)
  outlined(ctx, '横波（上下振动）', (T1.waveL - R) / 2, wy - 66, '#5D4037', 9.8)
  outlined(ctx, '绳波', (T1.waveL - R) / 2, wy + 60, '#6D4C41', 9.4)

  /* 狭缝板（正面圆盘 + 可旋转的缝） */
  const box = ctx.createLinearGradient(0, wy - R, 0, wy + R)
  box.addColorStop(0, '#B0BEC5'); box.addColorStop(1, '#78909C')
  ctx.save()
  ctx.beginPath(); ctx.arc(0, wy, R, 0, Math.PI * 2)
  ctx.fillStyle = box; ctx.fill()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 2.2; ctx.stroke()
  ctx.beginPath(); ctx.arc(0, wy, R - 7, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke()
  /* 螺栓 */
  for (const [bx, by] of [[-44, -38], [44, -38], [-44, 38], [44, 38]]) {
    ctx.beginPath(); ctx.arc(bx, wy + by, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#546E7A'; ctx.fill()
  }
  /* 缝 */
  ctx.translate(0, wy)
  ctx.rotate((st.wavePhi * Math.PI) / 180)
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath(); ctx.roundRect(-9, -42, 18, 84, 9); ctx.fill()
  ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.8; ctx.stroke()
  ctx.strokeStyle = 'rgba(120,144,156,0.5)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 34); ctx.stroke()
  ctx.restore()

  /* 旋转角弧 + φ 标注 */
  const phi = st.wavePhi
  if (phi > 1) {
    ctx.save()
    ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(0, wy, R + 13, -Math.PI / 2, -Math.PI / 2 + (phi * Math.PI) / 180, false); ctx.stroke()
    const ea = -Math.PI / 2 + (phi * Math.PI) / 180
    const ex = Math.cos(ea) * (R + 13), ey = wy + Math.sin(ea) * (R + 13)
    const tx = -Math.sin(ea), ty = Math.cos(ea)
    ctx.beginPath(); ctx.moveTo(ex + tx * 6, ey + ty * 6)
    ctx.lineTo(ex - tx * 3 + Math.cos(ea) * 4.5, ey - ty * 3 + Math.sin(ea) * 4.5)
    ctx.lineTo(ex - tx * 3 - Math.cos(ea) * 4.5, ey - ty * 3 - Math.sin(ea) * 4.5)
    ctx.closePath(); ctx.fillStyle = '#37474F'; ctx.fill()
    ctx.restore()
  }
  const midA = (phi * Math.PI) / 360
  outlined(ctx, `φ = ${Math.round(phi)}°`, Math.sin(midA) * 98, wy - Math.cos(midA) * 98, '#37474F', 9.4)
  outlined(ctx, '狭缝板（可转动）', 0, wy + R + 22, '#455A64', 9.2)

  /* 透射波振幅标注 */
  outlined(ctx, `透射波振幅 = A·cosφ = ${Math.round(100 * Math.max(0, cosP))}% A`, (R + T1.waveR) / 2, wy - 66, ampOut > 1.2 ? '#2E7D32' : '#C62828', 9.6)
  if (ampOut <= 1.2) outlined(ctx, '波被挡住', (R + T1.waveR) / 2, wy + 60, '#C62828', 10.4)
}

function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(W / 2, H / 2)
  const lx = -Math.max(310, W / 2 + 10)
  const rx = Math.max(310, W / 2 + 10)
  const top = -Math.max(190, H / 2 + 10)
  const bot = Math.max(190, H / 2 + 10)
  const bg = ctx.createLinearGradient(0, top, 0, bot)
  bg.addColorStop(0, '#FAFCFE'); bg.addColorStop(1, '#EEF4F8')
  ctx.fillStyle = bg; ctx.fillRect(lx, top, rx - lx, bot - top)

  const clock = st.tt || 0
  void clock
  if (st.mode === 'wave') {
    ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('光的偏振 · 横波与偏振', -300, -172)
    tag(ctx, -300, -161, STEPS[3].short)
    drawWaveScene(ctx, st)
  } else {
    ctx.fillStyle = INK; ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('光的偏振 · 实验演示', -300, -172)
    tag(ctx, -300, -161, STEPS[step].short)
    drawPolScene(ctx, st, step)
  }

  /* 说明 chip（下方空位）+ 底部结论条 */
  if (st.chipText) {
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(560, ctx.measureText(st.chipText).width + 28)
    ctx.restore()
    chip(ctx, -6, 104, cw, 23, st.chipText, {
      fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 10,
    })
  }
  if (st.chip2) {
    ctx.save(); ctx.font = `800 10px ${FONT}`
    const cw = Math.min(560, ctx.measureText(st.chip2).width + 28)
    ctx.restore()
    chip(ctx, -6, 133, cw, 23, st.chip2, { fill: '#E3F2FD', stroke: '#90CAF9', color: '#0D47A1', fs: 10 })
  }
  let sum = ''
  if (step === 0) sum = '自然光通过起偏器 → 线偏振光（沿透振方向振动），光强减半 I₁ = I₀/2'
  else if (step === 1) sum = '两偏振片透振方向平行（θ = 0°）：线偏振光全部通过，光强 I = I₁'
  else if (step === 2) sum = '马吕斯定律 I = I₁cos²θ：θ = 45° → 0.50 I₁，θ = 90° → 0（消光）'
  else sum = '只有横波才有偏振现象 —— 光是一种横波'
  ctx.save(); ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(592, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 174, sumW, 26, sum, {
    fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })
  ctx.restore()
}

const CFG = {
  title: '光的偏振',
  panelTitle: '🌈 光的偏振（起偏器 · 检偏器 · 马吕斯定律）',
  panelSub: '自然光过起偏器 → 线偏振光 I₁ = I₀/2 · 过检偏器 I = I₁cos²θ',
  badge: '高中选修',
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${st.mode}|${Math.round(st.thetaA)}|${Math.round(st.wavePhi)}|${st.showA ? 1 : 0}|${st.chipText ? 1 : 0}|${st.chip2 ? 1 : 0}`,
  primaryIdle: [
    '▶ 自然光通过起偏器，变成线偏振光',
    '▶ 放上检偏器，透振方向平行：光最强',
    '▶ 旋转检偏器 0° → 90°：光强如何变化？',
    '▶ 绳波过狭缝：只有横波才有偏振',
  ],
  primaryRun: ['自然光通过起偏器…', '平行时全部通过…', '旋转检偏器观察光强…', '绳波过狭缝中…'],
  footNote: ['I₁ = I₀ / 2', 'θ = 0°：I = I₁', 'I = I₁cos²θ', '光是横波'],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 3) {
      const cosP = Math.cos((st.wavePhi * Math.PI) / 180)
      return [
        ['绳波', '上下振动 · 横波', NAVY],
        ['狭缝方向 φ', `${Math.round(st.wavePhi)}°`, BLUE],
        ['透射振幅', `${Math.round(100 * Math.max(0, cosP))}% A`, cosP > 0.06 ? GREEN : RED],
      ]
    }
    if (step === 0) {
      return [
        ['起偏器 P', '透振方向竖直', BLUE],
        ['透射光', '线偏振光（竖直振动）', NAVY],
        ['透射光强', `I₁ = ${NATURAL_AFTER_POLARIZER.toFixed(1)} I₀`, AMBER],
      ]
    }
    return [
      ['夹角 θ', `${Math.round(st.thetaA)}°`, GREEN],
      ['cos²θ', `${st.I.toFixed(3)}`, NAVY],
      ['光强 I / I₁', `${Math.round(st.I * 100)}%`, st.I > 0.02 ? AMBER : RED],
    ]
  },
}

export default function LightPolarizationScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbLightPolarizationLab} />
}