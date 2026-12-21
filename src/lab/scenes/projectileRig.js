/**
 * projectileRig.js — 「斜抛运动仿真实验」共享写实画法（Tab1 实验演示 / Tab2 自己动手 唯一画法出口）
 *
 * 设计坐标 720×480（原点居中，x ∈ [−360, 360]，y ∈ [−240, 240]）。
 * 世界坐标（m）→ 设计坐标：x → OX + 7·x，y → GROUND_Y − 7·y（7 px/m，PPC = PX_PER_M）。
 *   O = (−290, 150) 发射点（炮口环圆心，与落地点等高 h = 0）；地面线 y = 150；
 *   水平可用 0–92.9 m（v₀ = 30 m/s、45° 射程 91.8 m），竖直可用 0–48.9 m（85° 最大高度 45.6 m）。
 * 右上：2×2 读数卡（t / x / y / v）→「本次结果」卡（R / H / T / v落地）→「规律验证」卡。
 * 炮身、弹丸为示意放大（真实 0.18 m 炮弹仅 1.3 px），轨迹/标尺/卷尺按 7 px/m 真实折算。
 */
import { MONO, card, rr, txt, tagC } from './densityRig'
import { drawUaStatus, drawUaFoot } from './uniformAccelRig'
import { drawBuildBanner, drawNextGhost } from './leverRig'
import { PX_PER_M, projOf, stateAt, equalTimeDots } from './projectileModel'

export { drawUaStatus, drawUaFoot, drawBuildBanner, drawNextGhost }

export const PM = {
  PPC: PX_PER_M,
  GROUND_Y: 150,
  OX: -290,
  SOIL_Y: 178,
  DIAL_R: 46,
  TUBE_L: 54,
  RC: { x: 178, y: -160, w: 82, h: 46, gx: 4, gy: 4 },
  RES: { x: 178, y: -56, w: 170, h: 92 },
  LAW: { x: 178, y: 42, w: 170, h: 102 },
}

export function pmX(x) { return PM.OX + x * PM.PPC }
export function pmY(y) { return PM.GROUND_Y - y * PM.PPC }

export const PM_COL = {
  orange: '#E65100', orangeLight: '#FFB74D', blue: '#1E88E5', blueDark: '#1565C0',
  purple: '#8E24AA', green: '#2E7D32', teal: '#00897B', red: '#C62828', gray: '#78909C', ink: '#263238',
}

/* ---------------- 装配：4 件顺序与提示 ---------------- */
export const PM_PARTS = ['seat', 'dial', 'ball', 'tape']
export const PM_PART_INFO = {
  seat: { name: '发射座', tip: '炮口环装在 O 点，炮口与地面平齐（h = 0）' },
  dial: { name: '角度盘', tip: '半圆量角器绕 O 点，量出仰角 θ' },
  ball: { name: '弹丸', tip: '默认装炮弹，之后可在右侧换 6 种弹丸' },
  tape: { name: '地面卷尺', tip: '沿地面铺 0–90 m 标尺，落地点量出射程 R' },
}
export const PM_INSTALL_MSG = {
  seat: '① 发射座装好了：炮口环圆心就是发射点 O，与落地点等高（h = 0）。',
  dial: '② 角度盘装好了：半圆量角器 0°–90°，每一小格 5°，橙色弧显示仰角 θ。',
  ball: '③ 弹丸装好了：先把炮弹放进炮口环（待发射）。',
  tape: '④ 地面卷尺铺好了：0 刻度对齐 O 点地面投影，每 1 m 一格、每 10 m 标数字。四件装齐——开始调参数！',
}
export const PM_GHOSTS = {
  seat: { x: -338, y: 100, w: 100, h: 58, txt: '① 发射座' },
  dial: { x: -337, y: 92, w: 100, h: 62, txt: '② 角度盘' },
  ball: { x: -318, y: 112, w: 56, h: 46, txt: '③ 弹丸' },
  tape: { x: -120, y: 124, w: 156, h: 44, txt: '④ 地面卷尺' },
}

/* ================================================================== */
/* 通用画笔                                                             */
/* ================================================================== */

/** 箭头（从 (x1,y1) 到 (x2,y2)）；长度 < 1.5 px 不画 */
export function arrow(ctx, x1, y1, x2, y2, { color = '#E65100', lw = 2.6, head = 8 } = {}) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (len < 1.5) return
  const ux = dx / len
  const uy = dy / len
  const h = Math.min(head, len * 0.6)
  const bx = x2 - ux * h
  const by = y2 - uy * h
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(bx, by)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(bx - uy * h * 0.48, by + ux * h * 0.48)
  ctx.lineTo(bx + uy * h * 0.48, by - ux * h * 0.48)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function cloud(ctx, cx, cy, s) {
  ctx.save()
  ctx.fillStyle = 'rgba(255,255,255,0.86)'
  ctx.beginPath()
  ctx.arc(cx - 18 * s, cy + 2 * s, 11 * s, 0, Math.PI * 2)
  ctx.arc(cx - 4 * s, cy - 6 * s, 15 * s, 0, Math.PI * 2)
  ctx.arc(cx + 13 * s, cy - 1 * s, 12 * s, 0, Math.PI * 2)
  ctx.arc(cx + 25 * s, cy + 3 * s, 9 * s, 0, Math.PI * 2)
  ctx.fill()
  rr(ctx, cx - 28 * s, cy + 2 * s, 62 * s, 11 * s, 5.5 * s)
  ctx.fill()
  ctx.restore()
}

/** 亮色天空 + 远山 + 云（整幅 720×480 底） */
export function drawPmBackdrop(ctx) {
  ctx.save()
  const g = ctx.createLinearGradient(0, -240, 0, PM.GROUND_Y)
  g.addColorStop(0, '#9FD3F5')
  g.addColorStop(0.62, '#CDE9FB')
  g.addColorStop(1, '#EAF6FE')
  ctx.fillStyle = g
  ctx.fillRect(-360, -240, 720, 480)
  // 太阳
  const sg = ctx.createRadialGradient(-36, -176, 2, -36, -176, 34)
  sg.addColorStop(0, 'rgba(255,241,118,0.95)')
  sg.addColorStop(0.45, 'rgba(255,241,118,0.45)')
  sg.addColorStop(1, 'rgba(255,241,118,0)')
  ctx.fillStyle = sg
  ctx.beginPath()
  ctx.arc(-36, -176, 34, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#FFE97A'
  ctx.beginPath()
  ctx.arc(-36, -176, 13, 0, Math.PI * 2)
  ctx.fill()
  cloud(ctx, 96, -182, 1.0)
  cloud(ctx, 292, -196, 0.72)
  cloud(ctx, -196, -192, 0.62)
  // 远山
  ctx.fillStyle = '#B7DFC4'
  ctx.beginPath()
  ctx.moveTo(-360, PM.GROUND_Y)
  ctx.quadraticCurveTo(-300, 86, -236, PM.GROUND_Y)
  ctx.quadraticCurveTo(-180, 104, -118, PM.GROUND_Y)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#A8D6B8'
  ctx.beginPath()
  ctx.moveTo(26, PM.GROUND_Y)
  ctx.quadraticCurveTo(92, 96, 168, PM.GROUND_Y)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(150, PM.GROUND_Y)
  ctx.quadraticCurveTo(232, 108, 318, PM.GROUND_Y)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

const TUFTS = [[-330, 166], [-246, 172], [-170, 160], [-96, 170], [-14, 164], [64, 173], [142, 162], [226, 171], [300, 164], [334, 172]]
const STONES = [[-300, 206], [-214, 224], [-120, 196], [-40, 218], [58, 202], [150, 226], [232, 196], [318, 214], [-170, 232], [268, 230]]

/** 草地 + 深色土层剖面；ruler = true 时画地面标尺（卷尺装好后才画） */
export function drawPmGround(ctx, { ruler = true } = {}) {
  ctx.save()
  // 草地
  const gg = ctx.createLinearGradient(0, PM.GROUND_Y, 0, PM.SOIL_Y)
  gg.addColorStop(0, '#A2D36B')
  gg.addColorStop(1, '#7CB342')
  ctx.fillStyle = gg
  ctx.fillRect(-360, PM.GROUND_Y, 720, PM.SOIL_Y - PM.GROUND_Y)
  // 草簇
  ctx.strokeStyle = '#5E9A32'
  ctx.lineWidth = 1.3
  ctx.lineCap = 'round'
  TUFTS.forEach(([x, y]) => {
    ctx.beginPath()
    ctx.moveTo(x - 4, y)
    ctx.lineTo(x - 2, y - 5)
    ctx.moveTo(x, y)
    ctx.lineTo(x + 0.5, y - 6.5)
    ctx.moveTo(x + 4, y)
    ctx.lineTo(x + 3, y - 5)
    ctx.stroke()
  })
  // 土层剖面
  const sg = ctx.createLinearGradient(0, PM.SOIL_Y, 0, 240)
  sg.addColorStop(0, '#7A5648')
  sg.addColorStop(1, '#47332B')
  ctx.fillStyle = sg
  ctx.fillRect(-360, PM.SOIL_Y, 720, 240 - PM.SOIL_Y)
  ctx.fillStyle = 'rgba(255,255,255,0.055)'
  STONES.forEach(([x, y], i) => {
    ctx.beginPath()
    ctx.ellipse(x, y, 6 + (i % 3) * 2.4, 2.6 + (i % 2) * 1.2, 0.2 * (i % 4), 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.strokeStyle = '#4E7A27'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-360, PM.GROUND_Y)
  ctx.lineTo(360, PM.GROUND_Y)
  ctx.stroke()

  if (ruler) {
    const x0 = pmX(0) - 12
    const x1 = pmX(92) + 8
    ctx.fillStyle = 'rgba(255,253,231,0.95)'
    ctx.fillRect(x0, PM.GROUND_Y, x1 - x0, 11.5)
    ctx.strokeStyle = '#D7C98E'
    ctx.lineWidth = 1
    ctx.strokeRect(x0, PM.GROUND_Y, x1 - x0, 11.5)
    for (let m = 0; m <= 92; m += 1) {
      const x = pmX(m)
      const major = m % 10 === 0
      const mid = m % 5 === 0
      ctx.strokeStyle = major ? '#33691E' : mid ? '#558B2F' : '#9E9D6A'
      ctx.lineWidth = major ? 1.2 : 0.8
      ctx.beginPath()
      ctx.moveTo(x, PM.GROUND_Y)
      ctx.lineTo(x, PM.GROUND_Y + (major ? 7.4 : mid ? 5.2 : 3.2))
      ctx.stroke()
      if (major) txt(ctx, `${m}`, x, PM.GROUND_Y + 16.6, { color: '#1B5E20', fs: 7.2, align: 'center', weight: 700, font: MONO })
    }
    txt(ctx, '单位：m', x1 - 2, PM.GROUND_Y + 16.6, { color: '#33691E', fs: 7.0, align: 'right', weight: 700 })
  }
  ctx.restore()
}

/* ================================================================== */
/* 弹丸（6 种写实小球）                                                  */
/* ================================================================== */

export function drawPmBall(ctx, x, y, projId = 'cannonball', rOpt = null) {
  const p = projOf(projId)
  const r = rOpt || 6.4
  ctx.save()
  // 阴影
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  ctx.beginPath()
  ctx.ellipse(x + 0.8, y + r * 0.9, r * 0.95, r * 0.34, 0, 0, Math.PI * 2)
  ctx.fill()

  if (p.pattern === 'football') {
    // 橄榄球：旋转 −25° 的椭圆 + 白色缝线
    ctx.translate(x, y)
    ctx.rotate(-0.44)
    const rx = r * 1.26
    const ry = r * 0.76
    const g = ctx.createRadialGradient(-rx * 0.3, -ry * 0.4, 1, 0, 0, rx)
    g.addColorStop(0, '#B5773F')
    g.addColorStop(0.6, '#8D4B22')
    g.addColorStop(1, '#4E2A12')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#3E2008'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#F5F5F5'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(-rx * 0.42, 0)
    ctx.lineTo(rx * 0.42, 0)
    ctx.stroke()
    ctx.lineWidth = 0.9
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath()
      ctx.moveTo(i * rx * 0.16, -ry * 0.28)
      ctx.lineTo(i * rx * 0.16, ry * 0.28)
      ctx.stroke()
    }
    ctx.restore()
    return
  }

  const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.38, r * 0.12, x, y, r * 1.06)
  if (p.pattern === 'steel') {
    g.addColorStop(0, '#C5CFD8')
    g.addColorStop(0.45, '#5E6B77')
    g.addColorStop(1, '#141B21')
  } else if (p.pattern === 'basketball') {
    g.addColorStop(0, '#FFCC80')
    g.addColorStop(0.5, '#F57C00')
    g.addColorStop(1, '#A83300')
  } else if (p.pattern === 'bowling') {
    g.addColorStop(0, '#8593A0')
    g.addColorStop(0.4, '#2A3036')
    g.addColorStop(1, '#05070A')
  } else if (p.pattern === 'golf') {
    g.addColorStop(0, '#FFFFFF')
    g.addColorStop(0.75, '#F1F4F6')
    g.addColorStop(1, '#C9D3DA')
  } else {
    g.addColorStop(0, '#FFFFFF')
    g.addColorStop(0.72, '#F0F2F3')
    g.addColorStop(1, '#D2D8DC')
  }
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = p.edge
  ctx.lineWidth = p.pattern === 'baseball' || p.pattern === 'golf' || p.pattern === 'basketball' ? 0.9 : 1.1
  ctx.stroke()

  if (p.pattern === 'baseball') {
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 0.95
    ctx.beginPath()
    ctx.arc(x - r * 1.25, y, r * 1.38, -0.72, 0.72)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + r * 1.25, y, r * 1.38, Math.PI - 0.72, Math.PI + 0.72)
    ctx.stroke()
  } else if (p.pattern === 'golf') {
    ctx.fillStyle = 'rgba(120,144,156,0.55)'
    const pts = [[-0.36, -0.3], [0.2, -0.42], [0.42, 0.06], [-0.06, 0.1], [-0.44, 0.24], [0.14, 0.46], [-0.2, 0.52]]
    pts.forEach(([dx, dy]) => {
      ctx.beginPath()
      ctx.arc(x + dx * r, y + dy * r, Math.max(0.55, r * 0.13), 0, Math.PI * 2)
      ctx.fill()
    })
  } else if (p.pattern === 'basketball') {
    ctx.strokeStyle = '#4E2600'
    ctx.lineWidth = 0.95
    ctx.beginPath()
    ctx.moveTo(x, y - r)
    ctx.lineTo(x, y + r)
    ctx.moveTo(x - r, y)
    ctx.lineTo(x + r, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x - r * 1.15, y, r * 1.32, -0.85, 0.85)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + r * 1.15, y, r * 1.32, Math.PI - 0.85, Math.PI + 0.85)
    ctx.stroke()
  } else if (p.pattern === 'bowling') {
    ctx.fillStyle = 'rgba(176,190,197,0.8)'
    const holes = [[-0.26, -0.34], [0.06, -0.44], [0.36, -0.26]]
    holes.forEach(([dx, dy]) => {
      ctx.beginPath()
      ctx.arc(x + dx * r, y + dy * r, r * 0.2, 0, Math.PI * 2)
      ctx.fill()
    })
  } else if (p.pattern === 'steel') {
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.beginPath()
    ctx.ellipse(x - r * 0.36, y - r * 0.4, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/* ================================================================== */
/* 发射装置：发射座（炮口环）+ 角度盘 + 发射管 + 待发弹丸 + v₀ 箭头        */
/* ================================================================== */

export function drawPmLauncher(ctx, { seat = true, dial = true, ball = false, deg = 45, v0 = 20, projId = 'cannonball', showV0 = false } = {}) {
  const ox = PM.OX
  const oy = PM.GROUND_Y
  const th = (deg * Math.PI) / 180
  ctx.save()

  if (dial) {
    // 扇形底
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.arc(ox, oy, PM.DIAL_R, -Math.PI / 2, 0)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fill()
    ctx.strokeStyle = '#8FA3B0'
    ctx.lineWidth = 1.3
    ctx.stroke()
    // θ 扇形高亮
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.arc(ox, oy, PM.DIAL_R, -th, 0)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,152,0,0.16)'
    ctx.fill()
    // 刻度
    for (let a = 0; a <= 90; a += 5) {
      const rad = (a * Math.PI) / 180
      const major = a % 10 === 0
      const r1 = PM.DIAL_R
      const r0 = r1 - (major ? 6.6 : 3.4)
      ctx.strokeStyle = major ? '#546E7A' : '#90A4AE'
      ctx.lineWidth = major ? 1.1 : 0.8
      ctx.beginPath()
      ctx.moveTo(ox + r1 * Math.cos(rad), oy - r1 * Math.sin(rad))
      ctx.lineTo(ox + r0 * Math.cos(rad), oy - r0 * Math.sin(rad))
      ctx.stroke()
    }
    ;[0, 30, 60, 90].forEach((a) => {
      const rad = (a * Math.PI) / 180
      txt(ctx, `${a}°`, ox + 33 * Math.cos(rad), oy - 33 * Math.sin(rad), { color: '#455A64', fs: 7.4, align: 'center', weight: 700 })
    })
    // θ 弧
    ctx.strokeStyle = '#E65100'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.arc(ox, oy, PM.DIAL_R - 1.2, -th, 0)
    ctx.stroke()
    // θ 药丸（角平分线方向，弧外侧）
    const mid = th / 2
    const px = ox + 72 * Math.cos(mid)
    const py = oy - 72 * Math.sin(mid)
    tagC(ctx, px, py, `θ = ${deg}°`, { bg: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#E65100', fs: 9.2, h: 18, padX: 7 })
  }

  if (seat) {
    // 底座钢板（椭圆）
    ctx.fillStyle = '#2F3A44'
    ctx.beginPath()
    ctx.ellipse(ox, oy + 2.2, 27, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#131A20'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#7E8A95'
    ;[[-19, oy + 3.4], [19, oy + 3.4]].forEach(([bx, by]) => {
      ctx.beginPath()
      ctx.arc(bx, by, 1.9, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  const tubeOn = seat || dial
  if (tubeOn) {
    // 发射管（绕 O 旋转 −θ）
    ctx.save()
    ctx.translate(ox, oy)
    ctx.rotate(-th)
    const L = PM.TUBE_L
    ctx.beginPath()
    ctx.moveTo(2, -6.2)
    ctx.lineTo(L, -6.8)
    ctx.lineTo(L, 6.8)
    ctx.lineTo(2, 6.2)
    ctx.closePath()
    const tg = ctx.createLinearGradient(0, -7, 0, 7)
    tg.addColorStop(0, '#97A3AF')
    tg.addColorStop(0.36, '#5A6672')
    tg.addColorStop(1, '#262E36')
    ctx.fillStyle = tg
    ctx.fill()
    ctx.strokeStyle = '#12181E'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 铜箍
    ;[12, 30, 50].forEach((bx) => {
      const cg = ctx.createLinearGradient(0, -8, 0, 8)
      cg.addColorStop(0, '#F0BE7C')
      cg.addColorStop(0.5, '#C98A3C')
      cg.addColorStop(1, '#8A5A1C')
      rr(ctx, bx - 2.4, -7.9, 4.8, 15.8, 1.6)
      ctx.fillStyle = cg
      ctx.fill()
      ctx.strokeStyle = '#6B4410'
      ctx.lineWidth = 0.6
      ctx.stroke()
    })
    // 炮口唇
    rr(ctx, L - 1, -8.3, 5, 16.6, 2)
    const mg = ctx.createLinearGradient(0, -8, 0, 8)
    mg.addColorStop(0, '#7C8894')
    mg.addColorStop(0.5, '#3C4650')
    mg.addColorStop(1, '#1A2027')
    ctx.fillStyle = mg
    ctx.fill()
    ctx.strokeStyle = '#0E1318'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()

    // 炮口环（同心：钢环 + 铜环 + 深孔）
    const rg = ctx.createRadialGradient(ox - 5, oy - 6, 1.5, ox, oy, 15)
    rg.addColorStop(0, '#D6DEE5')
    rg.addColorStop(0.55, '#7B8894')
    rg.addColorStop(1, '#2B343D')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(ox, oy, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#11171D'
    ctx.lineWidth = 1.4
    ctx.stroke()
    const cg2 = ctx.createLinearGradient(ox - 10, oy - 10, ox + 10, oy + 10)
    cg2.addColorStop(0, '#F2C988')
    cg2.addColorStop(0.5, '#C98A3C')
    cg2.addColorStop(1, '#8A5A1C')
    ctx.fillStyle = cg2
    ctx.beginPath()
    ctx.arc(ox, oy, 10.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#0E1419'
    ctx.beginPath()
    ctx.arc(ox, oy, 8.2, 0, Math.PI * 2)
    ctx.fill()
  }

  if (ball) drawPmBall(ctx, ox, oy, projId, 6.0)

  // 发射点 O 标注
  txt(ctx, 'O', ox - 22, oy - 9, { color: '#263238', fs: 10.5, align: 'center', weight: 900 })

  if (showV0) {
    const ux = Math.cos(th)
    const uy = -Math.sin(th)
    const sx = ox + 62 * ux
    const sy = oy + 62 * uy
    const len = 10 + v0 * 0.95
    const ex = sx + len * ux
    const ey = sy + len * uy
    arrow(ctx, sx, sy, ex, ey, { color: '#E65100', lw: 3, head: 8.5 })
    const tx = ex + 26 * ux
    const ty = ey + 26 * uy
    tagC(ctx, Math.min(150, Math.max(-230, tx)), Math.min(120, Math.max(-176, ty)), `v₀ = ${v0} m/s`, { bg: 'rgba(255,243,224,0.96)', stroke: '#FFB74D', color: '#BF360C', fs: 8.8, h: 17, padX: 6 })
  }
  ctx.restore()
}

/* ================================================================== */
/* 弹道、等时点、落点旗、卷尺                                            */
/* ================================================================== */

export function drawPmTrail(ctx, traj, { color = '#E65100', width = 2.6, alpha = 1, dash = null, dots = false, dotColor = null } = {}) {
  if (!traj || !traj.samples || traj.samples.length < 2) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  const S = traj.samples
  const stride = Math.max(1, Math.floor(S.length / 360))
  for (let i = 0; i < S.length; i += stride) {
    const s = S[i]
    const x = pmX(s.x)
    const y = pmY(s.y)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  const last = S[S.length - 1]
  ctx.lineTo(pmX(last.x), pmY(0))
  ctx.stroke()
  ctx.setLineDash([])
  if (dots) {
    const dc = dotColor || color
    equalTimeDots(traj.T).forEach((t) => {
      const st = stateAt(traj, t)
      ctx.beginPath()
      ctx.arc(pmX(st.x), pmY(st.y), 2.5, 0, Math.PI * 2)
      ctx.fillStyle = dc
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'
      ctx.lineWidth = 0.9
      ctx.stroke()
    })
  }
  ctx.restore()
}

/** 落点小旗 + 标签（历史轨迹用；level 0..2 错开高度避免互压） */
export function drawPmFlag(ctx, R, label, color = '#1E88E5', level = 0, dx = 2) {
  const x = pmX(R)
  const h = 20 + level * 11
  const y0 = PM.GROUND_Y - 1
  ctx.save()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, y0 - h)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y0 - h)
  ctx.lineTo(x + 11, y0 - h + 3.8)
  ctx.lineTo(x, y0 - h + 7.6)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y0, 2.2, 0, Math.PI * 2)
  ctx.fill()
  if (label) txt(ctx, label, x + dx, y0 - h - 7.5, { color, fs: 7.4, align: 'center', weight: 800, font: MONO })
  ctx.restore()
}

/** 卷尺：从 O 地面投影量到落点，黄色尺带 + 药丸读数 */
export function drawPmTape(ctx, R, { y = PM.GROUND_Y - 6.5, color = '#F9A825' } = {}) {
  if (R == null || !(R > 0)) return
  const x1 = pmX(0)
  const x2 = pmX(R)
  ctx.save()
  ctx.strokeStyle = '#B98600'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(x1, y + 0.8)
  ctx.lineTo(x2, y + 0.8)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 4.2
  ctx.beginPath()
  ctx.moveTo(x1, y)
  ctx.lineTo(x2, y)
  ctx.stroke()
  // 尺带刻度（每 5 m 一个刻痕）
  ctx.strokeStyle = '#7A5A00'
  ctx.lineWidth = 0.9
  for (let m = 0; m <= R; m += 5) {
    const x = pmX(m)
    ctx.beginPath()
    ctx.moveTo(x, y - 2)
    ctx.lineTo(x, y + 2)
    ctx.stroke()
  }
  // 两端竖线
  ctx.strokeStyle = '#B98600'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(x1, y - 7)
  ctx.lineTo(x1, y + 6)
  ctx.moveTo(x2, y - 7)
  ctx.lineTo(x2, y + 6)
  ctx.stroke()
  ctx.restore()
  // 药丸位置：默认放在卷尺中点；与 θ 药丸同高，故左缘至少离 O 132 px（避开 θ 药丸），
  // 短射程（卷尺太短放不下）则把药丸抬到卷尺上方。
  let mx = Math.min(348, Math.max((x1 + x2) / 2, x1 + 132))
  let ty = y - 17
  if (mx > x2 - 6) {
    mx = Math.max(x1 + 40, x2)
    ty = y - 40
  }
  tagC(ctx, mx, ty, `R = ${R.toFixed(1)} m`, { bg: 'rgba(255,248,225,0.98)', stroke: '#F9A825', color: '#7A5200', fs: 10.4, h: 20, padX: 10 })
}

/* ================================================================== */
/* 速度矢量（总速度 + 水平分量 + 竖直分量）                              */
/* ================================================================== */

export function drawPmVectors(ctx, st, x, y, { scale = 1.9 } = {}) {
  const vx = st.vx
  const vy = st.vy
  // 分量
  arrow(ctx, x, y, x + vx * scale, y, { color: '#00897B', lw: 2.4, head: 7 })
  txt(ctx, 'vx', x + vx * scale + 4, y + 8.5, { color: '#00695C', fs: 8.2, align: 'left', weight: 800 })
  if (Math.abs(vy) > 0.14) {
    arrow(ctx, x, y, x, y - vy * scale, { color: '#D32F2F', lw: 2.4, head: 7 })
    const ty = y - vy * scale + (vy > 0 ? -6.5 : 8.5)
    txt(ctx, 'vy', x - 6, ty, { color: '#B71C1C', fs: 8.2, align: 'right', weight: 800 })
  } else {
    tagC(ctx, x - 31, y - 13, 'vy = 0', { bg: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A', color: '#B71C1C', fs: 7.8, h: 15, padX: 5 })
  }
  // 总速度（对角线）
  arrow(ctx, x, y, x + vx * scale, y - vy * scale, { color: '#E65100', lw: 3, head: 8.5 })
  const lx = x + vx * scale + 7
  const ly = y - vy * scale + 10
  txt(ctx, 'v', Math.min(350, lx), Math.max(-186, ly), { color: '#BF360C', fs: 9, align: 'left', weight: 900 })
}

/* ================================================================== */
/* 右侧信息卡：读数卡 / 本次结果 / 规律验证                               */
/* ================================================================== */

export function drawPmReadCards(ctx, st) {
  const { x, y, w, h, gx, gy } = PM.RC
  const items = [
    { v: st ? st.t.toFixed(2) : '—', label: '时间 t', unit: 's', color: '#263238' },
    { v: st ? st.x.toFixed(1) : '—', label: '水平位移 x', unit: 'm', color: '#00695C' },
    { v: st ? st.y.toFixed(1) : '—', label: '离地高度 y', unit: 'm', color: '#5D4037' },
    { v: st ? st.v.toFixed(1) : '—', label: '速度大小 v', unit: 'm/s', color: '#E65100' },
  ]
  items.forEach((c, i) => {
    const cx = x + (i % 2) * (w + gx)
    const cy = y + Math.floor(i / 2) * (h + gy)
    card(ctx, cx, cy, w, h, { r: 10, stroke: '#E3EAF2' })
    txt(ctx, c.label, cx + 9, cy + 12.5, { color: '#78909C', fs: 8.4, weight: 700 })
    txt(ctx, c.v, cx + w - 9, cy + 29.5, { color: c.color, fs: 15.5, align: 'right', weight: 900, font: MONO })
    txt(ctx, c.unit, cx + 9, cy + 36, { color: '#90A4AE', fs: 8.2, weight: 700 })
  })
}

export function drawPmResultCard(ctx, shot, flying = false) {
  const { x, y, w, h } = PM.RES
  card(ctx, x, y, w, h, { r: 12, stroke: '#E3EAF2' })
  txt(ctx, '🎯 本次结果', x + 10, y + 15, { color: '#37474F', fs: 9.8, weight: 800 })
  if (!shot) {
    if (flying) {
      txt(ctx, '✈ 飞行中… 等落地后', x + w / 2, y + 48, { color: '#1565C0', fs: 8.8, align: 'center', weight: 700 })
      txt(ctx, '读出 R / H / T / v', x + w / 2, y + 63, { color: '#1565C0', fs: 8.8, align: 'center', weight: 700 })
    } else {
      txt(ctx, '先点「▶ 发射」，落地后', x + w / 2, y + 48, { color: '#90A4AE', fs: 8.8, align: 'center', weight: 700 })
      txt(ctx, '这里读出 R / H / T / v', x + w / 2, y + 63, { color: '#90A4AE', fs: 8.8, align: 'center', weight: 700 })
    }
    return
  }
  const p = projOf(shot.projId)
  txt(ctx, shot.air ? `阻力·${p.name}` : `θ=${shot.theta}° · v₀=${shot.v0}`, x + w - 10, y + 15, { color: shot.air ? '#6A1B9A' : '#78909C', fs: 8.2, align: 'right', weight: 700 })
  const rows = [
    ['射程 R', `${shot.R.toFixed(1)} m`, '#E65100'],
    ['最大高度 H', `${shot.H.toFixed(1)} m`, '#1565C0'],
    ['飞行时间 T', `${shot.T.toFixed(2)} s`, '#2E7D32'],
    ['落地速度 v', `${shot.vLand.toFixed(1)} m/s`, '#6A1B9A'],
  ]
  rows.forEach(([k, v, c], i) => {
    const ry = y + 31 + i * 15.4
    txt(ctx, k, x + 10, ry, { color: '#607D8B', fs: 8.8, weight: 700 })
    txt(ctx, v, x + w - 10, ry, { color: c, fs: 10.6, align: 'right', weight: 900, font: MONO })
  })
}

export function drawPmLawCard(ctx, concl) {
  const { x, y, w, h } = PM.LAW
  card(ctx, x, y, w, h, { r: 12, stroke: '#E3EAF2' })
  txt(ctx, '🧭 规律验证', x + 10, y + 15, { color: '#37474F', fs: 9.6, weight: 800 })
  txt(ctx, `${concl.count}/2`, x + w - 10, y + 15, { color: concl.done ? '#2E7D32' : '#90A4AE', fs: 9.6, align: 'right', weight: 900, font: MONO })

  const a = concl.angle
  const aPass = a.pass
  const aSub = aPass
    ? '45° 最大 · 互余角相等 ✓'
    : a.v0 != null
      ? `v₀=${a.v0}：已测 ${a.rows.length}/3 个不同角`
      : '同一 v₀ 测 30°/45°/60°'
  txt(ctx, `${aPass ? '✓' : '①'} 角度规律`, x + 10, y + 34, { color: aPass ? '#2E7D32' : '#37474F', fs: 9.2, weight: 800 })
  txt(ctx, aSub, x + 10, y + 46.5, { color: aPass ? '#2E7D32' : '#78909C', fs: 8.1, weight: 700 })

  const s = concl.speed
  const sPass = s.pass
  const sSub = sPass
    ? `R/v₀² = ${s.mean.toFixed(3)} 恒定 ✓`
    : s.theta != null
      ? `θ=${s.theta}°：已有 ${s.distinct}/3 个不同 v₀`
      : '同一 θ 测 3 个不同 v₀'
  txt(ctx, `${sPass ? '✓' : '②'} 速度规律`, x + 10, y + 64, { color: sPass ? '#2E7D32' : '#37474F', fs: 9.2, weight: 800 })
  txt(ctx, sSub, x + 10, y + 76.5, { color: sPass ? '#2E7D32' : '#78909C', fs: 8.1, weight: 700 })

  txt(ctx, '两条都 ✓ 才可下结论（阻力记录不计入）', x + 10, y + 92, { color: '#90A4AE', fs: 7.7, weight: 700 })
}