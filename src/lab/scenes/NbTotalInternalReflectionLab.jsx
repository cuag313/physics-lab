import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  N_GLASS, KIND_SHORT, KIND_TEXT, snapI, refractOut, canRecord, recordRow, isDone, fmt1,
  criticalAngle, fmtIDeg, isAtCritical,
  TIR_CONCLUSION, TIR_SHORT, rad,
} from './totalInternalReflectionModel'
import {
  FONT, BS, drawTag, drawReadTag, drawOutlinedText,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'
import { drawNbBackdrop, drawLaserPenReal } from './nbOpticsRealKit'

function lbl(ctx, text, x, y, color, fs = 10, extra = {}) {
  drawOutlinedText(ctx, text, x, y, color, { fs, stroke: 'rgba(6,10,14,0.88)', lw: 3, ...extra })
}

/**
 * NbTotalInternalReflectionLab — 光的全反射（临界角）· Tab2「自己动手」
 * 左实验场景（720×480 俯视，1 cm = 10 px）+ 右器材台。
 *
 * 实物 1:1：光具盘 Ø30 cm（半径 150 px，刻度从法线 0° 起：0° 在 +x 方向、90° 在正上方，每 5° 一 tick、每 10° 标数字）；
 * 半圆形玻璃砖半径 10 cm（100 px，n = 1.50）：平直面竖直过盘心 O（x = 0 直径）、弧面朝右；
 * 激光笔长约 10 cm（100 px）+ 按钮开关，装在盘边半径 134 px 处（笔身 34 px、笔尖在半径 122 px），可沿盘边拖动绕 O 转动（1° 档，0°~85°）。
 *
 * 光路：激光笔在空气里沿半径射向 O → 在弧面（半径 100）垂直射入不偏折 → 玻璃内沿半径到达平直面 O →
 *   在玻璃 → 空气界面：i < C 有折射光（绿，r > i，靠近界面）+ 较弱的反射光（橙）；i ≥ C 折射光消失，只有强反射光 → 全反射。
 * 阶段 build → explore → done：build 按顺序装 4 件（底座支架 → 光具盘 → 半圆形玻璃砖 → 激光笔，乱序拦截 + ghost 虚位）；
 *   explore 打开/关闭 `.tir-switch` 激光笔开关（关掉光束消失、读数 —、记录禁用），拖激光笔改 i（1° 档），
 *   `.tir-record` 记录三类现象各一组（i<C 折射+反射、|i−C|≤0.5° 临界·全反射、i>C 全反射），记满三类 → done 出结论。
 */

const R_DISC = 150
const R_GLASS = 100
const R_LASER = 134
const R_TIP = 122
const R_BEAM_END = 126

const AMBER = '#EF6C00'
const GREEN = '#1B7A2F'
const RED = '#C62828'
const NAVY = '#1565C0'
const ORANGE = '#E65100'

const PART_ORDER = ['stand', 'disc', 'glass', 'laser']
const PARTS = [
  { key: 'stand', name: '底座支架', tip: '底座支架：托住光具盘，盘心 O 离桌面约 15 cm' },
  { key: 'disc', name: '光具盘', tip: '光具盘 Ø30 cm：刻度从法线 0° 起（0° 在水平法线方向，每 5° 一格）' },
  { key: 'glass', name: '半圆形玻璃砖', tip: '半圆形玻璃砖半径 10 cm（n = 1.50）：平直面竖直过盘心 O，弧面朝右' },
  { key: 'laser', name: '激光笔', tip: '激光笔（带按钮开关）：装在盘边，可沿盘边拖动绕 O 转动，改变入射角 i' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序放到左边实验台上（底座支架 → 光具盘 → 半圆形玻璃砖 → 激光笔）。'

const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)

/* 激光笔中心（半径 R_LASER）与笔尖（半径 R_TIP）的设计坐标 */
const laserPos = iDeg => ({ x: R_LASER * Math.cos(rad(iDeg)), y: -R_LASER * Math.sin(rad(iDeg)) })

function descOf(o) {
  if (o.grazing) return `恰在临界角 C = ${fmt1(o.C)}°：折射角 r = 90°，绿色折射光沿界面掠过（临界状态）`
  if (o.kind === 'refract') return `i < C：既有折射光，又有反射光（r = ${o.r.toFixed(1)}° > i，折射光靠近界面）`
  return 'i > C：折射光完全消失，只有反射光 —— 全反射'
}

/* ================= 场景绘制 ================= */

function drawStand(ctx, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 接触阴影 */
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath(); ctx.ellipse(0, 176, 70, 7, 0, 0, Math.PI * 2); ctx.fill()
  /* 立柱（被光具盘挡住大半） */
  const pg = ctx.createLinearGradient(-13, 0, 13, 0)
  pg.addColorStop(0, '#9FB0BC'); pg.addColorStop(0.45, '#4C5862'); pg.addColorStop(1, '#161C22')
  ctx.fillStyle = pg
  ctx.beginPath(); ctx.roundRect(-13, 132, 26, 20, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(4,7,10,0.9)'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 铸造底座 */
  const g = ctx.createLinearGradient(0, 146, 0, 176)
  g.addColorStop(0, '#8B98A3'); g.addColorStop(0.28, '#505B65'); g.addColorStop(0.72, '#272F36'); g.addColorStop(1, '#0A0E12')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-62, 146, 124, 28, 8); ctx.fill()
  ctx.strokeStyle = 'rgba(4,7,10,0.95)'; ctx.lineWidth = 1.5; ctx.stroke()
  ctx.strokeStyle = 'rgba(230,242,250,0.35)'; ctx.lineWidth = 1.2
  ctx.beginPath(); ctx.moveTo(-54, 148.6); ctx.lineTo(54, 148.6); ctx.stroke()
  ctx.fillStyle = '#D8A94A'
  ctx.beginPath(); ctx.arc(44, 162, 3.8, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(50,30,5,0.9)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
}

function drawDisc(ctx, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 盘底阴影 */
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath(); ctx.arc(0, 4, R_DISC + 2, 0, Math.PI * 2); ctx.fill()
  /* 镀铬外圈 */
  const rim = ctx.createLinearGradient(-R_DISC, -R_DISC, R_DISC, R_DISC)
  rim.addColorStop(0, '#E8EEF2'); rim.addColorStop(0.3, '#8A97A2'); rim.addColorStop(0.55, '#D6DEE4'); rim.addColorStop(0.8, '#5D6973'); rim.addColorStop(1, '#C9D3DA')
  ctx.fillStyle = rim
  ctx.beginPath(); ctx.arc(0, 0, R_DISC + 3.5, 0, Math.PI * 2); ctx.fill()
  /* 盘面 */
  const g = ctx.createRadialGradient(-46, -54, 12, 0, 0, R_DISC)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.75, '#F1F5F8'); g.addColorStop(1, '#DCE5EC')
  ctx.beginPath(); ctx.arc(0, 0, R_DISC - 1.5, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(52,70,84,0.75)'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.strokeStyle = 'rgba(110,130,148,0.55)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.arc(0, 0, R_DISC - 6, 0, Math.PI * 2); ctx.stroke()
  /* 水平 / 竖直十字参考线 */
  ctx.strokeStyle = 'rgba(144,164,174,0.32)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(-R_DISC + 8, 0); ctx.lineTo(R_DISC - 8, 0); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(0, -R_DISC + 8); ctx.lineTo(0, R_DISC - 8); ctx.stroke()
  /* 刻度：从法线（+x 水平方向）0° 逆时针向上 0°~90°，整圈每 5° 一格 */
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (let d = 0; d < 360; d += 5) {
    const a = rad(d)
    const dx = Math.cos(a)
    const dy = -Math.sin(a)
    const big = d % 30 === 0
    const mid = d % 10 === 0
    const r1 = R_DISC - 6
    const r2 = big ? R_DISC - 22 : mid ? R_DISC - 16 : R_DISC - 11
    ctx.strokeStyle = big ? 'rgba(55,71,79,0.85)' : 'rgba(96,125,139,0.7)'
    ctx.lineWidth = big ? 1.4 : 0.8
    ctx.beginPath(); ctx.moveTo(dx * r1, dy * r1); ctx.lineTo(dx * r2, dy * r2); ctx.stroke()
  }
  /* 只给入射角所在象限（0°~90°，右上方）标数字，每 10° 一个 */
  ctx.font = `700 8px ${FONT}`
  for (let d = 0; d <= 90; d += 10) {
    const a = rad(d)
    const rr = R_DISC - 32
    const tx = rr * Math.cos(a)
    const ty = -rr * Math.sin(a)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText(String(d), tx, ty)
    ctx.fillStyle = d === 0 ? '#1565C0' : '#455A64'
    ctx.fillText(String(d), tx, ty)
  }
  /* 盘心 O */
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#1B2A36'; ctx.fill()
  ctx.restore()
}

function glassPath(ctx) {
  ctx.beginPath()
  ctx.arc(0, 0, R_GLASS, -Math.PI / 2, Math.PI / 2, false)
  ctx.closePath()
}

function drawHalfGlass(ctx, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createLinearGradient(0, -R_GLASS, R_GLASS, R_GLASS)
  g.addColorStop(0, 'rgba(205,238,250,0.62)')
  g.addColorStop(0.55, 'rgba(160,216,240,0.36)')
  g.addColorStop(1, 'rgba(126,196,230,0.58)')
  glassPath(ctx)
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(26,104,142,0.95)'; ctx.lineWidth = 2; ctx.stroke()
  /* 平直面（玻璃 → 空气的界面）描粗 */
  ctx.beginPath(); ctx.moveTo(0, -R_GLASS); ctx.lineTo(0, R_GLASS)
  ctx.strokeStyle = 'rgba(16,84,120,0.95)'; ctx.lineWidth = 2.8; ctx.stroke()
  /* 弧面高光 */
  ctx.beginPath(); ctx.arc(0, 0, R_GLASS - 8, -1.05, -0.3, false)
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.4; ctx.stroke()
  ctx.restore()
}

function drawLaser(ctx, iDeg, on, clock = 0) {
  /* 用 NB 写实激光笔：笔尖落在半径 R_TIP 的入射点，整支笔沿半径朝外 */
  const ang = Math.PI - rad(iDeg) /* 局部 +x 指向 O */
  const L = 92
  const tip = { x: R_TIP * Math.cos(rad(iDeg)), y: -R_TIP * Math.sin(rad(iDeg)) }
  const cx = tip.x - (L / 2) * Math.cos(ang)
  const cy = tip.y - (L / 2) * Math.sin(ang)
  drawLaserPenReal(ctx, { x: cx, y: cy, angle: ang, len: L, w: 16, on, clock, label: 'LASER', shadow: true })
}

/** 激光束 + 界面处光路（折射 / 反射 / 全反射）与角度标注 */
function drawOptics(ctx, s, o) {
  const iRad = rad(s.i)
  const dx = Math.cos(iRad)
  const dy = -Math.sin(iRad) /* 从 O 指向激光笔的方向 */
  const A = { x: R_GLASS * dx, y: R_GLASS * dy } /* 弧面上的入射点 */
  const tip = { x: R_TIP * dx, y: R_TIP * dy }
  const O = { x: 0, y: 0 }

  const beam = (a, b, color, w, alpha = 1, arrow = false) => {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'
    ctx.shadowColor = color; ctx.shadowBlur = 7
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    ctx.shadowBlur = 0
    if (arrow) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x)
      const mx = a.x + (b.x - a.x) * 0.62
      const my = a.y + (b.y - a.y) * 0.62
      ctx.translate(mx, my); ctx.rotate(ang)
      ctx.beginPath()
      ctx.moveTo(9.5, 0); ctx.lineTo(-5, -5.2); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5.2); ctx.closePath()
      ctx.fillStyle = color; ctx.fill()
    }
    ctx.restore()
  }

  /* 空气中的入射段（笔尖 → 弧面）+ 玻璃内的入射段（弧面 → O） */
  beam(tip, A, '#FF5252', 2.4, s.drag ? 0.95 : 0.8, false)
  beam(A, O, '#E53935', 3, 1, true)

  /* 反射光（回到玻璃、从弧面射出到盘面；全反射时更粗更亮） */
  const Bref = { x: R_TIP * Math.cos(iRad), y: R_TIP * Math.sin(iRad) }
  if (o.tir || o.grazing) beam(O, Bref, '#E65100', 3.4, 1, true)
  else beam(O, Bref, '#F57C00', 2.2, 0.62, true)

  /* 折射光（绿，射入左侧空气；恰在临界角 r = 90° 时沿界面向下掠过） */
  if (!o.tir) {
    if (o.grazing) {
      beam(O, { x: -5, y: R_BEAM_END }, '#1B7A2F', 3.2, 1, true)
      drawOutlinedText(ctx, 'r = 90°（折射光沿界面）', -84, 14, GREEN, { fs: 10 })
      drawOutlinedText(ctx, `临界角 C = ${fmt1(o.C)}°（sin C = 1/n）`, -84, 30, '#AD1457', { fs: 10 })
    } else {
      const rRad = rad(o.r)
      const B = { x: -R_BEAM_END * Math.cos(rRad), y: R_BEAM_END * Math.sin(rRad) }
      beam(O, B, '#1B7A2F', 3, 1, true)
      /* 折射角 r 弧与小标注 */
      ctx.save()
      ctx.strokeStyle = GREEN; ctx.lineWidth = 1.8
      ctx.beginPath(); ctx.arc(0, 0, 40, Math.PI - rRad, Math.PI, false); ctx.stroke()
      ctx.restore()
      const rm = rRad / 2
      drawOutlinedText(ctx, `r = ${o.r.toFixed(1)}°`, 68 * Math.cos(Math.PI - rm), 68 * Math.sin(Math.PI - rm), GREEN, { fs: 10.2 })
    }
  } else {
    drawOutlinedText(ctx, '全反射：没有折射光', -86, -66, '#D84315', { fs: 10.6 })
  }

  /* 入射角 i 弧（从 +x 法线到入射光）与小标注 */
  if (s.i > 0.5) {
    ctx.save()
    ctx.strokeStyle = RED; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(0, 0, 46, -iRad, 0, false); ctx.stroke()
    ctx.restore()
    const im = iRad / 2
    drawOutlinedText(ctx, `i = ${fmtIDeg(s.i)}°`, 70 * Math.cos(im), -70 * Math.sin(im), '#C62828', { fs: 10.4 })
  }
  /* 反射角 i′ 弧（从 +x 法线到反射光） */
  ctx.save()
  ctx.strokeStyle = ORANGE; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, iRad, false); ctx.stroke()
  ctx.restore()
  if (s.i > 3) {
    const im = iRad / 2
    drawOutlinedText(ctx, 'i′', 46 * Math.cos(im), 46 * Math.sin(im), '#D84315', { fs: 9.4 })
  }
  /* O 标注 */
  drawOutlinedText(ctx, 'O', -11, 13, '#263238', { fs: 9.8 })
}

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.42 + 0.3 * Math.abs(Math.sin(clock * 3.4))
  const col = `rgba(255,208,130,${Math.min(1, a + 0.35)})`
  ctx.save()
  ctx.strokeStyle = `rgba(255,190,96,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.9
  ctx.setLineDash([7, 5])
  if (key === 'stand') {
    ctx.beginPath(); ctx.roundRect(-58, 148, 116, 26, 9); ctx.fill(); ctx.stroke()
    lbl(ctx, '底座支架放这里', 0, 190, col, 11)
  } else if (key === 'disc') {
    ctx.beginPath(); ctx.arc(0, 0, R_DISC, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    lbl(ctx, '光具盘放这里（Ø30 cm，刻度从法线 0° 起）', 0, -184, col, 11)
  } else if (key === 'glass') {
    glassPath(ctx); ctx.fill(); ctx.stroke()
    lbl(ctx, '半圆形玻璃砖放这里（半径 10 cm，平直面竖直过 O，弧面朝右）', 0, 132, col, 11)
  } else if (key === 'laser') {
    const L = laserPos(30)
    ctx.beginPath(); ctx.arc(L.x, L.y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    lbl(ctx, '激光笔放这里（可沿盘边拖动，绕 O 转动）', 20, -180, col, 11)
  }
  ctx.setLineDash([])
  ctx.restore()
}

/* ================= 组件 ================= */

export default function NbTotalInternalReflectionLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { stand: false, disc: false, glass: false, laser: false },
    msg: INIT_MSG,
    laserOn: false,
    i: 30,
    rows: [],
    drag: false,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${s.i}|${s.laserOn ? 1 : 0}|${s.rows.length}|${s.drag ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.msg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.msg = `先装「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边实验台上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'stand') s.msg = '底座支架放好了。接着把光具盘装在支架上（盘心 O 正对支架中心）。'
    else if (key === 'disc') s.msg = '光具盘装好了（Ø30 cm，刻度从法线 0° 起）。把半圆形玻璃砖放上去：平直面竖直过盘心 O，弧面朝右。'
    else if (key === 'glass') s.msg = '半圆形玻璃砖放好了（半径 10 cm，n = 1.50，平直面在竖直直径上）。最后装上激光笔。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'explore'
      s.laserOn = false
      s.i = 30
      s.rows = []
      s.msg = '器材装好了。先打开激光笔开关（右侧「激光笔开关」），再看光从玻璃砖射向空气时会发生什么。'
    }
    bump()
  }

  function toggleLaser() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.laser) return
    s.laserOn = !s.laserOn
    const o = refractOut(s.i, N_GLASS)
    if (s.laserOn) {
      s.msg = s.rows.length === 0
        ? `激光笔亮了！光沿半径从弧面垂直射入玻璃砖（不偏折），在平直面 O 从玻璃射向空气。当前 i = ${fmtIDeg(s.i)}°，${descOf(o)}。沿盘边拖动激光笔增大入射角（离临界角不到 0.5° 会自动吸附到 C），或点「调到临界角」看 r = 90°。`
        : `激光笔重新打开：i = ${fmtIDeg(s.i)}°，${descOf(o)}。`
    } else {
      s.msg = '激光笔关掉了：光束消失，读数不显示。需要观察时再按一下开关打开。'
    }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'explore') return
    if (!canRecord(s.i, s.rows, s.laserOn, N_GLASS)) return
    const row = recordRow(s.rows.length + 1, s.i, N_GLASS)
    s.rows.push(row)
    if (isDone(s.rows)) {
      s.phase = 'done'
      s.msg = '✓ 三种情况都记录到了！折射光消失时的入射角就是临界角 C ≈ 41.8°，它满足 sin C = 1/n = 1/1.50。'
    } else {
      s.msg = `✓ 已记录第 ${row.no} 组：i = ${row.i}°，${KIND_TEXT[row.kind]}${row.r != null ? ` r = ${row.r.toFixed(1)}°` : ''}。${
        row.kind === 'refract' ? '继续沿盘边拖动激光笔增大入射角，观察折射光怎样变化，直到它消失。'
          : row.kind === 'critical' ? '再增大入射角（如 50°~60°），看看折射光还在不在，记录「全反射」。'
            : '再换一个小入射角或临界角附近的情况记录，凑齐三种现象。'
      }`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { stand: false, disc: false, glass: false, laser: false }
    s.msg = INIT_MSG
    s.laserOn = false
    s.i = 30
    s.rows = []
    s.drag = false
    bump()
  }

  function onDown(ev) {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.laser) return
    const p = toDesign(ev)
    const L = laserPos(s.i)
    if (Math.hypot(p.x - L.x, p.y - L.y) < 30) {
      s.drag = true
      ev.preventDefault()
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) {
        const L = laserPos(s.i)
        const hit = s.phase !== 'build' && s.installed.laser && Math.hypot(p.x - L.x, p.y - L.y) < 30
        c.style.cursor = hit ? 'grab' : 'default'
      }
      return
    }
    if (Math.hypot(p.x, p.y) < 40) return
    const a = (Math.atan2(-p.y, p.x) * 180) / Math.PI
    const ni = snapI(a, N_GLASS)
    if (ni !== s.i) s.i = ni
    ev.preventDefault()
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    s.drag = false
    const o = refractOut(s.i, N_GLASS)
    if (!s.laserOn) s.msg = `入射角 i = ${fmtIDeg(s.i)}°（激光笔还关着，读数不显示）。打开激光笔开关观察。`
    else s.msg = `入射角 i = ${fmtIDeg(s.i)}°：${descOf(o)}。${s.rows.some(r => r.kind === o.kind) ? '' : '可以点「记录这一组」。'}`
    bump()
  }

  /** 一键调到精确的临界角 C（r = 90°，折射光沿界面掠过） */
  function goCritical() {
    const s = S_.current
    if (s.phase === 'build' || !s.installed.laser) return
    s.i = criticalAngle(N_GLASS)
    s.drag = false
    const o = refractOut(s.i, N_GLASS)
    s.msg = s.laserOn
      ? `已调到临界角 C ≈ ${fmt1(o.C)}°（sin C = 1/n = 1/1.50）：折射角 r = 90°，绿色折射光沿界面掠过——这就是临界状态。入射角再大一点（如 43°），折射光完全消失，发生全反射。`
      : `已调到临界角 C ≈ ${fmt1(o.C)}°。打开激光笔开关，看 r = 90°：绿色折射光沿界面掠过的临界状态。`
    bump()
  }

  function onLeave() {
    const c = canvasRef.current
    if (c) c.style.cursor = 'default'
  }

  /* ================= 绘制 ================= */
  function draw(ctx, R, s) {
    const W = R.W
    const H = R.H
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.44, floorY: H * 0.9 })
    ctx.save()
    ctx.translate(W / 2, H / 2)

    const inst = s.installed
    const cnt = instCount(s)
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#D6E4EE'
      ctx.fillText('实验台上还没有器材', 0, -86)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#8EA8B8'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -62)
      ctx.restore()
    }

    if (inst.stand) drawStand(ctx)
    if (inst.disc) drawDisc(ctx)
    if (inst.glass) drawHalfGlass(ctx)

    const o = refractOut(s.i, N_GLASS)
    if (inst.laser) {
      if (s.phase !== 'build' && s.laserOn) drawOptics(ctx, s, o)
      drawLaser(ctx, s.i, s.laserOn && s.phase !== 'build')
    }

    if (inst.glass) {
      lbl(ctx, '半圆形玻璃砖 n = 1.50（平直面 = 玻璃→空气 界面）', 0, -168, '#CFE6F5', 9.4)
      lbl(ctx, '空气', -150, 122, '#B9CCD9', 9.6)
    }

    if (s.phase === 'build') drawGhost(ctx, PART_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      explore: '② 打开开关，拖激光笔找临界角',
      done: '✓ 光的全反射',
    }
    drawTag(ctx, -282, -222, PHASE_TITLE[s.phase], {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (!s.laserOn) readText = '激光笔：关'
    else if (o.tir) readText = `i = ${fmtIDeg(s.i)}°   r：无折射光（全反射）`
    else if (o.grazing) readText = `i = ${fmtIDeg(s.i)}° (= C)   r = 90°（沿界面）`
    else readText = `i = ${fmtIDeg(s.i)}°   r = ${o.r.toFixed(1)}°`
    drawReadTag(ctx, 342, -222, readText, {
      bg: 'rgba(12,18,23,0.86)', stroke: 'rgba(140,175,198,0.5)', color: (o.tir || o.grazing) && s.laserOn ? '#FFB37A' : '#E9F2F7', fs: 10.5, h: 24, padX: 12,
    })

    /* 底部提示 */
    const cText = chipShort(s, o)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(694, ctx.measureText(cText).width + 32)
    ctx.restore()
    chip(ctx, 0, 219, cw, 26, cText, {
      fill: 'rgba(12,18,23,0.88)',
      stroke: s.phase === 'done' ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: s.phase === 'done' ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s, o) {
    if (s.phase === 'build') return s.msg
    if (s.phase === 'done' && !s.drag && !o.grazing) return TIR_SHORT
    if (!s.laserOn) return '激光笔关着：点右侧「激光笔开关」打开，才能看到光束和读数'
    if (s.drag) return `拖动激光笔：i = ${fmtIDeg(s.i)}°，${o.kind === 'refract' ? `r = ${o.r.toFixed(1)}°（r > i）` : o.kind === 'critical' ? '≈ 临界角 C，r = 90° 沿界面掠过' : '折射光消失 —— 全反射'}`
    if (o.kind === 'refract') return `i = ${fmtIDeg(s.i)}° < C：既有折射光（绿）又有反射光（橙），r = ${o.r.toFixed(1)}° > i → 可记录「折射+反射」`
    if (o.kind === 'critical') return `i = ${fmtIDeg(s.i)}° = C（临界角）：折射角 r = 90°，折射光沿界面掠过 → 可记录「临界角」`
    return `i = ${fmtIDeg(s.i)}° > C：折射光完全消失，只剩反射光（反射角 = i）→ 可记录「全反射」`
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const o = refractOut(s.i, N_GLASS)
  const recOk = s.phase === 'explore' && !s.drag && canRecord(s.i, s.rows, s.laserOn, N_GLASS)
  const kindRecorded = s.rows.some(r => r.kind === o.kind)
  const phaseColor = { build: AMBER, explore: '#8A6D3B', done: '#2E7D32' }[s.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(s)}/4）`,
    explore: s.laserOn ? '② 观察并记录（三类现象）' : '② 打开激光笔开关',
    done: '✓ 实验完成',
  }[s.phase]

  let recordLabel
  if (s.phase === 'explore') {
    if (!s.laserOn) recordLabel = '先打开激光笔开关'
    else if (s.i < 5) recordLabel = compact ? '把 i 拖到 ≥ 5° 再记录' : '把激光笔拖到 i ≥ 5° 再记录'
    else if (s.rows.length >= 3) recordLabel = '三类现象已记满'
    else if (kindRecorded) recordLabel = compact ? `「${KIND_SHORT[o.kind]}」已记录，换个角度` : `「${KIND_SHORT[o.kind]}」这一类已记录，换个入射角`
    else recordLabel = compact
      ? `📌 记录这一组（i=${fmtIDeg(s.i)}°）`
      : `📌 记录这一组（i = ${fmtIDeg(s.i)}°，${KIND_SHORT[o.kind]}）`
  }

  const atC = isAtCritical(s.i, N_GLASS)
  const rVal = !s.laserOn ? '—' : o.tir ? (compact ? '无' : '无折射光') : o.grazing ? '90°（沿界面）' : `${o.r.toFixed(1)}°`
  const phenVal = !s.laserOn ? '—' : (o.grazing ? '临界角 r=90°' : KIND_SHORT[o.kind])

  return (
    <div className="tir" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="tir-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
        <div style={BS.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={BS.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={onLeave}
          />
        </div>
      </div>

      <aside
        className="tir-bench"
        style={{ ...BS.bench, ...(compact ? (portrait ? BS.benchStack : BS.benchCompact) : null) }}
      >
        <div style={BS.benchHead}>
          <span style={{ ...BS.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...BS.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...BS.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? BS.palCardOnSmall : BS.palCardSmall)
              : (on ? BS.palCardOn : BS.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`tir-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? BS.palCardNext : null) }}
                onClick={() => install(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compact && !portrait} draw={drawThumb} />
                <span style={BS.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{ ...BS.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: phaseColor, fontSize: compact ? 10.5 : 11 }}>{statusHead}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase !== 'build' && inst.laser && (
          <button
            type="button"
            className="tir-crit"
            data-at-c={atC ? '1' : '0'}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              border: atC ? '1px solid #F48FB1' : '1px solid #CE93D8',
              background: atC ? '#FCE4EC' : '#F3E5F5',
              color: atC ? '#AD1457' : '#6A1B9A',
              borderRadius: 9, padding: compact ? '5px 4px' : '7px 6px',
              fontSize: compact ? 10.5 : 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
            }}
            onClick={goCritical}
          >
            {atC
              ? `✓ 已在临界角 C = ${fmt1(criticalAngle(N_GLASS))}°（r = 90° 沿界面）`
              : (compact ? `🎯 调到临界角 C = ${fmt1(criticalAngle(N_GLASS))}°（看 r=90°）` : `🎯 调到临界角 C = ${fmt1(criticalAngle(N_GLASS))}°（看 r = 90° 折射光沿界面）`)}
          </button>
        )}

        {s.phase === 'explore' && (
          <>
            <button
              type="button"
              className="tir-switch"
              data-on={s.laserOn ? '1' : '0'}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                border: s.laserOn ? '1px solid #EF9A9A' : '1px solid #CFD8DC',
                background: s.laserOn ? '#FFEBEE' : '#ECEFF1',
                color: s.laserOn ? '#B71C1C' : '#546E7A',
                borderRadius: 9, padding: compact ? '5px 4px' : '7px 6px',
                fontSize: compact ? 10.5 : 11.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              }}
              onClick={toggleLaser}
            >
              <span
                style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: s.laserOn ? '#FF1744' : '#90A4AE',
                  boxShadow: s.laserOn ? '0 0 7px #FF1744' : 'none',
                  display: 'inline-block',
                }}
              />
              {s.laserOn ? (compact ? '激光笔：已打开（点此关闭）' : '激光笔开关：● 已打开（点此关闭）') : (compact ? '激光笔：已关闭（点此打开）' : '激光笔开关：○ 已关闭（点此打开）')}
            </button>

            {!s.laserOn && (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                💡 先打开激光笔开关；再在左边场景沿盘边拖动<b>激光笔</b>，改变入射角 i。
              </div>
            )}
            {s.laserOn && (
              <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                🎯 记录三种现象（各 1 组）：<b>折射+反射</b>（i 较小）→ <b>临界角</b>（i = C ≈ 41.8°，r = 90° 折射光沿界面；拖到 42° 会自动吸附，也可点「调到临界角」）→ <b>全反射</b>（再增大，如 43° 以上）。
              </div>
            )}
            {!compact && (
              <div style={{ fontSize: 10.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
                🖱 盘边上的<b>激光笔随时可以拖动</b>绕 O 转动（完成后也能拖）。
              </div>
            )}

            <button
              type="button"
              className="tir-record"
              style={{ ...BS.primary, ...(recOk ? null : BS.primaryBusy), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
              disabled={!recOk}
              onClick={record}
            >
              {recordLabel}
            </button>
          </>
        )}

        {s.phase !== 'build' && (
          <div style={BS.readRow}>
            {[
              { key: 'i', label: compact ? 'i' : '入射角 i', value: `${fmtIDeg(s.i)}°`, color: RED },
              { key: 'r', label: compact ? 'r' : '折射角 r', value: rVal, color: GREEN },
              { key: 'p', label: compact ? '现象' : '界面现象', value: phenVal, color: (o.tir || o.grazing) && s.laserOn ? ORANGE : NAVY },
            ].map(c => (
              <div key={c.key} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: s.laserOn ? c.color : '#90A4AE', fontSize: compact ? 10.5 : 11.5, lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {s.phase !== 'build' && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>{compact ? '📒 实验记录' : '📒 实验记录（三类现象各一组）'}</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 8.8 } : null) }}>
              <colgroup>
                <col style={{ width: 18 }} />
                <col style={{ width: compact ? '22%' : '17%' }} />
                <col style={{ width: compact ? '27%' : '22%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>i</th>
                  <th style={BS.th}>r</th>
                  <th style={{ ...BS.th, whiteSpace: 'nowrap' }}>现象</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} style={BS.tdEmpty}>
                      还没有记录：打开激光笔开关，拖动激光笔，按三类现象各记录一组
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: RED, fontWeight: 700 }}>{r.i}°</td>
                    <td style={{ ...BS.td, color: r.r == null ? '#90A4AE' : GREEN, fontWeight: 700 }}>{r.rText}</td>
                    <td style={{ ...BS.td, color: r.kind === 'tir' ? ORANGE : r.kind === 'critical' ? '#AD1457' : NAVY, fontWeight: 700 }}>{r.phenomenon}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{TIR_CONCLUSION}
          </div>
        )}

        <button type="button" className="tir-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'stand') {
    const g = ctx.createLinearGradient(0, 14, 0, 34)
    g.addColorStop(0, '#CFD8DC'); g.addColorStop(1, '#78909C')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(18, 26, 60, 12, 4); ctx.fill()
    ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.3; ctx.stroke()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath(); ctx.roundRect(40, 14, 16, 13, 3); ctx.fill(); ctx.stroke()
  } else if (kind === 'disc') {
    ctx.beginPath(); ctx.arc(48, 22, 17, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.5; ctx.stroke()
    ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1
    for (let d = 0; d < 360; d += 30) {
      const a = (d * Math.PI) / 180
      ctx.beginPath()
      ctx.moveTo(48 + Math.cos(a) * 17, 22 - Math.sin(a) * 17)
      ctx.lineTo(48 + Math.cos(a) * 12, 22 - Math.sin(a) * 12)
      ctx.stroke()
    }
    ctx.beginPath(); ctx.arc(48, 22, 1.6, 0, Math.PI * 2); ctx.fillStyle = '#263238'; ctx.fill()
  } else if (kind === 'glass') {
    ctx.beginPath(); ctx.arc(40, 22, 15, -Math.PI / 2, Math.PI / 2, false); ctx.closePath()
    const g = ctx.createLinearGradient(40, 7, 56, 37)
    g.addColorStop(0, 'rgba(205,238,250,0.95)'); g.addColorStop(1, 'rgba(126,196,230,0.95)')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = 'rgba(26,104,142,0.95)'; ctx.lineWidth = 1.5; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(40, 7); ctx.lineTo(40, 37); ctx.lineWidth = 2; ctx.stroke()
    ctx.beginPath(); ctx.arc(40, 22, 11, -0.95, -0.3, false)
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6; ctx.stroke()
  } else if (kind === 'laser') {
    ctx.save()
    ctx.translate(48, 22)
    const g = ctx.createLinearGradient(0, -5, 0, 5)
    g.addColorStop(0, '#5D6D7E'); g.addColorStop(0.5, '#2C3E50'); g.addColorStop(1, '#1B2631')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(-22, -5, 36, 10, 3); ctx.fill()
    ctx.fillStyle = '#95A5A6'
    ctx.beginPath(); ctx.roundRect(14, -4, 6, 8, 1.4); ctx.fill()
    ctx.beginPath(); ctx.arc(-13, 0, 3, 0, Math.PI * 2); ctx.fillStyle = '#FF1744'; ctx.fill()
    ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}