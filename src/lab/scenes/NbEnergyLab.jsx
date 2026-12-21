/**
 * NbEnergyLab.jsx — Tab2「自己动手」验证机械能守恒定律（高中力学 · 必修二）
 *
 * 对标 NB（NOBOOK「验证机械能守恒定律」）+ 人教 2019 必修二 P95–97：
 *   装配 6 件（铁架台 → 打点计时器 → 学生电源 → 纸带 → 重锤 → 毫米刻度尺）
 *   → 选重锤 100 / 200 / 300 g → 🔌 接通电源 → ✋ 释放纸带（须先通电，否则拦错）
 *   → 重锤拖着纸带下落 1.15 s 慢放（真实 0.24 s，非真实时间），50 Hz 点迹锚在限位孔生成
 *   → ✂ 取下纸带 → 放大读数条（横向纸带 + 毫米刻度尺）点选 A、B 两计数点
 *   → 4 张读数卡 s_A、s_B、Δh、v_A / v_B → 📌 计算并记录（同重锤 + 同区间去重）
 *   → ≥3 组合格记录 → ✓ 得出结论（data-done="1"）
 * 口径全部来自 energyModel.js；画法来自 energyRig.js（纵 500 设计高、横 ≥640 自适应）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  G, T_DOT, TAPE_DOTS, TOL_PCT, MIN_TRIALS, MASSES, MASS_DEFAULT,
  accelOf, makeTape, analyzePair, pickReason, addTrial, concludeEnergy,
} from './energyModel'
import {
  energyLayout, eGeom, eGhostBox, E_PARTS, E_PART_NAME,
  drawEnergyRoom, drawEnergyApparatus, drawTapeStrip, stripGeom, stripPick,
  drawECards, drawEnergyCompare, drawEStatus,
} from './energyRig'
import { rr, txt, FONT, MONO } from './densityRig'

const C_RED = '#C62828'
const C_ORANGE = '#E65100'
const C_BLUE = '#1565C0'
const C_GREEN = '#2E7D32'
const C_TEAL = '#00897B'
const C_PURPLE = '#6A1B9A'

const ORDER = E_PARTS
const T_TOTAL = (TAPE_DOTS - 1) * T_DOT // 0.24 s 真实下落
const T_RUN = 1.15 // 画面慢放 1.15 s（≈4.8×）
const SLOW_X = (T_RUN / T_TOTAL).toFixed(1)

const INFO = {
  stand: { name: '铁架台', tip: '带铁夹，立在实验桌上，把打点计时器固定在上方' },
  ticker: { name: '打点计时器', tip: '接 50 Hz 交流电，每 0.02 s 打一个点，限位孔朝上' },
  supply: { name: '学生电源', tip: '红、黑两根导线接到计时器的两个接线柱（4–6 V 交流）' },
  tape: { name: '纸带', tip: '穿过计时器限位孔，上端露出、下端用夹子固定重锤' },
  weight: { name: '重锤', tip: '质量大、体积小，拖动纸带自由下落（可换 100 / 200 / 300 g）' },
  ruler: { name: '毫米刻度尺', tip: '读数到 0.1 mm（放大读数条上点选 A、B 两点）' },
}
const ALL_ON = { stand: true, ticker: true, supply: true, tape: true, weight: true, ruler: true }

function initState() {
  return {
    phase: 'build', // build | run | tape
    installed: {},
    massG: MASS_DEFAULT,
    sub: 'idle', // idle | powered | moving | stopped
    powered: false,
    t0: 0,
    simT: 0,
    disp: 0,
    A: null,
    B: null,
    records: [],
    concluded: false,
    tone: 'info',
    msg: '把 6 件器材按顺序装好：铁架台 → 打点计时器 → 学生电源 → 纸带 → 重锤 → 毫米刻度尺。',
    clock: 0,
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

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="12" y="36" width="40" height="5" rx="2" fill="#37474F" />
        <rect x="30" y="4" width="4" height="33" rx="1.5" fill="#B0BEC5" stroke="#607D8B" strokeWidth="0.8" />
        <rect x="27" y="2" width="10" height="4" rx="2" fill="#CFD8DD" />
      </svg>
    )
  }
  if (kind === 'ticker') {
    return (
      <svg {...common}>
        <rect x="14" y="12" width="36" height="22" rx="3" fill="#C9D2D9" stroke="#5E6B76" strokeWidth="1" />
        <rect x="20" y="8" width="5" height="6" rx="1.2" fill="#E53935" />
        <rect x="36" y="8" width="5" height="6" rx="1.2" fill="#1C1F22" />
        <circle cx="32" cy="24" r="6" fill="#2F363C" stroke="#90A4AE" strokeWidth="1" />
        <circle cx="32" cy="24" r="2" fill="#FFD54F" />
      </svg>
    )
  }
  if (kind === 'supply') {
    return (
      <svg {...common}>
        <rect x="12" y="5" width="40" height="30" rx="3.5" fill="#D3DBE1" stroke="#6F7C87" strokeWidth="1" />
        <rect x="16" y="9" width="32" height="18" rx="2" fill="#23282D" />
        <circle cx="42" cy="18" r="4" fill="#546E7A" stroke="#0F1418" strokeWidth="0.8" />
        <circle cx="22" cy="34" r="2.4" fill="#E53935" />
        <circle cx="32" cy="34" r="2.4" fill="#1C1F22" />
        <circle cx="38" cy="13.5" r="1.6" fill="#7CFF9B" />
      </svg>
    )
  }
  if (kind === 'tape') {
    return (
      <svg {...common}>
        <rect x="28" y="2" width="8" height="40" rx="1.4" fill="#F7F4EC" stroke="#A79F8C" strokeWidth="1" />
        <circle cx="32" cy="9" r="1.4" fill="#3A3F45" /><circle cx="32" cy="15" r="1.4" fill="#3A3F45" />
        <circle cx="32" cy="22" r="1.4" fill="#3A3F45" /><circle cx="32" cy="30" r="1.4" fill="#3A3F45" />
      </svg>
    )
  }
  if (kind === 'weight') {
    return (
      <svg {...common}>
        <path d="M32 10V4" stroke="#B0BEC5" strokeWidth="2" />
        <rect x="26" y="10" width="12" height="6" rx="1.5" fill="#B0BEC5" stroke="#607D8B" strokeWidth="0.8" />
        <rect x="21" y="17" width="22" height="22" rx="4" fill="#D5DDE3" stroke="#607D8B" strokeWidth="1" />
        <rect x="25" y="20" width="3" height="15" rx="1.5" fill="#FFFFFF" opacity="0.7" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="45" y="3" width="10" height="38" rx="1.5" fill="#E7EDF1" stroke="#7F8C99" strokeWidth="1" />
      <path d="M45 8h-4M45 12h-3M45 16h-4M45 20h-3M45 24h-4M45 28h-3M45 32h-4M45 36h-3" stroke="#37474F" strokeWidth="1" />
    </svg>
  )
}

/* ---------------- 文字折行 ---------------- */
function wrapLines(ctx, text, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const out = []
  String(text).split('\n').forEach((para) => {
    let line = ''
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch } else line += ch
    }
    if (line) out.push(line)
  })
  ctx.restore()
  return out
}

/* ---------------- 画布绘制 ---------------- */
function drawBanner(ctx, L, title, sub) {
  const y0 = L.top + 48 // 让开左上角「动手任务」标签
  rr(ctx, L.left + 14, y0, L.W - 28, 46, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, L.left + 28, y0 + 16, { color: '#263238', fs: 13.2, weight: 900 })
  if (sub) txt(ctx, sub, L.left + 28, y0 + 33, { color: C_ORANGE, fs: 9.8, weight: 800 })
}

function drawScene(ctx, L, S, clock) {
  const G0 = eGeom(L)
  const massG = S.massG
  const tape = makeTape({ massG })
  const a = accelOf({ massG })
  if (S.phase === 'build') {
    drawEnergyRoom(ctx, L)
    const built = { stand: false, ticker: false, supply: false, tape: false, weight: false, ruler: false }
    ORDER.forEach((k) => { built[k] = !!S.installed[k] })
    drawEnergyApparatus(ctx, L, { parts: built, powered: false, disp: 0, dots: [], massG, clock })
    const next = ORDER.find((k) => !S.installed[k])
    const n = ORDER.filter((k) => S.installed[k]).length
    if (next) {
      const box = eGhostBox(L, next)
      // 亮虚线框 + 手形图标 + 「点这里安装」
      const pulse = 0.55 + 0.45 * Math.sin(clock * 4)
      ctx.save()
      ctx.setLineDash([7, 5])
      ctx.lineDashOffset = -((clock * 16) % 12)
      rr(ctx, box.x, box.y, box.w, box.h, 9)
      ctx.fillStyle = `rgba(255,152,0,${0.08 + 0.07 * pulse})`; ctx.fill()
      ctx.strokeStyle = `rgba(230,81,0,${0.62 + 0.33 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke()
      ctx.restore()
      // 标签药丸放在框右侧（窄框放不下时自动下移）
      const label = `点这里安装：${E_PART_NAME[next]}`
      ctx.save()
      ctx.font = `800 9.6px ${FONT}`
      const tw = ctx.measureText(label).width + 20
      let lx = box.x + box.w + 8
      if (lx + tw > L.right - 10) lx = box.x - tw - 8
      const ly = Math.max(L.top + 104, box.y + 6)
      rr(ctx, lx, ly, tw, 22, 11)
      ctx.fillStyle = 'rgba(255,243,224,0.97)'; ctx.fill()
      ctx.strokeStyle = '#FB8C00'; ctx.lineWidth = 1.1; ctx.stroke()
      ctx.restore()
      txt(ctx, label, lx + tw / 2, ly + 11.5, { color: '#E65100', fs: 9.6, weight: 800, align: 'center' })
    }
    drawBanner(ctx, L, `🧰 装配器材（${n}/${ORDER.length}）`, next ? `下一件：${INFO[next].name} — ${INFO[next].tip}` : '器材齐了')
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  if (S.phase === 'run') {
    const on = S.powered || S.sub === 'moving'
    const shown = S.sub === 'idle' ? [] : tape.dots.filter((d) => d.s <= S.disp + 1e-6).map((d) => ({ i: d.i, s: d.s, big: false }))
    drawEnergyApparatus(ctx, L, {
      parts: ALL_ON, powered: on, disp: S.disp, dots: shown, massG, clock,
      hand: S.sub === 'idle' || S.sub === 'powered',
    })
    // 右侧读数
    const tNow = S.sub === 'idle' ? 0 : S.simT
    const hNow = S.sub === 'idle' ? 0 : S.disp
    const vNow = a * tNow
    const m = massG / 1000
    const dEp = G * hNow
    const dEk = 0.5 * vNow * vNow
    const errPct = dEp > 1e-6 ? ((dEp - dEk) / dEp) * 100 : 0
    const px = G0.panelX
    const pw = G0.panelW
    let y = L.top + 16
    rr(ctx, px, y, pw, 42, 11)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
    ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
    txt(ctx, '📊 实时读数', px + 12, y + 14, { color: '#263238', fs: 11.4, weight: 900 })
    txt(ctx, `重锤 ${massG} g · a = ${a.toFixed(3)} m/s²`, px + pw - 10, y + 14, { color: C_BLUE, fs: 8.6, weight: 800, align: 'right', font: MONO })
    txt(ctx, `阻力合力 F_f = 0.054 N → a = g − F_f/m`, px + 12, y + 30, { color: '#78909C', fs: 8.4, weight: 700 })
    y += 50
    y = drawECards(ctx, px, y, pw, [
      { label: '下落时间 t', value: `${tNow.toFixed(3)} s`, color: C_BLUE, sub: 'T = 0.02 s' },
      { label: '下落高度 h', value: `${(hNow * 100).toFixed(2)} cm`, color: C_ORANGE, sub: '自释放点' },
      { label: '势能减少 mgh', value: `${(m * dEp).toFixed(3)} J`, color: C_TEAL, sub: '每 kg: ' + dEp.toFixed(3) },
      { label: '动能增加 ½mv²', value: `${(m * dEk).toFixed(3)} J`, color: C_PURPLE, sub: `v = ${vNow.toFixed(3)} m/s` },
    ])
    y += 8
    drawEnergyCompare(ctx, px, y, pw, {
      pair: dEp > 1e-4 ? { dEp, dEk, errPct } : null,
      pass: Math.abs(errPct) <= TOL_PCT,
    })
    y += 72
    // 步骤提示卡（高度按行数算：标题 + 4 行 + 上下留白，末行不再溢出卡片）
    const steps = ['① 先接通电源：计时器 50 Hz 振动打点', '② 待打点稳定，再释放纸带（顺序不能反）', '③ 重锤带着纸带自由下落，纸带留下点迹', '④ 取下纸带：点选 A、B 两点 → 算 v → 记录']
    const stepLH = 12.4
    const stepH = 16 + steps.length * stepLH + 6
    rr(ctx, px, y, pw, stepH, 11)
    ctx.fillStyle = 'rgba(255,248,231,0.95)'; ctx.fill()
    ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
    txt(ctx, '🧭 操作顺序', px + 12, y + 15, { color: '#8A5A00', fs: 9.6, weight: 900 })
    steps.forEach((ln, i) => {
      const on2 = (S.sub === 'idle' && i === 0) || (S.sub === 'powered' && i === 1) || (S.sub === 'moving' && i === 2) || (S.sub === 'stopped' && i === 3)
      txt(ctx, ln, px + 12, y + 15 + (i + 1) * stepLH - 1.4, { color: on2 ? '#E65100' : '#A1887F', fs: 8.6, weight: on2 ? 900 : 700 })
    })
    drawEStatus(ctx, L, S.msg, S.tone)
    // 口径脚注放在状态条上方一行（状态条在 bottom−34..−10，长消息会横向盖住同一行的脚注）
    txt(ctx, `50 Hz · T = 0.02 s · 画面慢放 ${SLOW_X}×（非真实时间）· 阻力 F_f = 0.054 N`, L.right - 14, L.bottom - 44, { color: '#B0BEC5', fs: 7.8, weight: 700, align: 'right' })
    return
  }

  // ---------------- tape 读数 ----------------
  drawEnergyRoom(ctx, L)
  const px = G0.panelX
  const pw = G0.panelW
  const lx = L.left + 16
  const lw = px - 12 - lx
  const sw = Math.min(lw, 330)
  const sy = L.top + (S.compact ? 78 : 40) // 让开左上角「动手任务」标签（手机横屏标签占位更大）
  const geom = stripGeom({ x: lx, y: sy, w: sw, tape })
  S.geom = geom
  const pairRes = pickReason(tape, S.A, S.B)
  const pair = pairRes.ok ? pairRes.pair : null
  drawTapeStrip(ctx, geom, {
    tape, A: S.A, B: S.B, showMarks: true,
    title: `纸带读数（重锤 ${massG} g · 放大）`,
    hint: S.A == null ? '点选点 A（不能用首末点）' : S.B == null ? '再点选点 B（间距 ≥ 5 cm）' : pair ? `Δh = ${pair.dhCm.toFixed(2)} cm ✓` : pairRes.reason,
    hintTone: pair ? C_GREEN : (S.A != null && S.B != null ? C_RED : '#607D8B'),
  })
  const pairSafe = pair || (S.A != null && S.B != null ? analyzePair(tape, Math.min(S.A, S.B), Math.max(S.A, S.B)) : null)
  let cy = sy + geom.cardH
  cy = drawECards(ctx, lx, cy, sw, [
    { label: 's_A（点 A）', value: S.A == null ? '—' : `${tape.dots[S.A].s.toFixed(4)} m`, color: C_BLUE, sub: S.A == null ? '' : `${(tape.dots[S.A].s * 100).toFixed(2)} cm` },
    { label: 's_B（点 B）', value: S.B == null ? '—' : `${tape.dots[S.B].s.toFixed(4)} m`, color: C_ORANGE, sub: S.B == null ? '' : `${(tape.dots[S.B].s * 100).toFixed(2)} cm` },
    { label: 'v_A（中间时刻）', value: pairSafe ? `${pairSafe.vA.toFixed(3)} m/s` : '—', color: C_TEAL, sub: '中间时刻法' },
    { label: 'v_B（中间时刻）', value: pairSafe ? `${pairSafe.vB.toFixed(3)} m/s` : '—', color: C_PURPLE, sub: '中间时刻法' },
  ])
  // 公式卡
  cy += 8
  const fx = lx
  const fw = sw
  const lines = pairSafe
    ? [
      `v_A = (s${S.A != null && S.A > 0 ? S.A + 1 : '…'} − s${S.A != null && S.A > 0 ? S.A - 1 : '…'}) / (2T) = ${pairSafe.vA.toFixed(3)} m/s`,
      `v_B = (s${S.B != null && S.B > 0 ? S.B + 1 : '…'} − s${S.B != null && S.B > 0 ? S.B - 1 : '…'}) / (2T) = ${pairSafe.vB.toFixed(3)} m/s`,
      `Δh = s_B − s_A = ${pairSafe.dhCm.toFixed(2)} cm`,
      `ΔEp/m = g·Δh = ${pairSafe.dEp.toFixed(3)} J/kg`,
      `ΔEk/m = ½(v_B² − v_A²) = ${pairSafe.dEk.toFixed(3)} J/kg`,
      `误差 = (ΔEp − ΔEk)/ΔEp = ${pairSafe.errPct.toFixed(2)}% ${pairSafe.pass ? '✓ 合格' : '✗ 超 5%'}`,
    ]
    : ['① 在放大纸带上点选两个“内部”计数点 A、B（首末点不行）', '② 中间时刻法求速度：v = (s_后 − s_前) / (2T)，T = 0.02 s', '③ 比较 ΔEp = mgh 与 ΔEk = ½mv_B² − ½mv_A²（m 约去）']
  rr(ctx, fx, cy, fw, 14 + lines.length * 11.4, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = pairSafe ? (pairSafe.pass ? '#A5D6A7' : '#EF9A9A') : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  lines.forEach((ln, i) => {
    txt(ctx, ln, fx + 10, cy + 13 + i * 11.4, { color: i === lines.length - 1 ? (pairSafe ? (pairSafe.pass ? C_GREEN : C_RED) : '#546E7A') : '#37474F', fs: 8.2, weight: 800, font: MONO })
  })
  // 对比条
  drawEnergyCompare(ctx, lx, L.bottom - 106, sw, { pair: pairSafe, pass: !!pairSafe && pairSafe.pass })

  // 右侧：记录表 + 结论
  const rx = px
  let ry = L.top + 22
  rr(ctx, rx, ry, pw, 40, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表', rx + 12, ry + 13, { color: '#263238', fs: 11, weight: 900 })
  txt(ctx, `合格 ${S.records.filter((r) => r.pass).length} / 需 ${MIN_TRIALS} 组`, rx + pw - 10, ry + 13, { color: S.records.filter((r) => r.pass).length >= MIN_TRIALS ? C_GREEN : C_ORANGE, fs: 8.8, weight: 800, align: 'right' })
  txt(ctx, '同一重锤 + 同一区间不重复计数 · 允许 ±5%', rx + 12, ry + 29, { color: '#90A4AE', fs: 8.2, weight: 700 })
  ry += 48
  if (!S.records.length) {
    txt(ctx, '还没有记录：选好 A、B 两点后点「📌 计算并记录」', rx + 12, ry + 14, { color: '#90A4AE', fs: 8.8, weight: 700 })
  } else {
    S.records.forEach((r, i) => {
      const lineY = ry + i * 30
      rr(ctx, rx, lineY, pw, 26, 7)
      ctx.fillStyle = r.pass ? 'rgba(232,245,233,0.9)' : 'rgba(255,235,238,0.9)'; ctx.fill()
      ctx.strokeStyle = r.pass ? '#C8E6C9' : '#FFCDD2'; ctx.lineWidth = 1; ctx.stroke()
      txt(ctx, `#${i + 1}  ${r.massG} g ｜ 点 ${r.A}–${r.B} ｜ Δh ${r.dhCm.toFixed(2)} cm`, rx + 8, lineY + 9, { color: '#37474F', fs: 8.2, weight: 800, font: MONO })
      txt(ctx, `ΔEp ${r.dEp.toFixed(3)}   ΔEk ${r.dEk.toFixed(3)} J/kg   误差 ${r.errPct.toFixed(2)}% ${r.pass ? '✓' : '✗ 超差'}`, rx + 8, lineY + 20, { color: r.pass ? C_GREEN : C_RED, fs: 8.2, weight: 800, font: MONO })
    })
    ry += S.records.length * 30 + 4
  }
  // 结论卡
  ry = Math.max(ry + 6, L.bottom - 150)
  const concl = concludeEnergy(S.records)
  const shown = S.concluded
  rr(ctx, rx, Math.min(ry, L.bottom - 150), pw, 112, 11)
  ctx.fillStyle = shown && concl.done ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = shown && concl.done ? '#81C784' : '#DDE5ED'; ctx.lineWidth = 1.2; ctx.stroke()
  const cyy = Math.min(ry, L.bottom - 150)
  txt(ctx, shown && concl.done ? '✅ 实验结论' : '💡 结论区', rx + 12, cyy + 14, { color: shown && concl.done ? C_GREEN : '#546E7A', fs: 9.8, weight: 900 })
  const text = shown && concl.done
    ? `${concl.msg}\n共 ${S.records.length} 组记录（合格 ${concl.passN} 组）。阻力做负功，所以 ΔEk 略小于 ΔEp；质量 m 已约去，不必测量。`
    : (concl.msg + `。已合格 ${concl.passN} 组，目标 ≥ ${MIN_TRIALS} 组。`)
  const wl = wrapLines(ctx, text, pw - 24, 8.8)
  wl.slice(0, 8).forEach((ln, i) => txt(ctx, ln, rx + 12, cyy + 31 + i * 11.2, { color: shown && concl.done ? '#1B5E20' : '#546E7A', fs: 8.8, weight: 700 }))
  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, `放大读数条 1 mm = ${(geom.scale / 1000).toFixed(2)} px · 画面慢放 ${SLOW_X}×`, L.right - 14, L.top + 14, { color: '#B0BEC5', fs: 7.8, weight: 700, align: 'right' })
}

export default function NbEnergyLab() {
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
  const LRef = useRef(energyLayout(700, 540))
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
      if (S.phase === 'run' && S.sub === 'moving') {
        const el = clock - S.t0
        const p = Math.min(1, el / T_RUN)
        S.simT = p * T_TOTAL
        S.disp = 0.5 * accelOf({ massG: S.massG }) * S.simT * S.simT
        if (p >= 1) {
          const tape = makeTape({ massG: S.massG })
          S.disp = tape.dots[TAPE_DOTS - 1].s
          S.sub = 'stopped'
          S.powered = false
          S.tone = 'ok'
          S.msg = '纸带打好了 ✓ 重锤已落地。点「✂ 取下纸带」到放大读数条上点选 A、B 两个计数点。'
          dingSound()
        }
      }
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const layout = energyLayout(w, h)
        LRef.current = layout
        const sc = layout.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        drawScene(ctx, layout, S, clock)
        ctx.restore()
      }
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 200) : 0
      const key = `${S.phase}|${Object.values(S.installed).filter(Boolean).length}|${S.massG}|${S.sub}|${S.A}|${S.B}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
  }, [])

  /* ---------------- 交互 ---------------- */
  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const nextPart = ORDER.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${INFO[k].name}」先等等：要先装「${INFO[nextPart].name}」（第 ${ORDER.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.tone = 'info'
    s.msg = `已装好「${INFO[k].name}」：${INFO[k].tip}。`
    tickSound()
    if (ORDER.every((x) => s.installed[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.tone = 'warn'
      s.msg = '六件器材装好了！选好重锤质量（默认 300 g）→ 先点「🔌 接通电源」→ 再点「✋ 释放纸带」，顺序不能反。'
    }
    bump()
  }
  function installNext() {
    const n = ORDER.find((x) => !S_.current.installed[x])
    if (n) installPart(n)
  }

  function setMass(m) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving' || s.sub === 'stopped') {
      s.tone = 'warn'
      s.msg = '这条纸带已经打好了：先点「✂ 取下纸带」读数、记录，再点「↻ 重打一条纸带」换重锤。'
      tickSound(); bump(); return
    }
    if (m === s.massG) return
    s.massG = m
    s.sub = 'idle'; s.powered = false; s.simT = 0; s.disp = 0
    const a = accelOf({ massG: m })
    s.tone = 'info'
    s.msg = `换成 ${m} g 重锤：阻力 F_f = 0.054 N → a = ${a.toFixed(3)} m/s²（比 g 小 ${(((G - a) / G) * 100).toFixed(2)}%）。先点「🔌 接通电源」。`
    tickSound(); bump()
  }

  function onPower() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving' || s.sub === 'stopped') return
    unlockAudio(); tickSound()
    if (s.sub === 'idle') {
      s.sub = 'powered'; s.powered = true; s.simT = 0; s.disp = 0
      s.tone = 'ok'
      s.msg = '电源已接通：打点计时器 50 Hz 振动打点（每 0.02 s 一点）。点「✋ 释放纸带」让重锤自由下落。'
    } else {
      s.sub = 'idle'; s.powered = false
      s.tone = 'info'
      s.msg = '电源已断开。准备好后重新「🔌 接通电源」，再释放纸带。'
    }
    bump()
  }

  function onRelease() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub === 'moving' || s.sub === 'stopped') return
    unlockAudio()
    if (s.sub !== 'powered') {
      s.tone = 'err'
      s.msg = '⚠ 必须先接通电源，待打点稳定后再释放纸带！否则开头没有点或点 0 不是释放点——这是实验顺序的硬要求。'
      tickSound(); bump(); return
    }
    tickSound()
    s.sub = 'moving'; s.tone = 'info'
    s.t0 = s.clock; s.simT = 0; s.disp = 0
    s.msg = `重锤拖着纸带自由下落（画面慢放 ${SLOW_X}×，非真实时间）：纸带上的点越打越疏…`
    bump()
  }

  function onTake() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped') return
    s.phase = 'tape'; s.A = null; s.B = null
    s.tone = 'info'
    s.msg = '纸带取下来了：在放大读数条上点选两个内部计数点 A、B（间距 ≥ 5 cm），看 s_A、s_B 与中间时刻速度 v_A、v_B。'
    tickSound(); bump()
  }

  function onStripClick(e) {
    const s = S_.current
    if (s.phase !== 'tape' || !s.geom) return
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const L = LRef.current
    const dx = (e.clientX - rect.left - rect.width / 2) / L.k
    const dy = (e.clientY - rect.top - rect.height / 2) / L.k
    const idx = stripPick(s.geom, dx, dy)
    if (idx < 0) return
    unlockAudio(); tickSound()
    if (s.A == null) { s.A = idx; s.B = null }
    else if (s.B == null) { s.B = idx }
    else { s.A = s.B; s.B = idx }
    const tape = makeTape({ massG: s.massG })
    const res = pickReason(tape, s.A, s.B)
    if (s.B != null && !res.ok) {
      s.tone = 'warn'
      s.msg = `A = 点 ${s.A}，B = 点 ${s.B}：${res.reason}。请重新点选。`
    } else if (res.ok) {
      s.tone = 'ok'
      s.msg = `已选 A = 点 ${s.A}、B = 点 ${s.B}：Δh = ${res.pair.dhCm.toFixed(2)} cm，ΔEp = ${res.pair.dEp.toFixed(3)} J/kg，ΔEk = ${res.pair.dEk.toFixed(3)} J/kg，误差 ${res.pair.errPct.toFixed(2)}% ${res.pair.pass ? '✓ 合格' : '✗ 超 5%'}。点「📌 计算并记录」。`
    } else if (s.A != null) {
      s.tone = 'info'
      s.msg = `已选点 A = 点 ${s.A}（s_A = ${tape.dots[s.A].s.toFixed(4)} m）。再点选另一个计数点作为 B（与 A 间距 ≥ 5 cm）。`
    }
    bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'tape') return
    const tape = makeTape({ massG: s.massG })
    const res = pickReason(tape, s.A, s.B)
    if (!res.ok) {
      s.tone = 'warn'
      s.msg = res.reason || '先点选 A、B 两个计数点'
      tickSound(); bump(); return
    }
    const rec = { massG: s.massG, ...res.pair }
    const r = addTrial(s.records, rec)
    if (!r.added) {
      s.tone = 'warn'
      s.msg = `这一组（${s.massG} g、点 ${rec.A}–${rec.B}）已经记录过了：换一对点，或重打一条纸带换重锤质量。`
      tickSound(); bump(); return
    }
    s.records = r.records
    s.concluded = false
    s.tone = rec.pass ? 'ok' : 'warn'
    const c = concludeEnergy(s.records)
    s.msg = rec.pass
      ? `已记录第 ${s.records.length} 组 ✓ 合格 ${c.passN}/${MIN_TRIALS}。${c.done ? '条件齐了，点「✓ 得出结论」。' : '换一对点、或换重锤再打一条纸带。'}`
      : `已记录第 ${s.records.length} 组 ✗ 误差 ${rec.errPct.toFixed(2)}% 超过 ±${TOL_PCT}%：阻力影响偏大，换质量更大的重锤重打一条。`
    dingSound(); bump()
  }

  function onAgain() {
    const s = S_.current
    if (s.phase !== 'tape') return
    s.phase = 'run'; s.sub = 'idle'; s.powered = false; s.simT = 0; s.disp = 0; s.A = null; s.B = null
    s.tone = 'info'
    s.msg = `回到实验台（记录保留 ${s.records.length} 组）：可换重锤质量或重打一条纸带，先「🔌 接通电源」再「✋ 释放纸带」。`
    tickSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'tape') return
    const c = concludeEnergy(s.records)
    unlockAudio(); tickSound()
    if (!c.done) {
      s.tone = 'warn'
      s.msg = `还不能下结论：${c.msg}。`
      s.concluded = false; bump(); return
    }
    s.concluded = true; s.tone = 'ok'
    s.msg = '✓ 结论：在误差允许范围内，重锤减少的重力势能等于增加的动能，机械能守恒。'
    dingSound(); bump()
  }

  function resetAll() {
    S_.current = initState()
    lastKey.current = ''
    tickSound(); bump()
  }

  /* ---------------- 视图派生 ---------------- */
  const s = S_.current
  s.compact = compact
  const massG = s.massG
  const tape = makeTape({ massG })
  const a = accelOf({ massG })
  const isTape = s.phase === 'tape'
  const pairRes = isTape ? pickReason(tape, s.A, s.B) : { ok: false, reason: '', pair: null }
  const pair = pairRes.ok ? pairRes.pair : null
  const concl = concludeEnergy(s.records)
  const installedCount = ORDER.filter((k) => s.installed[k]).length
  const nextPart = ORDER.find((k) => !s.installed[k])
  const already = pair ? s.records.some((r) => r.key === `${s.massG}|${pair.A}|${pair.B}`) : false
  const canRecord = isTape && !!pair && !already

  const m = massG / 1000
  const tNow = s.sub === 'idle' ? 0 : s.simT
  const hNow = s.sub === 'idle' ? 0 : s.disp
  const vNow = a * tNow
  const dEpJ = m * G * hNow
  const dEkJ = 0.5 * m * vNow * vNow

  let statusHeading = ''
  let stepTone = C_BLUE
  if (s.phase === 'build') { statusHeading = `装配器材 ${installedCount}/${ORDER.length}`; stepTone = C_ORANGE }
  else if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = `待接通电源 · 重锤 ${massG} g（a = ${a.toFixed(3)} m/s²）`; stepTone = C_BLUE }
    else if (s.sub === 'powered') { statusHeading = '电源已接通 · 50 Hz 打点中'; stepTone = C_GREEN }
    else if (s.sub === 'moving') { statusHeading = `重锤下落中… t = ${s.simT.toFixed(3)} s（慢放）`; stepTone = C_BLUE }
    else { statusHeading = `纸带打好了 ✓ 重锤 ${massG} g · ${TAPE_DOTS} 个点`; stepTone = C_GREEN }
  } else {
    statusHeading = `纸带读数 · 重锤 ${massG} g → 已记录 ${s.records.length} 组（合格 ${concl.passN}）`
    stepTone = concl.done ? C_GREEN : C_PURPLE
  }

  const powerLabel = s.sub === 'powered' ? '⏻ 断开电源' : '🔌 接通电源'
  const powerDisabled = s.phase !== 'run' || s.sub === 'moving' || s.sub === 'stopped'
  const relDisabled = s.phase !== 'run' || s.sub === 'moving' || s.sub === 'stopped'
  const moving = s.sub === 'moving'

  const htmlRead = isTape
    ? [
      { k: 'sA', label: 's_A', val: s.A == null ? '—' : `${(tape.dots[s.A].s * 100).toFixed(2)} cm`, color: C_BLUE, sub: '刻度尺读数' },
      { k: 'sB', label: 's_B', val: s.B == null ? '—' : `${(tape.dots[s.B].s * 100).toFixed(2)} cm`, color: C_ORANGE, sub: '刻度尺读数' },
      { k: 'dh', label: 'Δh = s_B−s_A', val: pair ? `${pair.dhCm.toFixed(2)} cm` : '—', color: C_TEAL, sub: '≥ 5 cm' },
      { k: 'v', label: 'v_A / v_B', val: pair ? `${pair.vA.toFixed(2)} / ${pair.vB.toFixed(2)}` : '—', color: C_PURPLE, sub: 'm/s（中间时刻）' },
    ]
    : [
      { k: 't', label: '时间 t', val: `${tNow.toFixed(3)} s`, color: C_BLUE, sub: '释放起计时' },
      { k: 'h', label: '下落 h', val: `${(hNow * 100).toFixed(2)} cm`, color: C_ORANGE, sub: '自释放点' },
      { k: 'ep', label: '势能减少 mgh', val: `${dEpJ.toFixed(3)} J`, color: C_TEAL, sub: `m = ${massG} g` },
      { k: 'ek', label: '动能增加 ½mv²', val: `${dEkJ.toFixed(3)} J`, color: C_PURPLE, sub: `v = ${vNow.toFixed(2)} m/s` },
    ]

  let conclusionView
  if (!s.concluded) {
    conclusionView = {
      tone: concl.done ? 'part' : 'hint', head: '结论区：',
      text: s.records.length === 0
        ? '先打纸带、取下纸带、点选 A、B 两点并「📌 计算并记录」。要得结论：至少 3 组合格记录（误差 ≤ 5%）。'
        : `${concl.msg}。已合格 ${concl.passN} 组${concl.failN ? `、超差 ${concl.failN} 组` : ''}，目标 ≥ ${MIN_TRIALS} 组。${concl.done ? '条件齐了，点「✓ 得出结论」。' : ''}`,
    }
  } else {
    conclusionView = {
      tone: concl.done ? 'ok' : 'part',
      head: concl.done ? '结论：' : '还不能下结论：',
      text: concl.done
        ? `${concl.msg}\n共 ${s.records.length} 组记录（合格 ${concl.passN} 组）：ΔEk 略小于 ΔEp 是因为纸带与限位孔摩擦、空气阻力做负功；m 在 gh = ½v² 中约去，不必测量。`
        : `${concl.msg}。已合格 ${concl.passN} 组，目标 ≥ ${MIN_TRIALS} 组。`,
    }
  }

  const tipText = `打点计时器 50 Hz，打点周期 T = 0.02 s，纸带 ${TAPE_DOTS} 个计时点（点 0 为释放点）。重锤受重力与恒定阻力 F_f = 0.054 N：a = g − F_f/m（g = 9.8 m/s²；100 / 200 / 300 g → a = 9.260 / 9.530 / 9.620 m/s²）。中间时刻法 v_n = (s_{n+1} − s_{n−1})/(2T)，首末点不可用；验证 ΔEp/m = g·Δh 与 ΔEk/m = ½(v_B² − v_A²)，|误差| ≤ ${TOL_PCT}% 记合格，需 ${MIN_TRIALS} 组不同区间/重锤的合格记录。
画面慢放：真实下落 ${T_TOTAL.toFixed(2)} s，画面 ${T_RUN} s（约 ${SLOW_X}×），非真实时间。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} onClick={onStripClick} style={{ ...styles.canvas, cursor: isTape ? 'pointer' : 'default' }} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 验证机械能守恒' : '🧰 验证机械能守恒定律'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 6 件' : isTape ? '纸带 · 点选 A、B 读数' : '电源 · 释放 · 打点'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: '1fr 1fr 1fr' } : null) }}>
              {ORDER.map((k) => {
                const pi = INFO[k]
                const on = !!s.installed[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${pi.name}：${pi.tip}`}
                  >
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{pi.name}{on ? ' ✓' : ''}</span>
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
              ▶ 装 下一件：{nextPart ? INFO[nextPart].name : '（已装齐）'}
            </button>
          </>
        )}

        <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
          <b style={{ color: stepTone, fontSize: compact ? 10.5 : 11 }}>{statusHeading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🪨 重锤质量</span>
                <b style={{ ...styles.ctlVal, color: C_BLUE, ...(compact ? { fontSize: 9.2 } : null) }}>{compact ? `a ${a.toFixed(2)} m/s²` : `a = ${a.toFixed(3)} m/s²（阻力占比 ${(((G - a) / G) * 100).toFixed(2)}%）`}</b>
              </div>
              <div style={styles.btnRow}>
                {MASSES.map((mg) => {
                  const on = s.massG === mg
                  return (
                    <button
                      key={mg} type="button" data-act="mass" data-val={String(mg)}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOnO : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={() => setMass(mg)}
                      title={`换 ${mg} g 重锤：a = ${accelOf({ massG: mg }).toFixed(3)} m/s²`}
                    >
                      {mg} g
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="power" disabled={powerDisabled}
              style={{
                ...styles.actBtn,
                ...(powerDisabled ? styles.actBtnDim : (s.sub === 'powered' ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' })),
                ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null),
              }}
              onClick={onPower}
            >
              {powerLabel}
            </button>

            <button
              type="button" className="res-primary res-start res-drive" data-act="release" disabled={relDisabled}
              style={{ ...styles.actBtn, ...(relDisabled ? styles.actBtnDim : { borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
              onClick={onRelease}
            >
              {moving ? '⏳ 重锤下落中…' : s.sub === 'stopped' ? '✓ 重锤已落地' : '✋ 释放纸带'}
            </button>

            <button
              type="button" className="res-primary res-start" data-act="take" disabled={s.sub !== 'stopped'}
              style={{ ...styles.actBtn, ...(s.sub !== 'stopped' ? styles.actBtnDim : { borderColor: '#6A1B9A', background: '#F3E5F5', color: '#4A148C' }), ...(compact ? { padding: '5px 4px', fontSize: 10.2 } : null) }}
              onClick={onTake}
            >
              ✂ 取下纸带（放大读数条）
            </button>

            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.2 : 10, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>
          </>
        )}

        {isTape && (
          <>
            <div className="res-readrow" style={styles.readRow}>
              {htmlRead.map((c) => (
                <div key={c.k} data-read={c.k} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 9.2 : 10, fontFamily: MONO }}>{c.val}</b>
                  <em style={{ fontStyle: 'normal', fontSize: compact ? 7.4 : 7.8, color: '#90A4AE' }}>{c.sub}</em>
                </div>
              ))}
            </div>

            <div style={{ ...styles.tipBox, borderColor: '#B3E5FC', background: '#E1F5FE', color: '#01579B', ...(compact ? { fontSize: 9, padding: '4px 6px' } : null) }}>
              👆 在左侧放大读数条上<b>依次点选 A、B 两个计数点</b>：首末点不能用，间距 ≥ 5 cm。
            </div>

            <button
              type="button" className="res-primary res-start" data-act="record" disabled={!canRecord}
              style={{ ...styles.actBtn, ...(canRecord ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : styles.actBtnDim), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onRecord}
            >
              {already ? '✓ 这一组已记录 · 换一对点或重打' : '📌 计算并记录'}
            </button>

            <button
              type="button" className="res-primary res-start" data-act="again"
              style={{ ...styles.actBtn, ...(compact ? { padding: '5px 4px', fontSize: 10 } : null) }}
              onClick={onAgain}
            >
              ↻ 重打一条纸带（可换重锤）
            </button>

            {s.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · 合格 {concl.passN} · 目标 ≥ {MIN_TRIALS}）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: r.pass ? C_TEAL : C_RED }}>#{i + 1} {r.massG} g｜{r.A}–{r.B}｜Δh {r.dhCm.toFixed(2)} cm｜误差 {r.errPct.toFixed(2)}% {r.pass ? '✓' : '✗'}</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
              onClick={onConclude}
            >
              ✓ 得出结论
            </button>

            <div
              style={{
                ...styles.conclusion,
                ...(conclusionView.tone === 'ok' ? styles.concOk : conclusionView.tone === 'part' ? styles.concPart : styles.concHint),
                ...(compact ? { fontSize: 9, padding: '4px 6px' } : null),
              }}
              data-role="conclusion"
              data-done={s.concluded && concl.done ? '1' : '0'}
            >
              <b style={{ color: conclusionView.tone === 'ok' ? C_GREEN : conclusionView.tone === 'part' ? C_ORANGE : '#546E7A' }}>{conclusionView.head}</b>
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
/* 样式（与 NbUniformAccelLab 同一套实验台外观）                        */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#F4F7FA', display: 'flex', alignItems: 'center', justifyContent: 'center' },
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
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 5, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap', fontFamily: MONO },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 11,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  surfOnO: { border: '1.5px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 1, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 5px', fontSize: 8.2, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 8.4, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.2, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3, wordBreak: 'break-all' },
  tipBox: { fontSize: 9.2, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10.2, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}