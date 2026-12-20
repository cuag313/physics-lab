/**
 * NbDensityLab.jsx — Tab2「自己动手」：测量物质密度 · 写实实验台
 * 对标：PhET Density（即时读数联动）+ NB 写实器材 + 帧理 SVG 引线标注。
 * 五段式：装（6 件按序装配）→ 调（游码归零、调平衡螺母）→ 跑（称量/量筒/浸没/倒液）→ 读（双读数卡）→ 结（结论）
 * 器材画法统一来自 densityRig.js（PPC = 7.0 px/cm，1:1 实物折算）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  WEIGHTS, STONE, BRINE, LIQUID_POUR_MIN_ML, LIQUID_POUR_MAX_ML, LIQUID_POUR_DEFAULT_ML,
  roundToDiv, solidDensity, liquidRemainderReadingG, weightValue,
} from './densityModel'
import {
  DESK_Y, BX, CYX, BKX, STX, CYL_TOP, CYL_Y0,
  drawRoom, drawGhost, drawBalance, drawWeightBox, drawCylinder, drawBeaker, drawStone, drawBrineBottle,
  drawPouringBeaker, pourFlowFraction, solveBalance, card, txt, tagC, rr,
} from './densityRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const ORDER = ['balance', 'weightbox', 'cylinder', 'beaker', 'brine', 'stone']
const PART_INFO = {
  balance: { name: '托盘天平', tip: '200 g，感量 0.2 g；左物右码' },
  weightbox: { name: '砝码盒', tip: '100 / 50 / 20 / 20 / 10 / 5 g + 镊子' },
  cylinder: { name: '量筒', tip: '100 mL，分度 1 mL，平视凹液面最低处' },
  beaker: { name: '烧杯', tip: '250 mL；空烧杯 30.0 g' },
  brine: { name: '盐水样品', tip: '盐水 60.0 g（约 54.5 mL）' },
  stone: { name: '石块（细线）', tip: '待测固体，先用细线拴好' },
}
const GHOST_RECT = {
  balance: { x: BX - 92, y: DESK_Y - 104, w: 184, h: 110 },
  weightbox: { x: -88, y: DESK_Y - 70, w: 132, h: 74 },
  cylinder: { x: CYX - 27, y: CYL_TOP - 8, w: 54, h: 190 },
  beaker: { x: BKX - 31, y: DESK_Y - 76, w: 62, h: 80 },
  brine: { x: 274, y: DESK_Y - 108, w: 52, h: 112 },
  stone: { x: STX - 21, y: DESK_Y - 36, w: 42, h: 40 },
}
const GHOST_TXT = {
  balance: '① 托盘天平', weightbox: '② 砝码盒', cylinder: '③ 量筒', beaker: '④ 烧杯', brine: '⑤ 盐水', stone: '⑥ 石块',
}
const NEXT_BTN = {
  balance: '装配托盘天平', weightbox: '装配砝码盒', cylinder: '装配量筒', beaker: '放置烧杯', brine: '放置盐水样品', stone: '放置石块（细线）',
}
const INSTALL_MSG = {
  balance: '托盘天平已摆放在水平桌面上。使用前先看：最大称量 200 g，感量 0.2 g。',
  weightbox: '砝码盒已打开：100、50、20、20、10、5 g 砝码，取砝码必须用镊子。',
  cylinder: '量筒（100 mL，分度 1 mL）已放稳。读数时视线要与凹液面最低处相平。',
  beaker: '空烧杯（250 mL）已放好。下一件：盐水样品。',
  brine: '盐水样品 60.0 g（约 54.5 mL）已放好；测液体密度时倒入烧杯。',
  stone: '石块已用细线拴好。六件器材齐了！现在开始：① 游码归零 → ② 调平衡螺母。',
}
const INIT_MSG = '按顺序装配：① 托盘天平 → ② 砝码盒 → ③ 量筒 → ④ 烧杯 → ⑤ 盐水样品 → ⑥ 石块（细线）。点橙色按钮，或直接点画布上亮着的虚线框。'

/* ---------------- 音效 ---------------- */
let audioCtx = null
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function beep(freq, dur, gain, type = 'sine') {
  try {
    unlockAudio()
    if (!audioCtx) return
    const o = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.value = gain
    o.connect(g)
    g.connect(audioCtx.destination)
    o.start()
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur)
    o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1760, 0.09, 0.06); setTimeout(() => beep(2093, 0.1, 0.05), 80) }

/* ---------------- 状态小工具 ---------------- */
function clamp01(x) {
  return Math.max(0, Math.min(1, x))
}

function rightPanInfo(s) {
  const wSum = s.weightIds.reduce((a, id) => a + weightValue(id), 0)
  const rightG = Number((wSum + s.rider).toFixed(4))
  return { wSum, rightG }
}

function leftPanReading(s) {
  if (s.leftOnPan === 'stone') return STONE.massG
  if (s.leftOnPan === 'beaker') return roundToDiv(BRINE.cupMassG + s.beakerBrineG)
  return 0
}

/** 量筒此刻该画什么（液面、标签、是否高亮、石块是否在筒内） */
function cylDisplay(s) {
  const v1 = s.v1Rec != null ? s.v1Rec : s.v1
  if (s.phase !== 'run') return { v: 0, tag: null, hl: false, stoneIn: false }
  if (s.sample === 'solid' && s.step === 's-water') return { v: s.v1, tag: `V₁ = ${s.v1.toFixed(1)} mL`, hl: false, stoneIn: false }
  // 注意：浸没动画期间 step 仍是 s-sink，必须先判 stoneAnim，否则永远走不到“筒内下落”分支
  if (s.stoneAnim) {
    const p = clamp01((s.clock - s.stoneAnim.t0) / s.stoneAnim.dur)
    if (p < 0.42) return { v: v1, tag: `V₁ = ${v1.toFixed(1)} mL`, hl: false, stoneIn: false, stoneFall: null }
    const e = (p - 0.42) / 0.58
    const ee = e * e * (3 - 2 * e)
    return {
      v: v1 + STONE.volumeMl * e, tag: null, hl: true, stoneIn: false,
      stoneFall: { y: CYL_TOP + 6 + (CYL_Y0 - 3.5 - (CYL_TOP + 6)) * ee, scale: 0.95 - 0.11 * Math.min(1, e * 2) },
    }
  }
  if (s.sample === 'solid' && s.step === 's-sink') return { v: v1, tag: `V₁ = ${v1.toFixed(1)} mL`, hl: true, stoneIn: false }
  if (s.sample === 'solid' && (s.step === 's-record' || s.step === 's-done')) {
    return { v: v1 + STONE.volumeMl, tag: `V₂ = ${(v1 + STONE.volumeMl).toFixed(1)} mL`, hl: true, stoneIn: true, stoneFall: null }
  }
  if (s.sample === 'liquid') {
    if (s.pourAnim) {
      const p = clamp01((s.clock - s.pourAnim.t0) / s.pourAnim.dur)
      return { v: s.pourAnim.v * pourFlowFraction(p), tag: null, hl: true, stoneIn: false, stoneFall: null }
    }
    if (s.vRec != null) return { v: s.vRec, tag: `V = ${s.vRec.toFixed(1)} mL`, hl: true, stoneIn: false }
  }
  return { v: 0, tag: null, hl: false, stoneIn: false }
}

function stageIdx(s) {
  if (s.phase === 'build') return 0
  if (s.step === 'zero' || s.step === 'nut') return 1
  if (s.step === 's-record') return 3
  if (s.step === 's-done' || s.step === 'l-done') return 4
  return 2
}

/* ---------------- 画布场景 ---------------- */
function drawReadCards(ctx, s, compact = false) {
  const { wSum, rightG } = rightPanInfo(s)
  const weighing = s.step === 's-weigh' || s.step === 'l-weigh1' || s.step === 'l-weigh2'
  const even = Math.abs(leftPanReading(s) - rightG) <= 0.05
  const lx = compact ? -288 : -330 // 手机横屏：让开 SceneShell 左上角「动手任务」气泡

  // 左卡：托盘天平
  card(ctx, -344, -224, 328, 88, { r: 12 })
  txt(ctx, '⚖ 托盘天平（200 g，感量 0.2 g）', lx, -207, { color: '#37474F', fs: 10.4, weight: 800 })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(lx, -196)
  ctx.lineTo(-30, -196)
  ctx.stroke()
  let big = 'm = —'
  let sub = '左物右码：物体放左盘，砝码放右盘'
  let bigColor = '#546E7A'
  if (s.step === 's-place' || s.step === 'zero' || s.step === 'nut') {
    big = '空盘调平'
    sub = '游码归零 → 调平衡螺母 → 指针居中'
  } else if (weighing) {
    big = `右盘 ${rightG.toFixed(1)} g`
    bigColor = C_BLUE
    const wTxt = s.weightIds.length ? s.weightIds.map((id) => weightValue(id)).join('+') : '0'
    sub = `砝码 ${wTxt} + 游码 ${s.rider.toFixed(1)} = ${(wSum + s.rider).toFixed(1)} g`
  } else if (s.sample === 'solid' && s.mStone != null) {
    big = `m = ${s.mStone.toFixed(1)} g`
    bigColor = C_TEAL
    sub = '石块质量（先测质量，后测体积）'
  } else if (s.sample === 'liquid' && s.m1 != null && s.m2 == null) {
    big = `m₁ = ${s.m1.toFixed(1)} g`
    bigColor = C_TEAL
    sub = '烧杯 + 盐水总质量'
  } else if (s.sample === 'liquid' && s.m2 != null) {
    big = `m₂ = ${s.m2.toFixed(1)} g`
    bigColor = C_TEAL
    sub = `烧杯 + 剩余盐水（m₁ − m₂ = ${(s.m1 - s.m2).toFixed(1)} g）`
  }
  txt(ctx, big, lx, -174, { color: bigColor, fs: 22, weight: 900, font: MONO })
  txt(ctx, sub, lx, -150, { color: '#78909C', fs: 9.2, weight: 600 })
  if (weighing) {
    const lean = rightG - leftPanReading(s)
    let pTxt = '指针居中 · 已平衡 ✓'
    let pBg = '#E8F5E9'
    let pFg = C_GREEN
    let pSt = '#66BB6A'
    if (!even) {
      if (lean > 0) { pTxt = '指针偏右 · 右盘重'; pBg = '#FFEBEE'; pFg = C_RED; pSt = '#EF5350' } else { pTxt = '指针偏左 · 左盘重'; pBg = '#FFF3E0'; pFg = C_ORANGE; pSt = '#FFB74D' }
    }
    card(ctx, 30, -206, 226, 24, { r: 12, fill: pBg, stroke: pSt, lw: 1.1 })
    txt(ctx, pTxt, 143, -193.6, { color: pFg, fs: 10, weight: 800, align: 'center' })
  }

  // 右卡：量筒 + 密度
  card(ctx, 16, -224, 328, 88, { r: 12 })
  txt(ctx, '🧪 量筒（100 mL，分度 1 mL）', 30, -207, { color: '#37474F', fs: 10.4, weight: 800 })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(30, -196)
  ctx.lineTo(330, -196)
  ctx.stroke()
  const cd = cylDisplay(s)
  let vBig = 'V = —'
  let vSub = '平视凹液面最低处读数'
  let vColor = '#546E7A'
  if (cd.v > 0.01) {
    vBig = `V = ${cd.v.toFixed(1)} mL`
    vColor = C_BLUE
    if (s.sample === 'solid' && s.v1Rec != null) {
      if (s.step === 's-record' || s.step === 's-done') vSub = `V = V₂ − V₁ = ${(s.v1Rec + STONE.volumeMl).toFixed(1)} − ${s.v1Rec.toFixed(1)} = ${STONE.volumeMl.toFixed(1)} cm³`
      else vSub = `V₁ = ${s.v1Rec.toFixed(1)} mL`
    } else if (s.sample === 'solid') {
      vSub = '适量水：能浸没石块，加石块后不超量程'
    } else if (s.vRec != null) {
      vSub = `倒入量筒的盐水体积 V = ${s.vRec.toFixed(1)} mL`
    }
  }
  const last = s.trials.length ? s.trials[s.trials.length - 1] : null
  let rhoTxt = 'ρ = m / V = —'
  let rhoColor = '#90A4AE'
  if (last) {
    rhoTxt = `${last.sample === 'stone' ? '石块' : '盐水'} ρ = ${last.rho.toFixed(2)} g/cm³`
    rhoColor = last.sample === 'stone' ? C_ORANGE : C_GREEN
  } else if (s.step === 's-weigh' || s.step === 'l-weigh1' || s.step === 'l-weigh2') {
    rhoTxt = '先测出质量与体积，再算 ρ = m / V'
  }
  txt(ctx, vBig, 30, -174, { color: vColor, fs: 22, weight: 900, font: MONO })
  txt(ctx, vSub, 30, -150, { color: '#78909C', fs: 9.2, weight: 600 })
  tagC(ctx, 258, -146, rhoTxt, { bg: rhoColor === '#90A4AE' ? '#F8FAFC' : '#FFF8E1', stroke: rhoColor === '#90A4AE' ? '#DDE5ED' : '#E6C37A', color: rhoColor === '#90A4AE' ? '#78909C' : rhoColor, fs: 9.4, h: 22 })
}

function drawStageBar(ctx, s) {
  const names = ['装', '调', '跑', '读', '结']
  const cur = stageIdx(s)
  const x0 = 0
  const w = 62
  const gap = 6
  const total = names.length * w + (names.length - 1) * gap
  ctx.save()
  let x = x0 - total / 2
  names.forEach((n, i) => {
    const on = i === cur
    const done = i < cur
    rr(ctx, x, 208, w, 22, 11)
    ctx.fillStyle = on ? '#FFB74D' : done ? '#E8F5E9' : 'rgba(255,255,255,0.85)'
    ctx.fill()
    ctx.strokeStyle = on ? '#E65100' : done ? '#A5D6A7' : '#CFD8DC'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, `${i + 1} ${n}`, x + w / 2, 219.4, { color: on ? '#fff' : done ? C_GREEN : '#78909C', fs: 9.4, weight: 800, align: 'center' })
    x += w + gap
  })
  ctx.restore()
}

function drawScene(ctx, s, W, H, clock, compact = false) {
  drawRoom(ctx, W, H)
  const inst = s.installed

  // 装配阶段：虚线 ghost 框
  if (s.phase === 'build') {
    const next = ORDER.find((k) => !inst[k])
    ORDER.forEach((k, i) => {
      if (inst[k]) return
      const r = GHOST_RECT[k]
      drawGhost(ctx, r.x, r.y, r.w, r.h, k === next ? GHOST_TXT[k] : PART_INFO[k].name, clock, i)
    })
  }

  const cd = cylDisplay(s)

  // 瓶子（最后面）
  if (inst.brine) {
    drawBrineBottle(ctx, 300, DESK_Y)
  }
  // 量筒
  if (inst.cylinder) {
    drawCylinder(ctx, { vMl: cd.v, stoneIn: cd.stoneIn, stoneFall: cd.stoneFall || null, showLevelTag: cd.tag, highlight: cd.hl })
  }
  // 烧杯（不在左盘、也不在倒液动画中时放桌上）
  if (inst.beaker && !(s.phase === 'run' && s.leftOnPan === 'beaker') && !s.pourAnim) {
    let ml = 0
    if (s.phase === 'run' && s.sample === 'liquid' && s.beakerBrineG > 0.01) {
      ml = s.beakerBrineG / BRINE.density
    }
    drawBeaker(ctx, BKX, DESK_Y, { liquidMl: Math.max(0, ml), waterTint: true })
  }
  // 石块（不在左盘、不在筒内、不在动画中时放桌上）
  if (inst.stone && !(s.phase === 'run' && s.leftOnPan === 'stone') && !cd.stoneIn && !s.stoneAnim) {
    drawStone(ctx, STX, DESK_Y - 1, { withString: true })
  }
  if (s.stoneAnim) {
    const p = clamp01((clock - s.stoneAnim.t0) / s.stoneAnim.dur)
    if (p < 0.42) {
      // 提起 → 移到量筒口正上方（石块高于筒口后再进入筒内，不再横穿筒壁）
      const es = p / 0.42
      const sm = es * es * (3 - 2 * es)
      const x = STX + (CYX - STX) * sm
      const y = (DESK_Y - 1) + ((CYL_TOP - 12) - (DESK_Y - 1)) * sm - Math.sin(sm * Math.PI) * 18
      drawStone(ctx, x, y, { scale: 1 - 0.05 * sm, withString: true, sink: 0.3 + 0.4 * sm })
    }
    // p ≥ 0.42：石块在量筒内下落（由 drawCylinder 的 stoneFall 绘制）
  }
  // 倒液动画：倾斜烧杯 + 水流
  if (s.pourAnim) {
    const p = clamp01((clock - s.pourAnim.t0) / s.pourAnim.dur)
    const flow = pourFlowFraction(p)
    const remain = Math.max(0, s.pourAnim.ml - s.pourAnim.v * flow)
    const surfaceY = cd.v > 0.02 ? CYL_Y0 - cd.v * 1.6 : null
    drawPouringBeaker(ctx, { p, liquidMl: remain, clock, surfaceY })
  }

  // 托盘天平
  if (inst.balance) {
    let ang = 0
    let leftItem = null
    let weightIds = []
    if (s.phase === 'run') {
      if (s.step === 'zero' || s.step === 'nut') {
        ang = s.nutTilt
      } else {
        const res = solveBalance({ leftG: leftPanReading(s), weightIds: s.weightIds, riderG: s.rider })
        ang = res.ang
        weightIds = s.weightIds
        if (s.leftOnPan === 'stone') leftItem = 'stone'
        else if (s.leftOnPan === 'beaker') leftItem = { liquidMl: Math.max(0, s.beakerBrineG / BRINE.density) }
      }
    }
    drawBalance(ctx, { riderG: s.rider, weightIds, leftItem, forceAng: ang })
  }
  // 砝码盒
  if (inst.weightbox) {
    drawWeightBox(ctx, { placedIds: s.phase === 'run' ? s.weightIds : [] })
  }

  if (s.phase === 'run') {
    drawReadCards(ctx, s, compact)
    drawStageBar(ctx, s)
    txt(ctx, '器材 1:1 实物比例 · 7.0 px/cm', 348, 233, { color: 'rgba(84,110,122,0.75)', fs: 7.6, weight: 600, align: 'right' })
  }
}

/* ---------------- 器材图标（SVG 缩略图） ---------------- */
function PartThumb({ kind, small }) {
  const H = small ? 24 : 34
  const common = { width: '100%', height: H, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'balance') {
    return (
      <svg {...common}>
        <rect x="10" y="36" width="44" height="5" rx="2" fill="#2E5D4B" />
        <rect x="29" y="14" width="6" height="23" fill="#90A4AE" />
        <rect x="6" y="13" width="52" height="4" rx="2" fill="#B0BEC5" />
        <ellipse cx="13" cy="24" rx="9" ry="2.6" fill="#CFD8DC" stroke="#607D8B" />
        <ellipse cx="51" cy="24" rx="9" ry="2.6" fill="#CFD8DC" stroke="#607D8B" />
        <line x1="32" y1="17" x2="32" y2="30" stroke="#C62828" strokeWidth="1.6" />
      </svg>
    )
  }
  if (kind === 'weightbox') {
    return (
      <svg {...common}>
        <rect x="8" y="14" width="48" height="26" rx="3" fill="#2D6DA8" stroke="#12365C" />
        <circle cx="20" cy="24" r="5.5" fill="#E1BE55" stroke="#8D6E00" />
        <circle cx="35" cy="24" r="4.4" fill="#E1BE55" stroke="#8D6E00" />
        <circle cx="46" cy="25" r="3.2" fill="#E1BE55" stroke="#8D6E00" />
        <circle cx="24" cy="34" r="3.4" fill="#E1BE55" stroke="#8D6E00" />
        <circle cx="37" cy="34" r="3" fill="#E1BE55" stroke="#8D6E00" />
      </svg>
    )
  }
  if (kind === 'cylinder') {
    return (
      <svg {...common}>
        <ellipse cx="32" cy="39" rx="11" ry="2.6" fill="#B0BEC5" stroke="#607D8B" />
        <rect x="25" y="5" width="14" height="33" rx="2" fill="rgba(190,225,245,0.5)" stroke="#607D8B" />
        <rect x="26.5" y="22" width="11" height="15" fill="rgba(120,180,225,0.65)" />
        <line x1="31" y1="12" x2="38" y2="12" stroke="#455A64" />
        <line x1="31" y1="18" x2="38" y2="18" stroke="#455A64" />
        <line x1="31" y1="24" x2="38" y2="24" stroke="#455A64" />
        <line x1="31" y1="30" x2="38" y2="30" stroke="#455A64" />
      </svg>
    )
  }
  if (kind === 'beaker') {
    return (
      <svg {...common}>
        <path d="M20 9 h24 v26 q0 4 -4 4 h-16 q-4 0 -4 -4 z" fill="rgba(225,242,250,0.6)" stroke="#5B6B76" strokeWidth="1.4" />
        <line x1="40" y1="18" x2="43" y2="18" stroke="#455A64" />
        <line x1="40" y1="25" x2="43" y2="25" stroke="#455A64" />
        <line x1="40" y1="32" x2="43" y2="32" stroke="#455A64" />
      </svg>
    )
  }
  if (kind === 'brine') {
    return (
      <svg {...common}>
        <rect x="27" y="3" width="10" height="5" rx="1.5" fill="#C9A9A0" stroke="#7A5B53" />
        <path d="M29 8 h6 v6 q6 3 6 8 v15 q0 3 -3 3 h-12 q-3 0 -3 -3 v-15 q0 -5 6 -8 z" fill="rgba(210,232,246,0.6)" stroke="#5B6B76" strokeWidth="1.4" />
        <path d="M24 25 h16 v12 q0 3 -3 3 h-10 q-3 0 -3 -3 z" fill="rgba(120,180,225,0.75)" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M14 34 q-3 -10 5 -15 q7 -5 14 -3 q9 2 11 9 q2 7 -4 11 q-12 5 -26 -2 z" fill="#8B959B" stroke="#4B565C" strokeWidth="1.4" />
      <path d="M28 12 q-4 -6 -10 -6" fill="none" stroke="#8D6E63" strokeWidth="1.4" />
    </svg>
  )
}

/* ================================================================== */
export default function NbDensityLab() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const canvasRef = useRef(null)
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const animRef = useRef(0)
  const lastKey = useRef('')
  const S_ = useRef({
    phase: 'build',
    installed: { balance: false, weightbox: false, cylinder: false, beaker: false, brine: false, stone: false },
    step: 'zero',
    sample: 'solid',
    nutTilt: 0.1, // 指针偏右（右盘重）→ 螺母向左调；指针向上指顶部扇形分度盘，与教材一致
    rider: 1.4, // 游码初始没有归零（教学提示）
    weightIds: [],
    leftOnPan: null,
    beakerBrineG: 0,
    v1: 40,
    v1Rec: null,
    mStone: null,
    m1: null,
    m2: null,
    vRec: null,
    m2Target: null,
    pourPlan: LIQUID_POUR_DEFAULT_ML,
    stoneIn: false,
    stoneAnim: null,
    pourAnim: null,
    trials: [],
    msg: INIT_MSG,
    clock: 0,
  })
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_.current
    const resize = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const k = Math.min(w / 720, h / 480) || 1
      R.k = k
      R.dpr = dpr
      R.W = w / k
      R.H = h / k
    }
    resize()

    const loop = (now) => {
      const s = S_.current
      const clock = now / 1000
      s.clock = clock

      // 石块浸没动画
      if (s.stoneAnim && clock - s.stoneAnim.t0 >= s.stoneAnim.dur) {
        s.stoneAnim = null
        s.stoneIn = true
        s.step = 's-record'
        const v2 = s.v1Rec + STONE.volumeMl
        s.msg = `水面升到 V₂ = ${v2.toFixed(1)} mL → 石块体积 V = V₂ − V₁ = ${v2.toFixed(1)} − ${s.v1Rec.toFixed(1)} = ${STONE.volumeMl.toFixed(1)} mL = ${STONE.volumeMl.toFixed(1)} cm³。点「记录密度结果」。`
        dingSound()
      }
      // 倒盐水动画
      if (s.pourAnim && clock - s.pourAnim.t0 >= s.pourAnim.dur) {
        const v = s.pourAnim.v
        s.pourAnim = null
        s.beakerBrineG = Number((BRINE.liquidMassG - BRINE.density * v).toFixed(4))
        s.vRec = v
        s.m2Target = liquidRemainderReadingG(BRINE, v)
        s.step = 'l-place2'
        s.msg = `量筒中盐水体积 V = ${v.toFixed(1)} mL（平视凹液面最低处）。把烧杯和剩余盐水放回左盘，称出烧杯和剩余盐水的质量 m₂。`
        dingSound()
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock, compactRef.current)
      ctx.restore()

      const animating = !!(s.stoneAnim || s.pourAnim)
      const key = `${s.phase}|${ORDER.filter((k) => s.installed[k]).length}|${s.step}|${s.sample}|${s.rider}|${s.weightIds.join(',')}|${s.leftOnPan}|${s.msg}|${s.trials.length}|${animating ? Math.round((clock - (s.stoneAnim ? s.stoneAnim.t0 : s.pourAnim.t0)) * 12) : 0}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    window.addEventListener('resize', resize)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
  }, [])

  /* ---------------- 操作 ---------------- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find((k) => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。`
      bump()
      return
    }
    unlockAudio()
    tickSound()
    s.installed[key] = true
    s.msg = INSTALL_MSG[key]
    if (!ORDER.some((k) => !s.installed[k])) {
      s.phase = 'run'
      s.step = 'zero'
      s.msg = `${INSTALL_MSG.stone} 先看游码：它现在停在 ${s.rider.toFixed(1)} g，不在零刻度——点「游码归零」或在下面把游码拖到 0。`
    }
    bump()
  }

  function installNext() {
    const s = S_.current
    if (s.phase !== 'build') return
    const next = ORDER.find((k) => !s.installed[k])
    if (next) installPart(next)
  }

  function finishZero() {
    const s = S_.current
    s.rider = 0
    s.step = 'nut'
    s.msg = '游码已归零 ✓。现在调平衡螺母：看指针——指针偏右（右盘重），螺母要向左调，直到指针指在分度盘中央。'
    tickSound()
    bump()
  }

  function setRider(v) {
    const s = S_.current
    if (!['zero', 's-weigh', 'l-weigh1', 'l-weigh2'].includes(s.step)) return
    const r = Math.max(0, Math.min(5, roundToDiv(v)))
    if (s.step === 'zero') {
      if (r < 1e-6) {
        finishZero()
        return
      }
      s.rider = r
      s.msg = `游码还在 ${r.toFixed(1)} g：称量前必须把游码移到标尺左端 0 刻度线处（归零）。`
      bump()
      return
    }
    s.rider = r
    bump()
  }

  function adjustNut(dir) {
    const s = S_.current
    if (s.step !== 'nut') return
    if (dir === 'left') {
      s.nutTilt = 0
      s.step = s.sample === 'solid' ? 's-place' : 'l-place'
      s.msg = s.sample === 'solid'
        ? '✓ 指针指在分度盘中央，天平已调平！口诀：指针偏右 → 螺母向左调。把石块放到左盘，开始称质量。'
        : '✓ 指针指在分度盘中央，天平已调平！把烧杯和盐水放到左盘，开始称 m₁。'
      dingSound()
    } else {
      s.nutTilt = Math.min(0.11, s.nutTilt + 0.01)
      s.msg = '✗ 指针更偏右了！指针偏右说明右盘重，平衡螺母要向相反方向调——向左调。'
    }
    bump()
  }

  function placeObject() {
    const s = S_.current
    unlockAudio()
    if (s.step === 's-place') {
      s.leftOnPan = 'stone'
      s.step = 's-weigh'
      s.msg = '石块（52.0 g）已放在左盘。用镊子加砝码（从大到小试加），再拨游码，直到横梁平衡（指针指中央）。'
      tickSound()
    } else if (s.step === 'l-place') {
      s.leftOnPan = 'beaker'
      s.beakerBrineG = BRINE.liquidMassG
      s.step = 'l-weigh1'
      s.msg = '烧杯（30.0 g）+ 盐水（60.0 g，约 54.5 mL）已放在左盘。用砝码和游码称出总质量 m₁。'
      tickSound()
    } else if (s.step === 'l-place2') {
      s.leftOnPan = 'beaker'
      s.step = 'l-weigh2'
      s.msg = '烧杯和剩余盐水已放回左盘。用砝码和游码称出剩余总质量 m₂（天平感量 0.2 g，读数取 0.2 g 的整数倍）。'
      tickSound()
    }
    bump()
  }

  function toggleWeight(id) {
    const s = S_.current
    if (!['s-weigh', 'l-weigh1', 'l-weigh2'].includes(s.step)) return
    unlockAudio()
    if (s.weightIds.includes(id)) s.weightIds = s.weightIds.filter((x) => x !== id)
    else s.weightIds = [...s.weightIds, id]
    tickSound()
    bump()
  }

  function onRecord() {
    const s = S_.current
    unlockAudio()
    if (s.step === 's-weigh') {
      const { rightG } = rightPanInfo(s)
      if (Math.abs(STONE.massG - rightG) > 0.05) return
      s.mStone = rightG
      s.leftOnPan = null
      s.weightIds = []
      s.rider = 0
      s.v1 = 40
      s.step = 's-water'
      s.msg = '✓ 质量 m = 50 g（砝码）+ 2.0 g（游码）= 52.0 g。用完把砝码放回盒里。下一步：往量筒里倒入适量水，读出 V₁。'
      dingSound()
    } else if (s.step === 'l-weigh1') {
      const { rightG } = rightPanInfo(s)
      if (Math.abs(BRINE.totalMassG - rightG) > 0.05) return
      s.m1 = rightG
      s.leftOnPan = null
      s.weightIds = []
      s.rider = 0
      s.step = 'l-pour'
      s.pourPlan = LIQUID_POUR_DEFAULT_ML
      s.msg = `✓ m₁ = 50 + 20 + 20 = ${rightG.toFixed(1)} g。把烧杯里的盐水倒入量筒一部分（${LIQUID_POUR_MIN_ML}–${LIQUID_POUR_MAX_ML} mL），读体积 V。`
      dingSound()
    } else if (s.step === 's-water') {
      s.v1Rec = s.v1
      s.step = 's-sink'
      s.msg = `V₁ = ${s.v1.toFixed(1)} mL。用细线拴好石块，点「缓慢浸没石块」——石块要全部浸没，不能碰筒壁和筒底。`
      tickSound()
    } else if (s.step === 'l-weigh2') {
      const { rightG } = rightPanInfo(s)
      if (s.m2Target == null || Math.abs(s.m2Target - rightG) > 0.05) return
      s.m2 = rightG
      const rho = (s.m1 - s.m2) / s.vRec
      s.leftOnPan = null
      s.weightIds = []
      s.rider = 0
      s.beakerBrineG = Number((s.m2 - BRINE.cupMassG).toFixed(4))
      s.trials = [...s.trials, { id: s.trials.length + 1, sample: 'brine', m1: s.m1, m2: s.m2, v: s.vRec, rho }]
      s.step = 'l-done'
      s.msg = `✓ 盐水密度 ρ = (m₁ − m₂) / V = (${s.m1.toFixed(1)} − ${s.m2.toFixed(1)}) g ÷ ${s.vRec.toFixed(1)} mL = ${rho.toFixed(2)} g/cm³。`
      dingSound()
    } else if (s.step === 's-record') {
      const v2 = s.v1Rec + STONE.volumeMl
      const rho = solidDensity(s.mStone, s.v1Rec, v2)
      s.trials = [...s.trials, { id: s.trials.length + 1, sample: 'stone', m: s.mStone, v1: s.v1Rec, v2, volume: STONE.volumeMl, rho }]
      s.step = 's-done'
      s.msg = `✓ 石块密度 ρ = m / V = ${s.mStone.toFixed(1)} g ÷ ${STONE.volumeMl.toFixed(1)} cm³ = ${rho.toFixed(2)} g/cm³（对照密度表约 2.6 g/cm³ ✓）。`
      dingSound()
    }
    bump()
  }

  function startSink() {
    const s = S_.current
    if (s.step !== 's-sink' || s.stoneAnim) return
    unlockAudio()
    s.stoneAnim = { t0: s.clock, dur: 1.4 }
    s.msg = '石块缓慢浸没中……注意细线要拉住，别让石块碰到筒壁和筒底。'
    tickSound()
    bump()
  }

  function startPour() {
    const s = S_.current
    if (s.step !== 'l-pour' || s.pourAnim) return
    unlockAudio()
    s.pourAnim = { t0: s.clock, dur: 1.5, v: s.pourPlan, ml: Math.max(0, s.beakerBrineG / BRINE.density) }
    s.msg = `正在把 ${s.pourPlan} mL 盐水沿筒壁缓缓倒入量筒……倒完平视凹液面最低处读数。`
    tickSound()
    bump()
  }

  function setV1(v) {
    const s = S_.current
    if (s.step !== 's-water') return
    s.v1 = Math.max(20, Math.min(80, Math.round(v)))
    bump()
  }

  function setPour(v) {
    const s = S_.current
    if (s.step !== 'l-pour') return
    s.pourPlan = Math.max(LIQUID_POUR_MIN_ML, Math.min(LIQUID_POUR_MAX_ML, Math.round(v)))
    bump()
  }

  function resetSampleFlow(s, kind) {
    s.sample = kind
    s.leftOnPan = null
    s.weightIds = []
    s.rider = 0
    s.stoneAnim = null
    s.pourAnim = null
    s.v1 = 40
    s.v1Rec = null
    s.stoneIn = false
    s.mStone = null
    s.m1 = null
    s.m2 = null
    s.vRec = null
    s.m2Target = null
    s.beakerBrineG = 0
    s.pourPlan = LIQUID_POUR_DEFAULT_ML
    s.step = kind === 'solid' ? 's-place' : 'l-place'
  }

  function chooseSample(kind) {
    const s = S_.current
    if (s.phase !== 'run' || s.sample === kind) return
    const ok = s.step === 's-place' || s.step === 'l-place' || s.step === 's-done' || s.step === 'l-done'
    if (!ok) {
      s.msg = '先把当前样品测完（或点「重新开始」），再换另一种样品。'
      bump()
      return
    }
    unlockAudio()
    resetSampleFlow(s, kind)
    s.msg = kind === 'solid'
      ? '换测石块（排水法）：① 石块放左盘称质量 m → ② 量筒加适量水读 V₁ → ③ 浸没石块读 V₂ → ④ ρ = m / (V₂ − V₁)。'
      : '换测盐水（剩余法）：① 烧杯+盐水称总质量 m₁ → ② 倒一部分进量筒读 V → ③ 称剩余 m₂ → ④ ρ = (m₁ − m₂) / V。'
    tickSound()
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { balance: false, weightbox: false, cylinder: false, beaker: false, brine: false, stone: false }
    resetSampleFlow(s, 'solid')
    s.nutTilt = 0.1
    s.rider = 1.4
    s.trials = []
    s.msg = INIT_MSG
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针 ---------------- */
  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }
  const inGhost = (rc, p) => p.x >= rc.x && p.x <= rc.x + rc.w && p.y >= rc.y && p.y <= rc.y + rc.h
  const onClick = (e) => {
    const s = S_.current
    if (s.phase !== 'build') return
    const p = toDesign(e)
    const next = ORDER.find((k) => !s.installed[k])
    if (!next) return
    if (inGhost(GHOST_RECT[next], p)) {
      installPart(next)
      return
    }
    for (const k of ORDER) {
      if (s.installed[k] || k === next) continue
      if (inGhost(GHOST_RECT[k], p)) {
        installPart(k)
        return
      }
    }
  }
  const onMove = (e) => {
    const c = canvasRef.current
    const s = S_.current
    if (!c) return
    if (s.phase !== 'build') {
      c.style.cursor = 'default'
      return
    }
    const p = toDesign(e)
    const over = ORDER.some((k) => !s.installed[k] && inGhost(GHOST_RECT[k], p))
    c.style.cursor = over ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find((k) => !inst[k])
  const compactSide = compact && !portrait
  const { wSum, rightG } = rightPanInfo(s)
  const leftG = leftPanReading(s)
  const even = Math.abs(leftG - rightG) <= 0.05
  const weighingStep = s.step === 's-weigh' || s.step === 'l-weigh1' || s.step === 'l-weigh2'
  const canSampleSwitch = s.phase === 'run' && (s.step === 's-place' || s.step === 'l-place' || s.step === 's-done' || s.step === 'l-done')
  const cd = cylDisplay(s)

  const STEP_HEAD = {
    zero: '① 游码归零', nut: '② 调平衡螺母',
    's-place': '③ 石块放左盘', 's-weigh': '③ 称石块质量', 's-water': '④ 量筒加适量水', 's-sink': '⑤ 浸没石块', 's-record': '⑥ 计算密度', 's-done': '✓ 石块密度已测出',
    'l-place': '③ 烧杯+盐水放左盘', 'l-weigh1': '③ 称总质量 m₁', 'l-pour': '④ 倒入量筒读 V', 'l-place2': '⑤ 剩余盐水放回左盘', 'l-weigh2': '⑤ 称剩余质量 m₂', 'l-done': '✓ 盐水密度已测出',
  }
  const statusHeading = s.phase === 'build'
    ? (!ORDER.some((k) => inst[k]) ? '🔧 先装「托盘天平」' : '🔧 装配中')
    : (STEP_HEAD[s.step] || '测量中')
  const stepTone = s.step === 's-done' || s.step === 'l-done' ? C_GREEN : /weigh|record/.test(s.step) ? C_BLUE : '#EF6C00'

  // 结论
  const stoneTrial = [...s.trials].reverse().find((t) => t.sample === 'stone')
  const brineTrial = [...s.trials].reverse().find((t) => t.sample === 'brine')
  let conclusion = { tone: 'hint', head: '提示：', text: '' }
  if (stoneTrial && brineTrial) {
    conclusion = {
      tone: 'ok',
      head: '结论：',
      text: `石块 ρ = ${stoneTrial.m.toFixed(1)} g ÷ ${stoneTrial.volume.toFixed(1)} cm³ = ${stoneTrial.rho.toFixed(2)} g/cm³；盐水 ρ = (${brineTrial.m1.toFixed(1)} − ${brineTrial.m2.toFixed(1)}) g ÷ ${brineTrial.v.toFixed(1)} mL = ${brineTrial.rho.toFixed(2)} g/cm³。固体用排水法（先测质量后测体积），液体用剩余法（m₁ → 倒 V → m₂）。`,
    }
  } else if (brineTrial) {
    conclusion = { tone: 'ok', head: '结论：', text: `盐水 ρ = (m₁ − m₂) / V = (${brineTrial.m1.toFixed(1)} − ${brineTrial.m2.toFixed(1)}) g ÷ ${brineTrial.v.toFixed(1)} mL = ${brineTrial.rho.toFixed(2)} g/cm³。剩余法不用测空烧杯，烧杯壁残留不影响结果。还可接着测石块（排水法）。` }
  } else if (stoneTrial) {
    conclusion = { tone: 'ok', head: '结论：', text: `石块 ρ = m / (V₂ − V₁) = ${stoneTrial.m.toFixed(1)} g ÷ (${stoneTrial.v2.toFixed(1)} − ${stoneTrial.v1.toFixed(1)}) mL = ${stoneTrial.rho.toFixed(2)} g/cm³，与密度表约 2.6 g/cm³ 一致 ✓。接着测盐水（剩余法）试试。` }
  } else if (s.phase === 'run') {
    conclusion = { tone: 'hint', head: '提示：', text: s.sample === 'solid' ? '先测石块质量（干石块），再测体积：先体积后质量会让石块沾水，质量偏大 → 密度偏大。' : '液体用剩余法：先测总质量 m₁，倒一部分进量筒读 V，再测剩余质量 m₂，ρ = (m₁ − m₂)/V。' }
  } else {
    conclusion = { tone: 'hint', head: '提示：', text: '六件器材装好后先「游码归零 → 调平衡螺母」，再开始测质量与体积。' }
  }

  const riderPct = (s.rider / 5) * 100
  const v1Pct = ((s.v1 - 20) / 60) * 100
  const pourPct = ((s.pourPlan - LIQUID_POUR_MIN_ML) / (LIQUID_POUR_MAX_ML - LIQUID_POUR_MIN_ML)) * 100

  const weightBtn = (id) => {
    const on = s.weightIds.includes(id)
    const val = weightValue(id)
    return (
      <button
        key={id}
        type="button"
        className={`res-weight${on ? ' is-on' : ''}`}
        data-weight={id}
        disabled={!weighingStep}
        style={{ ...styles.wBtn, ...(on ? styles.wBtnOn : null), ...(compact ? { fontSize: 9.2, padding: '4px 2px' } : null) }}
        onClick={() => toggleWeight(id)}
      >
        {val} g{on ? ' ✓' : ''}
      </button>
    )
  }

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onClick={onClick}
            onPointerMove={onMove}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="res-bench"
        style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build'
              ? (compact ? '' : '点橙色「▶」按钮逐件装配')
              : (compact ? '调平 · 称量 · 读数' : '调平 · 称量 · 量筒 · 算密度')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map((k) => {
            const p = PART_INFO[k]
            const on = !!inst[k]
            const isNext = !on && k === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={k}
                type="button"
                data-part={k}
                className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
                {isNext && <em style={styles.palBadge}>点我</em>}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <button
            type="button"
            className="res-primary res-start"
            data-act="build"
            style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
            onClick={installNext}
          >
            ▶ {NEXT_BTN[nextPart || 'balance']}
          </button>
        )}

        <div
          style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
          data-role="status"
        >
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.sampleRow}>
              <button
                type="button"
                data-sample="solid"
                className={`res-sample${s.sample === 'solid' ? ' is-on' : ''}`}
                disabled={!canSampleSwitch && s.sample !== 'solid'}
                style={{ ...styles.sampleBtn, ...(s.sample === 'solid' ? styles.sampleOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 3px' } : null) }}
                onClick={() => chooseSample('solid')}
              >
                固体 · 石块
              </button>
              <button
                type="button"
                data-sample="liquid"
                className={`res-sample${s.sample === 'liquid' ? ' is-on' : ''}`}
                disabled={!canSampleSwitch && s.sample !== 'liquid'}
                style={{ ...styles.sampleBtn, ...(s.sample === 'liquid' ? styles.sampleOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 3px' } : null) }}
                onClick={() => chooseSample('liquid')}
              >
                液体 · 盐水
              </button>
            </div>

            {/* ① 游码归零 */}
            {s.step === 'zero' && (
              <div style={styles.ctlBox}>
                <div style={styles.ctlHead}>
                  <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔧 游码示数（标尺 0–5 g）</span>
                  <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.rider.toFixed(1)} g</b>
                </div>
                <input
                  type="range"
                  className="res-slider"
                  data-role="rider"
                  min={0}
                  max={5}
                  step={0.2}
                  value={s.rider}
                  onChange={(e) => setRider(parseFloat(e.target.value))}
                  style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${riderPct}%, #DDE5ED ${riderPct}%, #DDE5ED 100%)` }}
                />
                <div style={styles.sliderScale}>
                  <span>0 g</span>
                  <span>把游码移到左端 0 刻度线</span>
                  <span>5 g</span>
                </div>
                <button type="button" className="res-primary res-start" data-act="zero" style={{ ...styles.actBtn, ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }} onClick={finishZero}>
                  ↤ 游码归零
                </button>
              </div>
            )}

            {/* ② 调平衡螺母 */}
            {s.step === 'nut' && (
              <div style={styles.ctlBox}>
                <div style={{ fontSize: compact ? 9 : 9.8, color: '#546E7A', lineHeight: 1.5 }}>
                  指针偏右（右盘重）→ 螺母向<b style={{ color: C_ORANGE }}>左</b>调；指针偏左 → 螺母向右调。
                </div>
                <div style={styles.btnRow}>
                  <button type="button" className="res-primary res-start" data-act="nut-left" style={{ ...styles.actBtn, flex: 1, ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }} onClick={() => adjustNut('left')}>
                    ⟲ 螺母向左调
                  </button>
                  <button type="button" className="res-ghost" data-act="nut-right" style={{ ...styles.ghostBtn, flex: 1, ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }} onClick={() => adjustNut('right')}>
                    螺母向右调 ⟳
                  </button>
                </div>
              </div>
            )}

            {/* 放物：石块 / 烧杯+盐水 / 剩余盐水 */}
            {(s.step === 's-place' || s.step === 'l-place' || s.step === 'l-place2') && (
              <button type="button" className="res-primary res-start" data-act="place" style={{ ...styles.actBtn, ...(compact ? { padding: '7px 4px', fontSize: 10.8 } : null) }} onClick={placeObject}>
                {s.step === 's-place' ? '▶ 把石块放在左盘' : s.step === 'l-place' ? '▶ 把烧杯和盐水放在左盘' : '▶ 把烧杯和剩余盐水放回左盘'}
              </button>
            )}

            {/* 称量：砝码 + 游码 */}
            {weighingStep && (
              <div style={styles.ctlBox}>
                <div style={styles.ctlHead}>
                  <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧱 右盘砝码（镊子夹取，从大到小试加）</span>
                </div>
                <div style={styles.wGrid}>{WEIGHTS.map((w) => weightBtn(w.id))}</div>
                <div style={styles.ctlHead}>
                  <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔧 游码（分度 0.2 g）</span>
                  <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.rider.toFixed(1)} g</b>
                </div>
                <input
                  type="range"
                  className="res-slider"
                  data-role="rider"
                  min={0}
                  max={5}
                  step={0.2}
                  value={s.rider}
                  onChange={(e) => setRider(parseFloat(e.target.value))}
                  style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${riderPct}%, #DDE5ED ${riderPct}%, #DDE5ED 100%)` }}
                />
                <div style={{ ...styles.balanceLine, ...(even ? styles.balanceOk : styles.balanceNo) }} data-role="pointer">
                  {even
                    ? `✓ 指针居中：右盘 ${wSum} g + 游码 ${s.rider.toFixed(1)} g = ${rightG.toFixed(1)} g，横梁平衡`
                    : `${leftG > rightG ? '指针偏左（左盘重）→ 加砝码或调大游码' : '指针偏右（右盘重）→ 减砝码或调小游码'} · 右盘 ${rightG.toFixed(1)} g`}
                </div>
                <button
                  type="button"
                  className="res-primary res-start"
                  data-act="record"
                  disabled={!even}
                  style={{ ...styles.actBtn, ...(even ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={onRecord}
                >
                  {!even ? '记录质量（横梁未平衡）' : s.step === 's-weigh' ? `✓ 记录 m = ${rightG.toFixed(1)} g` : s.step === 'l-weigh1' ? `✓ 记录 m₁ = ${rightG.toFixed(1)} g` : `✓ 记录 m₂ = ${rightG.toFixed(1)} g`}
                </button>
              </div>
            )}

            {/* 固体：量筒加水 */}
            {s.step === 's-water' && (
              <div style={styles.ctlBox}>
                <div style={styles.ctlHead}>
                  <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧪 量筒里的水（V₁）</span>
                  <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.v1.toFixed(1)} mL</b>
                </div>
                <input
                  type="range"
                  className="res-slider"
                  data-role="v1"
                  min={20}
                  max={80}
                  step={1}
                  value={s.v1}
                  onChange={(e) => setV1(parseFloat(e.target.value))}
                  style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${v1Pct}%, #DDE5ED ${v1Pct}%, #DDE5ED 100%)` }}
                />
                <div style={styles.sliderScale}>
                  <span>20 mL（刚能浸没）</span>
                  <span>80 mL（再放石块到 100）</span>
                </div>
                <div style={{ fontSize: compact ? 8.4 : 9, color: '#78909C', lineHeight: 1.45 }}>
                  适量水：能浸没石块，且放入石块后不超过量程（V₁ + 20 mL ≤ 100 mL）
                </div>
                <button type="button" className="res-primary res-start" data-act="record" style={{ ...styles.actBtn, ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }} onClick={onRecord}>
                  ✓ 记录 V₁ = {s.v1.toFixed(1)} mL
                </button>
              </div>
            )}

            {/* 固体：浸没石块 */}
            {s.step === 's-sink' && (
              <div style={styles.ctlBox}>
                <button
                  type="button"
                  className="res-primary res-start res-drive"
                  data-act="sink"
                  disabled={!!s.stoneAnim}
                  style={{ ...styles.actBtn, ...(s.stoneAnim ? styles.actBtnDim : null), ...(compact ? { padding: '7px 4px', fontSize: 10.8 } : null) }}
                  onClick={startSink}
                >
                  {s.stoneAnim ? '⏳ 石块缓慢浸没中…' : '▶ 用细线缓慢浸没石块'}
                </button>
                <div style={{ fontSize: compact ? 8.4 : 9, color: '#78909C', lineHeight: 1.45 }}>
                  V₁ = {s.v1Rec != null ? s.v1Rec.toFixed(1) : s.v1.toFixed(1)} mL · 石块全部浸没、不碰筒壁和筒底
                </div>
              </div>
            )}

            {/* 固体：记录密度 */}
            {s.step === 's-record' && (
              <div style={styles.ctlBox}>
                <div style={{ fontSize: compact ? 9 : 9.8, color: '#455A64', lineHeight: 1.55, fontFamily: MONO }}>
                  V₂ = {s.v1Rec + STONE.volumeMl} mL，V₁ = {s.v1Rec} mL → V = {STONE.volumeMl.toFixed(1)} cm³{'\n'}
                  m = {s.mStone.toFixed(1)} g → ρ = {s.mStone.toFixed(1)} ÷ {STONE.volumeMl.toFixed(1)} = {solidDensity(s.mStone, s.v1Rec, s.v1Rec + STONE.volumeMl).toFixed(2)} g/cm³
                </div>
                <button type="button" className="res-primary res-start res-drive" data-act="record" style={{ ...styles.actBtn, ...(compact ? { padding: '7px 4px', fontSize: 10.8 } : null) }} onClick={onRecord}>
                  ✓ 记录密度结果
                </button>
              </div>
            )}

            {/* 液体：倒入量筒 */}
            {s.step === 'l-pour' && (
              <div style={styles.ctlBox}>
                <div style={styles.ctlHead}>
                  <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧪 倒入量筒的盐水体积 V</span>
                  <b style={{ ...styles.ctlVal, color: C_BLUE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{s.pourPlan} mL</b>
                </div>
                <input
                  type="range"
                  className="res-slider"
                  data-role="pour"
                  min={LIQUID_POUR_MIN_ML}
                  max={LIQUID_POUR_MAX_ML}
                  step={1}
                  value={s.pourPlan}
                  onChange={(e) => setPour(parseFloat(e.target.value))}
                  style={{ ...styles.slider, background: `linear-gradient(90deg, #1E88E5 0%, #1E88E5 ${pourPct}%, #DDE5ED ${pourPct}%, #DDE5ED 100%)` }}
                />
                <div style={styles.sliderScale}>
                  <span>{LIQUID_POUR_MIN_ML} mL</span>
                  <span>烧杯里共约 54.5 mL 盐水</span>
                  <span>{LIQUID_POUR_MAX_ML} mL</span>
                </div>
                <button
                  type="button"
                  className="res-primary res-start res-drive"
                  data-act="pour"
                  disabled={!!s.pourAnim}
                  style={{ ...styles.actBtn, ...(s.pourAnim ? styles.actBtnDim : null), ...(compact ? { padding: '7px 4px', fontSize: 10.8 } : null) }}
                  onClick={startPour}
                >
                  {s.pourAnim ? '⏳ 正在倒入量筒…' : `▶ 把 ${s.pourPlan} mL 盐水倒入量筒`}
                </button>
              </div>
            )}

            {/* 完成：切换样品 */}
            {(s.step === 's-done' || s.step === 'l-done') && (
              <button
                type="button"
                className="res-primary res-start res-switch"
                data-act="switch"
                style={{ ...styles.actBtn, ...(compact ? { padding: '7px 4px', fontSize: 10.8 } : null) }}
                onClick={() => chooseSample(s.sample === 'solid' ? 'liquid' : 'solid')}
              >
                {s.sample === 'solid' ? '▶ 接着测盐水（剩余法）' : '▶ 接着测石块（排水法）'}
              </button>
            )}

            {/* 读数三格（与画布读数卡同源） */}
            <div style={styles.readRow}>
              {[
                {
                  label: '天平读数',
                  value: weighingStep ? `${rightG.toFixed(1)} g` : s.step === 's-record' || s.step === 's-done' ? `m = ${s.mStone != null ? s.mStone.toFixed(1) : '—'} g` : s.sample === 'liquid' && s.m2 != null ? `m₂ = ${s.m2.toFixed(1)} g` : s.sample === 'liquid' && s.m1 != null ? `m₁ = ${s.m1.toFixed(1)} g` : '—',
                  color: C_BLUE,
                },
                { label: '量筒读数', value: cd.v > 0.01 ? `${cd.v.toFixed(1)} mL` : '—', color: C_TEAL },
                {
                  label: '密度 ρ',
                  value: s.trials.length ? `${s.trials[s.trials.length - 1].rho.toFixed(2)} g/cm³` : '—',
                  color: C_ORANGE,
                },
              ].map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {s.trials.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 测量记录（{s.trials.length} 次）</div>
                {s.trials.map((t) => (
                  <div key={t.id} style={styles.recRow}>
                    {t.sample === 'stone' ? (
                      <span>
                        <b style={{ color: C_TEAL }}>石块</b>：m = {t.m.toFixed(1)} g，V₁ = {t.v1.toFixed(1)} mL，V₂ = {t.v2.toFixed(1)} mL → V = {t.volume.toFixed(1)} cm³ → <b style={{ color: C_ORANGE }}>ρ = {t.rho.toFixed(2)} g/cm³</b>
                      </span>
                    ) : (
                      <span>
                        <b style={{ color: C_TEAL }}>盐水</b>：m₁ = {t.m1.toFixed(1)} g，V = {t.v.toFixed(1)} mL，m₂ = {t.m2.toFixed(1)} g → m = {(t.m1 - t.m2).toFixed(1)} g → <b style={{ color: C_ORANGE }}>ρ = {t.rho.toFixed(2)} g/cm³</b>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                ...styles.conclusion,
                ...(conclusion.tone === 'ok' ? null : { background: '#F8FAFC', borderColor: '#DDE5ED', color: '#546E7A' }),
                ...(compact ? { fontSize: 9.2, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
            >
              <b style={{ color: conclusion.tone === 'ok' ? C_GREEN : '#EF6C00' }}>{conclusion.head}</b>
              {conclusion.text}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>口径</b>：托盘天平 200 g（感量 0.2 g；砝码 100/50/20/20/10/5 g，游码 0–5 g），量筒 100 mL（分度 1 mL），烧杯 250 mL（Ø70×95 mm），量筒读数平视凹液面最低处；1 mL = 1 cm³。石块质量 52.0 g、体积 20.0 cm³（ρ = 2.60 g/cm³）；盐水 60.0 g（约 54.5 mL），ρ = 1.10 g/cm³。天平读数按 0.2 g 取整。
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F4F8FC', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 276, flex: '0 0 276px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 7, overflowY: 'auto',
  },
  benchCompact: { width: 214, flex: '0 0 214px', padding: '6px 7px 36px', gap: 5 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal', fontSize: 9, fontWeight: 800,
    padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)', color: '#fff', borderRadius: 10,
    padding: '10px 6px', fontSize: 13, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0, textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  statusBox: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10.2,
    lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  sampleRow: { display: 'flex', gap: 5 },
  sampleBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 4px', fontSize: 10.4,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  },
  sampleOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 6, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '4px 0 2px', cursor: 'pointer', accentColor: '#FB8C00' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.6, color: '#90A4AE', gap: 3 },
  btnRow: { display: 'flex', gap: 5 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '8px 4px', fontSize: 11.6, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3,
  },
  ghostBtn: {
    borderWidth: 1.5, borderStyle: 'solid', borderColor: '#90A4AE', background: '#ECEFF1', color: '#455A64', borderRadius: 8,
    padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
  },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  wGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 },
  wBtn: {
    border: '1px solid #CFD8DC', background: '#fff', color: '#455A64', borderRadius: 6, padding: '5px 2px', fontSize: 10.2,
    fontWeight: 800, cursor: 'pointer', fontFamily: MONO,
  },
  wBtnOn: { border: '1.5px solid #F9A825', background: '#FFF8E1', color: '#8D4E00' },
  balanceLine: { fontSize: 9.4, lineHeight: 1.5, borderRadius: 6, padding: '4px 6px', fontWeight: 700 },
  balanceOk: { background: '#E8F5E9', color: '#2E7D32' },
  balanceNo: { background: '#FFF3E0', color: '#BF360C' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9.6, color: '#455A64', lineHeight: 1.5 },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 10 },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px', fontSize: 10.2, color: '#33691E', lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}