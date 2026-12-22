import React, { useRef, useEffect } from 'react'
import { flushSync } from 'react-dom'
import {
  K_STEPS, M_STEPS, A_STEPS, N_STEPS, DEFAULTS, FIT_K, FIT_A,
  shmTrial, runState, trialTimeline, analyzeRecords, concludeShm,
  addShmRecord, fmt, signed,
} from './shmModel'
import {
  SH_COL as C, shLayout, shLabGeom, drawSpring, drawBlock, drawWall, drawRulerH, drawTrack,
  drawBench, drawGvLightSpace, card, rr, txt, FONT, MONO, hexA, fitFs,
} from './shmRig'

function dashBox(ctx, x, y, w, h, r, stroke) {
  ctx.save()
  ctx.setLineDash([5, 4])
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = 'rgba(255,243,224,0.30)'
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 常量与文案                                                          */
/* ================================================================== */
const PARTS = ['stand', 'spring', 'block', 'ruler', 'stopwatch']
const PART_GLYPH = { stand: '🛠', spring: '〰', block: '⬛', ruler: '📏', stopwatch: '⏱' }
const PART_NAME = { stand: '固定支架', spring: '弹簧', block: '振子', ruler: '刻度尺', stopwatch: '停表' }
const PART_TIP = {
  stand: '固定支架：固定在台面左端，提供弹簧的固定端（墙）',
  spring: '弹簧：左端挂在固定支架上，右端钩住振子（劲度系数 k 可换）',
  block: '振子：放在光滑水平轨道上，质量 m 可换，底部指针正对刻度尺',
  ruler: '刻度尺：放在轨道下方，0 刻度正对平衡位置（−30 cm ~ +30 cm）',
  stopwatch: '停表：放在台面右上，记录 n 次全振动的总时间 t',
}
const PART_SHORT = { stand: '固定支架', spring: '弹簧', block: '振子', ruler: '刻度尺', stopwatch: '停表' }

function initState() {
  const { k, m, A, n } = DEFAULTS
  return {
    phase: 'build',
    sub: 'idle',
    installed: {},
    k, m, A, n,
    trial: shmTrial({ k, m, A, n }),
    simT: 0,
    t0: 0,
    clock: 0,
    records: [],
    concluded: false,
    tone: 'info',
    msg: '自己动手：先在左侧舞台按顺序点装 5 件器材（固定支架 → 弹簧 → 振子 → 刻度尺 → 停表），装错顺序会有提示。',
    compact: false,
    flash: 0,
    lastCount: 0,
  }
}

const nextPartOf = (s) => PARTS.find((p) => !s.installed[p]) || null

function describe(s) {
  const t = s.trial
  return `参数：k = ${t.k} N/m、m = ${t.m.toFixed(2)} kg、A = ${t.A.toFixed(2)} m、n = ${t.n} 次 → 点「▶ 释放振子并计时」。`
}

function doneMsg(s) {
  const t = s.trial
  const warn = t.inFit ? '' : `⚠ 这组 k = ${t.k} N/m、A = ${t.A.toFixed(2)} m，不是 T²–m 拟合的对照条件（k = ${FIT_K} N/m、A = ${FIT_A.toFixed(2)} m），只作对照记录：`
  return `${warn}停表 t = ${t.t.toFixed(2)} s（${t.n} 次全振动）→ T测 = t/n = ${t.Tmeas.toFixed(3)} s；理论 T = 2π√(m/k) = ${t.T.toFixed(3)} s（${signed(t.errPct)}%）。点「📌 记录数据」。`
}

function recText(r) {
  return `k ${r.k} · m ${r.m.toFixed(2)} · A ${r.A.toFixed(2)} · t ${r.t.toFixed(2)} s · T测 ${r.Tmeas.toFixed(3)} s`
}

const slowLabel = (speed) => (speed >= 1 ? `慢放 ×${speed.toFixed(2)}` : `快放 ×${(1 / speed).toFixed(2)}`)

/* ================================================================== */
/* 舞台几何（画布与点击共用）                                             */
/* ================================================================== */
function stageGeom(G) {
  const scale = 500 // SH_SCALE_T2：5.0 px/cm
  const wallX = G.x0 + 16
  const eqX = wallX + (0.34 + 10 / scale) * scale // 弹簧自然长度 + 连接钩
  const trackY = G.stageTop + 130
  const rulerY = G.stageTop + 162
  const ground = G.stageBot - 4
  const cardW = 102
  const cardX = G.stageRight - cardW - 2
  const cardY = G.stageTop + 2
  return { scale, wallX, eqX, trackY, rulerY, ground, cardW, cardX, cardY }
}

/* ================================================================== */
/* 画布：舞台（亮场）                                                   */
/* ================================================================== */
function ghostLabel(ctx, text, x, y, align = 'left') {
  ctx.save()
  ctx.font = `800 7.6px ${FONT}`
  const w = ctx.measureText(text).width + 12
  ctx.restore()
  const bx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  rr(ctx, bx, y - 8, w, 16, 8)
  ctx.fillStyle = 'rgba(255,243,224,0.96)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(251,140,0,0.75)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, text, bx + w / 2, y + 0.4, { color: '#E65100', fs: 7.6, weight: 800, align: 'center' })
}

function drawTimerCard(ctx, x, y, w, h, s, sw) {
  const trial = s.trial
  const sub = s.sub
  const running = sub === 'moving'
  const done = sub === 'done'
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: done ? '#A5D6A7' : running ? '#FFCC80' : '#D6E0EA', lw: 1.2 })
  txt(ctx, '⏱ 停表 t', x + 8, y + 11, { color: '#546E7A', fs: 7.4, weight: 900 })
  const stTxt = done ? '已停表' : running ? '计时中' : sub === 'paused' ? '已暂停' : '待释放'
  const stCol = done ? C.green : running ? C.orange : C.gray
  txt(ctx, stTxt, x + w - 8, y + 11, { color: stCol, fs: 7.0, weight: 900, align: 'right' })
  let tShow = '0.00'
  if (done) tShow = trial.t.toFixed(2)
  else if (sw && (running || sub === 'paused')) tShow = sw.stopwatch.toFixed(2)
  txt(ctx, tShow, x + 8, y + 28, { color: '#263238', fs: 14.4, weight: 900, font: MONO, align: 'left' })
  ctx.save()
  ctx.font = `900 14.4px ${MONO}`
  const tw = ctx.measureText(tShow).width
  ctx.restore()
  txt(ctx, 's', x + 10 + tw, y + 31, { color: '#78909C', fs: 7.6, weight: 800 })
  const k = sw ? sw.count : 0
  txt(ctx, `全振动 ${k} / ${trial.n}`, x + 8, y + 42, { color: '#37474F', fs: 7.0, weight: 800, font: MONO })
  const bw = w - 16
  rr(ctx, x + 8, y + 47, bw, 4, 2)
  ctx.fillStyle = '#ECEFF1'; ctx.fill()
  if (k > 0) {
    rr(ctx, x + 8, y + 47, Math.max(2, bw * (k / trial.n)), 4, 2)
    ctx.fillStyle = done ? C.green : C.orange; ctx.fill()
  }
  const tl = trialTimeline(trial)
  const ln1 = `真实 ${tl.tStop.toFixed(2)} s → 画面 ${tl.screen} s`
  const ln2 = `（${slowLabel(tl.speed)} · 非真实时间）`
  txt(ctx, ln1, x + 8, y + h - 15, { color: '#90A4AE', fs: fitFs(ctx, ln1, 5.8, w - 16, FONT, 700), weight: 700 })
  txt(ctx, ln2, x + 8, y + h - 7, { color: '#90A4AE', fs: fitFs(ctx, ln2, 5.8, w - 16, FONT, 700), weight: 700 })
}

function drawStage(ctx, L, G, s) {
  drawGvLightSpace(ctx, L)
  const g = stageGeom(G)
  const { scale, wallX, eqX, trackY, rulerY, ground } = g
  const parts = s.installed
  const next = nextPartOf(s)
  const phase = s.phase
  const trial = s.trial
  const pulse = 0.5 + 0.5 * Math.sin(s.clock * 4.2)

  // 台面
  drawBench(ctx, G.x0 - 2, G.stageRight + 2, ground, { dark: false, thick: 9 })

  // 振子位移（相对平衡位置 x 的像素偏移）
  let xNow = 0
  let run = null
  if (phase === 'run') {
    const tl = trialTimeline(trial)
    const tau = s.sub === 'idle' ? 0 : s.sub === 'done' ? tl.tStop : (s.sub === 'moving' || s.sub === 'paused') ? s.simT * tl.speed : 0
    run = runState(trial, tau)
    xNow = trial.A * Math.cos(run.phi)
  }
  const dx = xNow * scale
  const bx = eqX + dx

  // 轨道（固定支架装好后就有）
  if (parts.stand) drawTrack(ctx, wallX, G.stageRight - 4, trackY + 13, { dark: false })
  // 刻度尺
  if (parts.ruler) drawRulerH(ctx, eqX, rulerY, 0.6, scale, { dark: false })
  else if (next === 'ruler') {
    dashBox(ctx, eqX - 152, rulerY - 2, 304, 18, 2, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '④ 刻度尺', eqX, rulerY + 26, 'center')
  }
  // 振幅虚线 + 标注（装齐后）
  if (phase === 'run') {
    const ax = trial.A * scale
    ctx.save()
    ctx.setLineDash([2.6, 2.6])
    ctx.strokeStyle = 'rgba(106,27,154,0.45)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(eqX - ax, trackY - 34); ctx.lineTo(eqX - ax, rulerY + 12)
    ctx.moveTo(eqX + ax, trackY - 34); ctx.lineTo(eqX + ax, rulerY + 12)
    ctx.stroke()
    ctx.restore()
    txt(ctx, '−A', eqX - ax, trackY - 37, { color: C.purple, fs: 6.8, weight: 900, font: MONO, align: 'center' })
    txt(ctx, '+A', eqX + ax, trackY - 37, { color: C.purple, fs: 6.8, weight: 900, font: MONO, align: 'center' })
    txt(ctx, `A = ${trial.A.toFixed(2)} m`, eqX, trackY - 49, { color: C.purple, fs: 7.2, weight: 900, font: MONO, align: 'center' })
  }
  // 固定支架
  if (parts.stand) drawWall(ctx, wallX, trackY - 34, trackY + 16, { dark: false })
  else if (next === 'stand') {
    dashBox(ctx, wallX - 13, trackY - 38, 26, 58, 3, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '① 固定支架', wallX + 6, trackY + 40, 'center')
  }
  // 弹簧
  if (parts.spring) {
    drawSpring(ctx, wallX, bx - 17, trackY, { dark: false, coils: 13, amp: 9.5, lw: 1.9 })
  } else if (next === 'spring') {
    dashBox(ctx, wallX + 2, trackY - 12, eqX - wallX - 22, 24, 5, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '② 弹簧', (wallX + eqX) / 2, trackY - 26, 'center')
  }
  // 振子
  if (parts.block) {
    drawBlock(ctx, bx, trackY, { dark: false, label: `${trial.m.toFixed(2)} kg`, pointer: true, color: trial.inFit ? null : ['#FFCC80', '#EF9A50', '#C65F10'] })
  } else if (next === 'block') {
    dashBox(ctx, eqX - 21, trackY - 17, 42, 34, 4, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '③ 振子', eqX + 28, trackY, 'left')
  }
  // 停表卡
  if (parts.stopwatch) drawTimerCard(ctx, g.cardX, g.cardY, g.cardW, 86, s, run)
  else if (next === 'stopwatch') {
    dashBox(ctx, g.cardX, g.cardY, g.cardW, 86, 9, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '⑤ 停表', g.cardX + g.cardW / 2, g.cardY + 44, 'center')
  }
  // 运行读数（舞台左上）
  if (phase === 'run' && run) {
    const xTxt = `x = ${xNow >= 0 ? '+' : ''}${xNow.toFixed(3)} m`
    const vTxt = `v = ${run.v >= 0 ? '+' : ''}${run.v.toFixed(3)} m/s`
    txt(ctx, xTxt, G.x0 + 4, G.stageTop + 12, { color: C.blue, fs: 8.4, weight: 900, font: MONO })
    txt(ctx, vTxt, G.x0 + 4, G.stageTop + 26, { color: C.green, fs: 8.4, weight: 900, font: MONO })
    const aTxt = `a = ${run.a >= 0 ? '+' : ''}${run.a.toFixed(2)} m/s²`
    txt(ctx, aTxt, G.x0 + 4, G.stageTop + 40, { color: C.red, fs: 8.4, weight: 900, font: MONO })
  }
  // 装齐前的提示条（台面上方）
  if (phase === 'build') {
    txt(ctx, '按 ①→⑤ 顺序点装（也可点右下按钮）', G.cx, ground - 14, { color: '#90A4AE', fs: 7.4, weight: 700, align: 'center' })
  }
}

/* ================================================================== */
/* 画布：右侧读数栏（亮场卡片）                                          */
/* ================================================================== */
function drawPanel(ctx, G, s, run) {
  const px = G.panelX
  const pw = G.panelW
  const trial = s.trial
  const built = s.phase === 'run'
  const done = s.sub === 'done'
  let y = G.top + 10

  // 头部
  card(ctx, px, y, pw, 46, { r: 10, fill: 'rgba(255,255,255,0.97)', stroke: '#D6E0EA', lw: 1 })
  txt(ctx, '⏱ 简谐运动 · 实验台', px + 10, y + 15, { color: C.ink, fs: 10.6, weight: 900 })
  txt(ctx, `k ${trial.k} N/m ＋ m ${trial.m.toFixed(2)} kg → T = 2π√(m/k)`, px + 10, y + 32, { color: C.gray, fs: fitFs(ctx, `k ${trial.k} N/m ＋ m ${trial.m.toFixed(2)} kg → T = 2π√(m/k)`, 7.2, pw - 20, MONO, 700), weight: 700, font: MONO })
  y += 46 + 6

  // 读数卡 2×2
  const gap = 6
  const cw = (pw - gap) / 2
  const ch = 46
  let tShow = '—'
  if (built) {
    if (done) tShow = trial.t.toFixed(2)
    else if (s.sub === 'moving' || s.sub === 'paused') tShow = run ? run.stopwatch.toFixed(2) : '0.00'
  }
  const errOk = Math.abs(trial.errPct) <= 2
  const defs = [
    { label: '理论周期 T', value: `${trial.T.toFixed(3)} s`, sub: 'T = 2π√(m/k)', color: C.blue },
    { label: '停表 t', value: tShow === '—' ? '—' : `${tShow} s`, sub: `${trial.n} 次全振动`, color: C.teal },
    { label: '测得周期 T测', value: done ? `${trial.Tmeas.toFixed(3)} s` : '—', sub: 'T测 = t / n', color: C.purple },
    { label: '偏差 (T测−T)/T', value: done ? `${signed(trial.errPct, 2)}%` : '—', sub: done ? (errOk ? '✓ 与理论相符' : '⚠ 偏大/偏小') : '与理论周期对比', color: done ? (errOk ? C.green : C.red) : C.gray },
  ]
  defs.forEach((d, i) => {
    const cx = px + (i % 2) * (cw + gap)
    const cy = y + Math.floor(i / 2) * (ch + gap)
    card(ctx, cx, cy, cw, ch, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: hexA(d.color, 0.35), lw: 1 })
    txt(ctx, d.label, cx + 8, cy + 10.5, { color: d.color, fs: fitFs(ctx, d.label, 7.2, cw - 14, FONT, 900), weight: 900 })
    txt(ctx, d.value, cx + 8, cy + 26, { color: C.ink, fs: 12.6, weight: 900, font: MONO })
    txt(ctx, d.sub, cx + 8, cy + 38, { color: C.gray, fs: fitFs(ctx, d.sub, 6.3, cw - 14, MONO, 700), weight: 700, font: MONO })
  })
  y += 2 * ch + gap + 6

  // 公式卡
  const fh = 46
  rr(ctx, px, y, pw, fh, 10)
  ctx.fillStyle = done ? 'rgba(232,245,233,0.95)' : 'rgba(255,255,255,0.9)'
  ctx.fill()
  ctx.strokeStyle = done ? 'rgba(129,199,132,0.9)' : '#D6E0EA'
  ctx.lineWidth = done ? 1.3 : 1
  ctx.stroke()
  txt(ctx, done ? 'T = 2π√(m/k)（代入数据）' : 'T = 2π√(m/k)', px + 10, y + 12, { color: done ? '#1B5E20' : '#546E7A', fs: 8.2, weight: 900 })
  if (done) {
    const l1 = `T = 2π√(${trial.m.toFixed(2)}/${trial.k}) = ${trial.T.toFixed(3)} s`
    const l2 = `T测 = t/n = ${trial.t.toFixed(2)}/${trial.n} = ${trial.Tmeas.toFixed(3)} s`
    txt(ctx, l1, px + 10, y + 25, { color: '#2E7D32', fs: fitFs(ctx, l1, 7.4, pw - 20, MONO, 800), weight: 800, font: MONO })
    txt(ctx, l2, px + 10, y + 37, { color: '#1B5E20', fs: fitFs(ctx, l2, 7.4, pw - 20, MONO, 800), weight: 800, font: MONO })
  } else {
    txt(ctx, '释放振子 → 读停表 t → T测 = t/n → 与 2π√(m/k) 对比', px + 10, y + 31, { color: '#90A4AE', fs: 7.2, weight: 700 })
  }
  y += fh + 6

  // T²–m 图线卡
  const chH = 98
  card(ctx, px, y, pw, chH, { r: 10, fill: 'rgba(255,255,255,0.97)', stroke: '#D6E0EA', lw: 1 })
  const an = analyzeRecords(s.records)
  txt(ctx, 'T²–m 图线（k = 20 N/m、A = 0.10 m）', px + 10, y + 12, { color: '#37474F', fs: fitFs(ctx, 'T²–m 图线（k = 20 N/m、A = 0.10 m）', 8.0, pw - 86, FONT, 900), weight: 900 })
  const tag = an.masses.length >= 2 ? `${fmt(an.fit.slope, 3)} → k ${fmt(an.kFit)}` : `已记 ${an.masses.length} / 4`
  txt(ctx, tag, px + pw - 10, y + 12, { color: an.ok ? C.green : C.gray, fs: 7.0, weight: 800, font: MONO, align: 'right' })
  const ax = px + 28
  const ay = y + 22
  const aw = pw - 42
  const ah = chH - 46
  const xMax = 1.1
  const yMax = 2.3
  const X = (v) => ax + (aw * v) / xMax
  const Y = (v) => ay + ah - (ah * v) / yMax
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.22)'
  ctx.lineWidth = 0.7
  for (let v = 0.2; v < xMax; v += 0.2) { ctx.beginPath(); ctx.moveTo(X(v), ay); ctx.lineTo(X(v), ay + ah); ctx.stroke() }
  for (let v = 0.5; v < yMax; v += 0.5) { ctx.beginPath(); ctx.moveTo(ax, Y(v)); ctx.lineTo(ax + aw, Y(v)); ctx.stroke() }
  ctx.strokeStyle = 'rgba(38,50,56,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay + ah); ctx.lineTo(ax + aw, ay + ah); ctx.stroke()
  ctx.restore()
  txt(ctx, 'T²/s²', ax - 2, ay + 1, { color: '#546E7A', fs: 5.9, weight: 800, font: MONO, align: 'right' })
  txt(ctx, 'm / kg', ax + aw - 3, ay + ah - 4, { color: '#546E7A', fs: 6.2, weight: 800, align: 'right' })
  ;[0, 0.4, 0.8].forEach((v) => txt(ctx, v.toFixed(1), X(v), ay + ah + 9, { color: '#78909C', fs: 6.0, weight: 700, font: MONO, align: 'center' }))
  ;[0, 1, 2].forEach((v) => txt(ctx, `${v}`, ax - 4, Y(v), { color: '#78909C', fs: 6.0, weight: 700, font: MONO, align: 'right' }))
  if (an.fitRecs.length === 0) {
    txt(ctx, '记录 2 组以上（k = 20、A = 0.10）→ 自动描点、拟合', ax + aw / 2, ay + ah / 2 - 2, { color: '#90A4AE', fs: fitFs(ctx, '记录 2 组以上（k = 20、A = 0.10）→ 自动描点、拟合', 6.8, aw - 6, FONT, 700), weight: 700, align: 'center' })
  } else {
    if (an.fitRecs.length >= 2 && Number.isFinite(an.fit.slope)) {
      const x1 = 0
      const x2 = 1.05
      ctx.save()
      ctx.strokeStyle = 'rgba(46,125,50,0.85)'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(X(x1), Y(an.fit.slope * x1 + an.fit.intercept))
      ctx.lineTo(X(x2), Y(an.fit.slope * x2 + an.fit.intercept))
      ctx.stroke()
      ctx.restore()
    }
    an.fitRecs.forEach((r, i) => {
      ctx.fillStyle = C.blue
      ctx.beginPath(); ctx.arc(X(r.m), Y(r.Tmeas2), 2.9, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 0.8; ctx.stroke()
      txt(ctx, `${i + 1}`, X(r.m) + 4, Y(r.Tmeas2) - 5, { color: C.blue, fs: 6.2, weight: 800, font: MONO })
    })
  }
  y += chH + 6

  // 记录卡（最近 4 条）
  const recs = s.records.slice(-4)
  const rh = 20 + Math.max(1, recs.length) * 13 + 6
  card(ctx, px, y, pw, rh, { r: 10, fill: 'rgba(255,255,255,0.97)', stroke: '#D6E0EA', lw: 1 })
  txt(ctx, `记录表（${s.records.length} 组）`, px + 10, y + 12, { color: '#37474F', fs: 8.2, weight: 900 })
  if (recs.length === 0) {
    txt(ctx, '还没有记录：测完一组 → 点「记录数据」', px + 10, y + 27, { color: '#90A4AE', fs: 6.8, weight: 700 })
  } else {
    recs.forEach((r, i) => {
      const idx = s.records.length - recs.length + i + 1
      const col = r.inFit ? '#37474F' : C.red
      const line = `#${idx} ${recText(r)}`
      txt(ctx, line, px + 10, y + 26 + i * 13, { color: col, fs: fitFs(ctx, line, 6.6, pw - 20, MONO, 700), weight: 700, font: MONO })
    })
  }
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
export default function NbShmLab() {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const S = useRef(null)
  if (!S.current) S.current = initState()
  const animRef = useRef(0)
  const [, setTick] = React.useState(0)
  const geomRef = useRef(null)
  const bumpUI = () => flushSync(() => setTick((x) => x + 1))

  const draw = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.width / dpr
    const h = canvas.height / dpr
    if (!(w > 0) || !(h > 0)) return
    const L = shLayout(w, h)
    const s = S.current
    s.compact = typeof window !== 'undefined' && window.innerWidth <= 900
    const G = shLabGeom(L, { panelW: s.compact ? 238 : 300, compact: s.compact })
    geomRef.current = { L, G, g: stageGeom(G) }
    const sc = L.k * dpr
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
    try {
      const tl = trialTimeline(s.trial)
      const tau = s.phase !== 'run' || s.sub === 'idle' ? 0 : s.sub === 'done' ? tl.tStop : s.simT * tl.speed
      const run = s.phase === 'run' ? runState(s.trial, tau) : null
      drawStage(ctx, L, G, s)
      drawPanel(ctx, G, s, run)
    } catch (err) {
      ctx.fillStyle = '#C62828'
      ctx.font = '700 13px sans-serif'
      ctx.fillText(`绘制异常：${err && err.message ? err.message : err}`, -L.W / 2 + 16, -L.H / 2 + 24)
    }
    ctx.restore()
  }

  const resize = () => {
    const canvas = canvasRef.current
    const wrap = canvasRef.current && canvasRef.current.parentElement
    if (!canvas || !wrap) return
    const r = wrap.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cw = Math.round(Math.max(1, r.width) * dpr)
    const chh = Math.round(Math.max(1, r.height) * dpr)
    if (canvas.width !== cw || canvas.height !== chh) { canvas.width = cw; canvas.height = chh }
    draw()
  }

  useEffect(() => {
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { resize() }) : null
    if (ro && wrapRef.current) ro.observe(wrapRef.current)
    const onWin = () => resize()
    window.addEventListener('resize', onWin)
    let stop = false
    let lastNow = performance.now()
    const loop = (now) => {
      if (stop) return
      const s = S.current
      const dt = Math.min((now - lastNow) / 1000, 0.05)
      lastNow = now
      s.clock = now / 1000
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 2.2)
      if (s.phase === 'run' && s.sub === 'moving') {
        const tl = trialTimeline(s.trial)
        s.simT = Math.min(tl.screen, s.clock - s.t0)
        const st = runState(s.trial, s.simT * tl.speed)
        if (st.count !== s.lastCount) { s.lastCount = st.count; s.flash = 1 }
        if (s.simT >= tl.screen) {
          s.sub = 'done'
          s.tone = Math.abs(s.trial.errPct) <= 2 ? 'ok' : 'warn'
          s.msg = doneMsg(s)
          bumpUI()
        }
      }
      draw()
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => {
      stop = true
      cancelAnimationFrame(animRef.current)
      if (ro) ro.disconnect()
      window.removeEventListener('resize', onWin)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- 交互动作 ---------------- */
  const act = (fn) => { fn(S.current); bumpUI(); draw() }

  const enterRun = (s) => {
    s.phase = 'run'
    s.sub = 'idle'
    s.simT = 0
    s.lastCount = 0
    s.trial = shmTrial({ k: s.k, m: s.m, A: s.A, n: s.n })
    s.tone = 'info'
    s.msg = `器材装齐 ✓ 先调参数，再点「▶ 释放振子并计时」。${describe(s)}`
  }

  const installPart = (part) => act((s) => {
    if (s.phase !== 'build') return
    const next = nextPartOf(s)
    if (!next) return
    if (part !== next) {
      s.tone = 'warn'
      s.msg = `安装顺序不对：应该先装「${PART_NAME[next]}」（${PART_TIP[next].split('：')[1]}）。`
      return
    }
    s.installed = { ...s.installed, [part]: true }
    if (PARTS.every((p) => s.installed[p])) {
      enterRun(s)
    } else {
      const nxt = nextPartOf(s)
      s.tone = 'info'
      s.msg = `✓ 已装「${PART_NAME[part]}」。下一件：${nxt ? PART_NAME[nxt] : ''}（${nxt ? PART_TIP[nxt].split('：')[1] : ''}）。`
    }
  })

  const buildNext = () => act((s) => {
    const next = nextPartOf(s)
    if (s.phase !== 'build' || !next) return
    installPart(next)
  })

  const setOpt = (field, val) => act((s) => {
    if (s.phase !== 'run') return
    if (s[field] === val) return
    s[field] = val
    s.trial = shmTrial({ k: s.k, m: s.m, A: s.A, n: s.n })
    s.sub = 'idle'
    s.simT = 0
    s.lastCount = 0
    s.flash = 0
    s.tone = 'info'
    s.msg = `已调整参数 → ${describe(s)}`
  })

  const drive = () => act((s) => {
    if (s.phase !== 'run') return
    const tl = trialTimeline(s.trial)
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'info'
      s.msg = '已暂停 —— 点「▶ 继续」接着计时，或「↺ 重放」回到待释放。'
      return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = `继续计时…（画面 ${slowLabel(tl.speed)}，非真实时间）`
      return
    }
    if (s.sub === 'done') {
      s.simT = 0
      s.lastCount = 0
      s.flash = 0
    }
    s.t0 = s.clock
    s.simT = 0
    s.sub = 'moving'
    s.tone = 'info'
    s.msg = `释放振子（A = ${s.trial.A.toFixed(2)} m）→ 第一次经过平衡位置开始计时 → 数 ${s.trial.n} 次全振动 → 停表（画面 ${slowLabel(tl.speed)}，非真实时间）。`
  })

  const rewind = () => act((s) => {
    if (s.phase !== 'run') return
    s.sub = 'idle'
    s.simT = 0
    s.lastCount = 0
    s.flash = 0
    s.tone = 'info'
    s.msg = describe(s)
  })

  const record = () => act((s) => {
    if (s.sub !== 'done') {
      s.tone = 'warn'
      s.msg = '先点「▶ 释放振子并计时」把这一组测完（数满 n 次全振动、停表读数出来），再记录数据。'
      return
    }
    const rec = s.trial
    const res = addShmRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'
      s.msg = res.reason
      return
    }
    s.records = res.records
    s.tone = rec.inFit ? 'ok' : 'warn'
    s.msg = `📌 已记录 #${s.records.length}：${recText(rec)}（T测 与理论相差 ${signed(rec.errPct)}%）${rec.inFit ? '' : ' ⚠ 不是 k = 20 N/m、A = 0.10 m 的条件，这组不计入 T²–m 拟合（只作对照）。'}`
    if (s.concluded) s.concluded = false
  })

  const conclude = () => act((s) => {
    const c = concludeShm(s.records)
    s.concluded = c.done
    s.tone = c.done ? 'ok' : 'warn'
    s.msg = c.msg
  })

  const resetAll = () => act((s) => {
    const fresh = initState()
    fresh.compact = s.compact
    fresh.clock = s.clock
    Object.assign(s, fresh)
    s.tone = 'info'
  })

  /* ---------------- 点击画布：点橙色虚线框装下一件 ---------------- */
  const onCanvasClick = (ev) => {
    const s = S.current
    if (s.phase !== 'build') return
    const next = nextPartOf(s)
    if (!next) return
    const canvas = canvasRef.current
    const geo = geomRef.current
    if (!canvas || !geo) return
    const { L, g } = geo
    const r = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.width / dpr
    const h = canvas.height / dpr
    const lx = ((ev.clientX - r.left) / r.width) * w / L.k - w / 2 / L.k
    const ly = ((ev.clientY - r.top) / r.height) * h / L.k - h / 2 / L.k
    const inBox = (x0, y0, w0, h0) => lx >= x0 && lx <= x0 + w0 && ly >= y0 && ly <= y0 + h0
    const { wallX, eqX, trackY, rulerY } = g
    let hit = false
    if (next === 'stand') hit = inBox(wallX - 18, trackY - 42, 36, 66)
    else if (next === 'spring') hit = inBox(wallX, trackY - 18, eqX - wallX - 12, 36)
    else if (next === 'block') hit = inBox(eqX - 26, trackY - 22, 52, 44)
    else if (next === 'ruler') hit = inBox(eqX - 156, rulerY - 6, 312, 26)
    else if (next === 'stopwatch') hit = inBox(g.cardX - 4, g.cardY - 4, g.cardW + 8, 94)
    if (hit) installPart(next)
  }

  /* ---------------- 渲染数据 ---------------- */
  const s = S.current
  s.compact = typeof window !== 'undefined' && window.innerWidth <= 900
  const nextPart = nextPartOf(s)
  const trial = s.trial
  const tl = trialTimeline(trial)
  const rc = (() => {
    const tau = s.sub === 'done' ? tl.tStop : s.sub === 'moving' || s.sub === 'paused' ? s.simT * tl.speed : 0
    const run = runState(trial, tau)
    const done = s.sub === 'done'
    const built = s.phase === 'run'
    const tVal = !built ? '—' : done ? `${trial.t.toFixed(2)} s` : (s.sub === 'moving' || s.sub === 'paused') ? `${run.stopwatch.toFixed(2)} s` : '—'
    const errOk = Math.abs(trial.errPct) <= 2
    return [
      { k: 'T', label: '理论周期 T = 2π√(m/k)', value: `${trial.T.toFixed(3)} s`, sub: `ω = √(k/m) = ${trial.omega.toFixed(2)} rad/s`, color: C.blue },
      { k: 't', label: '停表读数 t', value: tVal, sub: `数 ${trial.n} 次全振动`, color: C.teal },
      { k: 'Tm', label: '测得周期 T测 = t / n', value: done ? `${trial.Tmeas.toFixed(3)} s` : '—', sub: `T测 = ${done ? trial.t.toFixed(2) : 't'} / ${trial.n}`, color: C.purple },
      { k: 'err', label: '偏差 (T测 − T) / T', value: done ? `${signed(trial.errPct, 2)}%` : '—', sub: done ? (errOk ? '✓ 与理论相符（≤ 2%）' : '⚠ 偏差偏大，看次数 n') : '与理论周期对比', color: done ? (errOk ? C.green : C.red) : C.gray },
    ]
  })()
  const driveLabel = s.sub === 'moving' ? '⏸ 暂停' : s.sub === 'paused' ? '▶ 继续' : s.sub === 'done' ? '▶ 再测一次' : '▶ 释放振子并计时'
  const alreadyRec = s.records.some((r) => r.key === trial.key)
  const concl = concludeShm(s.records)
  const tone = s.tone === 'ok' ? C.green : s.tone === 'warn' ? C.orange : C.blue
  const btnCompact = { flex: '1 1 0', minWidth: 0, fontSize: 10.2, padding: '6px 2px' }

  return (
    <div ref={wrapRef} className="res" style={styles.bench}>
      <div className="res-canvas" style={{ position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', padding: 6, boxSizing: 'border-box' }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} onClick={onCanvasClick} />
        </div>
      </div>
      <aside className="res-bench" style={{ ...styles.panel, ...(s.compact ? styles.panelCompact : null) }}>
        <div style={styles.pTitle}>⏱ 简谐运动实验台</div>
        <div style={styles.pSub}>T = 2π√(m/k) · 累积法测周期 · T²–m 图线求 k</div>
        <div style={styles.pBadge}>自己动手 · 定量实验</div>

        {s.phase === 'build' ? (
          <div style={styles.box}>
            <div style={styles.secLabel}>① 按顺序装 5 件（点左图虚线框或下面按钮）</div>
            <div style={styles.palGrid}>
              {PARTS.map((p) => (
                <button key={p} type="button" data-act="part" data-part={p}
                  data-state={s.installed[p] ? 'done' : p === nextPart ? 'next' : 'todo'}
                  className={`res-part${s.installed[p] ? ' is-on' : ''}${p === nextPart ? ' is-next' : ''}`}
                  onClick={() => installPart(p)}
                  style={{ ...styles.partBtn, ...(s.installed[p] ? styles.partDone : p === nextPart ? styles.partNext : null) }}>
                  {PART_GLYPH[p]} {PART_NAME[p]}
                </button>
              ))}
            </div>
            {nextPart && (
              <button type="button" className="res-primary res-start" data-act="build" onClick={buildNext} style={styles.primary}>
                ▶ 装下一件：{PART_NAME[nextPart]}
              </button>
            )}
            <div style={styles.tip}>装配顺序：{PARTS.map((p) => PART_SHORT[p]).join(' → ')}。固定支架 → 弹簧左端；弹簧右端钩振子（光滑水平轨道）；刻度尺 0 刻度正对平衡位置；停表测 n 次全振动总时间 t。</div>
          </div>
        ) : (
          <div style={styles.box}>
            <div style={styles.secLabel}>② 劲度系数 k（N/m）　<span style={{ fontWeight: 600 }}>T ∝ 1/√k</span></div>
            <div style={styles.row}>
              {K_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="k" data-v={v} data-on={s.k === v ? '1' : '0'}
                  className={`res-sample${s.k === v ? ' is-on' : ''}`} onClick={() => setOpt('k', v)}
                  style={{ ...styles.btn, ...(s.k === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v}{v === DEFAULTS.k ? ' ★' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>③ 振子质量 m（kg）　<span style={{ fontWeight: 600 }}>T ∝ √m</span></div>
            <div style={styles.row}>
              {M_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="m" data-v={v} data-on={s.m === v ? '1' : '0'}
                  className={`res-sample${s.m === v ? ' is-on' : ''}`} onClick={() => setOpt('m', v)}
                  style={{ ...styles.btn, ...(s.m === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v.toFixed(2)}{v === DEFAULTS.m ? ' ★' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>④ 振幅 A（m）　<span style={{ fontWeight: 600 }}>T 与 A 无关（等时性）</span></div>
            <div style={styles.row}>
              {A_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="A" data-v={v} data-on={s.A === v ? '1' : '0'}
                  className={`res-sample${s.A === v ? ' is-on' : ''}`} onClick={() => setOpt('A', v)}
                  style={{ ...styles.btn, ...(s.A === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v.toFixed(2)}{v === DEFAULTS.A ? ' ★' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>⑤ 全振动次数 n（累积法）</div>
            <div style={styles.row}>
              {N_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="n" data-v={v} data-on={s.n === v ? '1' : '0'}
                  className={`res-sample${s.n === v ? ' is-on' : ''}`} onClick={() => setOpt('n', v)}
                  style={{ ...styles.btn, ...(s.n === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v} 次{v === DEFAULTS.n ? ' ★' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>⑥ 释放振子并计时（{slowLabel(tl.speed)}，非真实时间）</div>
            <div style={styles.btnRow}>
              <button type="button" className="res-primary res-start res-drive" data-act="drive" data-sub={s.sub} onClick={drive}
                style={{ ...styles.primary, flex: '2 1 60%', width: 'auto' }}>
                {driveLabel}
              </button>
              <button type="button" data-act="rewind" onClick={rewind} style={styles.ghost}>↺ 重放</button>
            </div>
            <div style={styles.tip}>
              从 x = +A 最大位移静止释放 → 第一次经过平衡位置（x = 0）起表（同方向过平衡位置计 1 次）→ 数满 n 次停表（按表误差 +0.10 s，模型口径）→ T测 = t/n → 与 T = 2π√(m/k) 比较。
            </div>
          </div>
        )}

        {/* 读数 */}
        <div style={styles.secLabel}>⑦ 读数（画布右侧同源）</div>
        <div style={styles.cards} data-role="cards">
          {rc.map((c) => (
            <div key={c.k} style={{ ...styles.card, borderColor: c.color + '55' }}>
              <div style={{ ...styles.cardLabel, color: c.color }}>{c.label}</div>
              <div style={styles.cardVal}>{c.value}</div>
              <div style={styles.cardSub}>{c.sub}</div>
            </div>
          ))}
        </div>

        {/* 记录 */}
        <div style={styles.secLabel}>⑧ 记录数据 → 作 T²–m 图线 → 得出结论</div>
        <div style={styles.recList} data-role="records">
          {s.records.length === 0 ? (
            <div style={styles.recEmpty}>还没有记录：测完一组 → 点「📌 记录数据」；T²–m 拟合需要至少 4 个不同质量（k = 20 N/m、A = 0.10 m）。</div>
          ) : s.records.map((r, i) => (
            <div key={r.key} data-role="record-row" style={styles.recRow}>
              <span style={{ color: r.inFit ? C.blue : C.red, ...styles.recNo }}>#{i + 1}</span> {recText(r)} {r.inFit ? '' : '（对照）'}
            </div>
          ))}
        </div>
        <div style={styles.btnRow}>
          <button type="button" className="res-record" data-act="record" onClick={record} disabled={alreadyRec || s.sub !== 'done'}
            style={{ ...styles.recBtn, ...(alreadyRec || s.sub !== 'done' ? styles.busy : null) }}>
            {alreadyRec ? '✓ 这组已记录（换参数再测）' : '📌 记录数据'}
          </button>
          <button type="button" className="res-primary res-start" data-act="conclude" onClick={conclude} style={{ ...styles.ghost, ...(s.concluded ? styles.busy : null) }}>
            ✓ 得出结论
          </button>
        </div>
        <div data-role="conclusion" data-done={s.concluded ? '1' : '0'}
          style={{ ...styles.concl, ...(s.concluded ? styles.conclOk : { borderColor: '#FFE0B2', background: '#FFF8E1' }) }}>
          <span style={{ color: s.concluded ? C.green : '#8D6E00' }}>
            {s.records.length === 0 ? '先测一组并记录；在 k = 20 N/m、A = 0.10 m 下至少测 4 个不同质量 m 后再点「✓ 得出结论」。' : concl.msg}
          </span>
        </div>
        <div style={styles.statusBox} data-role="status" data-tone={s.tone} data-phase={s.phase} data-sub={s.sub}>
          <span style={{ ...styles.statusDot, background: tone }} />
          <span style={{ color: tone }}>{s.msg}</span>
        </div>
        <button type="button" data-act="res-reset" className="res-reset" onClick={resetAll} style={styles.reset}>↺ 重置本台</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 样式（与 NbPendulumLab 同一套）                                       */
/* ================================================================== */
const styles = {
  bench: {
    display: 'flex', gap: 10, width: '100%', height: '100%', minHeight: 0, boxSizing: 'border-box',
    background: '#EEF3F9', padding: 10, alignItems: 'stretch',
  },
  canvasWrap: { flex: '1 1 auto', minWidth: 0, minHeight: 0, borderRadius: 12, overflow: 'hidden', position: 'relative', background: '#E8EFF7' },
  canvas: { position: 'absolute', left: 0, top: 0, display: 'block', width: '100%', height: '100%' },
  panel: {
    flex: '0 0 286px', width: 286, display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0,
    overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', paddingRight: 2,
  },
  panelCompact: { flex: '0 0 222px', width: 222, gap: 4, paddingRight: 0 },
  pTitle: { fontSize: 15, fontWeight: 900, color: C.ink },
  pSub: { fontSize: 11.5, color: C.gray, marginTop: -3 },
  pBadge: { alignSelf: 'flex-start', fontSize: 10.5, fontWeight: 800, color: C.orange, background: '#FFF3E0', border: '1px solid #FFCC80', borderRadius: 9, padding: '2px 8px' },
  secLabel: { fontSize: 11.5, fontWeight: 800, color: C.gray, marginTop: 2 },
  row: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  btn: {
    flex: '1 1 0', minWidth: 60, padding: '7px 6px', borderRadius: 8, border: '1.5px solid #CFD8DC', background: '#fff',
    color: C.ink, fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap',
  },
  btnOn: { borderColor: C.orange, background: '#FFF3E0', color: C.orange, boxShadow: '0 0 0 2px rgba(230,81,0,0.12)' },
  box: { display: 'flex', flexDirection: 'column', gap: 6 },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  partBtn: {
    padding: '8px 5px', borderRadius: 8, border: '1.5px dashed #B0BEC5', background: '#fff', color: C.ink,
    fontSize: 11.5, fontWeight: 800, cursor: 'pointer', textAlign: 'center',
  },
  partDone: { borderColor: C.green, background: '#E8F5E9', color: C.green, borderStyle: 'solid' },
  partNext: { borderColor: '#FFB300', background: '#FFF8E1', color: '#E65100' },
  primary: {
    width: '100%', padding: '9px 8px', borderRadius: 9, border: 'none', color: '#fff', fontSize: 13.5, fontWeight: 900, cursor: 'pointer',
    background: 'linear-gradient(135deg,#FF9800,#E65100)', boxShadow: '0 2px 6px rgba(230,81,0,0.28)',
  },
  btnRow: { display: 'flex', gap: 6, alignItems: 'stretch' },
  ghost: {
    flex: '0 0 auto', padding: '8px 9px', borderRadius: 9, border: '1.5px solid #B0BEC5', background: '#fff',
    color: C.ink, fontSize: 12, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap',
  },
  recBtn: {
    flex: '1 1 auto', padding: '8px 8px', borderRadius: 9, border: '1.5px solid #66BB6A', background: '#E8F5E9',
    color: C.green, fontSize: 12.5, fontWeight: 900, cursor: 'pointer',
  },
  busy: { opacity: 0.62 },
  tip: { fontSize: 10.8, lineHeight: 1.55, color: C.gray, background: '#F7FAFD', border: '1px solid #E3EAF1', borderRadius: 8, padding: '5px 7px' },
  cards: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  card: { background: '#fff', border: '1.5px solid #DBE4EC', borderRadius: 9, padding: '5px 8px', display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 },
  cardLabel: { fontSize: 11, fontWeight: 800 },
  cardVal: { fontSize: 17.5, fontWeight: 900, color: C.ink, fontFamily: 'Consolas, monospace', lineHeight: 1.15, whiteSpace: 'nowrap' },
  cardSub: { fontSize: 10, color: C.gray },
  recList: { display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 96, overflowY: 'auto' },
  recEmpty: { fontSize: 11, color: C.gray },
  recRow: { fontSize: 11, color: C.ink, background: '#fff', border: '1px solid #E3EAF1', borderRadius: 7, padding: '4px 6px', lineHeight: 1.4 },
  recNo: { fontWeight: 900 },
  concl: { fontSize: 11.5, lineHeight: 1.55, border: '1.5px solid #FFE0B2', borderRadius: 9, padding: '6px 8px', background: '#FFF8E1', fontWeight: 700 },
  conclOk: { borderColor: '#A5D6A7', background: '#E8F5E9', color: C.green },
  statusBox: { display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: 11.5, lineHeight: 1.5, background: '#fff', border: '1px solid #DBE4EC', borderRadius: 9, padding: '6px 8px', fontWeight: 700 },
  statusDot: { flex: '0 0 auto', width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  reset: { padding: '7px 8px', borderRadius: 9, border: '1.5px solid #CFD8DC', background: '#F5F7FA', color: C.gray, fontSize: 12, fontWeight: 800, cursor: 'pointer' },
}