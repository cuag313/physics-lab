import React, { useRef, useEffect } from 'react'
import { flushSync } from 'react-dom'
import {
  BOB_R, LENGTH_STEPS, ANGLE_STEPS, COUNT_STEPS, DEFAULTS, SMALL_ANGLE,
  measureTrial, swingState, trialTimeline, analyzeRecords, concludePendulum,
  addPendulumRecord, fmt, deg2rad,
} from './pendulumModel'
import {
  PD_SCALE_T2, PD_RULER_LEN, PD_COL as C, pdLayout, pdLabGeom, pendPose,
  drawStand, drawString, drawBob, drawRuler, drawBench, drawGvLightSpace,
  card, rr, txt, FONT, MONO, hexA, dashBox,
} from './pendulumRig'

/* ================================================================== */
/* 常量与文案                                                          */
/* ================================================================== */
const PARTS = ['stand', 'string', 'bob', 'ruler', 'stopwatch']
const PART_GLYPH = { stand: '🛠', string: '〰', bob: '⚪', ruler: '📏', stopwatch: '⏱' }
const PART_NAME = { stand: '铁架台', string: '细线', bob: '摆球', ruler: '米尺', stopwatch: '停表' }
const PART_TIP = {
  stand: '铁架台：底座放稳，立杆竖直，铁夹横杆的端点就是悬点 O',
  string: '细线：上端系在悬点 O，下端系摆球（上端不能松、线要竖直）',
  bob: '摆球：d = 40 mm 实心钢球，系在细线末端',
  ruler: '米尺：竖立在摆的右侧，0 刻度与悬点 O 等高',
  stopwatch: '停表：放在台面上，记录 n 次全振动的总时间 t',
}
const PART_SHORT = { stand: '铁架台', string: '细线', bob: '摆球', ruler: '米尺', stopwatch: '停表' }

const signed = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`

function initState() {
  const { l, theta0, n } = DEFAULTS
  return {
    phase: 'build',
    sub: 'idle',
    installed: {},
    l,
    theta0,
    n,
    trial: measureTrial({ l, theta0, n }),
    simT: 0,
    t0: 0,
    clock: 0,
    records: [],
    concluded: false,
    tone: 'info',
    msg: '自己动手：先在左侧舞台按顺序点装 5 件器材（铁架台 → 细线 → 摆球 → 米尺 → 停表），装错顺序会有提示。',
    compact: false,
    flash: 0,
    lastCount: 0,
  }
}

const nextPartOf = (s) => PARTS.find((p) => !s.installed[p]) || null

function describe(s) {
  const t = s.trial
  return `参数：摆线长 l = ${t.l.toFixed(2)} m（摆长 L = l + r = ${t.L.toFixed(3)} m）、摆角 θ₀ = ${t.theta0}°、全振动次数 n = ${t.n} → 点「▶ 释放摆球并计时」。`
}

function doneMsg(s) {
  const t = s.trial
  const warn = t.small ? '' : `⚠ θ₀ = ${t.theta0}° > 5°，摆角太大不是简谐：`
  return `${warn}停表 t = ${t.t.toFixed(2)} s（${t.n} 次全振动）→ T = t/n = ${t.Tmeas.toFixed(3)} s → g = 4π²L/T² = ${t.g.toFixed(2)} m/s²（与 9.80 相差 ${signed(t.errPct)}%）。点「📌 记录数据」。`
}

function recText(r) {
  return `l ${r.l.toFixed(2)} m · L ${r.L.toFixed(3)} m · t ${r.t.toFixed(2)} s · T ${r.Tmeas.toFixed(3)} s · g ${r.g.toFixed(2)}`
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

/** 画布文字按可用宽度自动缩字号（避免小字溢出卡片/与邻卡重叠） */
function fitFont(ctx, text, maxW, fs0, weight = 700, font = FONT, fsMin = 4.6) {
  let fs = fs0
  for (;;) {
    ctx.save(); ctx.font = `${weight} ${fs}px ${font}`
    const w = ctx.measureText(text).width
    ctx.restore()
    if (w <= maxW || fs <= fsMin) return fs
    fs = Math.max(fsMin, fs - 0.25)
  }
}

function drawTimerCard(ctx, x, y, w, h, s, sw) {
  const trial = s.trial
  const sub = s.sub
  const running = sub === 'moving'
  const done = sub === 'done'
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: done ? '#A5D6A7' : running ? '#FFCC80' : '#D6E0EA', lw: 1.2 })
  txt(ctx, '⏱ 停表 t', x + 8, y + 12, { color: '#546E7A', fs: 7.6, weight: 900 })
  const stTxt = done ? '已停表' : running ? '计时中' : sub === 'paused' ? '已暂停' : '待释放'
  const stCol = done ? C.green : running ? C.orange : C.gray
  txt(ctx, stTxt, x + w - 8, y + 12, { color: stCol, fs: 7.2, weight: 900, align: 'right' })
  // 停表读数
  let tShow = '0.00'
  if (done) tShow = trial.t.toFixed(2)
  else if (sw && (running || sub === 'paused')) tShow = sw.stopwatch.toFixed(2)
  txt(ctx, tShow, x + 8, y + 30, { color: '#263238', fs: 15.0, weight: 900, font: MONO, align: 'left' })
  ctx.save()
  ctx.font = `900 15.0px ${MONO}`
  const tw = ctx.measureText(tShow).width
  ctx.restore()
  txt(ctx, 's', x + 10 + tw, y + 33, { color: '#78909C', fs: 8, weight: 800 })
  // 计数
  const k = sw ? sw.count : 0
  txt(ctx, `全振动 ${k} / ${trial.n}`, x + 8, y + 44, { color: '#37474F', fs: 7.2, weight: 800, font: MONO })
  // 进度条
  const bw = w - 16
  rr(ctx, x + 8, y + 49, bw, 4, 2)
  ctx.fillStyle = '#ECEFF1'; ctx.fill()
  if (k > 0) {
    rr(ctx, x + 8, y + 49, Math.max(2, bw * (k / trial.n)), 4, 2)
    ctx.fillStyle = done ? C.green : C.orange; ctx.fill()
  }
  // 倍率说明：拆两行并自动缩字号，保证落在卡片内（原先一行超出卡片被右栏盖住）
  const tl = trialTimeline(trial)
  const ln1 = `真实 ${tl.tStop.toFixed(1)} s → 画面 ${tl.screen} s`
  const ln2 = `（加速 ×${tl.speed.toFixed(1)} · 非真实时间）`
  txt(ctx, ln1, x + 8, y + h - 16, { color: '#90A4AE', fs: fitFont(ctx, ln1, w - 16, 5.9), weight: 700 })
  txt(ctx, ln2, x + 8, y + h - 8, { color: '#90A4AE', fs: fitFont(ctx, ln2, w - 16, 5.9), weight: 700 })
}

function drawStage(ctx, L, G, s) {
  drawGvLightSpace(ctx, L)
  const scale = PD_SCALE_T2
  const off = Math.max(0, (G.stageW - 380) * 0.5)
  const sx = G.x0 + 112 + off
  const rodX = sx - 42
  const rulerX = sx + 118
  const sy = G.stageTop + 6
  const ground = G.stageBot - 4
  const parts = s.installed
  const next = nextPartOf(s)
  const phase = s.phase
  const trial = s.trial
  const pulse = 0.5 + 0.5 * Math.sin(s.clock * 4.2)

  // 台面
  drawBench(ctx, G.x0 - 2, G.stageRight + 2, ground, { dark: false, thick: 9 })

  // 摆角 / 摆动状态
  let theta = 0
  let sw = null
  if (phase === 'run') {
    const tl = trialTimeline(trial)
    const tau = s.sub === 'idle' ? 0 : s.sub === 'done' ? tl.tStop : s.simT * tl.speed
    sw = swingState(trial, tau)
    theta = s.sub === 'idle' ? deg2rad(trial.theta0) : sw.theta
  }
  const pose = pendPose({ sx, sy, scale, l: trial.l, theta })

  // 平衡位置虚线
  if (parts.bob) {
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(38,50,56,0.30)'
    ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(sx, sy + 8); ctx.lineTo(sx, sy + pose.Lpx + 20); ctx.stroke()
    ctx.restore()
  }

  // 铁架台
  if (parts.stand) drawStand(ctx, { rodX, sx, sy, yGround: ground, dark: false })
  else if (next === 'stand') {
    dashBox(ctx, rodX - 36, sy - 16, 72, ground - sy + 16, 6, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '① 点这里装：铁架台', sx, sy + 120, 'center')
  }

  // 米尺
  if (parts.ruler) drawRuler(ctx, rulerX, sy, PD_RULER_LEN, scale, { dark: false })
  else if (next === 'ruler') {
    dashBox(ctx, rulerX - 2, sy - 2, 10, PD_RULER_LEN * scale + 4, 1.5, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '④ 米尺', rulerX + 14, sy + 60, 'left')
  }

  // 轨迹弧（装好细线与摆球后）
  if (parts.string && parts.bob) {
    const th0 = deg2rad(trial.theta0)
    ctx.save()
    ctx.setLineDash([2.5, 3])
    ctx.strokeStyle = 'rgba(21,101,192,0.32)'
    ctx.lineWidth = 1.1
    ctx.beginPath(); ctx.arc(sx, sy, pose.Lpx, Math.PI / 2 - th0, Math.PI / 2 + th0); ctx.stroke()
    ctx.restore()
  }

  // 细线
  if (parts.string) drawString(ctx, sx, sy, pose.bx, pose.by, parts.bob ? pose.rpx : 0, { dark: false })
  else if (next === 'string') {
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = hexA('#FB8C00', 0.4 + 0.5 * pulse)
    ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + pose.lpx); ctx.stroke()
    ctx.restore()
    ghostLabel(ctx, '② 细线', sx + 10, sy + 120, 'left')
  }

  // 摆球
  if (parts.bob) drawBob(ctx, pose.bx, pose.by, pose.rpx, { dark: false, glow: s.flash })
  else if (next === 'bob') {
    ctx.save()
    ctx.setLineDash([3, 2.4])
    ctx.strokeStyle = hexA('#FB8C00', 0.4 + 0.5 * pulse)
    ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.arc(sx, sy + pose.Lpx, pose.rpx + 5.5, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
    ghostLabel(ctx, '③ 摆球', sx + 16, sy + pose.Lpx, 'left')
  }

  // 标注：悬点 O、摆角、摆线长 l、摆长 L
  if (parts.stand) {
    ctx.fillStyle = '#C62828'
    ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, Math.PI * 2); ctx.fill()
    txt(ctx, 'O', sx - 7, sy + 1, { color: '#C62828', fs: 7.8, weight: 900, align: 'right' })
  }
  if (phase === 'run') {
    // 摆线长 l 的尺寸线（在细线左侧，文字竖排）
    const dlx = sx - 24
    ctx.save()
    ctx.strokeStyle = 'rgba(84,110,122,0.75)'
    ctx.lineWidth = 0.8
    ctx.beginPath(); ctx.moveTo(dlx, sy); ctx.lineTo(dlx, sy + pose.lpx); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(dlx - 3, sy); ctx.lineTo(dlx + 3, sy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(dlx - 3, sy + pose.lpx); ctx.lineTo(dlx + 3, sy + pose.lpx); ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.translate(dlx - 6, sy + pose.lpx * 0.5)
    ctx.rotate(-Math.PI / 2)
    txt(ctx, `l = ${trial.l.toFixed(2)} m`, 0, 0, { color: '#455A64', fs: 7.2, weight: 800, align: 'center' })
    ctx.restore()
    // 摆长 L（含半径）
    txt(ctx, `L = l + r = ${trial.L.toFixed(3)} m`, sx + 10, sy + 16, { color: C.blue, fs: 7.4, weight: 800, font: MONO })
    // 摆角弧
    const th = deg2rad(trial.theta0)
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.85)'
    ctx.lineWidth = 1.1
    ctx.beginPath(); ctx.arc(sx, sy, 34, Math.PI / 2 - th, Math.PI / 2); ctx.stroke()
    ctx.restore()
    txt(ctx, `θ₀ = ${trial.theta0}°${trial.small ? '' : ' ✗'}`, sx + 8, sy + 44, { color: trial.small ? '#E65100' : C.red, fs: 7.4, weight: 800 })
    if (s.sub === 'idle') {
      // 释放提示：从最大位移处放手
      ctx.save()
      ctx.strokeStyle = 'rgba(46,125,50,0.85)'
      ctx.lineWidth = 1.1
      ctx.setLineDash([2.4, 2.2])
      const a0 = Math.PI / 2 - th
      ctx.beginPath(); ctx.arc(sx, sy, 52, a0, a0 + 0.42); ctx.stroke()
      ctx.restore()
      txt(ctx, '释放', sx + 34, sy + 58, { color: C.green, fs: 7.2, weight: 800 })
    }
  }

  // 停表卡（舞台右上）
  const cardW = Math.min(102, Math.max(70, G.stageRight - (rulerX + 24) - 2))
  const cardX = rulerX + 24
  if (parts.stopwatch) drawTimerCard(ctx, cardX, G.stageTop + 2, cardW, 78, s, sw)
  else if (next === 'stopwatch') {
    dashBox(ctx, cardX, G.stageTop + 2, cardW, 78, 9, hexA('#FB8C00', 0.4 + 0.5 * pulse))
    ghostLabel(ctx, '⑤ 停表', cardX + cardW / 2, G.stageTop + 41, 'center')
  }

  // 装齐前的提示条（摆在台面上方，不再压在台面上）
  if (phase === 'build') {
    txt(ctx, '按 ①→⑤ 顺序点装（也可点右下按钮）', G.cx + off, ground - 14, { color: '#90A4AE', fs: 7.4, weight: 700, align: 'center' })
  }
}

/* ================================================================== */
/* 画布：右侧读数栏（亮场卡片）                                          */
/* ================================================================== */
function drawPanel(ctx, G, s, sw) {
  const px = G.panelX
  const pw = G.panelW
  const trial = s.trial
  const built = s.phase === 'run'
  const done = s.sub === 'done'
  let y = G.top + 10

  // 头部
  card(ctx, px, y, pw, 46, { r: 10, fill: 'rgba(255,255,255,0.97)', stroke: '#D6E0EA', lw: 1 })
  txt(ctx, '⏱ 单摆测重力加速度 · 实验台', px + 10, y + 15, { color: C.ink, fs: 10.6, weight: 900 })
  txt(ctx, `l ${trial.l.toFixed(2)} m ＋ r 0.020 m → L ${trial.L.toFixed(3)} m`, px + 10, y + 32, { color: C.gray, fs: 7.4, weight: 700, font: MONO })
  y += 46 + 6

  // 读数卡 2×2
  const gap = 6
  const cw = (pw - gap) / 2
  const ch = 46
  let tShow = '—'
  if (built) {
    if (done) tShow = trial.t.toFixed(2)
    else if (s.sub === 'moving' || s.sub === 'paused') tShow = sw ? sw.stopwatch.toFixed(2) : '0.00'
  }
  const defs = [
    { label: '摆长 L', value: built ? `${trial.L.toFixed(3)} m` : '—', sub: 'L = l + r', color: C.blue },
    { label: '停表 t', value: tShow === '—' ? '—' : `${tShow} s`, sub: `${trial.n} 次全振动`, color: C.teal },
    { label: '周期 T', value: done ? `${trial.Tmeas.toFixed(3)} s` : '—', sub: 'T = t / n', color: C.purple },
    { label: '测得 g', value: done ? trial.g.toFixed(2) : '—', sub: done ? `m/s² · ${signed(trial.errPct)}%` : 'g = 4π²L/T²', color: done ? (Math.abs(trial.errPct) <= 2 ? C.green : C.red) : C.green },
  ]
  defs.forEach((d, i) => {
    const cx = px + (i % 2) * (cw + gap)
    const cy = y + Math.floor(i / 2) * (ch + gap)
    card(ctx, cx, cy, cw, ch, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: hexA(d.color, 0.35), lw: 1 })
    txt(ctx, d.label, cx + 8, cy + 11, { color: d.color, fs: 7.4, weight: 900 })
    txt(ctx, d.value, cx + 8, cy + 26, { color: C.ink, fs: 13.2, weight: 900, font: MONO })
    txt(ctx, d.sub, cx + 8, cy + 38, { color: C.gray, fs: 6.4, weight: 700, font: MONO })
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
  txt(ctx, done ? 'g = 4π²L / T²（代入数据）' : 'g = 4π²L / T²', px + 10, y + 12, { color: done ? '#1B5E20' : '#546E7A', fs: 8.2, weight: 900 })
  if (done) {
    txt(ctx, `T = t/n = ${trial.t.toFixed(2)}/${trial.n} = ${trial.Tmeas.toFixed(3)} s`, px + 10, y + 25, { color: '#2E7D32', fs: 7.6, weight: 800, font: MONO })
    txt(ctx, `g = 4π²×${trial.L.toFixed(3)}/${trial.Tmeas.toFixed(3)}² = ${trial.g.toFixed(2)} m/s²`, px + 10, y + 37, { color: '#1B5E20', fs: 7.6, weight: 800, font: MONO })
  } else {
    txt(ctx, '释放摆球 → 读停表 t → T = t/n → 代入求 g', px + 10, y + 31, { color: '#90A4AE', fs: 7.2, weight: 700 })
  }
  y += fh + 6

  // T²–L 图线卡
  const chH = 98
  card(ctx, px, y, pw, chH, { r: 10, fill: 'rgba(255,255,255,0.97)', stroke: '#D6E0EA', lw: 1 })
  const an = analyzeRecords(s.records)
  txt(ctx, 'T²–L 图线（小角度记录）', px + 10, y + 12, { color: '#37474F', fs: 8.2, weight: 900 })
  txt(ctx, an.smallCount >= 2 ? `k = ${fmt(an.fit.slope, 3)} s²/m → g = ${fmt(an.gFit)}` : `已记 ${an.smallCount} / ${an.lengths.length}`, px + pw - 10, y + 12, { color: an.ok ? C.green : C.gray, fs: 7.2, weight: 800, font: MONO, align: 'right' })
  const ax = px + 28
  const ay = y + 22
  const aw = pw - 42
  const ah = chH - 46
  const xMax = 1.3
  const yMax = 5.2
  const X = (v) => ax + (aw * v) / xMax
  const Y = (v) => ay + ah - (ah * v) / yMax
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.22)'
  ctx.lineWidth = 0.7
  for (let v = 0.4; v < xMax; v += 0.4) { ctx.beginPath(); ctx.moveTo(X(v), ay); ctx.lineTo(X(v), ay + ah); ctx.stroke() }
  for (let v = 1; v <= 5; v += 1) { ctx.beginPath(); ctx.moveTo(ax, Y(v)); ctx.lineTo(ax + aw, Y(v)); ctx.stroke() }
  ctx.strokeStyle = 'rgba(38,50,56,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay + ah); ctx.lineTo(ax + aw, ay + ah); ctx.stroke()
  ctx.restore()
  txt(ctx, 'T²', ax - 4, ay + 2, { color: '#546E7A', fs: 6.4, weight: 800, align: 'right' })
  // 横轴标注放在绘图区内右下角：原先与最右刻度「1.2」叠在一起
  txt(ctx, 'L / m', ax + aw - 3, ay + ah - 4, { color: '#546E7A', fs: 6.4, weight: 800, align: 'right' })
  ;[0, 0.4, 0.8, 1.2].forEach((v) => {
    txt(ctx, v.toFixed(1), X(v), ay + ah + 9, { color: '#78909C', fs: 6.0, weight: 700, font: MONO, align: 'center' })
  })
  ;[0, 2, 4].forEach((v) => {
    txt(ctx, `${v}`, ax - 4, Y(v), { color: '#78909C', fs: 6.0, weight: 700, font: MONO, align: 'right' })
  })
  if (an.small.length === 0) {
    txt(ctx, '记录 2 组以上小角度数据 → 自动描点、拟合直线', ax + aw / 2, ay + ah / 2 - 2, { color: '#90A4AE', fs: 6.8, weight: 700, align: 'center' })
  } else {
    // 拟合直线（≥2 点）
    if (an.small.length >= 2 && Number.isFinite(an.fit.slope)) {
      const x1 = 0.3
      const x2 = 1.3
      ctx.save()
      ctx.strokeStyle = 'rgba(46,125,50,0.85)'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(X(x1), Y(an.fit.slope * x1 + an.fit.intercept))
      ctx.lineTo(X(x2), Y(an.fit.slope * x2 + an.fit.intercept))
      ctx.stroke()
      ctx.restore()
    }
    an.small.forEach((r, i) => {
      ctx.fillStyle = C.blue
      ctx.beginPath(); ctx.arc(X(r.L), Y(r.T2), 2.9, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 0.8; ctx.stroke()
      txt(ctx, `${i + 1}`, X(r.L) + 4, Y(r.T2) - 5, { color: C.blue, fs: 6.2, weight: 800, font: MONO })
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
      const col = r.small ? '#37474F' : C.red
      txt(ctx, `#${idx} l ${r.l.toFixed(2)} · L ${r.L.toFixed(3)} · t ${r.t.toFixed(2)} s · T ${r.Tmeas.toFixed(3)} s · g ${r.g.toFixed(2)}`, px + 10, y + 26 + i * 13, { color: col, fs: 6.7, weight: 700, font: MONO })
    })
  }
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
export default function NbPendulumLab() {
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
    const L = pdLayout(w, h)
    const s = S.current
    s.compact = typeof window !== 'undefined' && window.innerWidth <= 900
    const G = pdLabGeom(L, { panelW: s.compact ? 238 : 300, compact: s.compact })
    geomRef.current = G
    const sc = L.k * dpr
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
    try {
      drawStage(ctx, L, G, s)
      drawPanel(ctx, G, s, s.sub === 'idle' ? null : swingState(s.trial, s.phase === 'run' ? (s.sub === 'done' ? trialTimeline(s.trial).tStop : s.simT * trialTimeline(s.trial).speed) : 0))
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
        const sw = swingState(s.trial, s.simT * tl.speed)
        if (sw.count !== s.lastCount) { s.lastCount = sw.count; s.flash = 1 }
        if (s.simT >= tl.screen) {
          s.sub = 'done'
          s.tone = s.trial.small && Math.abs(s.trial.errPct) <= 2 ? 'ok' : 'warn'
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
    s.trial = measureTrial({ l: s.l, theta0: s.theta0, n: s.n })
    s.tone = 'info'
    s.msg = `器材装齐 ✓ 先调参数，再点「▶ 释放摆球并计时」。${describe(s)}`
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
    s.trial = measureTrial({ l: s.l, theta0: s.theta0, n: s.n })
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
      s.msg = `继续计时…（画面加速 ×${tl.speed.toFixed(1)}，非真实时间）`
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
    s.msg = `释放摆球（θ₀ = ${s.trial.theta0}°）→ 第一次经过最低点开始计时 → 数 ${s.trial.n} 次全振动 → 停表（画面加速 ×${tl.speed.toFixed(1)}，非真实时间）。`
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
      s.msg = '先点「▶ 释放摆球并计时」把这一组测完（数满 n 次全振动、停表读数出来），再记录数据。'
      return
    }
    const rec = s.trial
    const res = addPendulumRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'
      s.msg = res.reason
      return
    }
    s.records = res.records
    s.tone = rec.small ? 'ok' : 'warn'
    s.msg = `📌 已记录 #${s.records.length}：${recText(rec)}（g 与 9.80 差 ${signed(rec.errPct)}%）${rec.small ? '' : ' ⚠ 摆角 > 5°，这组不计入 T²–L 拟合。'}`
    if (s.concluded) s.concluded = false
  })

  const conclude = () => act((s) => {
    const c = concludePendulum(s.records)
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
    const G = geomRef.current
    if (!canvas || !G) return
    const r = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.width / dpr
    const h = canvas.height / dpr
    const L = pdLayout(w, h)
    const lx = ((ev.clientX - r.left) / r.width) * w / L.k - w / 2 / L.k
    const ly = ((ev.clientY - r.top) / r.height) * h / L.k - h / 2 / L.k
    const scale = PD_SCALE_T2
    const off = Math.max(0, (G.stageW - 380) * 0.5)
    const sx = G.x0 + 112 + off
    const rodX = sx - 42
    const rulerX = sx + 118
    const sy = G.stageTop + 6
    const ground = G.stageBot - 4
    const trial = s.trial
    const Lpx = (trial.l + BOB_R) * scale
    const inBox = (x0, y0, w0, h0) => lx >= x0 && lx <= x0 + w0 && ly >= y0 && ly <= y0 + h0
    let hit = false
    if (next === 'stand') hit = inBox(rodX - 38, sy - 18, 76, ground - sy + 20)
    else if (next === 'string') hit = Math.abs(lx - sx) <= 12 && ly >= sy && ly <= sy + trial.l * scale + 8
    else if (next === 'bob') hit = Math.hypot(lx - sx, ly - (sy + Lpx)) <= 14
    else if (next === 'ruler') hit = inBox(rulerX - 6, sy - 4, 20, PD_RULER_LEN * scale + 8)
    else if (next === 'stopwatch') hit = inBox(rulerX + 22, G.stageTop, 110, 84)
    if (hit) installPart(next)
  }

  /* ---------------- 渲染数据 ---------------- */
  const s = S.current
  s.compact = typeof window !== 'undefined' && window.innerWidth <= 900
  const nextPart = nextPartOf(s)
  const trial = s.trial
  const rc = (() => {
    const sw = swingState(trial, s.sub === 'done' ? trialTimeline(trial).tStop : s.sub === 'moving' || s.sub === 'paused' ? s.simT * trialTimeline(trial).speed : 0)
    const done = s.sub === 'done'
    const built = s.phase === 'run'
    const tVal = !built ? '—' : done ? `${trial.t.toFixed(2)} s` : (s.sub === 'moving' || s.sub === 'paused') ? `${sw.stopwatch.toFixed(2)} s` : '—'
    return [
      { k: 'L', label: '摆长 L = l + r', value: built ? `${trial.L.toFixed(3)} m` : '—', sub: `l ${trial.l.toFixed(2)} m ＋ r 0.020 m`, color: C.blue },
      { k: 't', label: '停表读数 t', value: tVal, sub: `数 ${trial.n} 次全振动`, color: C.teal },
      { k: 'T', label: '周期 T = t / n', value: done ? `${trial.Tmeas.toFixed(3)} s` : '—', sub: `T = ${done ? trial.t.toFixed(2) : 't'} / ${trial.n}`, color: C.purple },
      { k: 'g', label: '测得 g = 4π²L/T²', value: done ? `${trial.g.toFixed(2)} m/s²` : '—', sub: done ? `与 9.80 差 ${signed(trial.errPct)}%` : 'g = 4π²L / T²', color: done ? (Math.abs(trial.errPct) <= 2 ? C.green : C.red) : C.green },
    ]
  })()
  const driveLabel = s.sub === 'moving' ? '⏸ 暂停' : s.sub === 'paused' ? '▶ 继续' : s.sub === 'done' ? '▶ 再测一次' : '▶ 释放摆球并计时'
  const alreadyRec = s.records.some((r) => r.key === trial.key)
  const concl = concludePendulum(s.records)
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
        <div style={styles.pTitle}>⏱ 单摆实验台</div>
        <div style={styles.pSub}>T = 2π√(L/g) · 累积法测周期 · T²–L 求 g</div>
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
              <button type="button" className="res-primary res-start" data-act="build" onClick={buildNext} style={{ ...styles.primary }}>
                ▶ 装下一件：{PART_NAME[nextPart]}
              </button>
            )}
            <div style={styles.tip}>装配顺序：{PARTS.map((p) => PART_SHORT[p]).join(' → ')}。铁架台 → 悬点 O；细线上端系 O、下端系摆球（d = 40 mm）；米尺 0 刻度与 O 等高；停表放台面。</div>
          </div>
        ) : (
          <div style={styles.box}>
            <div style={styles.secLabel}>② 摆线长 l（m）　<span style={{ fontWeight: 600 }}>L = l + r</span></div>
            <div style={styles.row}>
              {LENGTH_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="l" data-v={v} data-on={s.l === v ? '1' : '0'}
                  className={`res-sample${s.l === v ? ' is-on' : ''}`} onClick={() => setOpt('l', v)}
                  style={{ ...styles.btn, ...(s.l === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v.toFixed(2)}{v === DEFAULTS.l ? ' ★' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>③ 摆角 θ₀（≤ 5° 才接近简谐）</div>
            <div style={styles.row}>
              {ANGLE_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="theta0" data-v={v} data-on={s.theta0 === v ? '1' : '0'}
                  className={`res-sample${s.theta0 === v ? ' is-on' : ''}`} onClick={() => setOpt('theta0', v)}
                  style={{ ...styles.btn, ...(s.theta0 === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v}°{v === SMALL_ANGLE ? ' ★' : v === 20 ? ' ✗' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>④ 全振动次数 n（累积法）</div>
            <div style={styles.row}>
              {COUNT_STEPS.map((v) => (
                <button key={v} type="button" data-act="opt" data-val="n" data-v={v} data-on={s.n === v ? '1' : '0'}
                  className={`res-sample${s.n === v ? ' is-on' : ''}`} onClick={() => setOpt('n', v)}
                  style={{ ...styles.btn, ...(s.n === v ? styles.btnOn : null), ...(s.compact ? btnCompact : null) }}>
                  {v} 次{v === DEFAULTS.n ? ' ★' : ''}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>⑤ 释放摆球并计时（画面加速，非真实时间）</div>
            <div style={styles.btnRow}>
              <button type="button" className="res-primary res-start res-drive" data-act="drive" data-sub={s.sub} onClick={drive}
                style={{ ...styles.primary, flex: '2 1 60%', width: 'auto' }}>
                {driveLabel}
              </button>
              <button type="button" data-act="rewind" onClick={rewind} style={styles.ghost}>↺ 重放</button>
            </div>
            <div style={styles.tip}>
              从最大位移释放 → 第一次经过最低点按表（同方向过最低点计 1 次）→ 数满 n 次停表（比真实时刻晚 0.15 s，模型口径）→ T = t/n → g = 4π²L/T²。
            </div>
          </div>
        )}

        {/* 读数 */}
        <div style={styles.secLabel}>⑥ 读数（画布右侧同源）</div>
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
        <div style={styles.secLabel}>⑦ 记录数据 → 作 T²–L 图线 → 得出结论</div>
        <div style={styles.recList} data-role="records">
          {s.records.length === 0 ? (
            <div style={styles.recEmpty}>还没有记录：测完一组 → 点「📌 记录数据」；至少 4 个不同摆长（小角度 5°）。</div>
          ) : s.records.map((r, i) => (
            <div key={r.key} data-role="record-row" style={styles.recRow}>
              <span style={{ color: r.small ? C.blue : C.red, ...styles.recNo }}>#{i + 1}</span> {recText(r)}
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
            {s.concluded ? concl.msg : (s.records.length === 0 ? '先测一组并记录；至少 4 个不同摆长（小角度 5°）后再点「✓ 得出结论」。' : concl.msg)}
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
/* 样式（与 NbRocketLab 同一套）                                         */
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