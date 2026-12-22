import { useEffect, useRef, useState } from 'react'
import {
  R_LONG_LEVELS, R_DEFAULT, TOWER_GEARS, GEAR_DEFAULT, BALL_KEYS, BALL_SHORT, BALL_NAME,
  MAX_CELLS, CELL_UNIT_N,
  stateAtDemo, simulateDemo, fmtCells, cellsRatio,
  demoRecordKey, addDemoRecord, circularStats, concludeCircular,
} from './circularMotionModel'
import {
  circularLayout, cmGeom, cmGhostBox, drawCMLightRoom, drawCMApparatus, CM_ORDER, CM_PART_NAME,
  rr, txt, MONO,
} from './circularMotionRig'
import { drawECards, drawEStatus } from './energyRig'
import { FONT } from './densityRig'

const C_RED = '#E0483E'
const C_BLUE = '#2F7FE0'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const INFO = {
  stand: '向心力演示器主机：天蓝色铸铁底座（两拱脚 + 中梁），梁下白色大传动轮 + 黑色手摇柄（转动手柄 → 左塔轮恒 ω_A = 6 rad/s）',
  pulleys: '变速塔轮 ×2（各三层台阶）+ 皮带：皮带所在的左、右塔轮半径比决定 ω_B（左 2 : 右 1 → 12 rad/s；同径 1 : 1 → 6；左 1 : 右 2 → 3）',
  arms: '长槽（左，三孔 r = 0.06 / 0.12 / 0.18 m）+ 短槽（右，r = 0.06 m）+ 横臂挡板 + 弹簧测力套筒 + 标尺（0–16 格红白等分格）',
  balls: '小球：钢球 50 g / 铝球 25 g（同径，质量比 2 : 1），分别放进长槽 / 短槽的孔位里',
}

function partName(key) { return CM_PART_NAME[key] }
function partTip(key) { return INFO[key] || '' }
/** 装配托盘卡片用的短名（完整名称在 title / 画布面板里） */
const PART_SHORT = { stand: '主机（底座+手柄）', pulleys: '塔轮 + 皮带', arms: '长槽/短槽 + 标尺', balls: '小球（钢/铝）' }
function partShort(key) { return PART_SHORT[key] || CM_PART_NAME[key] }

function initState() {
  return {
    phase: 'build', // build | run
    installed: { stand: false, pulleys: false, arms: false, balls: false },
    gear: GEAR_DEFAULT, mAKey: 'steel', mBKey: 'steel', rA: R_DEFAULT,
    sub: 'idle', // idle | moving | paused | stopped
    t0: 0, simT: 0, run: null, _pv: null,
    records: [], concluded: false, tone: 'info',
    msg: '按顺序把 4 件器材装上实验台：① 向心力演示器主机 → ② 变速塔轮 + 皮带 → ③ 长槽/短槽 + 标尺套筒 → ④ 小球。',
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
function buildRun(s) {
  return simulateDemo({ gear: s.gear, mAKey: s.mAKey, mBKey: s.mBKey, rA: s.rA })
}
function getPreview(s) {
  const key = `${s.gear}|${s.mAKey}|${s.mBKey}|${s.rA}`
  if (!s._pv || s._pv.key !== key) s._pv = { key, run: buildRun(s) }
  return s._pv.run
}
function gearDisp(gear) {
  const g = TOWER_GEARS.find((x) => x.id === gear) || TOWER_GEARS[1]
  return `${g.short} → ω_B ${g.omegaB} rad/s`
}

function describe(s) {
  const r = getPreview(s)
  return {
    tone: 'info',
    msg: `当前：皮带 ${gearDisp(r.gear)}；左球 A ${BALL_NAME[r.mAKey]} r = ${r.rA.toFixed(2)} m，右球 B ${BALL_NAME[r.mBKey]} r = 0.06 m → 转稳后 A ${fmtCells(r.cellsA)} 格（${r.FA.toFixed(3)} N）、B ${fmtCells(r.cellsB)} 格（${r.FB.toFixed(3)} N）。点「▶ 演示」。`,
  }
}

function doneMsg(run) {
  return `演示完成：A 标尺 ${fmtCells(run.cellsA)} 格（${run.FA.toFixed(3)} N）、B 标尺 ${fmtCells(run.cellsB)} 格（${run.FB.toFixed(3)} N），格数比 A : B = ${cellsRatio(run.cellsA, run.cellsB)}。点「📌 记录数据」。`
}

/** 读数卡（画布与 HTML 同源） */
function readCards(S, t) {
  const run = S.run || getPreview(S)
  const tU = S.run ? t : 0
  const st = stateAtDemo(run, tU)
  const ca = st.cellsA
  const cb = st.cellsB
  return [
    { k: 'FA', label: 'F_A（左·长槽）', value: st.FA.toFixed(3), color: C_RED, sub: 'N' },
    { k: 'FB', label: 'F_B（右·短槽）', value: st.FB.toFixed(3), color: C_BLUE, sub: 'N' },
    { k: 'cells', label: '标尺格数 A : B', value: `${fmtCells(ca)} : ${fmtCells(cb)}`, color: C_ORANGE, sub: '格（等分格）' },
    { k: 'ratio', label: '向心力之比 F_A : F_B', value: cellsRatio(ca, cb), color: C_PURPLE, sub: '化简比' },
  ]
}

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="4" y="20" width="56" height="14" rx="4" fill="#3FA9C9" stroke="#277F9D" strokeWidth="1.2" />
        <rect x="6" y="33" width="12" height="7" rx="3" fill="#277F9D" />
        <rect x="46" y="33" width="12" height="7" rx="3" fill="#277F9D" />
        <circle cx="42" cy="30" r="4" fill="#ECEFF1" stroke="#90A4AE" strokeWidth="1" />
        <path d="M42 30 L50 36" stroke="#263238" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="50" cy="36" r="2.2" fill="#11181C" />
      </svg>
    )
  }
  if (kind === 'pulleys') {
    return (
      <svg {...common}>
        <ellipse cx="16" cy="28" rx="10" ry="3.2" fill="#263238" />
        <ellipse cx="16" cy="24.5" rx="7.4" ry="2.6" fill="#37474F" />
        <ellipse cx="16" cy="21.6" rx="4.8" ry="2" fill="#455A64" />
        <ellipse cx="48" cy="28" rx="10" ry="3.2" fill="#263238" />
        <ellipse cx="48" cy="24.5" rx="7.4" ry="2.6" fill="#37474F" />
        <ellipse cx="48" cy="21.6" rx="4.8" ry="2" fill="#455A64" />
        <path d="M11 24.5 L43 24.5 M11 31 L43 31" stroke="#11181C" strokeWidth="2.2" />
      </svg>
    )
  }
  if (kind === 'arms') {
    return (
      <svg {...common}>
        <rect x="14" y="4" width="5" height="34" rx="1" fill="#90A4AE" />
        <rect x="45" y="4" width="5" height="34" rx="1" fill="#90A4AE" />
        <rect x="9" y="7" width="15" height="9" fill="#D32F2F" opacity="0.9" />
        <rect x="9" y="10.5" width="15" height="2.2" fill="#FAFAFA" />
        <rect x="9" y="16" width="15" height="10" fill="#263238" />
        <rect x="40" y="7" width="15" height="9" fill="#D32F2F" opacity="0.9" />
        <rect x="40" y="10.5" width="15" height="2.2" fill="#FAFAFA" />
        <rect x="40" y="16" width="15" height="10" fill="#263238" />
        <path d="M16.5 30 l2 3 l-2 3 l2 3 M47.5 30 l2 3 l-2 3 l2 3" stroke="#CFD8DC" strokeWidth="1.4" fill="none" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <circle cx="22" cy="22" r="9" fill="#CFD8DC" stroke="#546E7A" strokeWidth="1.2" />
      <circle cx="19.4" cy="19.4" r="2.6" fill="#fff" opacity="0.85" />
      <circle cx="43" cy="22" r="9" fill="#E3E8EB" stroke="#78909C" strokeWidth="1.2" />
      <circle cx="40.4" cy="19.4" r="2.6" fill="#fff" opacity="0.85" />
    </svg>
  )
}

/* ================================================================== */
/* 画布绘制                                                            */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const n = CM_ORDER.filter((k) => S.installed[k]).length
  const next = CM_ORDER.find((k) => !S.installed[k])
  const px = G.panelX; const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 118, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配器材（${n}/${CM_ORDER.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 13, weight: 900 })
  if (next) {
    txt(ctx, `下一件：${partName(next)}`, px + 14, y0 + 44, { color: C_ORANGE, fs: 11.2, weight: 900 })
    const lines = []
    let rest = partTip(next)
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

/** 标尺格数对比（两条横向条：A 蓝 / B 橙，量程 0–16 格） */
function drawCellBars(ctx, px, y, pw, h, cellsA, cellsB) {
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📏 标尺格数对比（量程 0–16 格）', px + 12, y + 14, { color: '#263238', fs: 9.4, weight: 900 })
  const rows = [
    { name: 'A 左', v: cellsA, col: C_BLUE },
    { name: 'B 右', v: cellsB, col: '#E08A2F' },
  ]
  rows.forEach((r, i) => {
    const ry = y + 28 + i * 24
    txt(ctx, r.name, px + 12, ry + 9, { color: '#546E7A', fs: 8.4, weight: 800 })
    const bx = px + 40
    const bw = pw - 40 - 46
    rr(ctx, bx, ry, bw, 15, 4)
    ctx.fillStyle = '#EEF3F8'; ctx.fill()
    const wv = Math.max(0, Math.min(MAX_CELLS, r.v)) / MAX_CELLS * bw
    if (wv > 1.5) {
      rr(ctx, bx, ry, wv, 15, 4)
      ctx.fillStyle = r.col; ctx.fill()
    }
    txt(ctx, `${fmtCells(r.v)} 格`, px + pw - 10, ry + 9, { color: r.col, fs: 9.4, weight: 900, align: 'right', font: MONO })
  })
}

function drawStepsMini(ctx, px, y, pw, activeIdx) {
  const steps = [
    '① 按顺序装 4 件器材（主机→塔轮→长槽/标尺→小球）',
    '② 调皮带档位 / 孔位 / 小球 → 点「▶ 演示」（可暂停 / 回起点）',
    '③ 转稳读标尺格数 → 点「📌 记录数据」（同参数去重）',
    '④ 三组控制变量都齐 → 点「✓ 得出结论」',
  ]
  const lh = 13.2
  const h = 16 + steps.length * lh + 5
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 13.5, { color: '#8A5A00', fs: 9.4, weight: 900 })
  ctx.save(); ctx.font = `800 7.8px ${FONT}`
  steps.forEach((ln, i) => {
    let t = ln
    const maxW = pw - 22
    while (ctx.measureText(t).width > maxW && t.length > 6) t = `${t.slice(0, -3)}…`
    const on = i === activeIdx
    txt(ctx, t, px + 12, y + 16 + (i + 1) * lh - 1.5, { color: on ? C_ORANGE : '#A1887F', fs: 8.0, weight: on ? 900 : 700 })
  })
  ctx.restore()
  return h
}

function drawRecordsMini(ctx, px, y, pw, records) {
  const st = circularStats(records)
  const rowH = 20
  const h = 19 + 3 * rowH + 4
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表（三组控制变量）', px + 12, y + 12.5, { color: '#263238', fs: 9.6, weight: 900 })
  txt(ctx, `共 ${records.length} 组`, px + pw - 10, y + 12.5, { color: '#78909C', fs: 8.2, weight: 800, align: 'right' })
  const slots = [
    { on: st.omegaDone, col: C_RED, name: `ω 组：换三档皮带（${Math.min(st.gearCount, 3)}/3）`, val: st.omegaDone ? '✓ 1 : 4 : 16 格' : st.gearCount ? `${st.gearCount} 档` : '待测' },
    { on: st.radiusDone, col: C_BLUE, name: `r 组：长槽换三孔（${Math.min(st.radiusCount, 3)}/3）`, val: st.radiusDone ? '✓ 1 : 2 : 3 格' : st.radiusCount ? `${st.radiusCount} 孔` : '待测' },
    { on: st.massDone, col: C_PURPLE, name: `m 组：钢 / 铝互换（${Math.min(st.massCount, 2)}/2）`, val: st.massDone ? '✓ 2 : 1 格' : st.massCount ? `${st.massCount} 组` : '待测' },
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
  const G = cmGeom(L)
  drawCMLightRoom(ctx, L)

  if (S.phase === 'build') {
    drawCMApparatus(ctx, G, {
      theme: 'light', parts: S.installed, gear: S.gear, mAKey: S.mAKey, mBKey: S.mBKey, rA: S.rA,
      angA: 0, angB: 0, cellsA: 0, cellsB: 0, showForce: false,
      showLabels: !!S.installed.arms, showCells: false,
    })
    const next = CM_ORDER.find((k) => !S.installed[k])
    if (next) drawGhost(ctx, L, G, cmGhostBox(G, next), `点这里安装：${partName(next)}`, clock)
    drawBuildPanel(ctx, L, G, S)
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  const run = S.run || getPreview(S)
  const t = S.run ? S.simT : 0
  const st = stateAtDemo(run, t)
  drawCMApparatus(ctx, G, {
    theme: 'light', parts: null, gear: run.gear, mAKey: run.mAKey, mBKey: run.mBKey, rA: run.rA,
    angA: st.angA, angB: st.angB, cellsA: st.cellsA, cellsB: st.cellsB,
    showForce: true, showLabels: true, showCells: true,
  })

  /* ----- 左上：时间 + 参数药丸 ----- */
  const topY = L.top + (S.compact ? 78 : 48)
  rr(ctx, L.left + 16, topY, 78, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, `t = ${t.toFixed(2)} s`, L.left + 55, topY + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })

  const pTxt = `皮带 ${run.gearShort} · A ${BALL_SHORT[run.mAKey]} r ${run.rA.toFixed(2)} · B ${BALL_SHORT[run.mBKey]} r 0.06`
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
  txt(ctx, '📊 向心力演示器 · 标尺读数', px + 12, y + 14, { color: '#263238', fs: 11.2, weight: 900 })
  txt(ctx, 'F = mω²r', px + pw - 10, y + 14, { color: C_ORANGE, fs: 9.4, weight: 900, align: 'right', font: MONO })
  txt(ctx, `ω_A = 6 rad/s（手柄）· r_B = 0.06 m · 1 格 = ${CELL_UNIT_N} N`, px + 12, y + 30, { color: '#78909C', fs: 8.0, weight: 700, font: MONO })
  y += 50

  const cards = readCards(S, t)
  y = drawECards(ctx, px, y, pw, cards)
  y += 7

  drawCellBars(ctx, px, y, pw, 84, st.cellsA, st.cellsB)
  y += 90

  const activeStep = S.sub === 'idle' ? 1 : S.sub === 'moving' || S.sub === 'paused' ? 1 : (S.concluded ? 3 : 2)
  y += drawStepsMini(ctx, px, y, pw, activeStep) + 6
  drawRecordsMini(ctx, px, y, pw, S.records)

  drawEStatus(ctx, L, S.msg, S.tone)
  txt(ctx, '人教版必修二 图 6.2-4 向心力演示器 · 标尺 0–16 格 · 起转 0.6 s + 稳定 1.0 s（1× 真实时间）', L.right - 14, L.bottom - 44, { color: '#78909C', fs: 7.6, weight: 700, align: 'right' })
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

export default function NbCircularMotionLab() {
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
        const el = Math.max(0, clock - S.t0)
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
        const layout = circularLayout(w, h)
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
      const instN = CM_ORDER.filter((k) => S.installed[k]).length
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 8) : 0
      const key = `${S.phase}|${instN}|${S.gear}|${S.mAKey}|${S.mBKey}|${S.rA}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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

  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const nextPart = CM_ORDER.find((x) => !s.installed[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${partName(k)}」先等等：要先装「${partName(nextPart)}」（第 ${CM_ORDER.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    s.installed[k] = true
    s.tone = 'info'
    s.msg = `已装好「${partName(k)}」：${partTip(k)}。`
    tickSound()
    if (CM_ORDER.every((x) => s.installed[x])) {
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
    const n = CM_ORDER.find((x) => !s.installed[x])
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

  function setOpt(name, v) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      tickSound(); bump(); return
    }
    if (s[name] === v) { resetParams(s, {}, ''); return }
    let label = ''
    if (name === 'gear') {
      const g = TOWER_GEARS.find((x) => x.id === v)
      label = `皮带改到塔轮 ${g.label}：ω_B = ${g.omegaB} rad/s。`
    } else if (name === 'rA') label = `左球（长槽）孔位改到 r = ${Number(v).toFixed(2)} m。`
    else if (name === 'mAKey') label = `左球换成${BALL_NAME[v]}。`
    else if (name === 'mBKey') label = `右球换成${BALL_NAME[v]}。`
    resetParams(s, { [name]: v }, label)
  }

  function onDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'warn'
      s.msg = '已暂停：点「▶ 继续」接着转；或点「↺ 回起点」重新设置参数。'
      tickSound(); bump(); return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = '继续演示…'
      beep(880, 0.05, 0.05, 'triangle'); bump(); return
    }
    const run = buildRun(s)
    s.run = run
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    s.msg = `演示中：转动手柄，皮带 ${run.gearShort}（ω_A = 6、ω_B = ${run.omegaB} rad/s）→ 起转 → 转稳读数…`
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    const d = describe(s)
    s.tone = 'info'
    s.msg = `已回到起点（手柄未转，标尺 0 格）。${d.msg}`
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const res = addDemoRecord(s.records, s.run)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    const r = res.rec
    s.tone = 'ok'
    s.msg = `已记录第 ${n} 组：皮带 ${r.gearShort}、A ${BALL_SHORT[r.mAKey]}球 r = ${r.rA.toFixed(2)} m、B ${BALL_SHORT[r.mBKey]}球 → A ${fmtCells(r.cellsA)} 格 : B ${fmtCells(r.cellsB)} 格（${r.FA.toFixed(3)} N : ${r.FB.toFixed(3)} N）。`
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeCircular(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = `✓ ${c.msg}`
      dingSound()
    } else {
      s.tone = 'warn'
      s.msg = c.msg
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
  const nextPart = CM_ORDER.find((k) => !s.installed[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const tShown = s.run ? s.simT : 0
  const cards = readCards(s, tShown)
  const concl = concludeCircular(s.records)
  const stat = circularStats(s.records)
  const readyConclude = stat.done
  const already = !!s.run && stopped && s.records.some((r) => r.key === demoRecordKey(s.run))
  const recDisabled = !stopped

  let statusHeading = '装配中'
  let stepTone = C_BLUE
  if (s.phase === 'run') {
    if (s.sub === 'idle') { statusHeading = '待演示'; stepTone = C_ORANGE }
    else if (moving) { statusHeading = '演示中…'; stepTone = C_BLUE }
    else if (paused) { statusHeading = '已暂停'; stepTone = C_ORANGE }
    else { statusHeading = '读数完成 · 待记录'; stepTone = C_GREEN }
  }

  const conclusionView = (() => {
    if (s.concluded && concl.done) {
      return {
        tone: 'ok',
        head: '结论：',
        text: `${concl.msg}。三组控制变量合起来：F ∝ m、F ∝ r、F ∝ ω²，综合得 F = mω²r（用 v = ωr 也可写成 F = mv²/r）；向心力是效果力，受力分析时不额外多画。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg}需：ω 组（同质量钢球、r_A = 0.06 m 下三档皮带 2:1 / 1:1 / 1:2 各 ≥ 1 组）+ r 组（同径 1:1、同质量下长槽三孔 0.06 / 0.12 / 0.18 m 各 ≥ 1 组）+ m 组（同径 1:1、r_A = 0.06 m 下钢–铝与铝–钢各 ≥ 1 组）。当前共 ${s.records.length} 组。`,
    }
  })()

  const tipText = `口径：人教版必修二 图 6.2-4 向心力演示器。左（长槽）球 A 由手柄直接驱动，ω_A 恒 6 rad/s；右（短槽）球 B 与左塔轮皮带相连（线速度相等 → ω_B = ω_A × 左塔轮半径 / 右塔轮半径），三档皮带 2:1 / 1:1 / 1:2 → ω_B = 12 / 6 / 3 rad/s。半径：短槽固定 r_B = 0.06 m，长槽三孔 r_A ∈ {0.06, 0.12, 0.18} m。质量：钢球 0.05 kg / 铝球 0.025 kg（同径，2 : 1）。向心力 F = mω²r = mv²/r，线速度 v = ωr。标尺（0–16 格红白等分格）读格数：模型标定 1 格 = 0.027 N（示意标定，非仪器实测），默认 4 格 = 0.108 N。演示 1.6 s：起转 0.6 s（平滑升速）+ 稳定 1.0 s。记录三组控制变量各达标后才能下结论；同参数不重复记录。`

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '⚙️ 圆周运动与向心力' : '🧰 向心力演示器 · 实验台'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : '人教必修二 图 6.2-4'}</span>
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } : null) }} data-role="parts">
              {CM_ORDER.map((k) => {
                const on = !!s.installed[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${partName(k)}：${partTip(k)}`}
                  >
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{partShort(k)}{on ? ' ✓' : ''}</span>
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
              ▶ 装 下一件：{nextPart ? partName(nextPart) : '（已装齐）'}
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
              <SegRow act="opt" name="gear" label="⚙ 皮带档位（左 : 右塔轮半径比）" value={s.gear} disp={gearDisp(s.gear)} compact={compact} disabled={moving}
                options={TOWER_GEARS.map((g) => ({ v: g.id, t: g.short }))} onPick={(v) => setOpt('gear', v)} />
              <SegRow act="opt" name="rA" label="📏 左球（长槽）孔位 r_A" value={s.rA} disp={`${s.rA.toFixed(2)} m`} compact={compact} disabled={moving}
                options={R_LONG_LEVELS.map((r) => ({ v: r, t: `${r.toFixed(2)} m` }))} onPick={(v) => setOpt('rA', v)} />
              <SegRow act="opt" name="mAKey" label="⚪ 左球（长槽）质量" value={s.mAKey} disp={BALL_NAME[s.mAKey]} compact={compact} disabled={moving}
                options={BALL_KEYS.map((k) => ({ v: k, t: BALL_SHORT[k] + '球' }))} onPick={(v) => setOpt('mAKey', v)} />
              <SegRow act="opt" name="mBKey" label="⚪ 右球（短槽 r = 0.06 m）质量" value={s.mBKey} disp={BALL_NAME[s.mBKey]} compact={compact} disabled={moving}
                options={BALL_KEYS.map((k) => ({ v: k, t: BALL_SHORT[k] + '球' }))} onPick={(v) => setOpt('mBKey', v)} />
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
                <div style={styles.recTitle}>📋 记录表（{s.records.length} 组 · ω {Math.min(stat.gearCount, 3)}/3 · r {Math.min(stat.radiusCount, 3)}/3 · m {Math.min(stat.massCount, 2)}/2）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: C_BLUE }}>
                      {i + 1}. 皮带 {r.gearShort} · A {BALL_SHORT[r.mAKey]}球 r={r.rA.toFixed(2)} · B {BALL_SHORT[r.mBKey]}球 → A {fmtCells(r.cellsA)} 格 : B {fmtCells(r.cellsB)} 格（{r.FA.toFixed(3)} : {r.FB.toFixed(3)} N）✓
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
/* 样式（与 NbNewtonThirdLab 同一套实验台外观）                         */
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
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', rowGap: 1 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 9.2, color: '#90A4AE', whiteSpace: 'nowrap', flexShrink: 0 },
  palGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5, minWidth: 0 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25, minWidth: 0, overflow: 'hidden',
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 8, padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25, minWidth: 0, overflow: 'hidden',
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #DDE5ED', background: '#FAFCFE',
    color: '#37474F', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', minWidth: 0, overflow: 'hidden',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, border: '1px solid #A5D6A7', background: '#F1F8E9',
    color: '#2E7D32', borderRadius: 7, padding: '2px 3px 1px', fontSize: 8.8, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', minWidth: 0, overflow: 'hidden',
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
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', rowGap: 1 },
  ctlLabel: { fontSize: 10, fontWeight: 800, color: '#37474F', whiteSpace: 'normal', minWidth: 0, lineHeight: 1.35 },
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