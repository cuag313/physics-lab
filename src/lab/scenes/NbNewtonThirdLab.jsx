import { useEffect, useRef, useState } from 'react'
import {
  PULL_MIN, PULL_MAX, PULL_STEP, PULL_DEFAULT, CART_BODY, BUMPER_L, CART_M_LEVELS, V_LEVELS, V_DEFAULT,
  MAG_D0_DEFAULT, MAG_SLOW, MAG_HALF, DYN_DIV,
  simulateSpring, stateAtSpring, simulateCarts, stateAtCarts, simulateMagnets, stateAtMagnets,
  thirdRecordKey, addThirdRecord, thirdStats, concludeThird,
} from './newtonThirdModel'
import {
  newtonThirdLayout, ntGeom, ntGhostBox, drawNTLightRoom, drawNTSpringApparatus,
  drawNTTrack, drawNTCart, drawNTTag, drawNTForcePair, drawNTForceTimeChart, drawNTForceDistChart,
  drawNTMagnifier, NT_ORDER, NT_PART_NAME, NT_DESK_Y, rr, txt, MONO,
} from './newtonThirdRig'
import { drawECards, drawEStatus, drawEPanel } from './energyRig'
import { FONT } from './densityRig'

const C_RED = '#E0483E'
const C_BLUE = '#2F7FE0'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const SCHEMES = [
  { id: 'spring', name: '① 弹簧对拉', strip: '接触力 · 弹力', title: '弹簧测力计对拉', sub: '0–5 N · 分度值 0.2 N' },
  { id: 'carts', name: '② 小车碰撞', strip: '接触力 · 撞击力', title: '小车碰撞', sub: '光滑长轨 · 弹性碰撞' },
  { id: 'magnet', name: '③ 磁铁互吸', strip: '非接触力 · 磁力', title: '磁铁互吸 / 互斥', sub: '慢动 ×0.5 · 简化模型 F = k/d²' },
]

const INFO = {
  'spring:board': '水平实验板：平放在桌面上，让两只测力计水平对拉、弹簧轴线与拉力在同一直线上',
  'spring:dynA': '弹簧测力计 A（量程 0–5 N、分度值 0.2 N）：提环端在左，挂钩朝右',
  'spring:dynB': '弹簧测力计 B（同规格）：提环端在右、挂钩朝左，与 A 的挂钩勾在一起',
  'spring:hook': '挂钩互扣：B 拉 A 的同时 A 也拉 B —— 这是一对相互作用力',
  'carts:track': '光滑长轨（0–1.2 m，带刻度）：忽略摩擦，碰前、碰后小车都做匀速直线运动',
  'carts:cartA': '小车 A（0.2 kg，蓝色）：放在轨道左侧，以初速 v₀ 向右运动，车头带缓冲弹簧片座',
  'carts:cartB': '小车 B（0.2 或 0.4 kg，橙色）：静止在轨道右侧，等着被 A 撞',
  'carts:bumper': '缓冲弹簧片（自然长 25 mm）：装在 A 车前端，碰撞时压缩再恢复，把撞击力拉长到 0.08 s',
  'magnet:track': '光滑长轨（0–1.2 m，带刻度）：忽略摩擦，两车只受彼此间的磁力',
  'magnet:cartA': '小车 A（0.2 kg，蓝色）：放在轨道中间偏左，车顶放条形磁铁',
  'magnet:cartB': '小车 B（0.2 或 0.4 kg，橙色）：放在轨道中间偏右，车顶放条形磁铁',
  'magnet:magnets': '条形磁铁 ×2（50×20 mm，N 红 S 蓝）：两车各放一条 —— 异名磁极相对相吸、同名磁极相对相斥',
}

function partName(_scheme, key) { return NT_PART_NAME[key] }
function partTip(scheme, key) { return INFO[`${scheme}:${key}`] || '' }

function initState() {
  return {
    phase: 'build', // build | run
    scheme: 'spring', // spring | carts | magnet
    installed: { spring: {}, carts: {}, magnet: {} },
    F: PULL_DEFAULT, fixedA: false,
    mB: 0.4, v0: V_DEFAULT,
    polarity: 'attract', d0: MAG_D0_DEFAULT,
    sub: 'idle', // idle | moving | paused | stopped
    t0: 0, simT: 0, run: null, _pv: null,
    records: [], concluded: false, tone: 'info',
    msg: '按顺序把 4 件器材装上实验台（三个方案各装一次）：① 弹簧测力计对拉 · ② 小车碰撞 · ③ 磁铁互吸/互斥。',
    clock: 0, compact: false,
  }
}

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function beep(freq, dur, gain = 0.05, type = 'sine') {
  try {
    if (!audioCtx) return
    const o = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(gain, audioCtx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur)
    o.connect(g); g.connect(audioCtx.destination)
    o.start(); o.stop(audioCtx.currentTime + dur)
  } catch { /* ignore */ }
}
function tickSound() { beep(1320, 0.05, 0.05, 'triangle') }
function dingSound() { beep(1568, 0.12, 0.06); setTimeout(() => beep(2093, 0.14, 0.05), 80) }

/* ---------------- 模型调用 ---------------- */
function buildRun(s, scheme = s.scheme) {
  if (scheme === 'spring') return simulateSpring({ F: s.F, fixedA: s.fixedA })
  if (scheme === 'carts') return simulateCarts({ mA: 0.2, mB: s.mB, v0: s.v0 })
  return simulateMagnets({ mA: 0.2, mB: s.mB, polarity: s.polarity, d0: s.polarity === 'attract' ? s.d0 : undefined })
}
function getPreview(s) {
  const key = s.scheme === 'spring'
    ? `spring|${s.F}|${s.fixedA ? 1 : 0}`
    : s.scheme === 'carts' ? `carts|${s.mB}|${s.v0}` : `magnet|${s.mB}|${s.polarity}|${s.d0}`
  if (!s._pv || s._pv.key !== key) s._pv = { key, run: buildRun(s) }
  return s._pv.run
}
function fmtSigned(v) { return Math.abs(v) < 1e-9 ? '0.00' : `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}` }

function describe(s) {
  const r = getPreview(s)
  if (r.mode === 'spring') {
    return {
      tone: 'info',
      msg: `当前：F = ${r.F.toFixed(1)} N，${r.fixedA ? 'A 端固定在墙上、只拉 B 端' : 'A、B 两端水平对拉'} → 两表示数 F_A = F_B = ${r.fA.toFixed(1)} N。点「▶ 演示」。`,
    }
  }
  if (r.mode === 'carts') {
    const eq = Math.abs(r.vA1) < 1e-9
    return {
      tone: 'info',
      msg: `当前：A 车 0.20 kg、v₀ = ${r.v0.toFixed(1)} m/s 撞静止的 B 车（${r.mB.toFixed(1)} kg）→ 碰后 v_A′ = ${fmtSigned(r.vA1)} m/s、v_B′ = ${r.vB1.toFixed(2)} m/s（${eq ? '速度交换' : 'A 反弹、B 前进'}）；撞击力峰值 F′ = F = ${r.Fpeak.toFixed(2)} N。点「▶ 演示」。`,
    }
  }
  const ratioTxt = r.mB === r.mA ? '1 : 1' : `${(r.mB / r.mA).toFixed(0)} : 1`
  return {
    tone: 'info',
    msg: r.polarity === 'attract'
      ? `当前：异名磁极相对（N–S），初距 d₀ = ${r.d0.toFixed(2)} m，B 车 ${r.mB.toFixed(1)} kg → 相互吸引靠近；两车受力始终等大反向，位移比 s_A : s_B = ${ratioTxt}（m_B : m_A）。点「▶ 演示」（慢动 ×0.5）。`
      : `当前：同名磁极相对（N–N），B 车 ${r.mB.toFixed(1)} kg → 相互排斥分开到 d = ${r.repelMax.toFixed(2)} m；两车受力始终等大反向。点「▶ 演示」（慢动 ×0.5）。`,
  }
}

function doneMsg(run) {
  if (run.mode === 'spring') {
    return `演示完成：F_A = ${run.fA.toFixed(1)} N、F_B = ${run.fB.toFixed(1)} N —— 两表示数相等、方向相反、同时变化（${run.fixedA ? 'A 端固定只拉 B 端也一样' : '两端对拉'}）。点「📌 记录数据」。`
  }
  if (run.mode === 'carts') {
    const eq = Math.abs(run.vA1) < 1e-9
    return `碰后 v_A′ = ${fmtSigned(run.vA1)} m/s、v_B′ = ${run.vB1.toFixed(2)} m/s（${eq ? '速度交换' : 'A 反弹、B 前进'}）；撞击力 F′ = F = ${run.Fpeak.toFixed(2)} N 等大反向、同时出现同时消失。点「📌 记录数据」。`
  }
  if (run.polarity === 'attract') {
    return `吸到一起：s_A = ${(run.sA * 100).toFixed(2)} cm、s_B = ${(run.sB * 100).toFixed(2)} cm（m_A = 0.20 kg、m_B = ${run.mB.toFixed(1)} kg → m_A·s_A = m_B·s_B），全程受力等大反向。点「📌 记录数据」。`
  }
  return `排斥分开到 d = ${run.repelMax.toFixed(2)} m：s_A = ${(run.sA * 100).toFixed(2)} cm、s_B = ${(run.sB * 100).toFixed(2)} cm，全程受力等大反向。点「📌 记录数据」。`
}

/** 读数卡（画布与 HTML 同源） */
function readCards(S, t) {
  const scheme = S.scheme
  const run = S.run || getPreview(S)
  const tU = S.run ? t : 0
  if (scheme === 'spring') {
    const st = stateAtSpring(run, tU)
    return [
      { k: 'FA', label: 'F_A（A 表示数）', value: st.fA.toFixed(1), color: C_RED, sub: 'N' },
      { k: 'FB', label: 'F_B（B 表示数）', value: st.fB.toFixed(1), color: C_BLUE, sub: 'N' },
      { k: 'F', label: '设定拉力 F', value: S.F.toFixed(1), color: C_ORANGE, sub: 'N' },
      { k: 'rel', label: '关系', value: 'F_A = F_B', color: C_GREEN, sub: '等大 · 反向' },
    ]
  }
  if (scheme === 'carts') {
    const fin = !!S.run && S.sub === 'stopped'
    return [
      { k: 'vA0', label: 'v_A（碰前）', value: run.vA0.toFixed(2), color: C_BLUE, sub: 'm/s' },
      { k: 'vB0', label: 'v_B（碰前）', value: run.vB0.toFixed(2), color: '#E08A2F', sub: 'm/s' },
      { k: 'vA1', label: 'v_A′（碰后）', value: fin ? fmtSigned(run.vA1) : '—', color: C_BLUE, sub: 'm/s' },
      { k: 'vB1', label: 'v_B′（碰后）', value: fin ? run.vB1.toFixed(2) : '—', color: '#E08A2F', sub: 'm/s' },
    ]
  }
  const st = stateAtMagnets(run, tU)
  return [
    { k: 'F', label: '磁力 F（两车等大）', value: st.F.toFixed(2), color: C_ORANGE, sub: 'N · 简化模型' },
    { k: 'd', label: '磁极面间距 d', value: st.d.toFixed(3), color: C_PURPLE, sub: 'm' },
    { k: 'sA', label: 'A 位移 s_A', value: (Math.abs(st.xA - run.xA[0]) * 100).toFixed(1), color: C_BLUE, sub: 'cm' },
    { k: 'sB', label: 'B 位移 s_B', value: (Math.abs(st.xB - run.xB[0]) * 100).toFixed(1), color: '#E08A2F', sub: 'cm' },
  ]
}

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'board') {
    return (
      <svg {...common}>
        <rect x="3" y="25" width="58" height="8" rx="2" fill="#D9C7A5" stroke="#A8926E" strokeWidth="1.2" />
        <path d="M8 29 H56" stroke="#C2AC86" strokeWidth="1.2" />
      </svg>
    )
  }
  if (kind === 'dynA' || kind === 'dynB') {
    const flip = kind === 'dynB'
    return (
      <svg {...common}>
        <g transform={flip ? 'translate(64,0) scale(-1,1)' : undefined}>
          <circle cx="7" cy="22" r="4" fill="none" stroke="#90A4AE" strokeWidth="2" />
          <rect x="11" y="13" width="38" height="18" rx="3" fill="#FDFDF8" stroke="#7F949E" strokeWidth="1.2" />
          <path d="M17 16 V21 M22 16 V19 M27 16 V21 M32 16 V19 M37 16 V21 M42 16 V19" stroke="#263238" strokeWidth="0.9" />
          <path d="M24 15 V29" stroke="#E53935" strokeWidth="1.6" />
          <path d="M49 22 H55" stroke="#6B7C86" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M55 22 a4 4 0 1 0 3 5" fill="none" stroke="#78909C" strokeWidth="1.8" />
        </g>
      </svg>
    )
  }
  if (kind === 'hook') {
    return (
      <svg {...common}>
        <path d="M6 22 H20 a6 6 0 1 0 5 -3" fill="none" stroke="#78909C" strokeWidth="3" strokeLinecap="round" />
        <path d="M58 22 H44 a6 6 0 1 1 -5 -3" fill="none" stroke="#90A4AE" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="22" r="5" fill="none" stroke="#607D8B" strokeWidth="2.2" />
      </svg>
    )
  }
  if (kind === 'track') {
    return (
      <svg {...common}>
        <rect x="3" y="20" width="58" height="7" rx="2" fill="#CFDCE8" stroke="#607D8B" strokeWidth="1.2" />
        <path d="M10 28 V36 M54 28 V36" stroke="#455A64" strokeWidth="3" />
        <path d="M12 23 V25 M20 23 V25 M28 23 V25 M36 23 V25 M44 23 V25 M52 23 V25" stroke="#455A64" strokeWidth="0.9" />
      </svg>
    )
  }
  if (kind === 'cartA' || kind === 'cartB') {
    const c1 = kind === 'cartA' ? '#2F7FE0' : '#E08A2F'
    const c2 = kind === 'cartA' ? '#1B4F9C' : '#A35A12'
    return (
      <svg {...common}>
        <rect x="12" y="14" width="38" height="14" rx="3" fill={c1} stroke={c2} strokeWidth="1.2" />
        <circle cx="21" cy="31" r="5" fill="#263238" /><circle cx="43" cy="31" r="5" fill="#263238" />
        <circle cx="21" cy="31" r="1.8" fill="#B0BEC5" /><circle cx="43" cy="31" r="1.8" fill="#B0BEC5" />
      </svg>
    )
  }
  if (kind === 'bumper') {
    return (
      <svg {...common}>
        <path d="M8 22 l4 -7 l5 14 l5 -14 l5 14 l5 -14 l5 14 l4 -7 H50" fill="none" stroke="#78909C" strokeWidth="2" strokeLinejoin="round" />
        <rect x="50" y="16" width="3" height="12" rx="1" fill="#546E7A" />
        <rect x="4" y="15" width="5" height="14" rx="2" fill="#2F7FE0" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="10" y="14" width="22" height="16" rx="1.5" fill="#E53935" />
      <rect x="32" y="14" width="22" height="16" rx="1.5" fill="#1E88E5" />
      <text x="21" y="26" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">N</text>
      <text x="43" y="26" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">S</text>
    </svg>
  )
}

/* ================================================================== */
/* 画布绘制                                                            */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const order = NT_ORDER[S.scheme]
  const inst = S.installed[S.scheme] || {}
  const n = order.filter((k) => inst[k]).length
  const next = order.find((k) => !inst[k])
  const px = G.panelX; const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 118, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配器材（${n}/${order.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 13, weight: 900 })
  if (next) {
    txt(ctx, `下一件：${partName(S.scheme, next)}`, px + 14, y0 + 44, { color: C_ORANGE, fs: 11.2, weight: 900 })
    const lines = []
    let rest = partTip(S.scheme, next)
    ctx.save(); ctx.font = `700 9.4px ${FONT}`
    while (rest.length && lines.length < 3) {
      let cut = rest.length
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > pw - 32) cut -= 1
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
    ctx.restore()
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 64 + i * 15, { color: '#546E7A', fs: 9.4, weight: 700 }))
  } else {
    txt(ctx, '4 件器材齐了 ✓', px + 14, y0 + 46, { color: C_GREEN, fs: 11.4, weight: 900 })
    txt(ctx, '点下方「▶ 演示」开始。', px + 14, y0 + 66, { color: '#546E7A', fs: 9.4, weight: 700 })
  }
}

function drawGhost(ctx, L, G, box, label, clock) {
  const pulse = 0.55 + 0.45 * Math.sin(clock * 4)
  ctx.save()
  ctx.setLineDash([7, 5])
  ctx.lineDashOffset = -((clock * 16) % 12)
  rr(ctx, box.x, box.y, box.w, box.h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.08 + 0.07 * pulse})`; ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.62 + 0.33 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke()
  ctx.restore()
  ctx.save(); ctx.font = `800 9.6px ${FONT}`
  const tw = ctx.measureText(label).width + 20
  ctx.restore()
  let lx = box.x + box.w + 8
  let ly = Math.max(L.top + 50, box.y + 2)
  if (lx + tw > G.panelX - 6) {
    const lxL = box.x - tw - 8
    if (lxL >= L.left + 6) lx = lxL
    else { lx = Math.max(L.left + 6, Math.min(box.x, G.panelX - tw - 4)); ly = Math.max(L.top + 50, box.y - 28) }
  }
  rr(ctx, lx, ly, tw, 22, 11)
  ctx.fillStyle = 'rgba(255,243,224,0.97)'; ctx.fill()
  ctx.strokeStyle = '#FB8C00'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, label, lx + tw / 2, ly + 11.5, { color: '#E65100', fs: 9.6, weight: 800, align: 'center' })
}

function drawApparatus(ctx, L, G, S, t, building) {
  const scheme = S.scheme
  const inst = S.installed[scheme] || {}
  const run = S.run || getPreview(S)
  const mm = G.mm

  if (scheme === 'spring') {
    const st = stateAtSpring(run, t)
    const reading = building ? 0 : st.fA
    drawNTSpringApparatus(ctx, G, {
      theme: 'light', parts: inst, reading,
      fixedA: S.fixedA, showArrows: !building && reading > 0.001,
    })
    if (!building) {
      txt(ctx, `拉力 F = ${S.F.toFixed(1)} N · ${S.fixedA ? 'A 端固定在墙上，只拉 B 端' : 'A、B 两端水平对拉'}`, G.x0 + G.stageW / 2, NT_DESK_Y + 36, { color: '#5D4037', fs: 8.8, weight: 800, align: 'center' })
      // 刻度放大镜
      const mx = G.stageRight - 40; const my = L.top + 48; const R = 33
      drawNTMagnifier(ctx, mx, my, R, reading)
      txt(ctx, '刻度放大 · 每格 0.2 N', mx, my + R + 11, { color: '#546E7A', fs: 7.8, weight: 800, align: 'center' })
    }
    return
  }

  const isMag = scheme === 'magnet'
  const st = isMag ? stateAtMagnets(run, t) : stateAtCarts(run, t)
  if (inst.track) drawNTTrack(ctx, G, { dark: false })

  // 磁铁方案：初位置参考虚线
  if (isMag && inst.cartA) {
    ctx.save(); ctx.strokeStyle = 'rgba(84,110,122,0.45)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
    for (const x0 of [run.xA[0], run.xB[0]]) {
      const x = G.wx(x0)
      ctx.beginPath(); ctx.moveTo(x, G.yBase - 50 * mm); ctx.lineTo(x, G.yBase); ctx.stroke()
    }
    ctx.restore()
  }

  let bumper = null
  if (!isMag && inst.bumper) bumper = Math.max(0.002, Math.min(BUMPER_L, st.xB - st.xA - CART_BODY))
  if (inst.cartA) {
    drawNTCart(ctx, G, st.xA, { kind: 'A', bumper, magnet: isMag && inst.magnets ? { facing: 'N' } : null })
  }
  if (inst.cartB) {
    drawNTCart(ctx, G, st.xB, { kind: 'B', bumper: null, magnet: isMag && inst.magnets ? { facing: S.polarity === 'attract' ? 'S' : 'N' } : null })
  }

  // 质量标签
  const cartTop = G.yBase - 46 * mm
  const magTop = cartTop - 20 * mm
  const tagBase = isMag && inst.magnets ? magTop : cartTop
  const tagY = tagBase - 44
  if (inst.cartA) drawNTTag(ctx, G.wx(st.xA) - (isMag ? 16 : 0), tagY, 'A 0.2 kg', { bd: '#64B5F6', fg: '#0D47A1', fs: 8.2 })
  if (inst.cartB) drawNTTag(ctx, G.wx(st.xB) + (isMag ? 16 : 0), tagY, `B ${S.mB.toFixed(1)} kg`, { bd: '#FFB74D', fg: '#A35A12', fs: 8.2 })

  // 一对等大反向的力（红 = A 受力，蓝 = B 受力）
  if (!building && st.F > 0.001) {
    const Fref = isMag ? run.Fpeak : run.Fpeak
    const maxLen = Math.min(84, G.stageW * 0.19)
    if (isMag) {
      const ay = magTop - 9
      const xc = G.wx((st.xA + st.xB) / 2)
      if (S.polarity === 'attract') {
        // A 受向右的拉力（红），B 受向左的拉力（蓝）
        drawNTForcePair(ctx, { x: xc, y: ay, F: st.F, Fref, maxLen, colR: C_RED, colL: C_BLUE, labelR: "F′", labelL: 'F', subR: 'B 对 A', subL: 'A 对 B' })
      } else {
        // 排斥：A 受向左的力（红），B 受向右的力（蓝）
        drawNTForcePair(ctx, { x: xc, y: ay, F: st.F, Fref, maxLen, colR: C_BLUE, colL: C_RED, labelR: 'F', labelL: "F′", subR: 'A 对 B', subL: 'B 对 A' })
      }
      // 间距标注（磁极面之间）
      const gxL = G.wx(st.xA + MAG_HALF); const gxR = G.wx(st.xB - MAG_HALF)
      const gy = G.yBase - 8
      if (gxR - gxL > 14) {
        ctx.save(); ctx.strokeStyle = '#6A1B9A'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(gxL, gy); ctx.lineTo(gxR, gy); ctx.stroke()
        ctx.restore()
        txt(ctx, `d = ${st.d.toFixed(3)} m`, (gxL + gxR) / 2, G.yBase - 17, { color: '#6A1B9A', fs: 7.8, weight: 800, align: 'center', font: MONO })
      }
    } else {
      // 碰撞：接触点 = 弹簧片前端 = B 车体前端
      const ay = cartTop - 9
      const xc = G.wx(st.xB - CART_BODY / 2)
      drawNTForcePair(ctx, { x: xc, y: ay, F: st.F, Fref, maxLen, colR: C_BLUE, colL: C_RED, labelR: 'F', labelL: "F′", subR: 'A 对 B', subL: 'B 对 A' })
      txt(ctx, `F′ = F = ${st.F.toFixed(2)} N`, xc, tagY, { color: '#263238', fs: 8.6, weight: 900, align: 'center', font: MONO })
    }
  }
}

function drawStepsMini(ctx, px, y, pw, activeIdx) {
  const steps = [
    '① 选方案 → 按顺序装 4 件器材',
    '② 调参数 → 点「▶ 演示」（可暂停 / 回起点）',
    '③ 读数据 → 点「📌 记录数据」（同参数去重）',
    '④ 三方案各 ≥ 1 组 → 点「✓ 得出结论」',
  ]
  const lh = 12.4
  const h = 15 + steps.length * lh + 5
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 13, { color: '#8A5A00', fs: 9.4, weight: 900 })
  steps.forEach((ln, i) => {
    const on = i === activeIdx
    txt(ctx, ln, px + 12, y + 13 + (i + 1) * lh - 1, { color: on ? C_ORANGE : '#A1887F', fs: 8.5, weight: on ? 900 : 700 })
  })
  return h
}

function drawRecordsMini(ctx, px, y, pw, records) {
  const st = thirdStats(records)
  const rowH = 20
  const h = 19 + 3 * rowH + 4
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表（三方案各 ≥ 1 组）', px + 12, y + 12.5, { color: '#263238', fs: 9.6, weight: 900 })
  txt(ctx, `共 ${records.length} 组`, px + pw - 10, y + 12.5, { color: '#78909C', fs: 8.2, weight: 800, align: 'right' })
  const slots = [
    { on: st.spring >= 1, col: C_RED, name: `方案① 弹簧对拉（${Math.min(st.spring, 1)}/1 组）`, val: st.spring ? `${st.spring} 组 ✓ F_A = F_B` : '待测' },
    { on: st.carts >= 1, col: C_BLUE, name: `方案② 小车碰撞（${Math.min(st.carts, 1)}/1 组）`, val: st.carts ? `${st.carts} 组 ✓ F′ = F` : '待测' },
    { on: st.magnet >= 1, col: C_PURPLE, name: `方案③ 磁铁互吸/斥（${Math.min(st.magnet, 1)}/1 组）`, val: st.magnet ? `${st.magnet} 组 ✓ F′ = F` : '待测' },
  ]
  slots.forEach((sl, i) => {
    const ry = y + 21 + i * rowH
    rr(ctx, px + 7, ry, pw - 14, rowH - 3, 6)
    ctx.fillStyle = sl.on ? 'rgba(232,245,233,0.92)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = sl.on ? '#C8E6C9' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.beginPath(); ctx.arc(px + 15, ry + (rowH - 3) / 2, 2.6, 0, Math.PI * 2); ctx.fillStyle = sl.col; ctx.fill()
    txt(ctx, sl.name, px + 21, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#546E7A', fs: 7.9, weight: 900 })
    txt(ctx, sl.val, px + pw - 12, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#90A4AE', fs: 7.6, weight: 800, align: 'right', font: MONO })
  })
  return h
}

function drawScene(ctx, L, S, clock) {
  const scheme = S.scheme
  const inst = S.installed[scheme] || {}
  const G = ntGeom(L, { scheme })
  const info = SCHEMES.find((x) => x.id === scheme)
  drawNTLightRoom(ctx, L)

  if (S.phase === 'build') {
    drawApparatus(ctx, L, G, S, 0, true)
    const next = NT_ORDER[scheme].find((k) => !inst[k])
    if (next) drawGhost(ctx, L, G, ntGhostBox(G, scheme, next), `点这里安装：${partName(scheme, next)}`, clock)
    drawBuildPanel(ctx, L, G, S)
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  const run = S.run || getPreview(S)
  const t = S.run ? S.simT : 0
  drawApparatus(ctx, L, G, S, t, false)

  /* ----- 左上：时间 + 参数药丸（下移让开 SceneHandle「动手任务」标签） ----- */
  const topY = L.top + (S.compact ? 78 : 48)
  rr(ctx, L.left + 16, topY, 78, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, `t = ${t.toFixed(2)} s`, L.left + 55, topY + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })

  const pTxt = scheme === 'spring'
    ? `F = ${S.F.toFixed(1)} N · ${S.fixedA ? 'A 端固定' : '两端对拉'}`
    : scheme === 'carts'
      ? `m_A = 0.2 kg · m_B = ${S.mB.toFixed(1)} kg · v₀ = ${S.v0.toFixed(1)} m/s`
      : `${S.polarity === 'attract' ? '异名相吸' : '同名相斥'} · m_B = ${S.mB.toFixed(1)} kg${S.polarity === 'attract' ? ` · d₀ = ${run.d0.toFixed(2)} m` : ''} · 慢动 ×0.5`
  ctx.save(); ctx.font = `800 9.2px ${FONT}`
  const tw2 = ctx.measureText(pTxt).width + 22
  ctx.restore()
  rr(ctx, L.left + 100, topY, tw2, 24, 12)
  ctx.fillStyle = 'rgba(106,27,154,0.10)'; ctx.fill()
  ctx.strokeStyle = 'rgba(106,27,154,0.5)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, pTxt, L.left + 111, topY + 12.5, { color: C_PURPLE, fs: 9.2, weight: 900 })

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX; const pw = G.panelW
  let y = L.top + 16
  rr(ctx, px, y, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `📊 ${info.title}`, px + 12, y + 14, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, info.strip, px + pw - 10, y + 14, { color: C_ORANGE, fs: 8.8, weight: 800, align: 'right' })
  txt(ctx, info.sub, px + 12, y + 30, { color: '#78909C', fs: 8.2, weight: 700, font: MONO })
  y += 50

  const cards = readCards(S, t)
  y = drawECards(ctx, px, y, pw, cards)
  y += 7

  if (scheme === 'spring') {
    drawEPanel(ctx, px, y, pw, 84, '🔎 读数要点')
    const tips = [
      '• 示数 = 挂钩一端受到的拉力，不是两端之和',
      `• 分度值 ${DYN_DIV} N：读到 0.2 的整数倍，不估读`,
      '• 两端各受 2 N 对拉 → 每只表都读 2 N',
      '• 一端固定只拉另一端 → 两表示数仍相等',
    ]
    tips.forEach((ln, i) => txt(ctx, ln, px + 12, y + 32 + i * 13.5, { color: '#37474F', fs: 8.2, weight: 700 }))
  } else if (scheme === 'carts') {
    drawNTForceTimeChart(ctx, px, y, pw, 84, run, t)
  } else {
    const stM = stateAtMagnets(run, t)
    drawNTForceDistChart(ctx, px, y, pw, 84, run, stM.d)
  }
  y += 91

  const activeStep = S.sub === 'idle' ? 1 : S.sub === 'moving' || S.sub === 'paused' ? 1 : (S.concluded ? 3 : 2)
  y += drawStepsMini(ctx, px, y, pw, activeStep) + 6
  drawRecordsMini(ctx, px, y, pw, S.records)

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, 'NB 同款 · 三方案：弹簧对拉 / 小车碰撞 / 磁铁互吸 · 1× 真实时间（磁铁慢动 ×0.5）', L.right - 14, L.bottom - 44, { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
function SegRow({ act, name, label, value, disp, options, onPick, disabled, compact }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div style={styles.ctlHead}>
        <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>{label}</span>
        <b style={{ ...styles.ctlVal, color: C_PURPLE, ...(compact ? { fontSize: 8.8 } : null) }}>{disp}</b>
      </div>
      <div style={styles.btnRow}>
        {options.map((o) => {
          const on = o.v === value
          return (
            <button
              key={String(o.v)} type="button" data-act={act} data-val={name} data-v={o.v}
              className={`res-sample${on ? ' is-on' : ''}`}
              style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : { fontSize: 9.8, padding: '5px 2px' }) }}
              disabled={disabled}
              onClick={() => onPick(o.v)}
            >
              {on ? '✓ ' : ''}{o.t}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function NbNewtonThirdLab() {
  const S_ = useRef(null)
  if (!S_.current) S_.current = initState()
  const [, setTick] = useState(0)
  const bump = () => setTick((n) => (n + 1) % 100000)

  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')

    const loop = (now) => {
      const S = S_.current
      const clock = now / 1000
      S.clock = clock
      S.compact = compact
      if (S.phase === 'run' && S.sub === 'moving' && S.run) {
        const run = S.run
        const speed = run.mode === 'magnet' ? MAG_SLOW : 1
        const el = Math.max(0, (clock - S.t0) * speed)
        if (el >= run.tFinish) {
          S.simT = run.tFinish
          S.sub = 'stopped'
          S.tone = 'ok'
          S.msg = doneMsg(run)
          dingSound()
        } else {
          S.simT = el
        }
      }
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const layout = newtonThirdLayout(w, h)
        const sc = layout.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, layout, S, clock)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      const instN = NT_ORDER[S.scheme].filter((k) => S.installed[S.scheme][k]).length
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 8) : 0
      const key = `${S.phase}|${S.scheme}|${instN}|${S.F}|${S.fixedA ? 1 : 0}|${S.mB}|${S.v0}|${S.polarity}|${S.d0}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact])

  /* ---------------- 交互 ---------------- */
  function resetRun(s) {
    s.run = null
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'idle'
    s.concluded = false
  }

  function switchScheme(id) {
    const s = S_.current
    if (s.scheme === id) return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：先点「⏸ 暂停」或等它结束，再切换方案。'
      tickSound(); bump(); return
    }
    s.scheme = id
    resetRun(s)
    const built = NT_ORDER[id].every((k) => s.installed[id][k])
    if (!built) {
      s.phase = 'build'
      const next = NT_ORDER[id].find((k) => !s.installed[id][k])
      s.tone = 'info'
      s.msg = `切换到「${SCHEMES.find((x) => x.id === id).title}」。先把 4 件器材按顺序装好：下一件「${partName(id, next)}」。`
    } else {
      const d = describe(s)
      s.tone = d.tone; s.msg = d.msg
    }
    tickSound(); bump()
  }

  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const scheme = s.scheme
    const order = NT_ORDER[scheme]
    const nextPart = order.find((x) => !s.installed[scheme][x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${partName(scheme, k)}」先等等：要先装「${partName(scheme, nextPart)}」（第 ${order.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    s.installed[scheme][k] = true
    s.tone = 'info'
    s.msg = `已装好「${partName(scheme, k)}」：${partTip(scheme, k)}。`
    tickSound()
    if (order.every((x) => s.installed[scheme][x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
      const d = describe(s)
      s.tone = 'info'
      s.msg = `4 件器材装好了！${d.msg}`
    }
    bump()
  }
  function installNext() {
    const s = S_.current
    const n = NT_ORDER[s.scheme].find((x) => !s.installed[s.scheme][x])
    if (n) installPart(n)
  }

  function resetParams(s, patch, after) {
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      tickSound(); bump(); return
    }
    Object.assign(s, patch)
    resetRun(s)
    const d = describe(s)
    s.tone = d.tone
    s.msg = after ? `${after}　${d.msg}` : d.msg
    tickSound(); bump()
  }

  function setF(vRaw) {
    const s = S_.current
    const F = Math.round(Math.max(PULL_MIN, Math.min(PULL_MAX, vRaw)) * 10) / 10
    if (F === s.F) return
    resetParams(s, { F }, `拉力 F = ${F.toFixed(1)} N。`)
  }

  function setOpt(name, v) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      tickSound(); bump(); return
    }
    if (s[name] === v) { resetParams(s, {}, ''); return }
    let label = ''
    if (name === 'fixedA') label = v ? 'A 端固定在墙上、只拉 B 端。' : '改为 A、B 两端水平对拉。'
    else if (name === 'mB') label = `B 车质量 m_B = ${Number(v).toFixed(1)} kg。`
    else if (name === 'v0') label = `A 车初速度 v₀ = ${Number(v).toFixed(1)} m/s。`
    else if (name === 'polarity') label = v === 'attract' ? '异名磁极相对（N–S）：相互吸引。' : '同名磁极相对（N–N）：相互排斥。'
    else if (name === 'd0') label = `初始磁极面间距 d₀ = ${Number(v).toFixed(2)} m。`
    resetParams(s, { [name]: v }, label)
  }

  function onDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'warn'
      s.msg = '已暂停：点「▶ 继续」接着演示；或点「↺ 回起点」重新设置参数。'
      tickSound(); bump(); return
    }
    if (s.sub === 'paused') {
      const speed = s.run.mode === 'magnet' ? MAG_SLOW : 1
      s.t0 = s.clock - s.simT / speed
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = `继续演示（${s.run.mode === 'magnet' ? '慢动 ×0.5' : '1× 真实时间'}）…`
      beep(880, 0.05, 0.05, 'triangle'); bump(); return
    }
    const run = buildRun(s)
    s.run = run
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    if (run.mode === 'spring') s.msg = `演示中：拉力从 0 缓慢加到 ${run.F.toFixed(1)} N，两只测力计指针同步偏转…`
    else if (run.mode === 'carts') s.msg = `演示中：A 车以 ${run.v0.toFixed(1)} m/s 匀速前进 → 撞上静止的 B 车（接触 0.08 s）→ 碰后分开…`
    else s.msg = `演示中（慢动 ×0.5）：两车由静止只受彼此的磁力 → ${run.polarity === 'attract' ? '相向靠近' : '相背分开'}…`
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    const d = describe(s)
    s.tone = 'info'
    s.msg = `已回到起点。${d.msg}`
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const res = addThirdRecord(s.records, s.run)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    const r = res.rec
    let how = ''
    if (r.mode === 'spring') how = `弹簧对拉 F = ${r.F.toFixed(1)} N：F_A = F_B = ${r.fA.toFixed(1)} N`
    else if (r.mode === 'carts') how = `小车碰撞 m_B = ${r.mB.toFixed(1)} kg、v₀ = ${r.v0.toFixed(1)} m/s：F′ = F = ${r.Fpeak.toFixed(2)} N，v_A′ = ${fmtSigned(r.vA1)} m/s`
    else how = `磁铁${r.polarity === 'attract' ? '互吸' : '互斥'} m_B = ${r.mB.toFixed(1)} kg：s_A = ${(r.sA * 100).toFixed(2)} cm、s_B = ${(r.sB * 100).toFixed(2)} cm，m_A·s_A = m_B·s_B`
    s.tone = 'ok'
    s.msg = `已记录第 ${n} 组：${how}。`
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeThird(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = `✓ ${c.msg}（共 ${s.records.length} 组记录）`
      dingSound()
    } else {
      s.tone = 'warn'
      s.msg = `还不能下结论：${c.msg}。`
      tickSound()
    }
    bump()
  }

  function resetAll() {
    S_.current = initState()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 派生显示 ---------------- */
  const s = S_.current
  const scheme = s.scheme
  const order = NT_ORDER[scheme]
  const inst = s.installed[scheme] || {}
  const nextPart = order.find((k) => !inst[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const tShown = s.run ? s.simT : 0
  const cards = readCards(s, tShown)
  const concl = concludeThird(s.records)
  const stat = thirdStats(s.records)
  const readyConclude = stat.spring >= 1 && stat.carts >= 1 && stat.magnet >= 1 && stat.equalOk
  const already = !!s.run && stopped && s.records.some((r) => r.key === thirdRecordKey(s.run))
  const recDisabled = !stopped
  const rangeDisabled = moving

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = '待演示'; stepTone = C_ORANGE }
    else if (moving) { statusHeading = scheme === 'magnet' ? '演示中（慢动 ×0.5）…' : '演示中…'; stepTone = C_BLUE }
    else if (paused) { statusHeading = '已暂停'; stepTone = C_ORANGE }
    else { statusHeading = '读数完成 · 待记录'; stepTone = C_GREEN }
  }

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}。\n三种方案（弹簧对拉 · 小车碰撞 · 磁铁互吸/斥）的共同点：相互作用的一对力总是大小相等、方向相反、作用在同一条直线上，同时产生、同时消失，分别作用在两个物体上（不能抵消）。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg}。需：方案① 弹簧对拉 ≥ 1 组 + 方案② 小车碰撞 ≥ 1 组 + 方案③ 磁铁互吸/互斥 ≥ 1 组，且每组都满足等大反向（当前共 ${s.records.length} 组）。`,
    }
  })()

  const tipText = `口径：方案① 两只 0–5 N 弹簧测力计（分度值 0.2 N，读数按 0.2 N 取整）水平勾挂对拉或一端固定，示数 = 挂钩一端受到的拉力，两端同时受力时两表示数相等（不是两端之和）；方案② 光滑长轨 1.2 m，A 车 0.2 kg 以 v₀ ∈ {0.4, 0.6, 0.8} m/s 撞静止 B 车 m_B ∈ {0.2, 0.4} kg，弹性碰撞靠前端缓冲弹簧片（自然长 25 mm，接触 0.08 s，半正弦撞击力 F(t) = F_peak·sin(πt/Δt)，F_peak = πJ/(2Δt)），任意时刻 A、B 受撞击力等大反向：F′ = −F；碰后 v_A′ = (m_A−m_B)v₀/(m_A+m_B)、v_B′ = 2m_A·v₀/(m_A+m_B)，动量与动能都守恒；方案③ 非接触磁力简化模型 F = k/d²（k = 6×10⁻⁴ N·m²），异名磁极相对相吸到车体相碰（磁极面间距 d = 25 mm），同名磁极相对相斥到 d = 0.20 m，两车质心不动：m_A·s_A = m_B·s_B、a_A : a_B = m_B : m_A（慢动 ×0.5，绝对牛顿数仅为简化示意）；三种方案记录需各 ≥ 1 组且全部满足等大反向（equalOk）才能得出结论；同参数不重复记录。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 牛顿第三定律' : '🧰 牛顿第三定律实验台'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : 'NB 同款 · 三方案'}</span>
        </div>

        {/* 方案切换 */}
        <div style={styles.btnRow} data-role="schemes">
          {SCHEMES.map((sc) => {
            const on = sc.id === scheme
            return (
              <button
                key={sc.id} type="button" data-act="scheme" data-val={sc.id}
                className={`res-sample${on ? ' is-on' : ''}`}
                style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), flex: '1 1 30%', ...(compact ? { fontSize: 9, padding: '4px 1px' } : { fontSize: 9.8, padding: '5px 2px' }) }}
                onClick={() => switchScheme(sc.id)}
                title={sc.strip}
              >
                {sc.name}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr 1fr 1fr' } : null) }} data-role="parts">
              {order.map((k) => {
                const on = !!inst[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${partName(scheme, k)}：${partTip(scheme, k)}`}
                  >
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{partName(scheme, k)}{on ? ' ✓' : ''}</span>
                    {isNext && <em style={styles.palBadge}>点我</em>}
                  </button>
                )
              })}
            </div>
            <button
              type="button" className="res-primary res-start" data-act="build"
              style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
              onClick={installNext}
            >
              ▶ 装 下一件：{nextPart ? partName(scheme, nextPart) : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            {/* 参数 */}
            <div style={styles.ctlBox}>
              {scheme === 'spring' && (
                <>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>🎚 拉力 F</span>
                    <b style={{ ...styles.ctlVal, color: C_ORANGE, ...(compact ? { fontSize: 8.8 } : null) }}>{s.F.toFixed(1)} N</b>
                  </div>
                  <input
                    type="range" data-act="slider" data-val="F" aria-label="拉力 F"
                    min={PULL_MIN} max={PULL_MAX} step={PULL_STEP} value={s.F} disabled={rangeDisabled}
                    onChange={(ev) => setF(parseFloat(ev.target.value))}
                    style={{ ...styles.range, accentColor: C_ORANGE }}
                  />
                  <button
                    type="button" data-act="opt" data-val="fixedA" aria-pressed={s.fixedA}
                    className={`res-sample${s.fixedA ? ' is-on' : ''}`}
                    style={{ ...styles.surfBtn, ...(s.fixedA ? styles.surfOn : null), ...(compact ? { fontSize: 8.8, padding: '4px 2px' } : null) }}
                    onClick={() => setOpt('fixedA', !s.fixedA)}
                  >
                    {s.fixedA ? '✓ ' : ''}A 端固定在墙上（只拉 B）
                  </button>
                </>
              )}
              {scheme === 'carts' && (
                <>
                  <SegRow act="opt" name="mB" label="🏎 B 车质量 m_B（A 车 0.2 kg）" value={s.mB} disp={`${s.mB.toFixed(1)} kg`} compact={compact} disabled={moving}
                    options={CART_M_LEVELS.map((m) => ({ v: m, t: `${m.toFixed(1)} kg` }))} onPick={(v) => setOpt('mB', v)} />
                  <SegRow act="opt" name="v0" label="🚀 A 车初速度 v₀" value={s.v0} disp={`${s.v0.toFixed(1)} m/s`} compact={compact} disabled={moving}
                    options={V_LEVELS.map((v) => ({ v, t: `${v.toFixed(1)} m/s` }))} onPick={(v) => setOpt('v0', v)} />
                </>
              )}
              {scheme === 'magnet' && (
                <>
                  <SegRow act="opt" name="polarity" label="🧲 磁极关系" value={s.polarity} disp={s.polarity === 'attract' ? '异名相对（吸）' : '同名相对（斥）'} compact={compact} disabled={moving}
                    options={[{ v: 'attract', t: '异名相对（吸）' }, { v: 'repel', t: '同名相对（斥）' }]} onPick={(v) => setOpt('polarity', v)} />
                  <SegRow act="opt" name="mBm" label="🏎 B 车质量 m_B（A 车 0.2 kg）" value={s.mB} disp={`${s.mB.toFixed(1)} kg`} compact={compact} disabled={moving}
                    options={CART_M_LEVELS.map((m) => ({ v: m, t: `${m.toFixed(1)} kg` }))} onPick={(v) => setOpt('mB', v)} />
                  {s.polarity === 'attract' && (
                    <SegRow act="opt" name="d0" label="📏 初始间距 d₀" value={s.d0} disp={`${s.d0.toFixed(2)} m`} compact={compact} disabled={moving}
                      options={[0.08, 0.12].map((d) => ({ v: d, t: `${d.toFixed(2)} m` }))} onPick={(v) => setOpt('d0', v)} />
                  )}
                </>
              )}
            </div>

            {/* 播放控制 */}
            <div style={styles.btnRow}>
              <button
                type="button" className="res-primary res-start res-drive" data-act="drive"
                style={{ ...styles.startBtn, flex: '2 1 60%', ...(compact ? { padding: '6px 4px', fontSize: 11 } : { padding: '8px 6px', fontSize: 12.4 }) }}
                onClick={onDrive}
              >
                {moving ? '⏸ 暂停' : paused ? '▶ 继续' : stopped ? '▶ 再演示' : '▶ 演示'}
              </button>
              <button
                type="button" className="res-primary res-start" data-act="rewind"
                style={{ ...styles.actBtn, flex: '1 1 30%', ...(compact ? { padding: '6px 2px', fontSize: 10 } : { padding: '8px 4px', fontSize: 11 }) }}
                onClick={onRewind}
              >
                ↺ 回起点
              </button>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="record" disabled={recDisabled}
              style={{ ...styles.actBtn, ...(recDisabled ? styles.actBtnDim : (already ? { borderColor: '#00897B', background: '#E0F2F1', color: '#00695C' } : { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' })), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? '✓ 这组已记录（换参数再测）' : '📌 记录数据'}
            </button>

            <div className="res-readrow" style={{ ...styles.readRow, ...(compact ? { gridTemplateColumns: '1fr 1fr', gap: 3 } : null) }}>
              {cards.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.4 : 10.6, fontFamily: MONO }}>{c.value}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · ①{s.records.filter((r) => r.mode === 'spring').length} ②{s.records.filter((r) => r.mode === 'carts').length} ③{s.records.filter((r) => r.mode === 'magnet').length}）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: r.mode === 'spring' ? C_RED : r.mode === 'carts' ? C_BLUE : C_PURPLE }}>
                      {i + 1}. {r.mode === 'spring'
                        ? `弹簧对拉 F=${r.F.toFixed(1)} N${r.fixedA ? '（A 固定）' : ''} → F_A=F_B=${r.fA.toFixed(1)} N ✓`
                        : r.mode === 'carts'
                          ? `小车碰撞 m_B=${r.mB.toFixed(1)} kg·v₀=${r.v0.toFixed(1)} → v_A′=${fmtSigned(r.vA1)} v_B′=${r.vB1.toFixed(2)}；F′=F=${r.Fpeak.toFixed(2)} N ✓`
                          : `磁铁${r.polarity === 'attract' ? '互吸' : '互斥'} m_B=${r.mB.toFixed(1)}·d₀=${r.d0.toFixed(2)} → s_A=${(r.sA * 100).toFixed(2)} s_B=${(r.sB * 100).toFixed(2)} cm；m_A·s_A=m_B·s_B ✓`}
                    </b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(readyConclude ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : null), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(conclusionView.tone === 'ok' ? styles.concOk : styles.concPart),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={s.concluded && concl.done ? '1' : '0'}
            >
              <b style={{ color: conclusionView.tone === 'ok' ? C_GREEN : C_ORANGE }}>{conclusionView.head}</b>
              {conclusionView.text}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>口径</b>：{tipText}
              </div>
            )}
          </>
        )}

        <button type="button" className="res-reset" data-act="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重置本台</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 样式（与 NbNewtonFirstLab 同一套实验台外观）                         */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#EAF1F8', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  paneStack: { flex: '0 0 auto', height: 260 },
  canvasWrap: { position: 'relative', width: '100%', height: '100%' },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'default', touchAction: 'manipulation' },
  bench: {
    width: 286, flex: '0 0 286px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 6, overflowY: 'auto',
  },
  benchCompact: { width: 222, flex: '0 0 222px', padding: '6px 7px 36px', gap: 5 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 9.2, color: '#90A4AE', whiteSpace: 'nowrap', flexShrink: 0 },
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
    color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal', fontSize: 9, fontWeight: 800,
    padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)', color: '#fff', borderRadius: 10,
    padding: '10px 6px', fontSize: 13, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0, textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  statusBox: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px', fontSize: 10.2,
    lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 5px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  range: { width: '100%', height: 16, margin: 0, cursor: 'pointer' },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: '1 1 40%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 10.2,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOn: { border: '1.5px solid #6A1B9A', background: '#F3E5F5', color: '#6A1B9A', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}