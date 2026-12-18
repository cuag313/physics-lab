import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import { drawNbBackdrop } from './nbOpticsRealKit'
import { AIR_MIN, bellLevel, bellLevelPct, stepAir } from './soundPropagationModel'

/**
 * NbSoundPropagationLab — 「声音的产生与传播」Tab2 自己动手 · 写实器材实验台（720×480 设计画布）
 *
 * 两个子实验（右侧器材台顶部切换）：
 *
 *  【🔔 振动发声】1 cm = 10 px
 *   - 音叉 512 Hz（露在箱外 97 mm，叉股 56 mm、柄插入木制共鸣箱 150×90×53 mm）
 *   - 乒乓球 Ø40 mm，细线悬挂在铁架台横杆上，靠在音叉右叉股外侧（贴着不挤压）
 *   - 橡皮锤（全长 185 mm），放在音叉左侧桌面；敲的是音叉左叉股，不是乒乓球
 *   - 塑料水槽 270×180×100 mm（正面 270×100 px），水深 65 mm（水面 y = 85）
 *   流程：装器材 → 点橡皮锤/按钮敲音叉（乒乓球被弹开：转换法）→ 按住叉股（按住不放：
 *         振动停止、球落下、声音停止）→ 再敲响音叉，按住叉股拖进水槽（水花四溅）→ 结论
 *
 *  【🫙 真空铃】1 cm = 10 px
 *   - 玻璃钟罩外径 160 mm（半径 80 px）、高 200 mm（圆柱 110 + 半球顶 80 + 底座衔接），
 *     罩住直径约 52 mm 的电铃，扣在金属抽气盘上
 *   - 抽气机（面板 155×76 mm）用橡皮管接在抽气盘阀门上；电池开关在左侧用导线接电铃
 *   - 罩内初始空气 100%，抽气最多抽到约 2%（AIR_MIN，真实抽气机抽不成绝对真空）
 *   流程：装器材 → 接通电铃（清晰铃声）→ 开抽气机（空气减少、铃声减弱，电铃仍在振动）→
 *         抽到约 2%（几乎听不到）→ 推理：真空不能传声 → 打开阀门放气（铃声恢复）→ 结论
 *
 * 口径统一在 soundPropagationModel.js。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"PingFang SC","Microsoft YaHei",system-ui"'
const DESK_Y = 150

/* ===== 实验一（振动发声）几何 ===== */
const BOX = { x0: -185, x1: -35, y0: 97, y1: 150 }
const FORK_X = -110
const FORK_TOP = 0
const TINE_LEN = 56
const YOKE_R = 12
const HANDLE_BOTTOM = 97
const HANG1 = { x: -73, y: -90 }
const BALL_LEN1 = 132
const BALL_R = 20
const TANK = { x0: 85, x1: 355, y0: 50, y1: 150 }
const WATER_Y = 85
const MALLET_HEAD_R = 13
const H_REST = { x: -212, y: 134 }
const G_REST = { x: -356, y: 18 }
const H_HIT = { x: -140, y: 42 }
const G_HIT = { x: -303.4, y: 128.9 }

/* ===== 实验二（真空铃）几何 ===== */
const JAR_CX = -40
const JAR_R = 80
const JAR_TOP_ARC_Y = 20
const JAR_BOTTOM = 130
const BELL = { x: -40, y: 88 }
const VALVE = { x: 62, y: 130 }
const SWITCH_BOX = { x: -310, y: 120, w: 84, h: 30 }
const SWITCH_BTN = { x: -246, y: 135 }

const PARTS1 = [
  { key: 'fork', name: '音叉（带共鸣箱）', tip: '放在实验桌中间偏左' },
  { key: 'ball', name: '乒乓球（铁架台）', tip: '挂在铁架台上，贴着音叉右叉股' },
  { key: 'hammer', name: '橡皮锤', tip: '放在音叉左侧桌面上' },
  { key: 'tank', name: '水槽（装水）', tip: '放在桌面右侧，装约 2/3 水' },
]
const PARTS2 = [
  { key: 'bell', name: '电铃', tip: '放在抽气盘中央' },
  { key: 'jar', name: '玻璃钟罩', tip: '罩住电铃，扣在抽气盘上' },
  { key: 'pump', name: '抽气机', tip: '放在右边，橡皮管接到抽气盘阀门' },
  { key: 'source', name: '电池开关', tip: '放在左边，导线接电铃' },
]

const INIT1_MSG = '先把「音叉（带共鸣箱）」放到左边实验桌的中间偏左。'
const INIT2_MSG = '先把「电铃」放到左边实验台的抽气盘中央。'

const PHASE_TITLE1 = {
  build: '① 装器材：点右侧器材台的卡片',
  strike: '② 敲击音叉：点橡皮锤或下方按钮',
  press: '③ 按住音叉叉股（按住不放）',
  water: '④ 再敲响音叉，把叉股拖进右边水槽',
  done: '⑤ 声音的产生：振动发声，停振停声',
}

const ROW1 = {
  strike: { op: '敲击音叉', seen: '乒乓球被弹开', note: '发声的音叉在振动' },
  press: { op: '按住叉股', seen: '振动停止，球落下', note: '振动停止，发声停止' },
  water: { op: '浸入水中', seen: '水花四溅', note: '发声的物体在振动' },
}
const ROW2 = {
  on: { op: '接通电铃', seen: '听到清晰铃声' },
  pump: { op: '抽气至约 2%', seen: '铃声几乎听不到（仍在振动）' },
  reason: { op: '推理：抽成真空', seen: '无介质 → 听不到（真空不能传声）' },
  inflate: { op: '打开阀门放气', seen: '铃声重新变响 → 空气能传声' },
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t
const ease = u => {
  const x = clamp(u, 0, 1)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function lbl(ctx, text, x, y, color, fs = 10.5, align = 'center') {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3.2
  ctx.strokeStyle = 'rgba(6,10,14,0.88)'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

/* ================= 音效（Web Audio，懒创建，全部 try/catch 兜底） ================= */

function makeSoundFx() {
  let ctx = null
  let master = null
  let forkN = null
  let bellN = null
  let pumpN = null
  let closed = false

  function ensure() {
    if (closed) return null
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return null
        ctx = new AC()
        master = ctx.createGain()
        master.gain.value = 0.9
        master.connect(ctx.destination)
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      return ctx
    } catch (_e) {
      return null
    }
  }

  function unlock() {
    ensure()
  }

  function ensureFork() {
    const c = ensure()
    if (!c) return null
    try {
      if (!forkN) {
        const g = c.createGain()
        g.gain.value = 0
        g.connect(master)
        const o1 = c.createOscillator()
        o1.type = 'sine'
        o1.frequency.value = 512
        const o2 = c.createOscillator()
        o2.type = 'sine'
        o2.frequency.value = 1536
        const g2 = c.createGain()
        g2.gain.value = 0.16
        o1.connect(g)
        o2.connect(g2)
        g2.connect(g)
        o1.start()
        o2.start()
        forkN = { g }
      }
      return forkN
    } catch (_e) {
      return null
    }
  }

  function setFork(amp) {
    if (!ctx || closed) return
    if (amp <= 0.004) {
      if (forkN) {
        try { forkN.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureFork()
    if (!n) return
    try { n.g.gain.setTargetAtTime(clamp(amp, 0, 1) * 0.2, ctx.currentTime, 0.03) } catch (_e) { /* 忽略 */ }
  }

  function ensureBell() {
    const c = ensure()
    if (!c) return null
    try {
      if (!bellN) {
        const out = c.createGain()
        out.gain.value = 0
        out.connect(master)
        const shaper = c.createGain()
        shaper.gain.value = 0.5
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 2400
        const o1 = c.createOscillator()
        o1.type = 'square'
        o1.frequency.value = 620
        const o2 = c.createOscillator()
        o2.type = 'triangle'
        o2.frequency.value = 1240
        const g2 = c.createGain()
        g2.gain.value = 0.4
        o1.connect(shaper)
        o2.connect(g2)
        g2.connect(shaper)
        shaper.connect(lp)
        lp.connect(out)
        const lfo = c.createOscillator()
        lfo.type = 'square'
        lfo.frequency.value = 22
        const lg = c.createGain()
        lg.gain.value = 0.42
        lfo.connect(lg)
        lg.connect(shaper.gain)
        o1.start()
        o2.start()
        lfo.start()
        bellN = { out }
      }
      return bellN
    } catch (_e) {
      return null
    }
  }

  function setBell(level) {
    if (!ctx || closed) return
    if (level <= 0.004) {
      if (bellN) {
        try { bellN.out.gain.setTargetAtTime(0, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureBell()
    if (!n) return
    try { n.out.gain.setTargetAtTime(clamp(level, 0, 1) * 0.16, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
  }

  function ensurePump() {
    const c = ensure()
    if (!c) return null
    try {
      if (!pumpN) {
        const out = c.createGain()
        out.gain.value = 0
        out.connect(master)
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 300
        const o1 = c.createOscillator()
        o1.type = 'sawtooth'
        o1.frequency.value = 76
        const o2 = c.createOscillator()
        o2.type = 'triangle'
        o2.frequency.value = 152
        const g2 = c.createGain()
        g2.gain.value = 0.35
        o1.connect(lp)
        o2.connect(g2)
        g2.connect(lp)
        lp.connect(out)
        o1.start()
        o2.start()
        pumpN = { out }
      }
      return pumpN
    } catch (_e) {
      return null
    }
  }

  function setPump(on) {
    if (!ctx || closed) return
    if (!on) {
      if (pumpN) {
        try { pumpN.out.gain.setTargetAtTime(0, ctx.currentTime, 0.06) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensurePump()
    if (!n) return
    try { n.out.gain.setTargetAtTime(0.11, ctx.currentTime, 0.06) } catch (_e) { /* 忽略 */ }
  }

  function close() {
    closed = true
    if (ctx) {
      try { ctx.close() } catch (_e) { /* 忽略 */ }
    }
    ctx = null
    forkN = null
    bellN = null
    pumpN = null
  }

  return { unlock, setFork, setBell, setPump, close }
}

/* ================= 钟罩内空气分子（确定性伪随机） ================= */

const AIR2 = (() => {
  const out = []
  let seed = 20261219
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  let guard = 0
  while (out.length < 120 && guard < 6000) {
    guard++
    const x = JAR_CX - 73 + rnd() * 146
    const y = -56 + rnd() * 182
    const inDome = y >= JAR_TOP_ARC_Y
      ? (y <= JAR_BOTTOM - 6 && Math.abs(x - JAR_CX) <= 73)
      : ((x - JAR_CX) ** 2 + (y - JAR_TOP_ARC_Y) ** 2 <= 73 * 73)
    const nearBell = Math.hypot(x - BELL.x, y - BELL.y) < 32
    const nearBase = y > 108 && Math.abs(x - BELL.x) < 34
    if (inDome && !nearBell && !nearBase) out.push({ x, y, ph: rnd() * 6.28 })
  }
  return out
})()

/* ================= 器件绘制 ================= */

function drawBackdrop(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const wall = ctx.createLinearGradient(0, top, 0, DESK_Y + 2)
  wall.addColorStop(0, '#2B343C')
  wall.addColorStop(1, '#1A2127')
  ctx.fillStyle = wall
  ctx.fillRect(lx, top, rx - lx, DESK_Y + 2 - top)
  const desk = ctx.createLinearGradient(0, DESK_Y + 2, 0, bot)
  desk.addColorStop(0, '#232C33')
  desk.addColorStop(1, '#10151A')
  ctx.fillStyle = desk
  ctx.fillRect(lx, DESK_Y + 2, rx - lx, bot - DESK_Y - 2)
  ctx.beginPath()
  ctx.moveTo(lx, DESK_Y + 2)
  ctx.lineTo(rx, DESK_Y + 2)
  ctx.strokeStyle = 'rgba(150,190,215,0.35)'
  ctx.lineWidth = 2
  ctx.stroke()
}

function drawGhostBox(ctx, x, y, w, h, text, clock) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(255,196,110,${a.toFixed(3)})`
  ctx.fillStyle = 'rgba(255,196,110,0.06)'
  ctx.lineWidth = 2
  rr(ctx, x - w / 2, y - h / 2, w, h, 8)
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.font = `800 11px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`
  ctx.fillText(text, x, y)
  ctx.restore()
}

/* ---------- 实验一：器件 ---------- */

function drawTankReal(ctx) {
  const { x0, x1, y0, y1 } = TANK
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  g.addColorStop(0, 'rgba(170,215,235,0.20)')
  g.addColorStop(0.5, 'rgba(210,240,250,0.06)')
  g.addColorStop(1, 'rgba(160,205,228,0.20)')
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 6)
  ctx.fillStyle = g
  ctx.fill()
  /* 水 */
  const wg = ctx.createLinearGradient(0, WATER_Y, 0, y1)
  wg.addColorStop(0, 'rgba(79,172,224,0.55)')
  wg.addColorStop(1, 'rgba(21,101,170,0.74)')
  ctx.save()
  rr(ctx, x0 + 5, WATER_Y, x1 - x0 - 10, y1 - WATER_Y - 5, 4)
  ctx.clip()
  ctx.fillStyle = wg
  ctx.fillRect(x0 + 5, WATER_Y, x1 - x0 - 10, y1 - WATER_Y - 5)
  ctx.restore()
  /* 水面 */
  ctx.strokeStyle = 'rgba(200,240,255,0.92)'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x0 + 6, WATER_Y)
  ctx.lineTo(x1 - 6, WATER_Y)
  ctx.stroke()
  /* 槽体描边 + 左右壁 */
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 6)
  ctx.strokeStyle = '#A9CEDF'
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x0 + 9, y0 + 10)
  ctx.lineTo(x0 + 9, y1 - 10)
  ctx.moveTo(x1 - 9, y0 + 10)
  ctx.lineTo(x1 - 9, y1 - 10)
  ctx.stroke()
  /* 槽沿 */
  ctx.strokeStyle = 'rgba(220,245,255,0.85)'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0 + 5, y0 + 2)
  ctx.lineTo(x1 - 5, y0 + 2)
  ctx.stroke()
}

function drawBoxReal(ctx) {
  const { x0, x1, y0, y1 } = BOX
  /* 桌面接触阴影 */
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse((x0 + x1) / 2, y1 + 2, (x1 - x0) / 2 + 6, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, '#EBCB96')
  g.addColorStop(0.35, '#D9AE6C')
  g.addColorStop(1, '#9E6F35')
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#5D4526'
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 顶面高光 + 木纹 */
  ctx.fillStyle = 'rgba(255,245,220,0.4)'
  rr(ctx, x0 + 4, y0 + 3, x1 - x0 - 8, 5, 2.5)
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,78,36,0.4)'
  ctx.lineWidth = 1.2
  for (const gy of [y0 + 16, y0 + 26, y0 + 36, y0 + 44]) {
    ctx.beginPath()
    ctx.moveTo(x0 + 12, gy)
    ctx.bezierCurveTo(x0 + 50, gy - 3, x1 - 56, gy + 3, x1 - 12, gy)
    ctx.stroke()
  }
  /* 插孔 */
  ctx.beginPath()
  ctx.ellipse(FORK_X, y0 + 2, 14, 4.5, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(60,40,16,0.75)'
  ctx.fill()
}

function drawForkReal(ctx, cx, topY, bottomY, off, amp) {
  const yokeY = topY + TINE_LEN
  const r = YOKE_R + off
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(cx - r, topY)
    ctx.lineTo(cx - r, yokeY)
    ctx.arc(cx, yokeY, r, Math.PI, 0, true)
    ctx.lineTo(cx + r, topY)
    ctx.moveTo(cx, yokeY + r)
    ctx.lineTo(cx, bottomY)
  }
  ctx.save()
  if (amp > 0.05) {
    ctx.save()
    ctx.globalAlpha *= 0.24 * Math.min(1, amp * 1.7)
    ctx.strokeStyle = '#B8CAD4'
    ctx.lineWidth = 7.5
    for (const d of [3.6, -3.6]) {
      ctx.translate(d, 0)
      path()
      ctx.stroke()
      ctx.translate(-d, 0)
    }
    ctx.restore()
  }
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  path()
  ctx.strokeStyle = '#0C1218'
  ctx.lineWidth = 14.5
  ctx.stroke()
  const mg = ctx.createLinearGradient(cx - r - 6, 0, cx + r + 6, 0)
  mg.addColorStop(0, '#6F8492')
  mg.addColorStop(0.22, '#E9F1F6')
  mg.addColorStop(0.45, '#9FB2BF')
  mg.addColorStop(0.7, '#DCE7EE')
  mg.addColorStop(1, '#5A6E7C')
  path()
  ctx.strokeStyle = mg
  ctx.lineWidth = 9.8
  ctx.stroke()
  /* 高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(cx - r - 2.6, topY + 5)
  ctx.lineTo(cx - r - 2.6, yokeY - 3)
  ctx.stroke()
  ctx.restore()
}

function drawBallReal(ctx, bx, by) {
  /* 球面投影 */
  const g = ctx.createRadialGradient(bx - 6, by - 7, 2, bx, by, BALL_R + 2)
  g.addColorStop(0, '#FFE7C4')
  g.addColorStop(0.4, '#FFA84D')
  g.addColorStop(0.85, '#E86A12')
  g.addColorStop(1, '#B84A05')
  ctx.beginPath()
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#8A3A04'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 球缝 */
  ctx.strokeStyle = 'rgba(160,70,10,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(bx - 3, by, BALL_R - 6, -0.75, 0.75)
  ctx.stroke()
  /* 高光 */
  ctx.beginPath()
  ctx.ellipse(bx - 8, by - 9, 5.5, 3.4, -0.5, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  ctx.fill()
  /* 乒乓球 40+ 标记 */
  ctx.save()
  ctx.font = `800 8px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.fillText('40+', bx + 6, by + 9)
  ctx.restore()
}

function drawStandReal(ctx) {
  /* 底座 */
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(30, 151, 58, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const bg = ctx.createLinearGradient(0, 135, 0, 151)
  bg.addColorStop(0, '#66757F')
  bg.addColorStop(0.45, '#3E4C57')
  bg.addColorStop(1, '#1C252C')
  rr(ctx, -22, 135, 104, 16, 4)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0B1014'
  ctx.lineWidth = 1.5
  ctx.stroke()
  rr(ctx, -16, 139, 92, 3, 1.5)
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fill()
  /* 立杆 */
  const rg = ctx.createLinearGradient(31, 0, 41, 0)
  rg.addColorStop(0, '#596974')
  rg.addColorStop(0.4, '#DCE6EC')
  rg.addColorStop(0.7, '#6C7C88')
  rg.addColorStop(1, '#222C34')
  ctx.fillStyle = rg
  ctx.fillRect(31, -152, 10, 288)
  ctx.strokeStyle = '#0C1218'
  ctx.lineWidth = 1.2
  ctx.strokeRect(31, -152, 10, 288)
  /* 横杆 */
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#1B242B'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.moveTo(36, -90)
  ctx.lineTo(HANG1.x, -90)
  ctx.stroke()
  ctx.strokeStyle = '#B7C6D1'
  ctx.lineWidth = 4.6
  ctx.beginPath()
  ctx.moveTo(36, -90)
  ctx.lineTo(HANG1.x, -90)
  ctx.stroke()
  /* 十字夹与旋钮 */
  const cg = ctx.createRadialGradient(32, -94, 1, 36, -90, 11)
  cg.addColorStop(0, '#DDE6EC')
  cg.addColorStop(0.6, '#7C8C98')
  cg.addColorStop(1, '#2A353D')
  ctx.beginPath()
  ctx.arc(36, -90, 10, 0, Math.PI * 2)
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#0C1218'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(36, -90, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#232D35'
  ctx.fill()
  /* 杆顶帽 */
  ctx.beginPath()
  ctx.arc(36, -152, 7, 0, Math.PI * 2)
  ctx.fillStyle = '#8D9DA9'
  ctx.fill()
  ctx.strokeStyle = '#1B242B'
  ctx.lineWidth = 1.2
  ctx.stroke()
}

function malletPos(e1) {
  const t = e1.hammerT
  let p = 0
  if (t >= 0) {
    if (t < 0.16) p = ease(t / 0.16)
    else if (t < 0.44) p = 1 - ease((t - 0.16) / 0.28)
  }
  const H = { x: lerp(H_REST.x, H_HIT.x, p), y: lerp(H_REST.y, H_HIT.y, p) }
  const G = { x: lerp(G_REST.x, G_HIT.x, p), y: lerp(G_REST.y, G_HIT.y, p) }
  return { H, G, p }
}

function drawMalletAt(ctx, H, G, p) {
  ctx.save()
  ctx.lineCap = 'round'
  /* 手柄 */
  ctx.strokeStyle = '#2B1B10'
  ctx.lineWidth = 12.5
  ctx.beginPath()
  ctx.moveTo(G.x, G.y)
  ctx.lineTo(H.x, H.y)
  ctx.stroke()
  const hg = ctx.createLinearGradient(H.x, H.y, G.x, G.y)
  hg.addColorStop(0, '#D9B582')
  hg.addColorStop(0.5, '#B98D55')
  hg.addColorStop(1, '#8C6234')
  ctx.strokeStyle = hg
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.moveTo(G.x, G.y)
  ctx.lineTo(H.x, H.y)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,240,210,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(G.x + (H.x - G.x) * 0.1, G.y + (H.y - G.y) * 0.1 - 1.5)
  ctx.lineTo(G.x + (H.x - G.x) * 0.92, G.y + (H.y - G.y) * 0.92 - 1.5)
  ctx.stroke()
  /* 橡皮锤头 */
  const g = ctx.createRadialGradient(H.x - 4, H.y - 5, 1.5, H.x, H.y, MALLET_HEAD_R)
  g.addColorStop(0, '#8D6E63')
  g.addColorStop(0.55, '#4E342E')
  g.addColorStop(1, '#231512')
  ctx.beginPath()
  ctx.arc(H.x, H.y, MALLET_HEAD_R, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#120C0A'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(H.x - 4, H.y - 5, 3.6, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fill()
  /* 敲击瞬间闪光圈 */
  if (p > 0.94) {
    ctx.strokeStyle = 'rgba(255,214,130,0.75)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.arc(H_HIT.x + 12, H_HIT.y, 18 + (1 - p) * 60, -0.9, 0.9)
    ctx.stroke()
  }
  ctx.restore()
}

function drawHandPress(ctx, fx, fy) {
  ctx.save()
  ctx.translate(fx, fy)
  const skin = ctx.createLinearGradient(0, 4, 0, 40)
  skin.addColorStop(0, '#FFD8A8')
  skin.addColorStop(1, '#E8A566')
  ctx.fillStyle = skin
  ctx.strokeStyle = '#B8763A'
  ctx.lineWidth = 1.6
  /* 两指从叉股外侧向里按住：左指压左叉股，右指压右叉股 */
  rr(ctx, -62, 2, 46, 27, 13)
  ctx.fill()
  ctx.stroke()
  rr(ctx, 16, 2, 46, 27, 13)
  ctx.fill()
  ctx.stroke()
  /* 指甲 */
  ctx.fillStyle = 'rgba(255,244,230,0.88)'
  rr(ctx, -29, 8, 15, 10, 5)
  ctx.fill()
  rr(ctx, 14, 8, 15, 10, 5)
  ctx.fill()
  ctx.restore()
}

/* ---------- 实验二：器件 ---------- */

function drawEar(ctx, x, y, s = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.fillStyle = '#FFE0B2'
  ctx.strokeStyle = '#A1887F'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(-6, -30)
  ctx.bezierCurveTo(22, -34, 30, -8, 20, 8)
  ctx.bezierCurveTo(26, 20, 16, 36, 0, 32)
  ctx.bezierCurveTo(-12, 28, -14, 12, -8, 4)
  ctx.bezierCurveTo(-12, -8, -16, -22, -6, -30)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(2, -18)
  ctx.bezierCurveTo(12, -16, 14, -2, 6, 6)
  ctx.bezierCurveTo(10, 12, 6, 20, -2, 18)
  ctx.strokeStyle = '#BCAAA4'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.restore()
}

function drawBellUnitReal(ctx, clock, powered) {
  /* 底座 */
  const bg = ctx.createLinearGradient(0, 112, 0, 130)
  bg.addColorStop(0, '#4A5A66')
  bg.addColorStop(1, '#161E24')
  rr(ctx, BELL.x - 28, 112, 56, 18, 4)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0A0E12'
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 接线柱 */
  for (const dx of [-20, 20]) {
    ctx.beginPath()
    ctx.arc(BELL.x + dx, 121, 3, 0, Math.PI * 2)
    ctx.fillStyle = dx < 0 ? '#E53935' : '#37474F'
    ctx.fill()
  }
  /* 支架 */
  ctx.strokeStyle = '#7A8B97'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(BELL.x - 14, 112)
  ctx.lineTo(BELL.x - 14, 78)
  ctx.stroke()
  /* 铃碗（铜） */
  const g = ctx.createRadialGradient(BELL.x - 9, BELL.y - 10, 2, BELL.x, BELL.y, 26)
  g.addColorStop(0, '#FFF6D0')
  g.addColorStop(0.45, '#F6C13A')
  g.addColorStop(0.85, '#B77B08')
  g.addColorStop(1, '#6D4802')
  ctx.beginPath()
  ctx.arc(BELL.x, BELL.y, 26, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#5A3D05'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(BELL.x, BELL.y, 24.5, Math.PI * 1.1, Math.PI * 1.45)
  ctx.strokeStyle = 'rgba(255,250,220,0.8)'
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(BELL.x, BELL.y, 4, 0, Math.PI * 2)
  ctx.fillStyle = '#6D4802'
  ctx.fill()
  /* 小锤：通电后不停敲击铃碗 */
  const sw = powered ? Math.sin(clock * Math.PI * 2 * 9) : 0
  const tipX = BELL.x - 29 - 5 * Math.abs(sw)
  const tipY = BELL.y + 4 + 9 * sw
  ctx.strokeStyle = '#A9BAC6'
  ctx.lineWidth = 4.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(BELL.x - 30, 112)
  ctx.lineTo(tipX, tipY)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(tipX, tipY, 5.6, 0, Math.PI * 2)
  ctx.fillStyle = '#ECF3F7'
  ctx.fill()
  ctx.strokeStyle = '#5B6D7A'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 电磁铁线圈 */
  rr(ctx, BELL.x - 26, 104, 22, 10, 2)
  ctx.fillStyle = '#B5651D'
  ctx.fill()
  ctx.strokeStyle = '#5D3311'
  ctx.lineWidth = 1.1
  ctx.stroke()
}

function drawDomeReal(ctx) {
  const left = JAR_CX - JAR_R
  const right = JAR_CX + JAR_R
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(left, JAR_BOTTOM)
    ctx.lineTo(left, JAR_TOP_ARC_Y)
    ctx.arc(JAR_CX, JAR_TOP_ARC_Y, JAR_R, Math.PI, 0, false)
    ctx.lineTo(right, JAR_BOTTOM)
  }
  const g = ctx.createLinearGradient(left, 0, right, 0)
  g.addColorStop(0, 'rgba(175,225,245,0.24)')
  g.addColorStop(0.35, 'rgba(225,246,255,0.08)')
  g.addColorStop(0.7, 'rgba(190,230,248,0.12)')
  g.addColorStop(1, 'rgba(150,205,230,0.26)')
  path()
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#9DC2D6'
  ctx.lineWidth = 2.6
  ctx.stroke()
  /* 高光 */
  ctx.beginPath()
  ctx.arc(JAR_CX, JAR_TOP_ARC_Y, JAR_R - 11, Math.PI * 1.08, Math.PI * 1.36)
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(left + 11, JAR_BOTTOM - 14)
  ctx.lineTo(left + 11, JAR_TOP_ARC_Y + 8)
  ctx.stroke()
  /* 顶钮 */
  rr(ctx, JAR_CX - 10, JAR_TOP_ARC_Y - JAR_R - 8, 20, 12, 4)
  const kg = ctx.createLinearGradient(0, JAR_TOP_ARC_Y - JAR_R - 8, 0, JAR_TOP_ARC_Y - JAR_R + 4)
  kg.addColorStop(0, '#C4D3DD')
  kg.addColorStop(1, '#5E7382')
  ctx.fillStyle = kg
  ctx.fill()
  ctx.strokeStyle = '#1C2830'
  ctx.lineWidth = 1.4
  ctx.stroke()
}

function drawBellBaseReal(ctx) {
  /* 抽气盘 */
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(JAR_CX + 8, 148, 114, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const g = ctx.createLinearGradient(0, 128, 0, 148)
  g.addColorStop(0, '#C0CED8')
  g.addColorStop(0.45, '#71838F')
  g.addColorStop(1, '#2B363E')
  rr(ctx, JAR_CX - 110, 128, 220, 20, 6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.6
  ctx.stroke()
  rr(ctx, JAR_CX - 104, 131, 208, 3, 1.5)
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fill()
  /* 橡胶垫 */
  rr(ctx, JAR_CX - 118, 145, 236, 6, 3)
  ctx.fillStyle = '#1C252C'
  ctx.fill()
}

function drawPumpReal(ctx, e2, clock) {
  /* 橡皮管（从抽气机左上方弯到抽气盘阀门） */
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#0D1418'
  ctx.lineWidth = 12
  ctx.beginPath()
  ctx.moveTo(140, 88)
  ctx.bezierCurveTo(112, 76, 100, 134, VALVE.x, VALVE.y)
  ctx.stroke()
  ctx.strokeStyle = '#3E4E5B'
  ctx.lineWidth = 7.5
  ctx.beginPath()
  ctx.moveTo(140, 88)
  ctx.bezierCurveTo(112, 76, 100, 134, VALVE.x, VALVE.y)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(190,215,230,0.4)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(139, 84)
  ctx.bezierCurveTo(112, 72, 102, 128, 66, 126)
  ctx.stroke()
  ctx.restore()

  /* 抽气机机身（抽气时轻微振动） */
  const vib = e2.pumping ? 0.9 * Math.sin(clock * 46) : 0
  ctx.save()
  ctx.translate(vib, 0)
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(212, 150, 82, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  /* 提手 */
  ctx.strokeStyle = '#172027'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(170, 75)
  ctx.quadraticCurveTo(212, 52, 254, 75)
  ctx.stroke()
  ctx.strokeStyle = '#5C6E7B'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(172, 74)
  ctx.quadraticCurveTo(212, 53, 252, 74)
  ctx.stroke()
  /* 机身 */
  const g = ctx.createLinearGradient(0, 74, 0, 150)
  g.addColorStop(0, '#5B6E7C')
  g.addColorStop(0.4, '#3B4B58')
  g.addColorStop(1, '#161F26')
  rr(ctx, 135, 74, 155, 76, 9)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0A0F13'
  ctx.lineWidth = 1.8
  ctx.stroke()
  rr(ctx, 141, 78, 143, 4, 2)
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fill()
  /* 气压表 */
  ctx.beginPath()
  ctx.arc(172, 106, 19, 0, Math.PI * 2)
  const dg = ctx.createRadialGradient(168, 101, 2, 172, 106, 19)
  dg.addColorStop(0, '#FFFFFF')
  dg.addColorStop(1, '#C7D2DA')
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = '#0E161C'
  ctx.lineWidth = 2.6
  ctx.stroke()
  /* 表盘刻度 */
  for (let i = 0; i < 7; i++) {
    const a = (-160 + i * 22) * (Math.PI / 180)
    ctx.strokeStyle = i < 2 ? '#C62828' : '#546E7A'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(172 + 13 * Math.cos(a), 106 + 13 * Math.sin(a))
    ctx.lineTo(172 + 16 * Math.cos(a), 106 + 16 * Math.sin(a))
    ctx.stroke()
  }
  const nd = (lerp(-158, -28, e2.air) * Math.PI) / 180
  ctx.strokeStyle = '#D32F2F'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(172, 106)
  ctx.lineTo(172 + 13 * Math.cos(nd), 106 + 13 * Math.sin(nd))
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(172, 106, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#1B262E'
  ctx.fill()
  /* 格栅 */
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.lineWidth = 2.4
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.moveTo(206, 92 + i * 9)
    ctx.lineTo(280, 92 + i * 9)
    ctx.stroke()
  }
  /* 指示灯 */
  ctx.beginPath()
  ctx.arc(274, 82, 4, 0, Math.PI * 2)
  ctx.fillStyle = e2.pumping ? '#69F0AE' : '#465763'
  ctx.fill()
  if (e2.pumping) {
    ctx.beginPath()
    ctx.arc(274, 82, 8, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(105,240,174,0.25)'
    ctx.fill()
  }
  ctx.restore()

  /* 阀门手轮 */
  const vg = ctx.createRadialGradient(VALVE.x - 2, VALVE.y - 3, 1, VALVE.x, VALVE.y, 8)
  vg.addColorStop(0, '#FF8A80')
  vg.addColorStop(1, '#8E1B12')
  ctx.beginPath()
  ctx.arc(VALVE.x, VALVE.y, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = vg
  ctx.fill()
  ctx.strokeStyle = '#3A0E0A'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.strokeStyle = '#FFD1CC'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(VALVE.x - 4.5, VALVE.y)
  ctx.lineTo(VALVE.x + 4.5, VALVE.y)
  ctx.stroke()
}

function drawSwitchBoxReal(ctx, power) {
  /* 导线：电池盒 → 抽气盘左侧 */
  ctx.save()
  ctx.lineCap = 'round'
  for (const [col, y0, y1, bend] of [['#C62828', 128, 134, -18], ['#263238', 142, 142, 16]]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = 5.5
    ctx.beginPath()
    ctx.moveTo(-226, y0)
    ctx.bezierCurveTo(-196, y0 + bend, -176, y1 + bend, JAR_CX - 110, y1)
    ctx.stroke()
    ctx.strokeStyle = col
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-226, y0)
    ctx.bezierCurveTo(-196, y0 + bend, -176, y1 + bend, JAR_CX - 110, y1)
    ctx.stroke()
  }
  ctx.restore()
  /* 电池盒 */
  const { x, y, w, h } = SWITCH_BOX
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#3E5366')
  g.addColorStop(1, '#15202A')
  rr(ctx, x, y, w, h, 6)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#080C10'
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 两节干电池 */
  for (const bx of [-298, -278]) {
    const bg = ctx.createLinearGradient(bx, 0, bx + 15, 0)
    bg.addColorStop(0, '#B8860B')
    bg.addColorStop(0.35, '#FFE082')
    bg.addColorStop(0.65, '#D4A017')
    bg.addColorStop(1, '#7A5A00')
    rr(ctx, bx, y + 5, 15, h - 12, 3)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = '#3A2C00'
    ctx.lineWidth = 1
    ctx.stroke()
    rr(ctx, bx + 4.5, y + 1.5, 6, 4, 1.5)
    ctx.fillStyle = '#D9DEE2'
    ctx.fill()
  }
  /* 按钮 */
  const on = power
  ctx.beginPath()
  ctx.arc(SWITCH_BTN.x, SWITCH_BTN.y, on ? 11 : 9.5, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#66BB6A' : '#E53935'
  ctx.fill()
  ctx.strokeStyle = '#081014'
  ctx.lineWidth = 1.6
  ctx.stroke()
  if (on) {
    const gl = ctx.createRadialGradient(SWITCH_BTN.x, SWITCH_BTN.y, 2, SWITCH_BTN.x, SWITCH_BTN.y, 22)
    gl.addColorStop(0, 'rgba(120,255,150,0.55)')
    gl.addColorStop(1, 'rgba(120,255,150,0)')
    ctx.beginPath()
    ctx.arc(SWITCH_BTN.x, SWITCH_BTN.y, 22, 0, Math.PI * 2)
    ctx.fillStyle = gl
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(SWITCH_BTN.x - 3, SWITCH_BTN.y - 3.5, 3, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.fill()
}

/* ---------- 箱体上的小节标签 ---------- */

function tag(ctx, x, y, text, {
  bg = 'rgba(12,18,23,0.86)',
  stroke = 'rgba(140,175,198,0.5)',
  color = '#E9F2F7',
  fs = 10.5,
  h = 24,
  padX = 12,
} = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.4)
  ctx.restore()
  return w
}

function topRightTag(ctx, text) {
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const w = ctx.measureText(text).width + 24
  ctx.restore()
  tag(ctx, 322 - w, -222, text)
}

/* ================= 状态辅助文案 ================= */

function phaseTitle2(e2) {
  if (e2.phase === 'build') return '① 装器材：点右侧器材台的卡片'
  if (e2.rows.includes('inflate')) return '⑤ 声音的传播需要介质：真空不能传声'
  if (e2.reasoned) return '④ 打开阀门放气，听铃声怎样变化'
  if (e2.vacuumDone) return '③ 推理：如果抽成真空，还能听到吗？'
  if (e2.pumping) return '② 抽气中：罩内空气减少 → 铃声减弱'
  if (e2.power) return '② 空气能传声：铃声清晰 → 开抽气机'
  return '② 接通电铃：罩内有空气，听铃声'
}

function chipShort1(e1) {
  if (e1.phase === 'build') return '点右侧「器材台」的卡片，把器材一件件装到左边实验桌'
  if (e1.phase === 'strike') return '点橡皮锤（或下面按钮）敲一下音叉，看乒乓球有什么反应'
  if (e1.phase === 'press') return e1.pressed ? '按住中… 看音叉的振动和乒乓球' : '按住音叉叉股不放，看振动停止后乒乓球和声音怎样变化'
  if (e1.phase === 'water') return e1.amp > 0.15 ? '按住音叉，把它拖进右边水槽的水里' : '先点橡皮锤再敲响音叉，然后按住音叉拖进右边水槽'
  return '声音由物体的振动产生：振动停止，发声也停止'
}

function chipShort2(e2) {
  if (e2.phase === 'build') return '按顺序把器材装到左边实验台上'
  if (!e2.power) return '点「电池开关」或右侧按钮，把电铃接通'
  if (e2.rows.includes('inflate')) return '声音的传播需要介质：固体、液体、气体都能传声，真空不能传声'
  if (e2.reasoned && !e2.rows.includes('inflate')) return '推理：真空不能传声 → 点「打开阀门放气」听铃声恢复'
  if (e2.vacuumDone) return '空气几乎抽尽：电铃仍在振动，铃声几乎听不到 → 请推理'
  if (e2.pumping) return `抽气中：空气 ${bellLevelPct(e2.air)}% · 铃声 ${bellLevelPct(e2.air)}%`
  if (e2.air > 0.85) return '听到清晰的铃声：空气能传声 → 点「开始抽气」'
  return `空气 ${bellLevelPct(e2.air)}%：铃声变弱了，电铃还在振动`
}

function statusHead1(e1) {
  if (e1.phase === 'build') return '装器材'
  if (e1.phase === 'strike') return '敲击音叉'
  if (e1.phase === 'press') return '按住音叉'
  if (e1.phase === 'water') return '音叉入水'
  return '实验结论'
}

function statusHead2(e2) {
  if (e2.phase === 'build') return '装器材'
  if (e2.rows.includes('inflate')) return '实验结论'
  if (e2.reasoned) return '放气验证'
  if (e2.vacuumDone) return '推理'
  if (e2.pumping) return '抽气中'
  return e2.power ? '听铃声' : '接通电铃'
}

function resetExp1(e1) {
  e1.phase = 'build'
  e1.installed = { fork: false, ball: false, hammer: false, tank: false }
  e1.msg = INIT1_MSG
  e1.amp = 0
  e1.ballA = 0
  e1.ballV = 0
  e1.kickCd = 0
  e1.pressed = false
  e1.hammerT = -1
  e1.forkX = 0
  e1.forkY = 0
  e1.inWater = false
  e1.pendingStrikeRow = false
  e1.splash = []
  e1.ripples = []
  e1.rows = []
  e1.drag = null
}

function resetExp2(e2) {
  e2.phase = 'build'
  e2.installed = { bell: false, jar: false, pump: false, source: false }
  e2.msg = INIT2_MSG
  e2.air = 1
  e2.power = false
  e2.pumping = false
  e2.valve = false
  e2.vacuumDone = false
  e2.reasoned = false
  e2.rows = []
  e2.drag = null
}

/* ================= React 组件 ================= */

export default function NbSoundPropagationLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const fxRef = useRef(null)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H })

  const S_ = useRef({
    exp: 'produce',
    clock: 0,
    e1: {
      phase: 'build',
      installed: { fork: false, ball: false, hammer: false, tank: false },
      msg: INIT1_MSG,
      amp: 0,
      ballA: 0,
      ballV: 0,
      kickCd: 0,
      pressed: false,
      hammerT: -1,
      forkX: 0,
      forkY: 0,
      inWater: false,
      pendingStrikeRow: false,
      splash: [],
      ripples: [],
      rows: [],
      drag: null,
    },
    e2: {
      phase: 'build',
      installed: { bell: false, jar: false, pump: false, source: false },
      msg: INIT2_MSG,
      air: 1,
      power: false,
      pumping: false,
      valve: false,
      vacuumDone: false,
      reasoned: false,
      rows: [],
      drag: null,
    },
  })

  function getFx() {
    if (!fxRef.current) fxRef.current = makeSoundFx()
    return fxRef.current
  }

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.current.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.current.W = width / k
      R.current.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const s = S_.current
      s.clock = now / 1000
      if (canvas.clientWidth) stepState(s, dt)
      draw(ctx, R.current)
      const e1 = s.e1
      const e2 = s.e2
      const i1 = ['fork', 'ball', 'hammer', 'tank'].map(k => (e1.installed[k] ? 1 : 0)).join('')
      const i2 = ['bell', 'jar', 'pump', 'source'].map(k => (e2.installed[k] ? 1 : 0)).join('')
      const key = [
        s.exp, e1.phase, i1, Math.round(e1.amp * 20), Math.round(e1.ballA * 40),
        e1.pressed ? 1 : 0, Math.round(e1.forkX / 10), Math.round(e1.forkY / 5),
        e1.rows.join(','), e1.msg,
        e2.phase, i2, Math.round(e2.air * 100), e2.power ? 1 : 0, e2.pumping ? 1 : 0,
        e2.valve ? 1 : 0, e2.vacuumDone ? 1 : 0, e2.reasoned ? 1 : 0, e2.rows.join(','), e2.msg,
      ].join('|')
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
      if (fxRef.current) {
        fxRef.current.close()
        fxRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- 物理步进（每帧） ---------------- */

  function stepState(s, dt) {
    const e1 = s.e1
    const e2 = s.e2

    /* ===== 实验一 ===== */
    if (e1.phase !== 'build') {
      /* 橡皮锤挥动计时 */
      if (e1.hammerT >= 0) {
        e1.hammerT += dt
        if (e1.hammerT > 0.46) e1.hammerT = -1
      }
      /* 音叉振幅衰减（按住时衰减快得多；在水中衰减稍快） */
      if (e1.pressed) {
        e1.amp *= Math.exp(-dt / 0.10)
        if (e1.amp < 0.004) e1.amp = 0
      } else if (e1.amp > 0) {
        const tau = e1.inWater ? 0.9 : 2.6
        e1.amp *= Math.exp(-dt / tau)
        if (e1.amp < 0.004) e1.amp = 0
      }
      /* 乒乓球：阻尼摆（向右为正），叉股挡住不让球往左穿过去 */
      const forkHome = e1.forkX < 50 && e1.forkY < 14
      if (e1.ballA > 0.0005 || Math.abs(e1.ballV) > 0.0005 || (forkHome && e1.amp > 0.05)) {
        e1.ballV += -74 * Math.sin(e1.ballA) * dt
        e1.ballV *= Math.exp(-dt * 0.85)
        e1.ballA += e1.ballV * dt
        if (e1.ballA < 0) {
          e1.ballA = 0
          e1.ballV = 0
        }
        /* 音叉叉股反复弹击贴近它的乒乓球（转换法：把微小振动放大） */
        if (forkHome && e1.amp > 0.05 && e1.ballA < 0.012 && e1.ballV <= 0.25 && e1.kickCd <= 0) {
          e1.ballV = 0.9 + 1.3 * e1.amp
          e1.kickCd = 0.14
        }
      }
      if (e1.kickCd > 0) e1.kickCd = Math.max(0, e1.kickCd - dt)

      /* 敲击记录：球被弹开 → 推进到"按住"阶段 */
      if (e1.phase === 'strike' && e1.pendingStrikeRow && e1.ballV > 0.5) {
        e1.pendingStrikeRow = false
        if (!e1.rows.includes('strike')) e1.rows.push('strike')
        e1.phase = 'press'
        e1.msg = '乒乓球被弹开了！音叉的振动很小看不清，乒乓球把它的振动放大显示出来（转换法）。下一步：按住音叉的叉股不放。'
      }

      /* 按住叉股：振幅衰减到 0 → 记录"按住" → 进入入水阶段 */
      if (e1.phase === 'press' && e1.pressed && e1.amp === 0) {
        if (!e1.rows.includes('press')) e1.rows.push('press')
        e1.pressed = false
        e1.phase = 'water'
        e1.msg = '✓ 按住音叉：振动停止，乒乓球落下，声音也停止 → 振动停止，发声也停止。下一步：再敲一下音叉，趁它还响，按住音叉把它拖进右边水槽的水里。'
      }

      /* 音叉叉股浸入水中（拖到水槽里）：正在振动 → 水花四溅 */
      const forkCx = FORK_X + e1.forkX
      const submerged = e1.forkY >= 20 && forkCx > TANK.x0 + 20 && forkCx < TANK.x1 - 20
      if (submerged && e1.amp > 0.12 && !e1.inWater) {
        e1.inWater = true
        const sx = forkCx
        for (let i = 0; i < 32; i++) {
          const ang = -Math.PI * (0.12 + Math.random() * 0.76)
          const sp = 120 + Math.random() * 200
          e1.splash.push({
            x: sx + (Math.random() - 0.5) * 34,
            y: WATER_Y - 2,
            vx: Math.cos(ang) * sp * (Math.random() < 0.5 ? -1 : 1) * 0.75,
            vy: Math.sin(ang) * sp,
            r: 2.4 + Math.random() * 2.8,
            life: 0.75 + Math.random() * 0.45,
            max: 1.2,
          })
        }
        for (let i = 0; i < 3; i++) e1.ripples.push({ x: sx, y: WATER_Y, r: 5 + i * 9, life: 1 })
        if (!e1.rows.includes('water')) e1.rows.push('water')
        e1.phase = 'done'
        e1.msg = '水花四溅！正在发声的音叉叉股浸入水中，把水溅了起来 → 发声的物体在振动。结论：声音是由物体的振动产生的，振动停止，发声也停止。'
      }
      if (!submerged && e1.forkY < 12) e1.inWater = false

      /* 水花粒子与波纹 */
      if (e1.splash.length) {
        for (const p of e1.splash) {
          p.vy += 420 * dt
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.life -= dt
        }
        e1.splash = e1.splash.filter(p => p.life > 0)
      }
      if (e1.ripples.length) {
        for (const r of e1.ripples) {
          r.r += 42 * dt
          r.life -= dt * 1.1
        }
        e1.ripples = e1.ripples.filter(r => r.life > 0)
      }
    }

    /* ===== 实验二 ===== */
    if (e2.phase !== 'build') {
      if (e2.pumping) {
        e2.air = stepAir(e2.air, dt, 'pump')
        if (e2.air <= AIR_MIN + 1e-6) {
          e2.air = AIR_MIN
          e2.pumping = false
          if (e2.power) {
            e2.vacuumDone = true
            if (!e2.rows.includes('pump')) e2.rows.push('pump')
            e2.msg = '空气几乎抽尽（约 2%）：电铃的小锤还在不停地振动，但铃声几乎听不到了。想一想：如果把空气完全抽尽成为真空，会怎样？'
          } else {
            e2.msg = '空气几乎抽尽了（约 2%）。先把电铃接通，听听还有没有声音。'
          }
        }
      }
      if (e2.valve) {
        e2.air = stepAir(e2.air, dt, 'inflate')
        if (e2.air >= 0.999) {
          e2.air = 1
          e2.valve = false
          if (!e2.rows.includes('inflate')) {
            e2.rows.push('inflate')
            e2.msg = '✓ 放气后铃声又变响了！空气回到罩内，声音又能传出来 → 空气能传声。结论：声音的传播需要介质，真空不能传声。'
          }
        }
      }
    }

    /* 音效与状态同步 */
    const fx = fxRef.current
    if (fx) {
      fx.setFork(s.exp === 'produce' ? e1.amp * 0.9 : 0)
      fx.setBell(s.exp === 'vacuum' && e2.power ? bellLevel(e2.air) : 0)
      fx.setPump(s.exp === 'vacuum' && e2.pumping ? 1 : 0)
    }

    }

  /* ---------------- 实验一：操作 ---------------- */

  function strikeFork() {
    const s = S_.current
    const e1 = s.e1
    if (s.exp !== 'produce' || e1.phase === 'build') return
    getFx().unlock()
    e1.amp = 1
    e1.hammerT = 0
    if (e1.phase === 'strike') {
      e1.pendingStrikeRow = true
      e1.msg = '敲击音叉！注意看乒乓球——它被音叉的叉股弹开了。'
    } else if (e1.phase === 'press') {
      e1.msg = '音叉重新响起来了。请按住它的叉股不放，看振动和乒乓球怎样变化。'
    } else if (e1.phase === 'water') {
      e1.msg = '音叉又响了！趁它还在振动，按住音叉把它拖进右边水槽的水里。'
    } else {
      e1.msg = '音叉又响了：还在振动、还在发声（振动停止才会停止发声）。'
    }
    bump()
  }

  function setPress(on) {
    const s = S_.current
    const e1 = s.e1
    if (s.exp !== 'produce' || e1.phase === 'build' || e1.phase === 'strike') return
    if (on) getFx().unlock()
    if (e1.pressed === on) return
    e1.pressed = on
    if (on && e1.phase === 'press') {
      e1.msg = '按住音叉叉股不放…看叉股不再振动、乒乓球落下来、声音也消失了。'
    } else if (!on && e1.phase === 'press') {
      e1.msg = '松手了：音叉还是不振动的（要重新敲击才会再振动发声）。按住不放试试看。'
    } else if (on) {
      e1.msg = '按住叉股：振动被手抑制住了。'
    }
    bump()
  }

  function resetExp1Ui() {
    resetExp1(S_.current.e1)
    const fx = fxRef.current
    if (fx) fx.setFork(0)
    bump()
  }

  /* ---------------- 实验二：操作 ---------------- */

  function togglePower() {
    const s = S_.current
    const e2 = s.e2
    if (s.exp !== 'vacuum' || e2.phase === 'build') return
    getFx().unlock()
    e2.power = !e2.power
    if (e2.power) {
      if (bellLevel(e2.air) > 0.85) {
        if (!e2.rows.includes('on')) e2.rows.push('on')
        e2.msg = '🔔 铃声响起！罩内充满空气，能听到清晰的铃声 → 空气能传声。下一步：点「开始抽气」，注意听铃声的变化，并观察电铃的小锤。'
      } else if (e2.air <= 0.08) {
        e2.msg = '电铃接通了：小锤在振动，但罩内空气太少，铃声几乎听不到。'
      } else {
        e2.msg = `电铃接通了：罩内空气只有约 ${bellLevelPct(e2.air)}%，铃声变弱了。`
      }
    } else {
      e2.msg = '电铃断开，铃声停止。'
    }
    bump()
  }

  function togglePump() {
    const s = S_.current
    const e2 = s.e2
    if (s.exp !== 'vacuum' || e2.phase === 'build') return
    if (!e2.power) {
      e2.msg = '先把电铃接通：要一边听铃声，一边看小锤是否还在振动，才能判断抽气时声音的变化。'
      bump()
      return
    }
    if (e2.pumping) {
      e2.pumping = false
      e2.msg = `抽气暂停：罩内空气约 ${bellLevelPct(e2.air)}%，铃声也变弱了。再点「继续抽气」接着抽。`
      bump()
      return
    }
    if (e2.air <= AIR_MIN + 1e-6) {
      e2.msg = '罩内空气已经几乎抽尽了（约 2%）——抽气机抽不成绝对真空。接着点「推理：如果抽成真空？」。'
      bump()
      return
    }
    getFx().unlock()
    e2.pumping = true
    e2.msg = '抽气中：罩内空气越来越少（看蓝色小点），注意听铃声的变化，同时看电铃的小锤——它还在不停地敲击吗？'
    bump()
  }

  function doReason() {
    const s = S_.current
    const e2 = s.e2
    if (s.exp !== 'vacuum') return
    if (!e2.vacuumDone) {
      e2.msg = '先接通电铃，再开抽气机把空气抽到几乎抽尽（约 2%），然后才能推理。'
      bump()
      return
    }
    if (e2.reasoned) return
    e2.reasoned = true
    if (!e2.rows.includes('reason')) e2.rows.push('reason')
    e2.msg = '✓ 推理（理想实验法）：假如罩内空气完全抽尽成为真空，就没有传声的介质，电铃再响我们也听不到 → 真空不能传声。下一步：点「打开阀门放气」，听听铃声怎么变。'
    bump()
  }

  function toggleValve() {
    const s = S_.current
    const e2 = s.e2
    if (s.exp !== 'vacuum') return
    if (!e2.reasoned) {
      e2.msg = '先抽气到几乎真空并完成推理，再打开阀门放气。'
      bump()
      return
    }
    if (e2.valve || e2.rows.includes('inflate')) return
    getFx().unlock()
    e2.valve = true
    e2.msg = '打开阀门放气：空气重新回到罩内，注意听铃声怎样变化…'
    bump()
  }

  function resetExp2Ui() {
    resetExp2(S_.current.e2)
    const fx = fxRef.current
    if (fx) {
      fx.setBell(0)
      fx.setPump(false)
    }
    bump()
  }

  /* ---------------- 器材装配 ---------------- */

  function install1(key) {
    const e1 = S_.current.e1
    if (S_.current.exp !== 'produce') return
    if (e1.phase !== 'build') return
    if (e1.installed[key]) return
    const inst = e1.installed
    if (key !== 'fork' && !inst.fork) {
      e1.msg = '先点「音叉（带共鸣箱）」，把它放到实验桌中间偏左。'
      bump()
      return
    }
    if (key === 'tank' && !inst.ball) {
      e1.msg = '先把「乒乓球（铁架台）」挂在音叉右侧：球要贴着音叉的右叉股。'
      bump()
      return
    }
    inst[key] = true
    if (key === 'fork') e1.msg = '✓ 音叉（带共鸣箱）放好了。再点「乒乓球（铁架台）」，把球挂在右叉股旁边。'
    else if (key === 'ball') e1.msg = '✓ 乒乓球挂好了，正好贴着右叉股。再点「橡皮锤」。'
    else if (key === 'hammer') e1.msg = '✓ 橡皮锤放好了。最后点「水槽（装水）」放到桌面右侧。'
    if (inst.fork && inst.ball && inst.hammer && inst.tank) {
      e1.phase = 'strike'
      e1.msg = '器材装齐了！点左边橡皮锤（或下面按钮）敲一下音叉，看乒乓球有什么反应。'
    }
    bump()
  }

  function install2(key) {
    const e2 = S_.current.e2
    if (S_.current.exp !== 'vacuum') return
    if (e2.phase !== 'build') return
    if (e2.installed[key]) return
    const inst = e2.installed
    if (key !== 'bell' && !inst.bell) {
      e2.msg = '先点「电铃」，把它放到抽气盘中央。'
      bump()
      return
    }
    if ((key === 'jar' || key === 'source') && !inst.bell) {
      e2.msg = '先装「电铃」。'
      bump()
      return
    }
    if (key === 'source' && !inst.jar) {
      e2.msg = '先把「玻璃钟罩」罩在电铃上，再用「电池开关」接通电铃。'
      bump()
      return
    }
    if (key === 'jar' && !inst.bell) {
      e2.msg = '先装「电铃」，再罩上玻璃钟罩。'
      bump()
      return
    }
    inst[key] = true
    if (key === 'bell') e2.msg = '✓ 电铃放好了。再点「玻璃钟罩」，把它罩在电铃上、扣紧抽气盘。'
    else if (key === 'jar') e2.msg = '✓ 玻璃钟罩罩好了（要密封）。再点「抽气机」，用橡皮管接到抽气盘阀门。'
    else if (key === 'pump') e2.msg = '✓ 抽气机接好了。最后点「电池开关」，用导线把电铃接上。'
    if (inst.bell && inst.jar && inst.pump && inst.source) {
      e2.phase = 'run'
      e2.msg = '器材装齐了！先点左边的电池开关（或下面「接通电铃」）听一听：罩内有空气，能听到清晰铃声吗？'
    }
    bump()
  }

  /* ---------------- 指针事件 ---------------- */

  function toDesign(ev) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const k = R_.current.k || 1
    return {
      x: (ev.clientX - rect.left) / k - R_.current.W * 0.5,
      y: (ev.clientY - rect.top) / k - R_.current.H * 0.5,
    }
  }

  function distSeg(px, py, a, b) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const t = l2 > 1e-9 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / l2, 0, 1) : 0
    return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t))
  }

  function hitMallet(p, e1) {
    if (!e1.installed.hammer) return false
    const { H, G } = malletPos(e1)
    return distSeg(p.x, p.y, G, H) < 24 || Math.hypot(p.x - H.x, p.y - H.y) < 34
  }

  function hitFork(p, e1) {
    if (!e1.installed.fork) return false
    const cx = FORK_X + e1.forkX
    return Math.abs(p.x - cx) < 34 && p.y > e1.forkY - 10 && p.y < e1.forkY + 104
  }

  function hitSwitch(p) {
    return Math.hypot(p.x - SWITCH_BTN.x, p.y - SWITCH_BTN.y) < 22
  }

  function onDown(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (s.exp === 'produce') {
      const e1 = s.e1
      if (e1.phase === 'build') return
      if (hitMallet(p, e1)) {
        strikeFork()
        ev.preventDefault()
        return
      }
      if (e1.phase === 'press') {
        if (hitFork(p, e1)) {
          setPress(true)
          try { canvasRef.current.setPointerCapture(ev.pointerId) } catch (_e) { /* 忽略 */ }
          ev.preventDefault()
        }
        return
      }
      if (e1.phase === 'water' || e1.phase === 'done') {
        if (hitFork(p, e1)) {
          e1.drag = { sx: p.x, sy: p.y, fx: e1.forkX, fy: e1.forkY }
          try { canvasRef.current.setPointerCapture(ev.pointerId) } catch (_e) { /* 忽略 */ }
          ev.preventDefault()
          bump()
        }
      }
      return
    }
    const e2 = s.e2
    if (e2.phase === 'build') return
    if (hitSwitch(p)) {
      togglePower()
      ev.preventDefault()
    }
  }

  function cursorOf(s, p) {
    if (s.exp === 'produce') {
      const e1 = s.e1
      if (e1.phase === 'build') return 'default'
      if (hitMallet(p, e1)) return 'pointer'
      if (e1.phase === 'press' && hitFork(p, e1)) return 'pointer'
      if ((e1.phase === 'water' || e1.phase === 'done') && hitFork(p, e1)) return 'grab'
      return 'default'
    }
    const e2 = s.e2
    if (e2.phase !== 'build' && hitSwitch(p)) return 'pointer'
    return 'default'
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (s.exp === 'produce' && s.e1.drag) {
      const e1 = s.e1
      const d = e1.drag
      e1.forkX = clamp(d.fx + (p.x - d.sx), 0, 340)
      e1.forkY = clamp(d.fy + (p.y - d.sy), 0, 42)
      return
    }
    const c = canvasRef.current
    if (c) c.style.cursor = cursorOf(s, p)
  }

  function onUp() {
    const s = S_.current
    const e1 = s.e1
    let changed = false
    if (s.exp === 'produce') {
      if (e1.drag) {
        e1.drag = null
        changed = true
      }
      if (e1.pressed) {
        e1.pressed = false
        changed = true
      }
    }
    if (changed) bump()
  }

  /* ================= 画布渲染 ================= */

  function drawExp1(ctx, s) {
    const e1 = s.e1
    const clock = s.clock
    const inst = e1.installed
    const cnt = ['fork', 'ball', 'hammer', 'tank'].filter(k => inst[k]).length

    if (e1.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`
      ctx.fillStyle = '#D6E4EE'
      ctx.fillText('实验桌上还没有器材', 0, -46)
      ctx.font = `600 11px ${FONT}`
      ctx.fillStyle = '#8EA8B8'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -22)
      ctx.restore()
    }

    /* 铁架台（连乒乓球一起装上） */
    if (inst.ball) drawStandReal(ctx)
    /* 水槽 */
    if (inst.tank) drawTankReal(ctx)
    /* 共鸣箱 */
    if (inst.fork) drawBoxReal(ctx)

    /* 音叉（可被整体拖动；只拖叉身，共鸣箱留在桌上） */
    if (inst.fork) {
      const amp = e1.amp
      const off = 3.0 * amp * Math.sin(clock * Math.PI * 2 * 6)
      ctx.save()
      ctx.translate(e1.forkX, e1.forkY)
      /* 音叉在箱口/桌面上的投影 */
      ctx.fillStyle = 'rgba(0,0,0,0.25)'
      ctx.beginPath()
      ctx.ellipse(FORK_X, HANDLE_BOTTOM + 2, 12, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      drawForkReal(ctx, FORK_X, FORK_TOP, HANDLE_BOTTOM, off, amp)
      ctx.restore()
    }

    /* 水花与波纹（画在水面上层，裁剪在实验桌以上，不落到桌下） */
    if (e1.ripples.length || e1.splash.length) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(TANK.x0, -60, TANK.x1 - TANK.x0, 212)
      ctx.clip()
      if (e1.ripples.length) {
        for (const r of e1.ripples) {
          ctx.save()
          ctx.globalAlpha = Math.max(0, r.life) * 0.85
          ctx.strokeStyle = '#E3F7FF'
          ctx.lineWidth = 2.2
          ctx.beginPath()
          ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        }
      }
      if (e1.splash.length) {
        for (const p of e1.splash) {
          const a = clamp(p.life / p.max + 0.25, 0, 1)
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(155,222,250,${a.toFixed(3)})`
          ctx.fill()
          ctx.strokeStyle = `rgba(50,140,200,${(a * 0.8).toFixed(3)})`
          ctx.lineWidth = 1
          ctx.stroke()
        }
      }
      ctx.restore()
    }

    /* 乒乓球 + 细线 */
    if (inst.ball) {
      const bx = HANG1.x + BALL_LEN1 * Math.sin(e1.ballA)
      const by = HANG1.y + BALL_LEN1 * Math.cos(e1.ballA)
      ctx.strokeStyle = 'rgba(235,225,205,0.85)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(HANG1.x, HANG1.y)
      ctx.lineTo(bx, by)
      ctx.stroke()
      /* 挂线小环 */
      ctx.beginPath()
      ctx.arc(HANG1.x, HANG1.y, 3.6, 0, Math.PI * 2)
      ctx.strokeStyle = '#D7C9AE'
      ctx.lineWidth = 1.6
      ctx.stroke()
      drawBallReal(ctx, bx, by)
    }

    /* 橡皮锤（静止时放在桌面左侧，敲击时挥向音叉左叉股） */
    if (inst.hammer) {
      const { H, G, p } = malletPos(e1)
      drawMalletAt(ctx, H, G, p)
    }

    /* 装配阶段：下一件器材虚位 */
    if (e1.phase === 'build') {
      const next = ['fork', 'ball', 'hammer', 'tank'].find(k => !inst[k])
      if (next === 'fork') drawGhostBox(ctx, -110, 122, 150, 56, '音叉（带共鸣箱）', clock)
      else if (next === 'ball') drawGhostBox(ctx, 0, -40, 120, 90, '乒乓球（铁架台）', clock)
      else if (next === 'hammer') drawGhostBox(ctx, -250, 100, 110, 50, '橡皮锤', clock)
      else if (next === 'tank') drawGhostBox(ctx, 220, 100, 270, 100, '水槽（装水）', clock)
    }

    /* 按住音叉的手 */
    if (e1.pressed) drawHandPress(ctx, e1.forkX, e1.forkY)

    /* 提示：敲击瞬间 / 可拖入水 */
    if (e1.phase === 'press' && e1.amp > 0.1 && !e1.pressed) {
      const a = 0.55 + 0.35 * Math.abs(Math.sin(clock * 3.4))
      ctx.save()
      ctx.strokeStyle = `rgba(255,178,92,${a.toFixed(3)})`
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(FORK_X, 30, 56 + 4 * Math.sin(clock * 3.4), -1.1, 1.1)
      ctx.stroke()
      ctx.restore()
      lbl(ctx, '按住叉股', -196, -16, '#FFCF9A', 10)
    }
    if (e1.phase === 'water') {
      lbl(ctx, '按住音叉 → 拖到右边水槽里', 120, -110, '#FFCF9A', 10.5)
      if (e1.amp <= 0.15) lbl(ctx, '音叉不响了：先点橡皮锤再敲一下', -140, -150, '#FFD59A', 10)
    }

    /* 器件标注 */
    lbl(ctx, '共鸣箱', -110, 165, '#C9B18A', 10)
    lbl(ctx, '音叉 512 Hz', -110, 181, '#C9D6DF', 10)
    lbl(ctx, '水槽', 220, 169, '#A9CEDF', 10)
    lbl(ctx, '铁架台', 44, 169, '#A9BAC6', 10)
    lbl(ctx, '橡皮锤 185 mm', -256, 178, '#C9B18A', 9.5)
    if (inst.ball) lbl(ctx, '乒乓球 Ø40 mm', -150, 24, '#FFC48A', 10, 'right')

    /* 顶部标签与读数 */
    tag(ctx, -282, -222, PHASE_TITLE1[e1.phase])
    topRightTag(ctx, `振幅 ${Math.round(e1.amp * 100)}% · 球 ${e1.ballA > 0.03 ? '被弹开' : '静止'}${e1.pressed ? ' · 按住中' : ''}`)

    /* 底部提示 chip */
    const cText = chipShort1(e1)
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(690, ctx.measureText(cText).width + 32)
    ctx.restore()
    chip(ctx, 0, 216, cw, 26, cText, {
      fill: 'rgba(12,18,23,0.88)',
      stroke: e1.phase === 'done' ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: e1.phase === 'done' ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })
  }

  function drawExp2(ctx, s) {
    const e2 = s.e2
    const clock = s.clock
    const inst = e2.installed
    const cnt = ['bell', 'jar', 'pump', 'source'].filter(k => inst[k]).length

    if (e2.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`
      ctx.fillStyle = '#D6E4EE'
      ctx.fillText('实验台上还没有器材', 0, -46)
      ctx.font = `600 11px ${FONT}`
      ctx.fillStyle = '#8EA8B8'
      ctx.fillText('点右侧「器材台」的卡片，把真空铃实验的器材装到左边', 0, -22)
      ctx.restore()
    }

    /* 声波圆弧（罩内有空气时才明显；画在器件后面） */
    if (e2.power && inst.jar) {
      const lv = bellLevel(e2.air)
      for (let k = 0; k < 4; k++) {
        const r = 44 + ((clock * 95 + k * 52) % 212)
        const a = 0.58 * lv * (1 - (r - 44) / 225)
        if (a <= 0.02) continue
        ctx.strokeStyle = `rgba(255,178,64,${a.toFixed(3)})`
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.arc(BELL.x, BELL.y, r, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    /* 抽气机 + 橡皮管 + 阀门 */
    if (inst.pump) drawPumpReal(ctx, e2, clock)
    /* 电池开关与导线 */
    if (inst.source) drawSwitchBoxReal(ctx, e2.power)
    /* 抽气盘 + 电铃 */
    if (inst.bell) {
      drawBellBaseReal(ctx)
      drawBellUnitReal(ctx, clock, e2.power)
    }
    /* 罩内空气分子（数量 ∝ 空气占比） */
    if (inst.jar) {
      const shown = Math.round(AIR2.length * e2.air)
      for (let i = 0; i < shown; i++) {
        const d = AIR2[i]
        const jx = 1.6 * Math.sin(clock * 5 + d.ph)
        const jy = 1.4 * Math.cos(clock * 4.2 + d.ph * 1.7)
        ctx.beginPath()
        ctx.arc(d.x + jx, d.y + jy, 2.1, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(79,195,247,0.85)'
        ctx.fill()
      }
      drawDomeReal(ctx)
    }

    /* 人耳 */
    drawEar(ctx, -298, 30, 0.95)
    lbl(ctx, '人耳', -298, 70, '#E0C9A6', 10)

    /* 装配阶段：下一件器材虚位 */
    if (e2.phase === 'build') {
      const next = ['bell', 'jar', 'pump', 'source'].find(k => !inst[k])
      if (next === 'bell') drawGhostBox(ctx, JAR_CX, 96, 110, 80, '电铃', clock)
      else if (next === 'jar') drawGhostBox(ctx, JAR_CX, 36, 170, 200, '玻璃钟罩', clock)
      else if (next === 'pump') drawGhostBox(ctx, 212, 108, 160, 88, '抽气机', clock)
      else if (next === 'source') drawGhostBox(ctx, -268, 134, 100, 44, '电池开关', clock)
    }

    /* 器部件标注 */
    if (inst.jar) lbl(ctx, '玻璃钟罩 Ø160 mm', 44, 44, '#BFE1F0', 10, 'left')
    if (inst.bell) lbl(ctx, '电铃', -96, 64, '#FFD98A', 10)
    if (inst.pump) lbl(ctx, '抽气机', 212, 62, '#BFD2DF', 10)
    if (inst.source) lbl(ctx, '电池开关', -268, 106, '#BFD2DF', 10)
    if (inst.pump) lbl(ctx, '阀门', 82, 110, '#FFB0A6', 9.5)

    /* 读数卡：罩内空气 / 铃声强弱 / 电铃状态 */
    const cx0 = 172
    const cy0 = -168
    const cw = 136
    const ch = 80
    ctx.beginPath()
    ctx.roundRect(cx0, cy0, cw, ch, 9)
    ctx.fillStyle = 'rgba(12,18,23,0.86)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(140,175,198,0.5)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const rows = [
      ['罩内空气', e2.air, '#64B5F6'],
      ['铃声强弱', bellLevel(e2.air), '#FFB74D'],
    ]
    ctx.textBaseline = 'middle'
    rows.forEach(([name, v, col], i) => {
      const yy = cy0 + 20 + i * 24
      ctx.font = `800 9.5px ${FONT}`
      ctx.textAlign = 'left'
      ctx.fillStyle = '#C6D6E1'
      ctx.fillText(name, cx0 + 9, yy)
      ctx.beginPath()
      ctx.roundRect(cx0 + 56, yy - 3.5, 38, 7, 3.5)
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(cx0 + 56, yy - 3.5, Math.max(2, 38 * v), 7, 3.5)
      ctx.fillStyle = col
      ctx.fill()
      ctx.font = `800 9.5px ${FONT}`
      ctx.textAlign = 'right'
      ctx.fillStyle = col
      ctx.fillText(`${Math.round(v * 100)}%`, cx0 + cw - 9, yy)
    })
    ctx.font = `800 9.5px ${FONT}`
    ctx.textAlign = 'left'
    ctx.fillStyle = e2.power ? '#8CE99A' : '#8EA8B8'
    ctx.fillText(`电铃：${e2.power ? '通电 · 小锤在振动' : '未通电'}`, cx0 + 9, cy0 + 66)

    /* 顶部标签 */
    tag(ctx, -282, -222, phaseTitle2(e2))
    topRightTag(ctx, `空气 ${bellLevelPct(e2.air)}% · 铃声 ${bellLevelPct(e2.air)}%${e2.pumping ? ' · 抽气中' : e2.valve ? ' · 放气中' : ''}`)

    /* 底部提示 chip */
    const cText = chipShort2(e2)
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const cw2 = Math.min(690, ctx.measureText(cText).width + 32)
    ctx.restore()
    chip(ctx, 0, 216, cw2, 26, cText, {
      fill: 'rgba(12,18,23,0.88)',
      stroke: e2.rows.includes('inflate') ? 'rgba(120,224,150,0.75)' : 'rgba(140,175,198,0.5)',
      color: e2.rows.includes('inflate') ? '#9BEFB4' : '#E9F2F7',
      fs: 10.5,
    })
  }

  function draw(ctx, R) {
    const s = S_.current
    const W = R.W
    const H = R.H
    drawNbBackdrop(ctx, W, H, { spotY: H * 0.44, floorY: H * 0.79 })
    ctx.save()
    ctx.translate(W / 2, H / 2)
    drawBackdrop(ctx, W, H)
    if (s.exp === 'produce') drawExp1(ctx, s)
    else drawExp2(ctx, s)
    ctx.restore()
  }

  /* ================= 右侧器材台 ================= */

  const s = S_.current
  const compactSide = compact && !portrait
  const primarySmall = compact ? { fontSize: 10.5, padding: '6px 4px' } : null

  function switchExp(next) {
    if (S_.current.exp === next) return
    S_.current.exp = next
    S_.current.e1.pressed = false
    S_.current.e1.drag = null
    const fx = fxRef.current
    if (fx) {
      fx.setFork(0)
      fx.setBell(0)
      fx.setPump(false)
    }
    lastKey.current = ''
    bump()
  }

  return (
    <div className="nbsl" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="nbsl-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => {
              if (!S_.current.e1.drag && !S_.current.e1.pressed) {
                const c = canvasRef.current
                if (c) c.style.cursor = 'default'
              }
            }}
          />
        </div>
      </div>

      <aside
        className="nbsl-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        {/* 子实验切换 */}
        <div style={{ ...styles.modeTabs, ...(compact ? { gap: 4 } : null) }}>
          <button
            type="button"
            className="nbsl-mode"
            data-mode="produce"
            style={{ ...styles.modeBtn, ...(s.exp === 'produce' ? styles.modeOn : null), ...(compact ? { fontSize: 10, padding: '5px 2px' } : null) }}
            onClick={() => switchExp('produce')}
          >
            🔔 振动发声
          </button>
          <button
            type="button"
            className="nbsl-mode"
            data-mode="vacuum"
            style={{ ...styles.modeBtn, ...(s.exp === 'vacuum' ? styles.modeOn : null), ...(compact ? { fontSize: 10, padding: '5px 2px' } : null) }}
            onClick={() => switchExp('vacuum')}
          >
            🫙 真空铃
          </button>
        </div>

        {s.exp === 'produce' ? renderProduceBench() : renderVacuumBench()}
      </aside>
    </div>
  )

  function renderProduceBench() {
    const e1 = s.e1
    const inst = e1.installed
    const nextPart = ['fork', 'ball', 'hammer', 'tank'].find(k => !inst[k])
    const rows = e1.rows
    const done = e1.phase === 'done'
    return (
      <>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS1.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && e1.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`nbsl-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => install1(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            ...styles.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: e1.phase === 'build' ? '#EF6C00' : done ? '#2E7D32' : '#1565C0', fontSize: compact ? 10.5 : 11 }}>
            {statusHead1(e1)}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{e1.msg}</span>
        </div>

        {/* 主操作按钮 */}
        {e1.phase === 'strike' && (
          <button
            type="button"
            className="nbsl-primary"
            style={{ ...styles.primary, ...primarySmall }}
            onClick={strikeFork}
          >
            🔨 用橡皮锤敲一下音叉
          </button>
        )}
        {e1.phase === 'press' && (
          <button
            type="button"
            className="nbsl-primary nbsl-hold"
            style={{
              ...styles.primary,
              ...(e1.pressed ? styles.primaryActive : null),
              ...primarySmall,
              touchAction: 'none',
              userSelect: 'none',
            }}
            onPointerDown={(ev) => {
              ev.preventDefault()
              try { ev.currentTarget.setPointerCapture(ev.pointerId) } catch (_e) { /* 忽略 */ }
              setPress(true)
            }}
            onPointerUp={() => setPress(false)}
            onPointerCancel={() => setPress(false)}
            onPointerLeave={() => { if (e1.pressed) setPress(false) }}
          >
            {e1.pressed ? '✋ 按住中…（松开就放手）' : '✋ 按住音叉叉股（按住不放）'}
          </button>
        )}
        {e1.phase === 'water' && (
          <button
            type="button"
            className="nbsl-primary"
            style={{ ...styles.primary, ...primarySmall }}
            onClick={strikeFork}
          >
            {e1.amp > 0.15 ? '🔨 音叉正在发声：拖它进水槽' : '🔨 再敲一下音叉（然后拖进水槽）'}
          </button>
        )}

        {!done && e1.phase !== 'build' && !compact && (
          <div style={styles.tipBox}>
            💡 敲的是<b>音叉</b>（左叉股），不是乒乓球；按住叉股会停振 → 再敲才响；入水时只把<b>叉股</b>浸进水里。
          </div>
        )}

        {e1.phase !== 'build' && (
          <div style={styles.readRow}>
            {[
              { label: '振幅', value: `${Math.round(e1.amp * 100)}%`, color: e1.amp > 0.05 ? '#EF6C00' : '#78909C' },
              { label: '乒乓球', value: e1.ballA > 0.03 ? '被弹开' : '静止', color: e1.ballA > 0.03 ? '#E65100' : '#78909C' },
              { label: compact ? '音叉' : '音叉状态', value: e1.pressed ? '被按住' : e1.amp > 0.05 ? '振动中' : '静止', color: e1.amp > 0.05 ? '#1565C0' : '#78909C' },
            ].map(c => (
              <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 13 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {e1.phase !== 'build' && (
          <div style={styles.tableBox}>
            <div style={styles.tableTitle}>📒 观察记录</div>
            <table style={{ ...styles.table, ...(compact ? { fontSize: 9 } : null) }}>
              <thead>
                <tr>
                  <th style={styles.th}>操作</th>
                  <th style={styles.th}>现象</th>
                  {!compact && <th style={styles.th}>说明</th>}
                </tr>
              </thead>
              <tbody>
                {e1.phase === 'strike' && rows.length === 0 && (
                  <tr>
                    <td colSpan={compact ? 2 : 3} style={styles.tdEmpty}>
                      点橡皮锤敲一下音叉 → 观察乒乓球
                    </td>
                  </tr>
                )}
                {rows.map(k => {
                  const r = ROW1[k]
                  return (
                    <tr key={k}>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.op}</td>
                      <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.seen}</td>
                      {!compact && <td style={{ ...styles.td, color: '#2E7D32' }}>{r.note}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {done && (
          <div style={styles.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>声音是由物体的振动产生的，振动停止，发声也停止。乒乓球把音叉微小的振动放大显示出来（转换法）。
          </div>
        )}

        <button type="button" className="nbsl-reset" style={styles.resetBtn} onClick={resetExp1Ui}>↺ 重新开始</button>
      </>
    )
  }

  function renderVacuumBench() {
    const e2 = s.e2
    const inst = e2.installed
    const nextPart = ['bell', 'jar', 'pump', 'source'].find(k => !inst[k])
    const rows = e2.rows
    const done = rows.includes('inflate')
    const airPct = bellLevelPct(e2.air)
    return (
      <>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS2.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && e2.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`nbsl-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => install2(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            ...styles.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: e2.phase === 'build' ? '#EF6C00' : done ? '#2E7D32' : '#1565C0', fontSize: compact ? 10.5 : 11 }}>
            {statusHead2(e2)}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{e2.msg}</span>
        </div>

        {e2.phase !== 'build' && (
          <>
            <button
              type="button"
              className="nbsl-primary"
              style={{ ...styles.primary, ...(e2.power ? styles.primaryOff : null), ...primarySmall }}
              onClick={togglePower}
            >
              {e2.power ? '⏹ 断开电铃' : '🔔 接通电铃'}
            </button>
            {!e2.reasoned && (
              <button
                type="button"
                className="nbsl-primary"
                style={{ ...styles.primary, ...primarySmall, ...(e2.vacuumDone ? null : styles.primaryBusy) }}
                onClick={togglePump}
              >
                {e2.pumping ? '⏸ 暂停抽气' : '🔄 开始抽气'}
              </button>
            )}
            {e2.vacuumDone && !e2.reasoned && (
              <button
                type="button"
                className="nbsl-primary"
                style={{ ...styles.primary, ...styles.primaryGo, ...primarySmall }}
                onClick={doReason}
              >
                🧠 推理：如果抽成真空？
              </button>
            )}
            {e2.reasoned && !done && (
              <button
                type="button"
                className="nbsl-primary"
                style={{ ...styles.primary, ...styles.primaryGo, ...primarySmall, ...(e2.valve ? styles.primaryBusy : null) }}
                onClick={toggleValve}
              >
                {e2.valve ? '💨 阀门已打开（放气中…）' : '💨 打开阀门放气'}
              </button>
            )}
          </>
        )}

        {!done && e2.phase !== 'build' && !compact && (
          <div style={styles.tipBox}>
            💡 先通电听铃声 → <b>抽气</b>看空气小点变少、铃声变弱（小锤仍在振动）→ 抽到约 2% 不能再抽 →
            <b>推理</b>真空不能传声 → 打开<b>阀门放气</b>铃声恢复。也可直接点左边<b>电池开关</b>。
          </div>
        )}

        {e2.phase !== 'build' && (
          <>
            <div style={styles.readRow}>
              {[
                { label: compact ? '空气' : '罩内空气', value: `${airPct}%`, color: '#1565C0' },
                { label: compact ? '铃声' : '铃声强弱', value: `${airPct}%`, color: airPct < 25 ? '#C62828' : '#E65100' },
                { label: '电铃', value: e2.power ? '振动中' : '未通电', color: e2.power ? '#2E7D32' : '#78909C' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10.5 : 13 }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 9 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>操作</th>
                    <th style={styles.th}>现象</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={2} style={styles.tdEmpty}>
                        接通电铃听铃声 → 开抽气机抽气 → 推理 → 放气
                      </td>
                    </tr>
                  )}
                  {rows.map(k => {
                    const r = ROW2[k]
                    return (
                      <tr key={k}>
                        <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.op}</td>
                        <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.seen}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {done && (
          <div style={styles.conclusion} data-role="conclusion">
            <b style={{ color: '#2E7D32' }}>结论：</b>声音的传播需要介质：固体、液体、气体都能传声；真空不能传声。真空铃实验是“实验 + 推理”（理想实验法）得出的结论。
          </div>
        )}

        <button type="button" className="nbsl-reset" style={styles.resetBtn} onClick={resetExp2Ui}>↺ 重新开始</button>
      </>
    )
  }
}

/* ================= 器材卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (kind === 'fork') {
    const g = ctx.createLinearGradient(0, 30, 0, 42)
    g.addColorStop(0, '#E2BE84')
    g.addColorStop(1, '#A8783C')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(14, 29, 46, 12, 3)
    ctx.fill()
    ctx.strokeStyle = '#6D4E23'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(29, 4)
    ctx.lineTo(29, 18)
    ctx.arc(37, 18, 8, Math.PI, 0, true)
    ctx.lineTo(45, 4)
    ctx.moveTo(37, 26)
    ctx.lineTo(37, 30)
    ctx.stroke()
    ctx.strokeStyle = '#DCE7EE'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(29, 4)
    ctx.lineTo(29, 18)
    ctx.arc(37, 18, 8, Math.PI, 0, true)
    ctx.lineTo(45, 4)
    ctx.moveTo(37, 26)
    ctx.lineTo(37, 30)
    ctx.stroke()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(74, 40)
    ctx.lineTo(74, 14)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(74, 14)
    ctx.lineTo(58, 14)
    ctx.stroke()
  } else if (kind === 'ball') {
    ctx.strokeStyle = '#B0A48C'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(48, 2)
    ctx.lineTo(48, 17)
    ctx.stroke()
    const g = ctx.createRadialGradient(44, 23, 2, 48, 29, 13)
    g.addColorStop(0, '#FFE0B2')
    g.addColorStop(0.5, '#FFA94D')
    g.addColorStop(1, '#E8590C')
    ctx.beginPath()
    ctx.arc(48, 29, 12, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#A8480A'
    ctx.lineWidth = 1.3
    ctx.stroke()
  } else if (kind === 'hammer') {
    ctx.strokeStyle = '#5D4037'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(14, 38)
    ctx.lineTo(70, 15)
    ctx.stroke()
    ctx.strokeStyle = '#C8A26A'
    ctx.lineWidth = 4.4
    ctx.beginPath()
    ctx.moveTo(14, 38)
    ctx.lineTo(70, 15)
    ctx.stroke()
    const g = ctx.createRadialGradient(73, 9, 1, 77, 13, 10)
    g.addColorStop(0, '#8D6E63')
    g.addColorStop(1, '#2A1A16')
    ctx.beginPath()
    ctx.arc(77, 13, 9.5, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
  } else if (kind === 'tank') {
    ctx.fillStyle = 'rgba(120,190,230,0.2)'
    ctx.beginPath()
    ctx.roundRect(12, 12, 72, 28, 4)
    ctx.fill()
    const g = ctx.createLinearGradient(0, 22, 0, 40)
    g.addColorStop(0, 'rgba(79,172,224,0.7)')
    g.addColorStop(1, 'rgba(21,101,170,0.85)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(15, 22, 66, 16, 3)
    ctx.fill()
    ctx.strokeStyle = '#A9CEDF'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.roundRect(12, 12, 72, 28, 4)
    ctx.stroke()
  } else if (kind === 'bell') {
    const g = ctx.createLinearGradient(0, 14, 0, 44)
    g.addColorStop(0, '#55677A')
    g.addColorStop(1, '#1B252E')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(28, 34, 40, 8, 2)
    ctx.fill()
    const bg = ctx.createRadialGradient(44, 17, 2, 48, 23, 15)
    bg.addColorStop(0, '#FFF3C4')
    bg.addColorStop(0.5, '#FBC02D')
    bg.addColorStop(1, '#8D6E00')
    ctx.beginPath()
    ctx.arc(50, 23, 13, 0, Math.PI * 2)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = '#6D4C00'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(32, 34)
    ctx.lineTo(26, 24)
    ctx.stroke()
  } else if (kind === 'jar') {
    ctx.fillStyle = 'rgba(170,220,245,0.18)'
    ctx.strokeStyle = '#9DC2D6'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(22, 42)
    ctx.lineTo(22, 22)
    ctx.arc(48, 22, 26, Math.PI, 0, false)
    ctx.lineTo(74, 42)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath()
    ctx.roundRect(43, 0, 10, 7, 2)
    ctx.fill()
  } else if (kind === 'pump') {
    const g = ctx.createLinearGradient(0, 14, 0, 42)
    g.addColorStop(0, '#5B6E7C')
    g.addColorStop(1, '#1B262E')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(16, 14, 58, 28, 5)
    ctx.fill()
    ctx.strokeStyle = '#0C1216'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(30, 28, 8, 0, Math.PI * 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(30, 28)
    ctx.lineTo(35, 23)
    ctx.stroke()
    ctx.strokeStyle = '#263238'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(74, 20)
    ctx.quadraticCurveTo(88, 24, 82, 40)
    ctx.stroke()
  } else if (kind === 'source') {
    const g = ctx.createLinearGradient(0, 14, 0, 38)
    g.addColorStop(0, '#3E5366')
    g.addColorStop(1, '#15202A')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(14, 14, 68, 24, 4)
    ctx.fill()
    ctx.strokeStyle = '#0A1014'
    ctx.lineWidth = 1.3
    ctx.stroke()
    for (const bx of [22, 40]) {
      const bg = ctx.createLinearGradient(bx, 0, bx + 13, 0)
      bg.addColorStop(0, '#B8860B')
      bg.addColorStop(0.4, '#FFE082')
      bg.addColorStop(1, '#8A6600')
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.roundRect(bx, 18, 13, 16, 2)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(68, 26, 7.5, 0, Math.PI * 2)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.strokeStyle = '#081014'
    ctx.lineWidth = 1.3
    ctx.stroke()
  }
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'none' },
  bench: {
    width: 244,
    flex: '0 0 244px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 10px 8px',
    boxSizing: 'border-box',
    gap: 7,
    overflowY: 'auto',
  },
  benchCompact: {
    width: 196,
    flex: '0 0 196px',
    padding: '6px 7px 40px',
    gap: 5,
  },
  benchStack: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.06)',
  },
  modeTabs: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  modeBtn: {
    border: '1px solid #CFD8DC',
    background: '#F7FAFC',
    color: '#546E7A',
    borderRadius: 8,
    padding: '7px 4px',
    fontSize: 11.5,
    fontWeight: 800,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
  },
  modeOn: {
    border: '1px solid #1E88E5',
    background: '#E3F2FD',
    color: '#1565C0',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 1,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 8,
    padding: '4px 5px 4px',
    fontSize: 10.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
    lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 1,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 8,
    padding: '4px 5px 4px',
    fontSize: 10.5,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
    lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
    border: '1px solid #DDE5ED',
    background: '#FAFCFE',
    color: '#37474F',
    borderRadius: 7,
    padding: '2px 3px 1px',
    fontSize: 9,
    lineHeight: 1.12,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
    border: '1px solid #A5D6A7',
    background: '#F1F8E9',
    color: '#2E7D32',
    borderRadius: 7,
    padding: '2px 3px 1px',
    fontSize: 9,
    lineHeight: 1.12,
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative',
    fontFamily: 'inherit',
  },
  palCardNext: {
    border: '1px solid #FFB74D',
    background: '#FFF8EF',
    boxShadow: '0 0 0 2px rgba(255,152,0,0.16)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 8,
    padding: '6px 8px',
    fontSize: 10.2,
    lineHeight: 1.55,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  primary: {
    width: '100%',
    border: '1px solid #FB8C00',
    background: '#FFF3E0',
    color: '#E65100',
    borderRadius: 8,
    padding: '8px 6px',
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
    fontFamily: 'inherit',
    flexShrink: 0,
  },
  primaryActive: { background: '#FFE0B2', borderColor: '#E65100' },
  primaryOff: { border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#455A64' },
  primaryGo: { border: '1px solid #66BB6A', background: '#F1F8E9', color: '#2E7D32' },
  primaryBusy: { opacity: 0.55, cursor: 'not-allowed' },
  tipBox: {
    fontSize: 10,
    color: '#6A4A12',
    background: '#FFF8E1',
    border: '1px solid #FFE082',
    borderRadius: 8,
    padding: '5px 8px',
    lineHeight: 1.55,
  },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC',
    color: '#1565C0',
    fontWeight: 800,
    padding: '4px 2px',
    border: '1px solid #C9DAF0',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  td: { padding: '3px 2px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'normal', wordBreak: 'break-all', lineHeight: 1.35 },
  tdEmpty: { padding: '7px 6px', border: '1px solid #DDE6F0', textAlign: 'center', color: '#90A4AE', fontSize: 9.8, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9',
    border: '1px solid #C5E1A5',
    borderRadius: 8,
    padding: '7px 9px',
    fontSize: 10.2,
    lineHeight: 1.6,
    color: '#2E4A1A',
  },
  resetBtn: {
    width: '100%',
    marginTop: 'auto',
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#455A64',
    borderRadius: 8,
    padding: '7px 6px',
    fontSize: 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    flexShrink: 0,
  },
}