import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundPropagationLab from './NbSoundPropagationLab'
import { chip } from './brownianRig'
import {
  AIR_MIN, SPEEDS, MEDIA, forkAmpFree, forkAmpPressed, bellLevel,
} from './soundPropagationModel'
import { createSoundFx } from './soundFx'

/**
 * SoundPropagationScene — 声音的产生与传播（人教版八年级上册 第二章第 1 节）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步）：
 *   ① 振动发声：橡皮锤敲音叉（敲的是音叉不是乒乓球）→ 音叉振动 → 乒乓球被弹开；
 *      用手按住叉股 → 振动停止、球落下、发声停止 → 声音由物体振动产生（转换法）
 *   ② 空气声波：扬声器纸盆振动推动空气，分子疏密相间、密部疏部向右传播（纵波）；
 *      分子只在平衡位置附近左右振动，不随波迁移
 *   ③ 真空铃：电铃在玻璃钟罩内通电发声 → 开抽气机空气减少、铃声减弱（电铃仍在振动）→
 *      空气几乎抽尽（约 2%）铃声几乎听不到 → 推理：真空不能传声（实验 + 推理）
 *   ④ 声速对比：t = 0.10 s 内 铁 520 m、水 150 m、空气 34 m → 一般 v固 > v液 > v气；
 *      15℃ 空气中 340 m/s，同种介质温度越高声速越大
 *
 * Tab2 自己动手：NbSoundPropagationLab（两个子实验：振动发声 / 真空铃，1:1 写实器材实验台）。
 * 物理口径统一在 soundPropagationModel.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'

const DUR = [4.3, 3.8, 5.2, 4.0]

const STEPS = [
  { short: '① 振动发声', name: '① 音叉发声：乒乓球被弹开' },
  { short: '② 空气声波', name: '② 声波：空气疏密相间向右传播' },
  { short: '③ 真空铃', name: '③ 真空铃：抽气 → 铃声减弱' },
  { short: '④ 声速对比', name: '④ 声速：一般 固体 > 液体 > 气体' },
]

const STEP_GUIDE = {
  0: [
    '铁架台上用细线吊着一个乒乓球，轻轻贴住音叉的右叉股；音叉插在木制共鸣箱上。',
    '用橡皮锤敲击音叉（注意：敲的是音叉，不是乒乓球），能听到音叉发出的声音。',
    '音叉的振动很小，肉眼几乎看不清；乒乓球被音叉反复弹开，把微小的振动放大显示出来——这就是“转换法”。',
    '用手按住音叉的叉股：振动很快停止，乒乓球落下，声音也随即消失。',
  ],
  1: [
    '扬声器（声源）的纸盆来回振动，推动紧挨着它的空气分子一起振动。',
    '空气分子被挤压的地方变密（密部），被拉开的地方变疏（疏部）。',
    '密部和疏部交替出现、向右传播出去，就形成了声波——声音在空气中以声波的形式传播。',
    '注意：空气分子只在原来的位置附近左右振动，并不随声波一起迁移；传播的是振动形式和能量。',
  ],
  2: [
    '把正在响的电铃放进玻璃钟罩里，罩内充满空气，能听到清晰的铃声。',
    '接通抽气机，把罩内的空气慢慢抽出来：空气越来越少，铃声逐渐减弱。',
    '空气几乎抽尽时，还能看到电铃的小锤在不停地敲击铃碗（电铃仍在振动），但铃声几乎听不到了。',
    '推理：如果罩内空气被完全抽尽成为真空，就没有传声的物质，电铃再响也听不到 → 真空不能传声。',
  ],
  3: [
    '让同一声源发出的声音分别进入铁（棒）、水、空气三种介质，使三种介质中都传播 t = 0.10 s。',
    '铁中传播 s = v t = 5200 m/s × 0.1 s = 520 m；水中约 150 m；空气中约 34 m。',
    '相同时间内传播的距离：铁 > 水 > 空气，说明一般情况下固体中声速最大，液体次之，气体最小。',
    '声速由介质种类决定，还与温度有关：同种介质温度越高，声速越大（15℃ 空气中 340 m/s，0℃ 时 331 m/s）。',
  ],
}

const STEP_NOTES = {
  0: [
    '结论：声音是由物体的振动产生的；振动停止，发声也停止。',
    '乒乓球的作用是放大音叉的微小振动，不是声源本身；真正发声的是音叉。',
    '敲击时橡皮锤只接触音叉，不要碰乒乓球，避免“球被锤直接打飞”的干扰。',
    '振动停止，发声立即停止；但已经发出的声音还会在介质中继续传播一小段。',
  ],
  1: [
    '声波是纵波：空气分子的振动方向与传播方向在同一直线上（疏密相间）。',
    '声波传播需要时间：15℃ 空气中声速 v = 340 m/s，波长 λ = v / f。',
    '不要把水波、绳波“上下振动、向前传播”的画法直接当成空气声波——空气声波是疏密相间的纵波。',
    '人耳听到声音：声波 → 鼓膜振动 → 听小骨 → 听觉神经 → 大脑。',
  ],
  2: [
    '这是“实验 + 推理”（理想实验法）：真实抽气机抽不成绝对真空，结论由“空气越少声音越弱”的趋势推出来。',
    '要区分“发声”和“传声”：电铃一直在振动发声，听不到是因为缺少传声的介质。',
    '玻璃钟罩要密封，抽气时不能漏气；空气不能完全抽尽，所以只能说“几乎听不到”。',
    '大量实验表明：固体、液体、气体都能传声，它们都是传声的介质；真空不能传声。',
  ],
  3: [
    '“v固 > v液 > v气”是一般规律，不是绝对规律（如软木中声速约 500 m/s，比水小）。',
    '记住 15℃ 空气中的声速 340 m/s，常用于回声测距、声速计算题。',
    '声速不是物体运动的速度：声音在介质中传播，介质本身并不随声音一起迁移。',
    '频率、响度不影响声速：同一种介质、同一温度下，不同频率的声音声速相同。',
  ],
}

const CONCLUSION = {
  0: '声音是由物体的振动产生的；振动停止，发声也停止。乒乓球（转换法）把音叉微小的振动放大显示出来。',
  1: '声源的振动使空气疏密相间，形成声波向右传播（纵波）；空气分子只在原位附近振动，不随波迁移。',
  2: '抽气 → 空气减少 → 铃声减弱（电铃仍在振动）→ 推理：真空不能传声。声音的传播需要介质：固体、液体、气体都能传声。',
  3: '15℃ 空气中 v = 340 m/s，水（常温）1500 m/s，铁（棒）5200 m/s。一般规律：v固 > v液 > v气；同种介质温度越高，声速越大。',
}

const LESSON = {
  purpose: '声音是怎样产生的？它靠什么传到我们耳朵里？不同介质中声音传播的快慢一样吗？',
  principle: '一切发声的物体都在振动。音叉的振动很微小，用悬挂的乒乓球接触它，把微小振动放大（转换法）；用手按住音叉，振动与发声同时停止。把电铃放进玻璃钟罩，用抽气机抽出空气，铃声随空气减少而减弱——由此推理真空不能传声（实验 + 推理）。声源的振动使空气疏密相间地向外传播，形成声波（纵波）。声速与介质种类和温度有关，15℃ 空气中约 340 m/s。',
  apparatus: '音叉（512 Hz，带共鸣箱）、橡皮锤、乒乓球与细线、铁架台、扬声器、真空罩实验器（玻璃钟罩、电铃、抽气机）、水槽。',
}

const HANDS_ON = {
  task: '两个子实验任选：①「振动发声」——在器材台点卡片装好音叉、乒乓球、橡皮锤、水槽 → 点橡皮锤敲音叉，看乒乓球被弹开 → 按住音叉叉股，看振动停止、发声停止 → 再敲响音叉，握住音叉的柄把它拖进水槽，看水花四溅；②「真空铃」——装好电铃、玻璃钟罩、抽气机、电池开关 → 接通电铃听铃声 → 开抽气机抽气，看空气减少、铃声减弱而电铃仍在振动 → 推理真空能不能传声 → 打开阀门放气，听铃声恢复。',
  apparatus: '音叉（总长 160 mm，带共鸣箱 150×90×53 mm）、橡皮锤（185 mm）、乒乓球（直径 40 mm）+ 细线 + 铁架台、塑料水槽（270×180×100 mm，水深约 65 mm）；真空罩实验器：玻璃钟罩（外径约 160 mm、高约 200 mm）、电铃（铃碗直径约 50 mm）、抽气机（机身约 155×76 mm）、电池开关。',
  tips: '敲的是音叉（左叉股），不是乒乓球，也不是铁架台；按住音叉要按住「叉股」不让它振动；音叉入水时握住「柄」（振动很弱的地方）拖过去，只把叉股浸入水中——按住叉股或让音叉停振就溅不出水花；真空铃要先把电铃通电再抽气，抽到约 2% 就抽不动了（不是绝对真空）——结论由实验现象推理得出。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = u => {
  const x = clamp01(u)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}
const lerp = (a, b, t) => a + (b - a) * t

/** 时间 t → 当前步骤状态（画布与侧栏共用同一份） */
function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? t : 0
  const base = { step, time: tt, done, running, u: clamp01(t / dur) }

  if (step === 0) {
    const T_HIT = 0.55
    const T_PRESS = 2.6
    let hammerP
    if (tt < T_HIT) hammerP = ease(tt / T_HIT)
    else hammerP = 1 - ease(clamp01((tt - T_HIT) / 0.5))
    let amp = 0
    if (tt >= T_HIT) {
      if (tt < T_PRESS) amp = forkAmpFree(tt - T_HIT, 2.6)
      else amp = forkAmpFree(T_PRESS - T_HIT, 2.6) * forkAmpPressed(1, tt - T_PRESS, 0.12)
    }
    let ballOff = 0
    if (tt >= T_HIT) {
      const dt = tt - T_HIT
      if (tt < T_PRESS) {
        ballOff = 34 * Math.exp(-dt / 1.1) * Math.abs(Math.sin(Math.PI * dt / 0.52))
      } else {
        const dtp = tt - T_PRESS
        const a0 = 34 * Math.exp(-(T_PRESS - T_HIT) / 1.1) * Math.abs(Math.sin(Math.PI * (T_PRESS - T_HIT) / 0.52))
        ballOff = a0 * Math.exp(-dtp / 0.12)
      }
    }
    const pressed = tt >= T_PRESS
    const handAlpha = ease(clamp01((tt - T_PRESS + 0.12) / 0.22))
    const vib = Math.sin(tt * Math.PI * 2 * 7)
    return { ...base, hammerP, amp, ballOff, pressed, handAlpha, vib, hit: tt >= T_HIT }
  }

  if (step === 1) {
    const phase = (Math.PI * 2 * tt) / 1.1
    return { ...base, phase }
  }

  if (step === 2) {
    const T_ON = 0.5
    const T_P0 = 0.95
    const T_P1 = 4.15
    const T_INFER = 4.5
    let air = 1
    if (tt > T_P0) air = lerp(1, AIR_MIN, clamp01((tt - T_P0) / (T_P1 - T_P0)))
    const powered = tt >= T_ON
    const pumping = tt >= T_P0 && tt < T_P1
    const hammer = Math.sin(tt * Math.PI * 2 * 9)
    return { ...base, powered, air, pumping, hammer, infer: tt >= T_INFER, weak: tt >= T_P1 - 0.05 }
  }

  const T0 = 0.6
  const T1 = 3.2
  const frac = clamp01((tt - T0) / (T1 - T0))
  const tNow = 0.1 * frac
  return { ...base, frac, tNow }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.hit) return '用橡皮锤敲击音叉（敲的是音叉，不是乒乓球），观察乒乓球…'
    if (st.pressed) {
      return st.amp > 0.08
        ? '用手按住音叉叉股 → 振动很快停止…'
        : '按住音叉 → 振动停止、乒乓球落下、声音消失 → 振动停止，发声停止'
    }
    return '敲击音叉 → 音叉振动 → 乒乓球被弹开（转换法：把微小的振动放大显示）'
  }
  if (step === 1) {
    return '声源振动 → 空气疏密相间 → 声波向右传播（纵波）；空气分子不随波迁移'
  }
  if (step === 2) {
    if (!st.powered) return '把电铃放进玻璃钟罩，接通电源：罩内有空气，能听到清晰的铃声'
    if (st.air > 0.6) return '接通抽气机：罩内空气减少，铃声逐渐减弱（电铃仍在振动）'
    if (st.air > 0.05) return '空气越来越少 → 铃声越来越弱…'
    return '空气几乎抽尽：电铃仍在振动，铃声几乎听不到 → 推理：真空不能传声'
  }
  if (st.frac >= 1) {
    return '相同时间 0.10 s 内：铁 520 m > 水 150 m > 空气 34 m → 一般 v固 > v液 > v气'
  }
  return `三种介质同时传声：t = ${st.tNow.toFixed(3)} s…`
}

/* ================= 通用绘制 ================= */

function tag(ctx, x, y, text, {
  bg = 'rgba(255,255,255,0.95)',
  stroke = 'rgba(120,144,156,0.5)',
  color = '#37474F',
  fs = 10,
  h = 22,
  padX = 9,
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
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.4)
  ctx.restore()
  return w
}

function label(ctx, text, x, y, { color = '#546E7A', fs = 10, weight = 700, align = 'center', stroke = null } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  if (stroke) {
    ctx.lineWidth = 3.2
    ctx.strokeStyle = stroke
    ctx.strokeText(text, x, y)
  }
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

function drawEar(ctx, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = '#FFE0B2'
  ctx.strokeStyle = '#A1887F'
  ctx.lineWidth = 2.2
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
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()
}

function mixHex(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)]
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)]
  const c = pa.map((v, i) => Math.round(lerp(v, pb[i], clamp01(t))))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

/* ================= 步骤 ①：音叉弹球 ================= */

const BOX_X0 = -100
const BOX_X1 = -1
const BOX_Y0 = 77
const BOX_Y1 = 112
const FCX = -50.5
const FORK_TOP = 13
const YOKE_Y = 50
const HANG = { x: -22.5, y: -118 }
const BALL_LEN = 160

function strokeForkPath(ctx, cx, topY, bottomY, off) {
  const r = 12 + off
  ctx.beginPath()
  ctx.moveTo(cx - r, topY)
  ctx.lineTo(cx - r, YOKE_Y)
  ctx.arc(cx, YOKE_Y, r, Math.PI, 0, true)
  ctx.lineTo(cx + r, topY)
  ctx.moveTo(cx, YOKE_Y + r)
  ctx.lineTo(cx, bottomY)
  ctx.stroke()
}

function drawFork(ctx, cx, topY, bottomY, off, amp) {
  ctx.save()
  ctx.lineCap = 'round'
  if (amp > 0.06) {
    ctx.save()
    ctx.globalAlpha *= 0.26 * Math.min(1, amp * 1.6)
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 4.2
    strokeForkPath(ctx, cx, topY, bottomY, off + 3.2)
    strokeForkPath(ctx, cx, topY, bottomY, off - 3.2)
    ctx.restore()
  }
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 8.6
  strokeForkPath(ctx, cx, topY, bottomY, off)
  const mg = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0)
  mg.addColorStop(0, '#8FA3B0')
  mg.addColorStop(0.35, '#F5F9FC')
  mg.addColorStop(0.62, '#B4C4D0')
  mg.addColorStop(1, '#DCE7EE')
  ctx.strokeStyle = mg
  ctx.lineWidth = 5.6
  strokeForkPath(ctx, cx, topY, bottomY, off)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(cx - 12 - off, topY + 4)
  ctx.lineTo(cx - 12 - off, YOKE_Y - 2)
  ctx.stroke()
  ctx.restore()
}

function drawStepProduce(ctx, st) {
  /* ---- 铁架台 ---- */
  const bg = ctx.createLinearGradient(0, 107, 0, 119)
  bg.addColorStop(0, '#607D8B')
  bg.addColorStop(1, '#37474F')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(-196, 107, 92, 12, 3)
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1.2
  ctx.stroke()

  const rg = ctx.createLinearGradient(-143, 0, -135, 0)
  rg.addColorStop(0, '#546E7A')
  rg.addColorStop(0.45, '#CFD8DC')
  rg.addColorStop(1, '#37474F')
  ctx.fillStyle = rg
  ctx.fillRect(-143, -128, 8, 235)
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1
  ctx.strokeRect(-143, -128, 8, 235)

  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-139, -118)
  ctx.lineTo(HANG.x, -118)
  ctx.stroke()
  ctx.fillStyle = '#455A64'
  ctx.beginPath()
  ctx.arc(-139, -118, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* ---- 共鸣箱 ---- */
  const wood = ctx.createLinearGradient(0, BOX_Y0, 0, BOX_Y1)
  wood.addColorStop(0, '#EBCB96')
  wood.addColorStop(0.5, '#D9AE6C')
  wood.addColorStop(1, '#B98848')
  ctx.beginPath()
  ctx.roundRect(BOX_X0, BOX_Y0, BOX_X1 - BOX_X0, BOX_Y1 - BOX_Y0, 4)
  ctx.fillStyle = wood
  ctx.fill()
  ctx.strokeStyle = '#8D6E63'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.strokeStyle = 'rgba(141,110,63,0.35)'
  ctx.lineWidth = 1
  for (const gy of [86, 94, 102, 108]) {
    ctx.beginPath()
    ctx.moveTo(BOX_X0 + 8, gy)
    ctx.bezierCurveTo(BOX_X0 + 34, gy - 2, BOX_X1 - 36, gy + 2, BOX_X1 - 8, gy)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(255,245,220,0.45)'
  ctx.beginPath()
  ctx.roundRect(BOX_X0 + 3, BOX_Y0 + 2, BOX_X1 - BOX_X0 - 6, 4, 2)
  ctx.fill()

  /* ---- 音叉振动声波弧 ---- */
  if (st.amp > 0.04) {
    for (let k = 0; k < 3; k++) {
      const r = 30 + ((st.time * 42 + k * 12) % 36)
      const a = st.amp * (1 - (r - 30) / 40) * 0.55
      if (a <= 0.02) continue
      ctx.strokeStyle = `rgba(255,152,0,${a.toFixed(3)})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(FCX, 30, r, -0.85, 0.85)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(FCX, 30, r, Math.PI - 0.85, Math.PI + 0.85)
      ctx.stroke()
    }
  }

  /* ---- 音叉 ---- */
  const off = 2.0 * st.amp * st.vib
  drawFork(ctx, FCX, FORK_TOP, BOX_Y0, off, st.amp)

  /* ---- 细线 + 乒乓球 ---- */
  const a = Math.asin(Math.min(1, st.ballOff / BALL_LEN))
  const bx = HANG.x + BALL_LEN * Math.sin(a)
  const by = HANG.y + BALL_LEN * Math.cos(a)
  ctx.strokeStyle = '#8D6E63'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(HANG.x, HANG.y)
  ctx.lineTo(bx, by)
  ctx.stroke()
  const bgl = ctx.createRadialGradient(bx - 4, by - 5, 2, bx, by, 13)
  bgl.addColorStop(0, '#FFE0B2')
  bgl.addColorStop(0.45, '#FFA94D')
  bgl.addColorStop(1, '#E8590C')
  ctx.beginPath()
  ctx.arc(bx, by, 13, 0, Math.PI * 2)
  ctx.fillStyle = bgl
  ctx.fill()
  ctx.strokeStyle = '#BF5600'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(bx - 2, by, 9, -0.7, 0.7)
  ctx.strokeStyle = 'rgba(191,86,0,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()

  /* ---- 橡皮锤 ---- */
  const H0 = { x: -177, y: 108 }
  const G0 = { x: -292, y: 104 }
  const H1 = { x: -75, y: 28 }
  const G1 = { x: -170.3, y: 92.3 }
  const H = { x: lerp(H0.x, H1.x, st.hammerP), y: lerp(H0.y, H1.y, st.hammerP) }
  const G = { x: lerp(G0.x, G1.x, st.hammerP), y: lerp(G0.y, G1.y, st.hammerP) }
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#7A5C3E'
  ctx.lineWidth = 6.6
  ctx.beginPath()
  ctx.moveTo(G.x, G.y)
  ctx.lineTo(H.x, H.y)
  ctx.stroke()
  ctx.strokeStyle = '#D7B98E'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(G.x, G.y)
  ctx.lineTo(H.x, H.y)
  ctx.stroke()
  const hg = ctx.createRadialGradient(H.x - 3, H.y - 4, 1.5, H.x, H.y, 10)
  hg.addColorStop(0, '#8D6E63')
  hg.addColorStop(0.6, '#4E342E')
  hg.addColorStop(1, '#271A16')
  ctx.beginPath()
  ctx.arc(H.x, H.y, 10, 0, Math.PI * 2)
  ctx.fillStyle = hg
  ctx.fill()
  ctx.strokeStyle = '#1B1210'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* ---- 按住音叉的手 ---- */
  if (st.handAlpha > 0.02) {
    ctx.save()
    ctx.globalAlpha *= st.handAlpha
    const skin = ctx.createLinearGradient(0, 2, 0, 30)
    skin.addColorStop(0, '#FFD8A8')
    skin.addColorStop(1, '#F2B077')
    ctx.fillStyle = skin
    ctx.strokeStyle = '#C68642'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.roundRect(-110, 2, 46, 26, 11)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(-36, 2, 46, 26, 11)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  /* ---- 标注 ---- */
  label(ctx, '铁架台', -162, 88, { fs: 9.5, color: '#78909C' })
  label(ctx, '音叉（512 Hz）', -50.5, 131, { fs: 10, color: '#37474F' })
  label(ctx, '共鸣箱', -50.5, 143, { fs: 9.5, color: '#78909C' })
  label(ctx, '橡皮锤', -242, 126, { fs: 9.5, color: '#78909C' })
  label(ctx, '乒乓球', bx + 28, by, { fs: 10, color: '#AD4E00', align: 'left' })
  if (st.pressed && st.handAlpha > 0.5) {
    label(ctx, '用手按住', -64, -8, { fs: 10, color: '#C62828' })
  }
  if (st.ballOff > 8 && !st.pressed) {
    label(ctx, '乒乓球被弹开', 14, 22, { fs: 10.5, color: '#E65100', align: 'left' })
  }
  if (st.amp > 0.08 && !st.pressed) {
    label(ctx, '音叉在振动', 14, 40, { fs: 10, color: '#EF6C00', align: 'left' })
  }
  if (st.pressed && st.amp <= 0.08) {
    label(ctx, '振动停止 → 发声停止', 14, 22, { fs: 10.5, color: '#C62828', align: 'left' })
  }
  if (st.hit && st.hammerP > 0.85 && st.time < 0.75) {
    label(ctx, '敲的是音叉', -96, 6, { fs: 9.5, color: '#6D4C41' })
  }
}

/* ================= 步骤 ②：空气声波（纵波） ================= */

const WX0 = -190
const WX1 = 200
const W_COLS = 25
const W_ROWS_Y = [-56, -28, 0, 28, 56]
const W_LAMBDA = 122

function drawStepWave(ctx, st) {
  const k = (Math.PI * 2) / W_LAMBDA
  const phase = st.phase
  const A = 5.2

  /* 疏密背景带（随相位向右移动） */
  for (let x = WX0; x < WX1; x += 4) {
    const dens = -Math.cos(k * (x - WX0) - phase)
    if (dens > 0.02) {
      ctx.fillStyle = `rgba(100,181,246,${(0.18 * dens).toFixed(3)})`
      ctx.fillRect(x, -70, 4.4, 140)
    }
  }
  ctx.strokeStyle = 'rgba(144,164,174,0.45)'
  ctx.lineWidth = 1
  ctx.strokeRect(WX0 - 2, -70, WX1 - WX0 + 4, 140)

  /* 扬声器（声源） */
  const spk = -A * Math.sin(phase)
  const cab = ctx.createLinearGradient(-298, -42, -236, 42)
  cab.addColorStop(0, '#455A64')
  cab.addColorStop(1, '#1C262B')
  ctx.beginPath()
  ctx.roundRect(-298, -42, 62, 84, 6)
  ctx.fillStyle = cab
  ctx.fill()
  ctx.strokeStyle = '#10171B'
  ctx.lineWidth = 1.4
  ctx.stroke()
  const cone = ctx.createLinearGradient(-244, 0, -214, 0)
  cone.addColorStop(0, '#263238')
  cone.addColorStop(0.5, '#607D8B')
  cone.addColorStop(1, '#90A4AE')
  ctx.beginPath()
  ctx.moveTo(-236, -28)
  ctx.lineTo(-212 + spk, -15)
  ctx.lineTo(-212 + spk, 15)
  ctx.lineTo(-236, 28)
  ctx.closePath()
  ctx.fillStyle = cone
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(-212 + spk, 0, 5.5, 15, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  label(ctx, '扬声器（声源）', -267, -56, { fs: 10, color: '#37474F' })
  label(ctx, '纸盆振动', -267, 58, { fs: 9.5, color: '#78909C' })

  /* 空气分子（纵波：只在 x 方向位移） */
  const dx = (WX1 - WX0) / (W_COLS - 1)
  for (let c = 0; c < W_COLS; c++) {
    const x0 = WX0 + c * dx
    const th = k * (x0 - WX0) - phase
    const u = A * Math.sin(th)
    const dens = -Math.cos(th)
    const alpha = 0.42 + 0.4 * clamp01((dens + 1) / 2)
    for (const ry of W_ROWS_Y) {
      ctx.beginPath()
      ctx.arc(x0 + u, ry, 2.5, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(21,101,192,${alpha.toFixed(3)})`
      ctx.fill()
    }
  }

  /* 密部 / 疏部标签（跟随波带移动） */
  const lam = W_LAMBDA
  let xc = WX0 + ((Math.PI + phase) / k) % lam
  for (let i = 0; i < 6 && xc < WX0 + 46; i++) xc += lam
  if (xc > WX1 - 30) xc -= lam
  let xs = WX0 + (phase / k) % lam
  for (let i = 0; i < 6 && xs < WX0 + 46; i++) xs += lam
  if (xs > WX1 - 30) xs -= lam
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(xc - 17, -82, 34, 17, 8.5)
  ctx.fillStyle = 'rgba(21,101,192,0.86)'
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('密部', xc, -73)
  ctx.beginPath()
  ctx.roundRect(xs - 17, 64, 34, 17, 8.5)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(21,101,192,0.6)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#1565C0'
  ctx.fillText('疏部', xs, 73)
  ctx.restore()

  /* 传播方向箭头 */
  ctx.save()
  ctx.strokeStyle = '#E65100'
  ctx.fillStyle = '#E65100'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-118, -104)
  ctx.lineTo(104, -104)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(116, -104)
  ctx.lineTo(100, -110)
  ctx.lineTo(100, -98)
  ctx.closePath()
  ctx.fill()
  ctx.font = `800 10.5px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('声波传播方向（向右）', -10, -118)
  ctx.restore()

  /* 人耳 */
  drawEar(ctx, 246, 0)
  label(ctx, '人耳', 246, 48, { fs: 10, color: '#6D4C41' })

  /* 说明 */
  label(ctx, '空气分子只在原位附近左右振动（纵波），不随声波迁移', 5, 88, { fs: 9.8, color: '#455A64' })
  label(ctx, '空气', -176, -60, { fs: 9.5, color: '#78909C', align: 'left' })
}

/* ================= 步骤 ③：真空铃 ================= */

const DOME_CX = -45
const DOME_R = 78
const BELL_C = { x: -45, y: 66 }

/* 钟罩内空气分子：固定伪随机位置（确定性，避免每帧重排） */
const AIR_DOTS = (() => {
  const out = []
  let seed = 20261218
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  let guard = 0
  while (out.length < 150 && guard < 6000) {
    guard++
    const x = DOME_CX - 72 + rnd() * 144
    const y = -36 + rnd() * 138
    const inDome = y >= 36 ? (y <= 100 && Math.abs(x - DOME_CX) <= 72) : ((x - DOME_CX) ** 2 + (y - 36) ** 2 <= 72 * 72)
    const nearBell = Math.hypot(x - BELL_C.x, y - BELL_C.y) < 26
    const inBase = y > 88 && Math.abs(x - DOME_CX) < 30
    if (inDome && !nearBell && !inBase) out.push({ x, y, ph: rnd() * 6.28 })
  }
  return out
})()

function drawStepBell(ctx, st) {
  const t = st.time
  const air = st.air

  /* 声波圆弧（在器件后面；强弱随空气占比） */
  if (st.powered) {
    for (let k = 0; k < 3; k++) {
      const r = 84 + ((t * 70 + k * 40) % 130)
      const a = 0.6 * air * (1 - (r - 84) / 145)
      if (a <= 0.02) continue
      ctx.strokeStyle = `rgba(255,167,38,${a.toFixed(3)})`
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(BELL_C.x, BELL_C.y - 4, r, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  /* 人耳（左侧） */
  drawEar(ctx, -252, 16)
  label(ctx, '人耳', -252, 58, { fs: 10, color: '#6D4C41' })

  /* 抽气盘（金属底座） */
  const pg = ctx.createLinearGradient(0, 102, 0, 120)
  pg.addColorStop(0, '#B0BEC5')
  pg.addColorStop(0.5, '#78909C')
  pg.addColorStop(1, '#455A64')
  ctx.beginPath()
  ctx.roundRect(-152, 102, 214, 16, 5)
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-160, 116, 230, 6, 3)
  ctx.fillStyle = '#37474F'
  ctx.fill()

  /* 玻璃钟罩（内底） */
  ctx.beginPath()
  ctx.moveTo(DOME_CX - DOME_R, 102)
  ctx.lineTo(DOME_CX - DOME_R, 36)
  ctx.arc(DOME_CX, 36, DOME_R, Math.PI, 0, false)
  ctx.lineTo(DOME_CX + DOME_R, 102)
  ctx.closePath()
  const glass = ctx.createLinearGradient(DOME_CX - DOME_R, 0, DOME_CX + DOME_R, 0)
  glass.addColorStop(0, 'rgba(200,235,250,0.30)')
  glass.addColorStop(0.45, 'rgba(225,245,255,0.12)')
  glass.addColorStop(1, 'rgba(190,225,245,0.28)')
  ctx.fillStyle = glass
  ctx.fill()

  /* 罩内空气分子（数量 ∝ 空气占比） */
  const shown = Math.round(AIR_DOTS.length * air)
  for (let i = 0; i < shown; i++) {
    const d = AIR_DOTS[i]
    const jx = 1.5 * Math.sin(t * 5 + d.ph)
    const jy = 1.3 * Math.cos(t * 4.2 + d.ph * 1.7)
    ctx.beginPath()
    ctx.arc(d.x + jx, d.y + jy, 1.9, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(41,182,246,0.78)'
    ctx.fill()
  }

  /* 电铃 */
  ctx.beginPath()
  ctx.roundRect(-76, 88, 62, 14, 3)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#1B262C'
  ctx.lineWidth = 1.2
  ctx.stroke()
  const bgr = ctx.createRadialGradient(BELL_C.x - 7, BELL_C.y - 8, 2, BELL_C.x, BELL_C.y, 21)
  bgr.addColorStop(0, '#FFF3C4')
  bgr.addColorStop(0.5, '#FBC02D')
  bgr.addColorStop(1, '#8D6E00')
  ctx.beginPath()
  ctx.arc(BELL_C.x, BELL_C.y, 21, 0, Math.PI * 2)
  ctx.fillStyle = bgr
  ctx.fill()
  ctx.strokeStyle = '#795548'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(BELL_C.x, BELL_C.y, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#5D4037'
  ctx.fill()
  /* 小锤：通电后不停敲击铃碗 */
  const sw = st.powered ? Math.sin(t * Math.PI * 2 * 9) : 0
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 3.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-72, 94)
  ctx.lineTo(-45 + 6 * sw, 70)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-45 + 6 * sw, 68.5, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-72, 94)
  ctx.lineTo(-72, 88)
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 4
  ctx.stroke()

  /* 玻璃罩描边 + 高光 + 顶钮 */
  ctx.beginPath()
  ctx.moveTo(DOME_CX - DOME_R, 102)
  ctx.lineTo(DOME_CX - DOME_R, 36)
  ctx.arc(DOME_CX, 36, DOME_R, Math.PI, 0, false)
  ctx.lineTo(DOME_CX + DOME_R, 102)
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(DOME_CX, 36, DOME_R - 9, Math.PI * 1.08, Math.PI * 1.36)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(DOME_CX - 8, -54, 16, 10, 3)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 抽气机 + 橡皮管 + 阀门 */
  const px = st.pumping ? 0.8 * Math.sin(t * 46) : 0
  ctx.save()
  ctx.translate(px, 0)
  ctx.beginPath()
  ctx.moveTo(152, 70)
  ctx.bezierCurveTo(130, 62, 102, 118, 62, 110)
  ctx.strokeStyle = '#212121'
  ctx.lineWidth = 7
  ctx.stroke()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 4.4
  ctx.stroke()
  const mg = ctx.createLinearGradient(0, 58, 0, 118)
  mg.addColorStop(0, '#607D8B')
  mg.addColorStop(1, '#263238')
  ctx.beginPath()
  ctx.roundRect(150, 58, 122, 60, 6)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#1B262C'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 4.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(186, 58)
  ctx.quadraticCurveTo(211, 38, 236, 58)
  ctx.stroke()
  /* 气压表：满空气指针偏右（高压），接近真空偏左 */
  ctx.beginPath()
  ctx.arc(188, 86, 16, 0, Math.PI * 2)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 2.2
  ctx.stroke()
  const nd = (lerp(-140, -40, air) * Math.PI) / 180
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(188, 86)
  ctx.lineTo(188 + 12 * Math.cos(nd), 86 + 12 * Math.sin(nd))
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(188, 86, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  /* 散热格栅与指示灯 */
  ctx.strokeStyle = 'rgba(0,0,0,0.38)'
  ctx.lineWidth = 2
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.moveTo(224, 72 + i * 8)
    ctx.lineTo(262, 72 + i * 8)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(262, 64, 3, 0, Math.PI * 2)
  ctx.fillStyle = st.pumping ? '#69F0AE' : st.powered ? '#FFD54F' : '#78909C'
  ctx.fill()
  ctx.restore()
  /* 阀门 */
  ctx.beginPath()
  ctx.arc(58, 108, 6, 0, Math.PI * 2)
  ctx.fillStyle = '#C62828'
  ctx.fill()
  ctx.strokeStyle = '#4E342E'
  ctx.lineWidth = 1.4
  ctx.stroke()

  /* 标注 */
  label(ctx, '玻璃钟罩', 40, 30, { fs: 10, color: '#455A64', align: 'left' })
  label(ctx, '电铃', -80, 66, { fs: 10, color: '#5D4037', align: 'right' })
  label(ctx, '抽气机', 211, 132, { fs: 10, color: '#37474F' })
  label(ctx, '阀门', 92, 124, { fs: 9.5, color: '#78909C', align: 'left' })

  /* 读数卡：罩内空气 / 铃声强弱 / 电铃状态 */
  const cx0 = 180
  const cy0 = -168
  const cw = 122
  const ch = 78
  ctx.beginPath()
  ctx.roundRect(cx0, cy0, cw, ch, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const rows = [
    ['罩内空气', air, '#1E88E5'],
    ['铃声强弱', air, '#FB8C00'],
  ]
  ctx.textBaseline = 'middle'
  rows.forEach(([name, v, col], i) => {
    const yy = cy0 + 20 + i * 24
    ctx.font = `700 9.5px ${FONT}`
    ctx.textAlign = 'left'
    ctx.fillStyle = '#546E7A'
    ctx.fillText(name, cx0 + 8, yy)
    ctx.beginPath()
    ctx.roundRect(cx0 + 52, yy - 3.5, 36, 7, 3.5)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(cx0 + 52, yy - 3.5, Math.max(2, 36 * v), 7, 3.5)
    ctx.fillStyle = col
    ctx.fill()
    ctx.font = `800 9.5px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillStyle = col
    ctx.fillText(`${Math.round(v * 100)}%`, cx0 + cw - 8, yy)
  })
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillStyle = st.powered ? '#2E7D32' : '#90A4AE'
  ctx.fillText(`电铃：${st.powered ? '通电 · 小锤不停振动' : '未通电'}`, cx0 + 8, cy0 + 65)

  /* 推理 chip */
  if (st.weak) {
    const text = st.infer
      ? '推理：若抽成真空 → 真空不能传声（理想实验法）'
      : '电铃仍在振动，铃声几乎听不到…'
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const tw = Math.min(580, ctx.measureText(text).width + 30)
    ctx.restore()
    chip(ctx, 0, 142, tw, 24, text, {
      fill: st.infer ? '#FFF3E0' : 'rgba(255,255,255,0.95)',
      stroke: st.infer ? '#F0A75A' : 'rgba(120,144,156,0.5)',
      color: st.infer ? '#AD4E00' : '#37474F',
      fs: 10.5,
    })
  }
}

/* ================= 步骤 ④：声速对比 ================= */

const LANE_X0 = -152
const LANE_SCALE = 440 / 520 /* 520 m → 440 px */
const LANE_Y = { iron: -66, water: -2, air: 62 }

function drawStepSpeed(ctx, st) {
  /* 声源参考线 */
  ctx.save()
  ctx.setLineDash([5, 4])
  ctx.strokeStyle = 'rgba(120,144,156,0.75)'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(LANE_X0, -102)
  ctx.lineTo(LANE_X0, 96)
  ctx.stroke()
  ctx.restore()
  label(ctx, '同一声源·同时发声', LANE_X0 + 6, -110, { fs: 9.8, color: '#546E7A', align: 'left' })

  /* 秒表读数卡 */
  ctx.beginPath()
  ctx.roundRect(172, -168, 130, 34, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  label(ctx, `秒表  t = ${st.tNow.toFixed(3)} s`, 237, -150.5, { fs: 11.5, color: '#1565C0', weight: 800 })

  for (const m of MEDIA) {
    const y = LANE_Y[m.key]
    const d = m.speed * st.tNow * LANE_SCALE
    const end = LANE_X0 + d

    /* 轨道 */
    ctx.beginPath()
    ctx.roundRect(LANE_X0, y - 11, 448, 22, 11)
    ctx.fillStyle = '#EEF3F8'
    ctx.fill()
    ctx.strokeStyle = '#D7E2EC'
    ctx.lineWidth = 1
    ctx.stroke()

    /* 已传播距离条 */
    if (d > 3) {
      const g = ctx.createLinearGradient(LANE_X0, 0, end, 0)
      g.addColorStop(0, mixHex(m.color, '#FFFFFF', 0.45))
      g.addColorStop(1, m.color)
      ctx.beginPath()
      ctx.roundRect(LANE_X0, y - 11, Math.max(11, d), 22, 11)
      ctx.fillStyle = g
      ctx.fill()
      /* 波前亮点 */
      const fg = ctx.createRadialGradient(end, y, 0, end, y, 13)
      fg.addColorStop(0, 'rgba(255,255,255,0.95)')
      fg.addColorStop(0.45, m.color)
      fg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.beginPath()
      ctx.arc(end, y, 13, 0, Math.PI * 2)
      ctx.fillStyle = fg
      ctx.fill()
      ctx.beginPath()
      ctx.arc(end, y, 4, 0, Math.PI * 2)
      ctx.fillStyle = '#fff'
      ctx.fill()
    }

    /* 左侧介质名牌 */
    label(ctx, m.name, -300, y - 8, { fs: 12, color: m.color, weight: 800, align: 'left' })
    label(ctx, `v = ${m.speed} m/s`, -300, y + 8, { fs: 9.8, color: '#607D8B', align: 'left' })

    /* 距离读数 */
    const dist = Math.round(m.speed * st.tNow)
    const txt = `s = ${dist} m`
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const tw = ctx.measureText(txt).width
    ctx.restore()
    if (end + 10 + tw <= 300) {
      label(ctx, txt, end + 10, y, { fs: 10.5, color: m.color, weight: 800, align: 'left' })
    } else {
      label(ctx, txt, 288, y, { fs: 10.5, color: '#fff', weight: 800, align: 'right' })
    }
  }

  label(ctx, '15℃ 空气中声速 340 m/s；同种介质温度越高，声速越大（0℃ 时 331 m/s）', -8, 104, { fs: 9.8, color: '#607D8B' })
  if (st.frac >= 1) {
    label(ctx, '到达先后：铁 → 水 → 空气', 237, -122, { fs: 10.5, color: '#E65100', weight: 800 })
  }
}

/* ================= 场景总绘制 ================= */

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
  const wall = ctx.createLinearGradient(0, top, 0, 118)
  wall.addColorStop(0, '#FAFCFE')
  wall.addColorStop(1, '#EDF4F8')
  ctx.fillStyle = wall
  ctx.fillRect(lx, top, rx - lx, 118 - top)
  const desk = ctx.createLinearGradient(0, 118, 0, bot)
  desk.addColorStop(0, '#DCEAF1')
  desk.addColorStop(1, '#C9DFEA')
  ctx.fillStyle = desk
  ctx.fillRect(lx, 118, rx - lx, bot - 118)
  ctx.beginPath()
  ctx.moveTo(lx, 118)
  ctx.lineTo(rx, 118)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = 2
  ctx.stroke()

  /* 标题与步骤标签 */
  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('声音的产生与传播 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStepProduce(ctx, st)
  else if (step === 1) drawStepWave(ctx, st)
  else if (step === 2) drawStepBell(ctx, st)
  else drawStepSpeed(ctx, st)

  /* 底部结论 chip */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(586, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: 10.5,
  })

  ctx.restore()
}

/* ================= React 组件 ================= */

export default function SoundPropagationScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const fxRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false })
  const getFx = () => {
    if (!fxRef.current) fxRef.current = createSoundFx()
    return fxRef.current
  }

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  /* 离开场景时关闭 AudioContext */
  useEffect(() => () => {
    if (fxRef.current) {
      fxRef.current.close()
      fxRef.current = null
    }
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 0, H: 0, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      drawScene(ctx, R, st, s.step)
      /*
       * 与画面同步的音效（仅在用户点过「演示」按钮创建过 AudioContext 后才生效）：
       *   ① 音叉 512 Hz：敲击后随振幅衰减，按住（st.amp 快速归零）→ 声音立刻消失
       *   ② 扬声器 440 Hz：演示运行中响，播完停
       *   ③ 电铃 + 抽气机：铃声大小 ∝ 罩内空气占比 bellLevel(air)，抽气机 hum 只在抽气段
       */
      const fx = fxRef.current
      if (fx) {
        if (s.step === 0) {
          fx.setFork(st.done ? 0 : st.amp * 0.9)
          fx.setBell(0)
          fx.setPump(false)
          fx.setSpeaker(0)
        } else if (s.step === 1) {
          fx.setFork(0)
          fx.setBell(0)
          fx.setPump(false)
          fx.setSpeaker(st.running ? 0.9 : 0)
        } else if (s.step === 2) {
          fx.setFork(0)
          fx.setSpeaker(0)
          fx.setBell(st.powered ? bellLevel(st.air) : 0)
          fx.setPump(st.pumping)
        } else {
          fx.stopAll()
        }
      }
      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${Math.round(st.amp * 20)}|${Math.round((st.air ?? 0) * 100)}|${Math.round((st.tNow ?? 0) * 1000)}|${st.pressed ? 1 : 0}`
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
      if (fxRef.current) fxRef.current.stopAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    if (fxRef.current) fxRef.current.stopAll()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
    }
    getFx().unlock()
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 敲击音叉，看乒乓球怎样',
    '▶ 让扬声器振动，看声波传播',
    '▶ 电铃通电并开始抽气',
    '▶ 让三种介质同时传声 0.10 s',
  ]
  const PRIMARY_RUN = [
    '敲击音叉中…',
    '声波传播中…',
    '抽气中：空气减少、铃声减弱…',
    '三种介质同时传声中…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['音叉', st.amp > 0.08 ? '振动中' : st.pressed ? '已按住·停振' : '静止', st.amp > 0.08 ? '#EF6C00' : '#78909C'],
      ['乒乓球', st.ballOff > 6 ? '被弹开' : '静止', st.ballOff > 6 ? '#E65100' : '#78909C'],
      ['方法', '转换法放大振动', '#1565C0'],
    ]
    : step === 1
      ? [
        ['波的类型', '纵波（疏密波）', '#1565C0'],
        ['传播方向', '向右 →', '#2E7D32'],
        ['波长公式', 'λ = v / f', '#E65100'],
      ]
      : step === 2
        ? [
          ['罩内空气', `${Math.round(st.air * 100)}%`, '#1E88E5'],
          ['铃声强弱', `${Math.round(st.air * 100)}%`, st.air < 0.2 ? '#C62828' : '#2E7D32'],
          ['电铃', st.powered ? (st.air <= 0.05 ? '振动·几乎无声' : '振动发声') : '未通电', '#E65100'],
        ]
        : [
          ['铁（棒）', `${Math.round(SPEEDS.iron * st.tNow)} m`, '#C62828'],
          ['水（常温）', `${Math.round(SPEEDS.water * st.tNow)} m`, '#1565C0'],
          ['空气（15℃）', `${Math.round(SPEEDS.air * st.tNow)} m`, '#2E7D32'],
        ]

  const footNote = step === 0
    ? '敲的是音叉不是乒乓球；乒乓球把微小的振动放大'
    : step === 1
      ? '空气分子只在原位附近左右振动，不随波迁移'
      : step === 2
        ? '抽气机抽不成绝对真空：结论由实验现象推理得出'
        : '声速由介质种类和温度决定，与响度、频率无关'

  if (tab === 2) {
    return (
      <SceneShell
        title="声音的产生与传播"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbSoundPropagationLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="声音的产生与传播"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🔊 声音的产生与传播</div>
                <div style={styles.panelSub}>振动发声 · 介质传声 · 声波 · 声速</div>
              </div>
              <span style={styles.badge}>八年级上册</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.5, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}