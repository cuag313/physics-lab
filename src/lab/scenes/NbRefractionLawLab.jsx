import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  N_GLASS, snapI, refract, canRecord, recordRow, isDone,
  REFRACTION_CONCLUSION, REFRACTION_SHORT,
} from './refractionLawModel'
import {
  FONT, BS, distSeg, drawTag, drawReadTag, drawOutlinedText, drawBeam, drawSpot,
  drawLaserReal, drawDeskBackdrop, useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'

/**
 * NbRefractionLawLab — 光的折射定律 · Tab2「自己动手」
 * 左实验场景（720×480，1 cm = 10 px）+ 右器材台。
 *
 * 实物 1:1：光的折射演示器 —— 底座支架；光具盘 Ø30 cm（半径 150 px，刻度以法线为 0°、水平界面为 90°）；
 * 半圆形玻璃砖（半径 10 cm = 100 px，n = 1.50，平直面水平放在盘心 O、弧面朝下）；
 * 激光笔（长约 10 cm = 100 px、Ø1.2 cm，带按钮开关）。
 * 流程：build（装 4 件：底座支架 → 光具盘 → 半圆玻璃砖 → 激光笔）
 *   → laser（点「激光笔开关」打开）→ measure（拖激光笔改入射角 0°~80°，5° 一档，记录三组不同入射角）
 *   → special（三组记满后再把激光笔转到 0° 看垂直入射）→ done。
 * 物理：光从空气斜射入玻璃，折射光靠近法线 r < i；sin r = sin i / n；垂直入射 i = 0 时 r = 0，方向不变；
 * 光在玻璃砖弧面处沿半径射出（正射弧面）不偏折。
 */

const OX = 0
const OY = 26
const R_DISC = 150
const R_GLASS = 100
const R_TIP = 104
const LASER_L = 100
const LASER_W = 13
const R_BEAM = R_DISC - 12
const DESK_Y = 192
const STAND_TOP = OY + R_DISC

const AMBER = '#EF6C00'
const GREEN = '#1B7A2F'
const RED = '#C62828'
const NAVY = '#1565C0'

const PART_ORDER = ['stand', 'disc', 'glass', 'laser']
const PARTS = [
  { key: 'stand', name: '底座支架', tip: '塑料底座 + 立柱，托住光具盘' },
  { key: 'disc', name: '光具盘', tip: '直径 30 cm 白色圆盘，刻度以法线为 0°、水平界面为 90°' },
  { key: 'glass', name: '半圆玻璃砖', tip: '半径 10 cm 半圆形玻璃砖（n = 1.50），平直面水平放在盘心 O，弧面朝下' },
  { key: 'laser', name: '激光笔', tip: '红色激光笔（约 10 cm），带按钮开关，装在盘面上可绕盘心 O 转动' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序装到左边实验台上（底座支架 → 光具盘 → 半圆玻璃砖 → 激光笔）。'

const instCount = s => PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)

function laserPose(iDeg) {
  const rad = (iDeg * Math.PI) / 180
  const dx = -Math.sin(rad)
  const dy = -Math.cos(rad)
  return {
    tip: { x: OX + R_TIP * dx, y: OY + R_TIP * dy },
    back: { x: OX + (R_TIP + LASER_L) * dx, y: OY + (R_TIP + LASER_L) * dy },
  }
}

/* ================= 场景绘制 ================= */

function drawStand(ctx) {
  ctx.save()
  const g = ctx.createLinearGradient(0, STAND_TOP, 0, DESK_Y)
  g.addColorStop(0, '#545E68'); g.addColorStop(0.45, '#343C44'); g.addColorStop(1, '#1B2025')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-66, STAND_TOP)
  ctx.lineTo(66, STAND_TOP)
  ctx.lineTo(82, DESK_Y)
  ctx.lineTo(-82, DESK_Y)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(8,12,16,0.9)'; ctx.lineWidth = 1.3; ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(-60, STAND_TOP + 3); ctx.lineTo(60, STAND_TOP + 3); ctx.stroke()
  /* 立柱（下半被盘挡住） */
  const pg = ctx.createLinearGradient(-11, 0, 11, 0)
  pg.addColorStop(0, '#5B6570'); pg.addColorStop(0.45, '#2E363D'); pg.addColorStop(1, '#14181C')
  ctx.fillStyle = pg
  ctx.fillRect(-11, STAND_TOP - 14, 22, 18)
  ctx.restore()
}

function drawDisc(ctx) {
  ctx.save()
  /* 盘底阴影 */
  ctx.fillStyle = 'rgba(40,60,80,0.12)'
  ctx.beginPath(); ctx.arc(0, OY + 3, R_DISC + 2, 0, Math.PI * 2); ctx.fill()
  /* 盘面 */
  const g = ctx.createRadialGradient(0, OY - 40, 20, 0, OY, R_DISC)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.72, '#F4F8FB'); g.addColorStop(1, '#E6EEF4')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(0, OY, R_DISC, 0, Math.PI * 2); ctx.fill()
  ctx.lineWidth = 3; ctx.strokeStyle = '#7C91A4'; ctx.stroke()
  ctx.beginPath(); ctx.arc(0, OY, R_DISC - 3.4, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(124,145,164,0.65)'; ctx.stroke()

  /* 水平界面参考线（90°—90° 直径） */
  ctx.strokeStyle = 'rgba(90,120,140,0.4)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(-(R_DISC - 4), OY); ctx.lineTo(R_DISC - 4, OY); ctx.stroke()

  /* 量角刻度：以法线为 0°，向两侧到水平 90°，上下各一圈 */
  const fs = 7.6
  for (const half of [-1, 1]) {
    for (let deg = 0; deg <= 90; deg += 5) {
      for (const side of [-1, 1]) {
        if (deg === 0 && side === 1) continue
        const a = (deg * Math.PI) / 180
        const dx = side * Math.sin(a)
        const dy = half * Math.cos(a)
        const r1 = R_DISC - 3.4
        const r2 = R_DISC - (deg % 10 === 0 ? 13 : 7.6)
        ctx.strokeStyle = 'rgba(62,88,108,0.85)'
        ctx.lineWidth = deg % 10 === 0 ? 1.3 : 0.9
        ctx.beginPath(); ctx.moveTo(dx * r1, OY + dy * r1); ctx.lineTo(dx * r2, OY + dy * r2); ctx.stroke()
        if (deg % 10 === 0 && deg > 0) {
          const lr = R_DISC - 23
          const tx = dx * lr
          const ty = OY + dy * lr
          ctx.font = `700 ${fs}px ${FONT}`
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
          ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,255,255,0.88)'
          ctx.strokeText(String(deg), tx, ty)
          ctx.fillStyle = '#4A6072'
          ctx.fillText(String(deg), tx, ty)
        }
      }
    }
  }
  ctx.font = `700 7.6px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillStyle = '#4A6072'
  ctx.fillText('0', 0, OY - (R_DISC - 23))
  ctx.restore()
}

function drawGlass(ctx) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-R_GLASS, OY)
  ctx.arc(0, OY, R_GLASS, Math.PI, 0, true)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, OY, 0, OY + R_GLASS)
  g.addColorStop(0, 'rgba(178,224,244,0.40)')
  g.addColorStop(0.6, 'rgba(138,202,232,0.46)')
  g.addColorStop(1, 'rgba(104,178,214,0.55)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(48,112,146,0.92)'; ctx.lineWidth = 1.8
  ctx.stroke()
  /* 弧面内侧高光 */
  ctx.beginPath(); ctx.arc(0, OY, R_GLASS - 5, Math.PI * 0.12, Math.PI * 0.88, false)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke()
  /* 平直面（界面）亮边 */
  ctx.beginPath(); ctx.moveTo(-R_GLASS, OY); ctx.lineTo(R_GLASS, OY)
  ctx.strokeStyle = 'rgba(236,250,255,0.96)'; ctx.lineWidth = 3.4; ctx.stroke()
  ctx.strokeStyle = '#2B7CA6'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(-R_GLASS, OY); ctx.lineTo(R_GLASS, OY); ctx.stroke()
  /* 介质标注（玻璃左半区没有光线经过） */
  drawOutlinedText(ctx, '玻璃 n₂ = 1.50', -74, OY + 62, '#0D47A1', { fs: 8.6, align: 'left', lw: 2.4 })
  ctx.restore()
}

function drawNormalAndAir(ctx) {
  ctx.save()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5])
  ctx.beginPath(); ctx.moveTo(OX, OY - 118); ctx.lineTo(OX, OY + 118); ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
  drawOutlinedText(ctx, '法线', OX - 10, OY - 88, '#455A64', { fs: 9.4, align: 'right' })
  drawOutlinedText(ctx, '空气 n₁ = 1.00', 114, OY - 11, '#546E7A', { fs: 8.8, align: 'right' })
}

function drawBeams(ctx, iDeg, on) {
  if (!on) return
  const o = refract(iDeg, N_GLASS)
  const rr = (o.r * Math.PI) / 180
  const { tip } = laserPose(iDeg)
  const end = { x: OX + R_BEAM * Math.sin(rr), y: OY + R_BEAM * Math.cos(rr) }
  drawBeam(ctx, tip, { x: OX, y: OY }, 1, 1, { color: '#E53935', glow: '255,82,64', width: 2.6 })
  drawSpot(ctx, { x: OX, y: OY }, 0.9, '255,112,92', 20)
  drawBeam(ctx, { x: OX, y: OY }, end, 1, 1, { color: '#E53935', glow: '255,82,64', width: 2.6 })
}

function drawAngles(ctx, iDeg, on) {
  if (!on) return
  const o = refract(iDeg, N_GLASS)
  if (iDeg > 0.5) {
    const ir = (iDeg * Math.PI) / 180
    const rr = (o.r * Math.PI) / 180
    ctx.save()
    ctx.strokeStyle = '#C62828'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(OX, OY, 44, -Math.PI / 2 - ir, -Math.PI / 2, false); ctx.stroke()
    ctx.strokeStyle = '#1B7A2F'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(OX, OY, 44, Math.PI / 2 - rr, Math.PI / 2, false); ctx.stroke()
    ctx.restore()
    const im = ir / 2
    const rm = rr / 2
    drawOutlinedText(ctx, `i = ${iDeg.toFixed(0)}°`, OX - 70 * Math.sin(im), OY - 70 * Math.cos(im), '#C62828', { fs: 10.5 })
    drawOutlinedText(ctx, `r = ${o.r.toFixed(1)}°`, OX + 70 * Math.sin(rm), OY + 70 * Math.cos(rm), '#1B7A2F', { fs: 10.5 })
  } else {
    drawOutlinedText(ctx, 'i = 0°', OX - 12, OY - 26, '#C62828', { fs: 10.5, align: 'right' })
    drawOutlinedText(ctx, 'r = 0°', OX + 12, OY + 62, '#1B7A2F', { fs: 10.5, align: 'left' })
  }
}

function drawLaserAt(ctx, iDeg, on) {
  const { tip } = laserPose(iDeg)
  drawLaserReal(ctx, tip, { x: OX, y: OY }, 1, on, LASER_L, LASER_W, 'LASER')
}

const GHOST_ORDER = PART_ORDER

function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.46 + 0.28 * Math.abs(Math.sin(clock * 3.4))
  const col = `rgba(200,110,20,${Math.min(1, a + 0.3)})`
  ctx.save()
  ctx.strokeStyle = `rgba(230,126,20,${a})`
  ctx.fillStyle = 'rgba(255,183,77,0.10)'
  ctx.lineWidth = 1.8
  ctx.setLineDash([6, 4])
  if (key === 'stand') {
    ctx.beginPath()
    ctx.moveTo(-66, STAND_TOP); ctx.lineTo(66, STAND_TOP); ctx.lineTo(82, DESK_Y); ctx.lineTo(-82, DESK_Y); ctx.closePath()
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '底座支架放这里（托住光具盘）', 0, STAND_TOP - 30, col, { fs: 11 })
  } else if (key === 'disc') {
    ctx.beginPath(); ctx.arc(0, OY, R_DISC, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '光具盘放这里（Ø30 cm，带刻度）', 0, OY + 58, col, { fs: 11 })
  } else if (key === 'glass') {
    ctx.beginPath(); ctx.moveTo(-R_GLASS, OY); ctx.arc(0, OY, R_GLASS, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '半圆形玻璃砖放在盘心 O（平直面水平、弧面朝下）', 0, OY - 34, col, { fs: 11 })
  } else if (key === 'laser') {
    const { tip, back } = laserPose(30)
    const ang = Math.atan2(tip.y - back.y, tip.x - back.x)
    ctx.save()
    ctx.translate(tip.x, tip.y); ctx.rotate(ang)
    ctx.beginPath(); ctx.roundRect(-LASER_L, -LASER_W / 2 - 3, LASER_L, LASER_W + 6, 6); ctx.fill(); ctx.stroke()
    ctx.restore()
    drawOutlinedText(ctx, '激光笔放这里（约 10 cm，带开关）', 96, OY - 112, col, { fs: 11 })
  }
  ctx.setLineDash([])
  ctx.restore()
}

function chipW(ctx, text, fs, minW = 0) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 30
  ctx.restore()
  return Math.max(minW, w)
}

/* ================= 组件 ================= */

export default function NbRefractionLawLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { stand: false, disc: false, glass: false, laser: false },
    msg: INIT_MSG,
    i: 30,
    laserOn: false,
    rows: [],
    verticalSeen: false,
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${s.i}|${s.laserOn ? 1 : 0}|${s.rows.length}|${s.verticalSeen ? 1 : 0}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.msg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  function readingMsg(s) {
    if (s.i === 0) return '垂直入射：i = 0°，r = 0°——光进入玻璃后沿原方向（法线方向）传播，传播方向不改变。这一组不能用来算 sin i / sin r。'
    const o = refract(s.i, N_GLASS)
    return `入射角 i = ${s.i}°，折射角 r = ${o.r.toFixed(1)}°（r < i，折射光靠近法线）；sin i / sin r = ${o.ratio.toFixed(2)}。`
  }

  function markVertical(s) {
    if (s.verticalSeen) return
    s.verticalSeen = true
  }

  function finish(s) {
    s.phase = 'done'
    s.msg = '✓ 完成！光从空气斜射入玻璃：折射角小于入射角；入射角增大，折射角也增大；垂直入射时传播方向不改变；sin i / sin r 是定值 ≈ 1.50。'
  }

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.msg = `先装「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边实验台上。`
      bump(); return
    }
    s.installed[key] = true
    if (key === 'stand') s.msg = '底座支架放好了。接着把光具盘（Ø30 cm，刻度以法线为 0°、水平界面为 90°）插到底座上。'
    else if (key === 'disc') s.msg = '光具盘装好了。把半圆形玻璃砖的平直面水平放在盘心 O 的直径上，弧面朝下。'
    else if (key === 'glass') s.msg = '半圆形玻璃砖放好了（半径 10 cm，n = 1.50，平直面朝上）。再把激光笔装到盘面上。'
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'laser'
      s.i = 30
      s.laserOn = false
      s.msg = '器材装齐了！点右侧「激光笔开关」把激光笔打开，看看光从空气斜射入玻璃时怎样偏折。'
    }
    bump()
  }

  function toggleLaser() {
    const s = S_.current
    if (!s.installed.laser || s.phase === 'build') return
    s.laserOn = !s.laserOn
    if (s.phase === 'laser' && s.laserOn) {
      s.phase = 'measure'
      s.msg = `激光笔亮了！${readingMsg(s)}拖动激光笔改变入射角，记录三组不同的数据。`
    } else if (!s.laserOn) {
      s.msg = '激光笔关了——光束消失，读不到角度。打开开关才能继续读数和记录。'
    } else {
      if (s.i === 0 && s.phase !== 'done') {
        markVertical(s)
        if (isDone(s.rows, s.verticalSeen)) finish(s)
        else s.msg = `${readingMsg(s)}把激光笔转回斜射位置继续记录。`
      } else if (s.phase !== 'done') {
        s.msg = `激光笔又亮了。${readingMsg(s)}`
      }
    }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.drag) return
    if (!canRecord(s.i, s.rows, s.laserOn)) return
    const row = recordRow(s.rows.length + 1, s.i)
    s.rows.push(row)
    if (s.rows.length >= 3) {
      if (s.verticalSeen) {
        finish(s)
      } else {
        s.phase = 'special'
        s.msg = `✓ 三组数据记满了（sin i / sin r 都是 1.50）！还差一项观察：把激光笔转到盘顶 i = 0°（沿法线垂直入射），看看光会怎样传播。`
      }
    } else {
      s.msg = `✓ 已记录第 ${row.no} 组：i = ${row.i}°，r = ${row.r.toFixed(1)}°，sin i / sin r = ${row.ratio.toFixed(2)}。再转动激光笔换一个不同的入射角，记录下一组。`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { stand: false, disc: false, glass: false, laser: false }
    s.msg = INIT_MSG
    s.i = 30
    s.laserOn = false
    s.rows = []
    s.verticalSeen = false
    s.drag = null
    bump()
  }

  function hitLaser(p, s) {
    if (!s.installed.laser) return false
    const { tip, back } = laserPose(s.i)
    return distSeg(p.x, p.y, tip, back) < 17
  }

  function canDrag(s) {
    return s.phase === 'measure' || s.phase === 'special' || s.phase === 'done'
  }

  function onDown(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (canDrag(s) && hitLaser(p, s)) {
      s.drag = { type: 'i' }
      ev.preventDefault()
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) c.style.cursor = canDrag(s) && hitLaser(p, s) ? 'grab' : 'default'
      return
    }
    if (s.drag.type === 'i') {
      const dx = p.x - OX
      const dy = Math.max(6, OY - p.y)
      const deg = (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI
      s.i = snapI(deg)
      ev.preventDefault()
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    const type = s.drag.type
    s.drag = null
    if (type === 'i') {
      if (!s.laserOn) {
        s.msg = `激光笔转到了 i = ${s.i}°。激光笔现在关着——先点「激光笔开关」打开，才能看到光路。`
      } else if (s.i === 0) {
        if (s.phase !== 'done') {
          markVertical(s)
          if (isDone(s.rows, s.verticalSeen)) {
            finish(s)
          } else {
            s.msg = `${readingMsg(s)}${s.rows.length >= 3 ? '' : '把激光笔转回斜射位置继续记录。'}`
          }
        }
      } else if (s.phase === 'done') {
        s.msg = `入射角 i = ${s.i}°，折射角 r = ${refract(s.i, N_GLASS).r.toFixed(1)}°——始终 r < i。`
      } else if (s.rows.length >= 3) {
        s.msg = `三组数据已记满。${s.phase === 'special' ? '现在把激光笔转到盘顶 i = 0°（沿法线入射），看看光怎样传播。' : `i = ${s.i}° 时 r = ${refract(s.i, N_GLASS).r.toFixed(1)}°。`}`
      } else {
        s.msg = `${readingMsg(s)}${canRecord(s.i, s.rows, s.laserOn) ? '点「记录这一组数据」。' : ''}`
      }
    }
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
    ctx.fillStyle = '#F5F9FC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2, H / 2)

    drawDeskBackdrop(ctx, W, H, DESK_Y)

    const inst = s.installed
    const cnt = instCount(s)
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#607D8B'
      ctx.fillText('实验台上还没有器材', 0, -48)
      ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#90A4AE'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -24)
      ctx.restore()
    }

    if (inst.stand) drawStand(ctx)
    if (inst.disc) drawDisc(ctx)
    if (inst.glass) drawGlass(ctx)
    if (inst.disc) drawNormalAndAir(ctx)
    if (inst.glass && inst.laser) drawBeams(ctx, s.i, s.laserOn)
    if (inst.glass && inst.laser) drawAngles(ctx, s.i, s.laserOn)
    if (inst.laser) drawLaserAt(ctx, s.i, s.laserOn)
    if (s.i === 0 && inst.laser && !s.laserOn) {
      /* 垂直摆放但没开灯：给个小提示 */
      drawOutlinedText(ctx, '激光笔未打开', 0, OY - 116, '#78909C', { fs: 10 })
    }

    /* 垂直入射时的盘顶提示 chip */
    if (s.laserOn && inst.laser && s.i === 0) {
      const t = '垂直入射：i = 0°，r = 0°，传播方向不改变'
      chip(ctx, 196, OY - R_DISC - 32, chipW(ctx, t, 9.6), 22, t, { fill: '#FFF8E7', stroke: '#FFCC80', color: '#8A5A00', fs: 9.6 })
    }

    if (s.phase === 'build') drawGhost(ctx, GHOST_ORDER.find(k => !inst[k]), s.clock)

    /* 顶部标签 */
    const PHASE_TITLE = {
      build: `① 按顺序装配器材（${cnt}/4）`,
      laser: '② 打开激光笔开关',
      measure: `③ 转动激光笔 · 记录数据（${s.rows.length}/3）`,
      special: '④ 找到垂直入射（i = 0°）',
      done: '✓ 光的折射规律',
    }
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })
    let readText
    if (s.phase === 'build') readText = `器材 ${cnt}/4`
    else if (s.phase === 'laser' || !s.laserOn) readText = `i = ${s.i}°   激光笔：关`
    else if (s.i === 0) readText = 'i = 0°   r = 0°   垂直入射'
    else {
      const o = refract(s.i, N_GLASS)
      readText = `i = ${s.i}°   r = ${o.r.toFixed(1)}°   sin i / sin r = ${o.ratio.toFixed(2)}`
    }
    drawReadTag(ctx, 342, -226, readText, {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })

    /* 底部提示 */
    const cText = chipShort(s)
    ctx.save(); ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(690, ctx.measureText(cText).width + 30)
    ctx.restore()
    chip(ctx, 0, 216, cw, 25, cText, {
      fill: 'rgba(255,255,255,0.95)',
      stroke: s.phase === 'done' ? 'rgba(46,125,50,0.6)' : 'rgba(120,144,156,0.45)',
      color: s.phase === 'done' ? '#1B5E20' : '#37474F',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    if (s.phase === 'build') return s.msg
    if (s.phase === 'laser') return '激光笔还没打开：点右侧「激光笔开关」，让一束红光从空气斜射入玻璃'
    if (s.phase === 'done') return REFRACTION_SHORT
    const o = refract(s.i, N_GLASS)
    if (!s.laserOn) return '激光笔关着——点右侧「激光笔开关」打开'
    if (s.drag && s.drag.type === 'i') return `拖动激光笔改变入射角（0°~80°）：i = ${s.i.toFixed(0)}°，r = ${o.r.toFixed(1)}°`
    if (s.i === 0) return '垂直入射：i = 0°，r = 0°，光沿原方向传播，传播方向不改变'
    if (s.phase === 'special') return '再把激光笔拖到盘顶 i = 0°（沿法线垂直入射）看一看'
    if (s.rows.length >= 3) return '三组数据记满了'
    return '按住激光笔沿盘面拖动改变入射角 → 读 i、r → 点「记录这一组数据」'
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const o = refract(s.i, N_GLASS)
  const recOk = s.phase === 'measure' && canRecord(s.i, s.rows, s.laserOn) && !s.drag
  const sameI = s.rows.some(r => Math.abs(r.i - s.i) < 2.5)

  const phaseColor = { build: AMBER, laser: '#8A6D3B', measure: NAVY, special: '#6A1B9A', done: '#2E7D32' }[s.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(s)}/4）`,
    laser: '② 打开激光笔开关',
    measure: `③ 转动激光笔并记录（${s.rows.length}/3）`,
    special: '④ 再看垂直入射（i = 0°）',
    done: '✓ 实验完成',
  }[s.phase]

  const showSwitch = inst.laser && s.phase !== 'build'

  let recordLabel
  if (s.phase === 'measure') {
    if (!s.laserOn) recordLabel = '激光笔关着——先打开开关'
    else if (s.i === 0) recordLabel = compact ? 'i = 0° 不参与比值，转回斜射' : '垂直入射（i = 0°）不参与 sin 比值，转回斜射再记录'
    else if (sameI) recordLabel = compact ? '这个入射角已记过，换一个' : '这个入射角已经记过了——转一下激光笔换个角度'
    else if (s.rows.length >= 3) recordLabel = '三组数据已记满'
    else recordLabel = compact
      ? `📌 记录这一组（i=${s.i}°）`
      : `📌 记录这一组数据（i = ${s.i}°，r = ${o.r.toFixed(1)}°）`
  }

  const showData = s.phase !== 'build' && s.phase !== 'laser'

  return (
    <div className="rfr" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="rfr-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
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
        className="rfr-bench"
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
                className={`rfr-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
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

        {showSwitch && (
          <button
            type="button"
            className="rfr-switch"
            data-on={s.laserOn ? '1' : '0'}
            style={{
              width: '100%',
              border: s.laserOn ? '1px solid #EF9A9A' : '1px solid #B0BEC5',
              background: s.laserOn ? '#FFEBEE' : '#ECEFF1',
              color: s.laserOn ? '#B71C1C' : '#455A64',
              borderRadius: 8,
              padding: compact ? '6px 4px' : '7px 6px',
              fontSize: compact ? 11 : 12,
              fontWeight: 800,
              cursor: 'pointer',
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
            onClick={toggleLaser}
            aria-pressed={s.laserOn}
          >
            <span style={{
              width: 10, height: 10, borderRadius: '50%', flex: '0 0 10px',
              background: s.laserOn ? '#E53935' : '#90A4AE',
              boxShadow: s.laserOn ? '0 0 6px 2px rgba(229,57,53,0.55)' : 'none',
            }}
            />
            {s.laserOn ? (compact ? '激光笔开关：开' : '激光笔开关：开（点一下关闭）') : (compact ? '激光笔开关：关' : '激光笔开关：关（点一下打开）')}
          </button>
        )}

        {s.phase === 'special' && (
          <div style={{ fontSize: compact ? 9.5 : 10.5, color: '#6A1B9A', background: '#F3E5F5', border: '1px solid #CE93D8', borderRadius: 8, padding: '5px 8px', lineHeight: 1.5 }}>
            🎯 在左边按住<b>激光笔</b>往上拖到盘顶（竖直位置）：i = 0° 沿法线垂直入射。
          </div>
        )}

        {s.phase === 'measure' && (
          <button
            type="button"
            className="rfr-record"
            style={{ ...BS.primary, ...(recOk ? null : BS.primaryBusy), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
            disabled={!recOk}
            onClick={record}
          >
            {recordLabel}
          </button>
        )}

        {showData && (
          <div style={BS.readRow}>
            {[
              { label: '入射角 i', value: `${s.i.toFixed(0)}°`, color: RED },
              { label: '折射角 r', value: `${o.r.toFixed(1)}°`, color: GREEN },
              { label: compact ? 'sin i/sin r' : 'sin i / sin r', value: o.ratio == null ? '—' : o.ratio.toFixed(2), color: NAVY },
            ].map(c => (
              <div key={c.label} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 11.5, lineHeight: 1.3 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {showData && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>📒 数据记录（三个不同的入射角）</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 9.2 } : null) }}>
              <colgroup>
                <col style={{ width: 16 }} />
                <col style={{ width: compact ? '34%' : '19%' }} />
                <col style={{ width: compact ? '34%' : '19%' }} />
                {!compact && <col />}
              </colgroup>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>i</th>
                  <th style={BS.th}>r</th>
                  {!compact && <th style={BS.th}>sin i / sin r</th>}
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={compact ? 3 : 4} style={BS.tdEmpty}>
                      还没有数据：打开激光笔开关 → 拖动激光笔改变入射角 → 点「记录这一组数据」
                    </td>
                  </tr>
                )}
                {s.rows.map((r, idx) => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: RED, fontWeight: 700 }}>{r.i}°</td>
                    <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>{r.r.toFixed(1)}°</td>
                    {!compact && <td style={{ ...BS.td, color: NAVY, fontWeight: 700 }}>{r.ratio.toFixed(2)}</td>}
                    {compact && idx === s.rows.length - 1 && null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>{REFRACTION_CONCLUSION}
          </div>
        )}

        <button type="button" className="rfr-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'stand') {
    const g = ctx.createLinearGradient(0, 26, 0, 40)
    g.addColorStop(0, '#545E68'); g.addColorStop(1, '#1B2025')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(22, 26); ctx.lineTo(74, 26); ctx.lineTo(82, 40); ctx.lineTo(14, 40); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(8,12,16,0.9)'; ctx.lineWidth = 1.1; ctx.stroke()
    const pg = ctx.createLinearGradient(44, 0, 52, 0)
    pg.addColorStop(0, '#5B6570'); pg.addColorStop(1, '#14181C')
    ctx.fillStyle = pg
    ctx.fillRect(44, 10, 8, 17)
    ctx.fillStyle = 'rgba(255,255,255,0.16)'
    ctx.fillRect(23, 28, 50, 1.6)
  } else if (kind === 'disc') {
    const g = ctx.createRadialGradient(48, 14, 3, 48, 22, 20)
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E6EEF4')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(48, 22, 19, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#7C91A4'; ctx.lineWidth = 2; ctx.stroke()
    ctx.strokeStyle = 'rgba(70,95,115,0.8)'; ctx.lineWidth = 1
    for (let d = 0; d < 360; d += 30) {
      const a = (d * Math.PI) / 180
      ctx.beginPath()
      ctx.moveTo(48 + Math.cos(a) * 19, 22 + Math.sin(a) * 19)
      ctx.lineTo(48 + Math.cos(a) * 15, 22 + Math.sin(a) * 15)
      ctx.stroke()
    }
    ctx.beginPath(); ctx.moveTo(30, 22); ctx.lineTo(66, 22); ctx.strokeStyle = 'rgba(60,110,150,0.9)'; ctx.stroke()
  } else if (kind === 'glass') {
    ctx.beginPath()
    ctx.moveTo(30, 8); ctx.lineTo(66, 8); ctx.arc(48, 8, 18, 0, Math.PI, false); ctx.closePath()
    const g = ctx.createLinearGradient(0, 8, 0, 27)
    g.addColorStop(0, 'rgba(178,224,244,0.85)'); g.addColorStop(1, 'rgba(104,178,214,0.95)')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = 'rgba(48,112,146,0.95)'; ctx.lineWidth = 1.5; ctx.stroke()
    ctx.strokeStyle = 'rgba(236,250,255,0.95)'; ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.moveTo(30, 8); ctx.lineTo(66, 8); ctx.stroke()
    ctx.beginPath(); ctx.arc(48, 8, 14, Math.PI * 0.15, Math.PI * 0.85, false)
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2; ctx.stroke()
  } else if (kind === 'laser') {
    ctx.save()
    ctx.translate(24, 30); ctx.rotate(-0.42)
    const g = ctx.createLinearGradient(0, -6, 0, 6)
    g.addColorStop(0, '#727E89'); g.addColorStop(0.4, '#3B454E'); g.addColorStop(1, '#0C1115')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(0, -6, 56, 12, 4); ctx.fill()
    ctx.strokeStyle = 'rgba(10,14,18,0.95)'; ctx.lineWidth = 1.1; ctx.stroke()
    ctx.fillStyle = '#D32F2F'; ctx.fillRect(9, -5, 4, 10)
    ctx.fillStyle = '#E9C34B'; ctx.beginPath(); ctx.roundRect(20, -4.5, 18, 9, 2); ctx.fill()
    ctx.fillStyle = '#A9B4BD'; ctx.beginPath(); ctx.roundRect(0, -5, 6, 10, 2); ctx.fill()
    const ag = ctx.createRadialGradient(0, 0, 0, 0, 0, 10)
    ag.addColorStop(0, 'rgba(255,92,72,0.9)'); ag.addColorStop(1, 'rgba(255,74,58,0)')
    ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    ctx.strokeStyle = '#E53935'; ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.moveTo(20, 32); ctx.lineTo(8, 38); ctx.stroke()
  }
  ctx.restore()
}