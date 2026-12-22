import React, { useRef, useEffect, useState } from 'react'
import {
  SCHEMES, SCHEME_IDS, VEX_LEVELS, VEX_DEFAULT, V_ORBIT,
  stagePlan, simulateAscent, makeRocketRecord, addRocketRecord, rocketStats, concludeRocket,
  rocketRecordKey,
} from './rocketModel'
import {
  RK_PANEL_W, rkLayout, rkLabGeom, rkNiceCeil, rkPartBox,
  drawRocket, drawPad, drawDvLadder, drawAltRuler, drawSpentStage,
  rr, txt, FONT, MONO, card, drawGvLightSpace, drawGvGhost, hexA,
} from './rocketRig'

/* ================================================================== */
/* 配色 / 方案 / 时间轴                                                 */
/* ================================================================== */
const C = {
  ink: '#1F2A37', sub: '#607D8B', line: '#DBE4EC', blue: '#1565C0', lightBlue: '#64B5F6',
  green: '#2E7D32', red: '#C62828', orange: '#E65100', purple: '#6A1B9A', gold: '#F9A825', gray: '#90A4AE',
}
const PART_GLYPH = { engine: '🔥', tank: '🛢️', body: '🚀', payload: '🛰️' }
const PART_ORDER = ['engine', 'tank', 'body', 'payload']
const LEAD = 0.6 // 点火渐起（画面 s）
const SPEED = 10 // 燃烧段画面加速 ×10
const COAST_T = 2.6 // 滑行段画面时长（s）
const COAST_SIM = 20 // 滑行段画面 2.6 s 对应模拟 20 s（时间压缩）

const SCH = SCHEME_IDS.map((id) => {
  const sc = SCHEMES[id]
  return {
    ...sc,
    btn: `${'①②③'[SCHEME_IDS.indexOf(id)]} ${sc.short}`,
    title: `${sc.name} · ${sc.stages} 级`,
    sub: id === 'single'
      ? '一级烧到底：燃料 15.0 t / 壳 3.0 t / 燃烧 80 s'
      : id === 'two'
        ? '一级 12.0 t + 2.5 t 壳；二级 6.0 t + 1.2 t 壳'
        : '一级 8+2 t；二级 5+1.5 t；三级 3+0.8 t',
    formula: 'Δv = u·ln(m₀/m₁)（多级逐级累加）',
  }
})
const SCH_MAP = Object.fromEntries(SCH.map((s) => [s.id, s]))

/* ================================================================== */
/* 缓存与时间映射                                                       */
/* ================================================================== */
const SIM_CACHE = new Map()
function getSim(scheme, u) {
  const k = `${scheme}|${u}`
  if (!SIM_CACHE.has(k)) SIM_CACHE.set(k, simulateAscent(scheme, u))
  return SIM_CACHE.get(k)
}
function makeRun(scheme, u) {
  const sim = getSim(scheme, u)
  return { scheme, u, sim, tBurn: sim.tBurn, dur: LEAD + sim.tBurn / SPEED + COAST_T }
}
function simAt(sim, t) {
  const ss = sim.samples
  if (t <= 0) return ss[0]
  if (t >= ss[ss.length - 1].t) return ss[ss.length - 1]
  let lo = 0
  let hi = ss.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (ss[mid].t <= t) lo = mid
    else hi = mid
  }
  const a = ss[lo]
  const b = ss[hi]
  const f = (t - a.t) / Math.max(1e-6, b.t - a.t)
  return { t, h: a.h + (b.h - a.h) * f, v: a.v + (b.v - a.v) * f, m: a.m + (b.m - a.m) * f }
}
function simTimeOf(run, displayT) {
  if (displayT <= LEAD) return 0
  const tB = run.tBurn
  const burnDur = tB / SPEED
  if (displayT <= LEAD + burnDur) return (displayT - LEAD) * SPEED
  const f = Math.min(1, (displayT - LEAD - burnDur) / COAST_T)
  return tB + f * COAST_SIM
}
function flameOf(run, displayT) {
  if (displayT <= LEAD) return 0.4 * Math.max(0, displayT / LEAD)
  if (simTimeOf(run, displayT) >= run.tBurn - 1e-6) return 0
  return 1
}
function altAxis(hBurn) {
  const x = Math.max(hBurn * 1.1, 60e3)
  const step = rkNiceCeil(x / 4)
  return { max: step * 4, step }
}
function kmTxt(hM) {
  const km = hM / 1000
  if (km >= 1e4) return `${(km / 1e4).toFixed(2)}×10⁴ km`
  return `${Math.round(km)} km`
}

/* ================================================================== */
/* 文案（canvas 与 HTML 同源）                                          */
/* ================================================================== */
function instOf(S, scheme) {
  return S.installed[scheme] || { engine: false, tank: false, body: false, payload: false }
}
function builtOf(S, scheme) {
  const inst = instOf(S, scheme)
  return PART_ORDER.every((p) => inst[p])
}
function nextPartOf(S, scheme) {
  const inst = instOf(S, scheme)
  return PART_ORDER.find((p) => !inst[p]) || null
}
function describe(S) {
  const plan = stagePlan(S.scheme, S.u)
  const orbitTxt = plan.orbit ? '≥ 7.9 km/s ✓ 达到入轨门槛（理想）' : '< 7.9 km/s ✗ 达不到第一宇宙速度'
  return `u = ${(S.u / 1000).toFixed(1)} km/s → 理想 Δv = ${(plan.dvTotal / 1000).toFixed(2)} km/s，${orbitTxt}。点「▶ 点火升空」看 1D 竖直上升。`
}
function doneMsg(run) {
  const plan = stagePlan(run.scheme, run.u)
  const sim = run.sim
  const loss = (sim.gravityLoss + sim.dragLoss) / 1000
  return `升空完成：理想 Δv = ${(plan.dvTotal / 1000).toFixed(2)} km/s，竖直末速 ${(sim.vBurn / 1000).toFixed(2)} km/s（重力+阻力损失 ${loss.toFixed(2)} km/s），最高 ${kmTxt(sim.hMax)}。可「📌 记录数据」。`
}
function recText(r) {
  const nm = SCHEMES[r.scheme].short
  return `${nm} · u ${(r.u / 1000).toFixed(1)} → Δv ${(r.dvTotal / 1000).toFixed(2)} ${r.orbit ? '✓' : '✗'}（竖直末速 ${(r.vBurn / 1000).toFixed(2)}）`
}
function readCards(S) {
  const run = S.run
  const scheme = run ? run.scheme : S.scheme
  const u = run ? run.u : S.u
  const plan = stagePlan(scheme, u)
  const sim = run ? run.sim : getSim(scheme, u)
  const loss = (sim.gravityLoss + sim.dragLoss) / 1000
  return [
    { k: 'dv', label: '理想 Δv', value: (plan.dvTotal / 1000).toFixed(2), sub: plan.orbit ? 'km/s ✓≥7.9' : 'km/s <7.9', color: plan.orbit ? C.green : C.red },
    { k: 'v', label: '竖直末速', value: (sim.vBurn / 1000).toFixed(2), sub: 'km/s 关机时', color: C.blue },
    { k: 'h', label: '最大高度', value: `${Math.round(sim.hMax / 1000)}`, sub: 'km（滑行到顶）', color: C.purple },
    { k: 'loss', label: '重力+阻力', value: loss.toFixed(2), sub: 'km/s 损失', color: C.orange },
  ]
}
function deriveLines(S) {
  const run = S.run
  const scheme = run ? run.scheme : S.scheme
  const u = run ? run.u : S.u
  const plan = stagePlan(scheme, u)
  const sim = run ? run.sim : getSim(scheme, u)
  const sumLn = plan.dvTotal / u
  const parts = plan.stages.map((st) => `ln(${(st.m0 / 1000).toFixed(1)}/${(st.m1 / 1000).toFixed(1)})`).join(' + ')
  return {
    l1: `Δv = ${(u / 1000).toFixed(2)}×[${parts}]`,
    l2: `= ${(u / 1000).toFixed(2)}×${sumLn.toFixed(3)} = ${(plan.dvTotal / 1000).toFixed(2)} km/s（理想）`,
    l3: `实际 ∣ ${(sim.vBurn / 1000).toFixed(2)} = Δv − 重力 ${(sim.gravityLoss / 1000).toFixed(2)} − 阻力 ${(sim.dragLoss / 1000).toFixed(2)}`,
  }
}
const STEPS = [
  '① 选方案，按顺序点装 4 件（或点橙色按钮自动装下一件）',
  '② 调喷气速度 u：2.8 / 3.2 / 3.5 km/s（三档）',
  '③ 点「▶ 点火升空」看 1D 竖直上升（⏸ 可暂停、↺ 回起点）',
  '④ 看读数 → 「📌 记录数据」；三方案达标后「✓ 得出结论」',
]

/* ================================================================== */
/* 画布小工具                                                           */
/* ================================================================== */
function fitText(ctx, text, x, y, maxW, o = {}) {
  const { fs = 11, weight = 800, color = C.ink, font = FONT, align = 'left' } = o
  let f = fs
  ctx.save()
  ctx.font = `${weight} ${f}px ${font}`
  while (f > fs * 0.6 && ctx.measureText(text).width > maxW) {
    f -= 0.25
    ctx.font = `${weight} ${f}px ${font}`
  }
  ctx.restore()
  txt(ctx, text, x, y, { color, fs: f, weight, font, align })
}

function drawEStatus(ctx, L, msg, tone = 'info') {
  const col = tone === 'ok' ? C.green : tone === 'warn' ? C.orange : tone === 'bad' ? C.red : C.blue
  const y = L.bottom - 32
  card(ctx, L.left + 14, y, L.W - 28, 23, { r: 11.5, fill: 'rgba(255,255,255,0.94)', stroke: hexA(col, 0.45), lw: 1 })
  ctx.fillStyle = col
  rr(ctx, L.left + 22, y + 8, 5, 7, 2.5); ctx.fill()
  fitText(ctx, msg, L.left + 33, y + 11.8, L.W - 58, { fs: 8.4, weight: 800, color: col })
}

function drawHeadCard(ctx, x, y, w, sc) {
  card(ctx, x, y, w, 44, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: C.line })
  ctx.fillStyle = C.orange
  rr(ctx, x + 10, y + 9, 3.5, 26, 1.8); ctx.fill()
  fitText(ctx, `🔭 ${sc.title}`, x + 19, y + 14, w - 28, { fs: 11.5, weight: 900, color: C.ink })
  fitText(ctx, sc.formula, x + 19, y + 31, w - 28, { fs: 8.0, weight: 700, color: C.sub })
}

function drawReadCards(ctx, x, y, w, cards) {
  const gap = 6
  const cw = (w - gap) / 2
  const ch = 46
  cards.forEach((c, i) => {
    const cx = x + (i % 2) * (cw + gap)
    const cy = y + Math.floor(i / 2) * (ch + gap)
    card(ctx, cx, cy, cw, ch, { r: 8, fill: '#FFFFFF', stroke: hexA(c.color, 0.34) })
    ctx.fillStyle = hexA(c.color, 0.10)
    rr(ctx, cx + 1, cy + 1, cw - 2, ch - 2, 7); ctx.fill()
    fitText(ctx, c.label, cx + 8, cy + 12.5, cw - 16, { fs: 8.2, weight: 800, color: c.color })
    fitText(ctx, c.value, cx + 8, cy + 27, cw - 16, { fs: 16, weight: 900, color: C.ink, font: MONO })
    fitText(ctx, c.sub, cx + 8, cy + 39, cw - 16, { fs: 7.4, weight: 700, color: C.sub })
  })
  return y + ch * 2 + gap
}

function drawDeriveCard(ctx, x, y, w, lines) {
  const h = 62
  card(ctx, x, y, w, h, { r: 8, fill: '#FFFDF6', stroke: hexA(C.gold, 0.55) })
  txt(ctx, '🧮 齐奥尔科夫斯基公式（逐级）', x + 9, y + 12, { color: '#8D6E00', fs: 8.2, weight: 900 })
  fitText(ctx, lines.l1, x + 9, y + 28, w - 18, { fs: 7.9, weight: 800, color: C.ink, font: MONO })
  fitText(ctx, lines.l2, x + 9, y + 41, w - 18, { fs: 7.9, weight: 900, color: C.purple, font: MONO })
  fitText(ctx, lines.l3, x + 9, y + 54, w - 18, { fs: 7.6, weight: 700, color: C.sub, font: MONO })
  return y + h
}

function drawStepsMini(ctx, x, y, w, active) {
  const lh = 12.4
  const h = 19 + STEPS.length * lh + 4
  card(ctx, x, y, w, h, { r: 8, fill: '#F7FAFD', stroke: C.line })
  txt(ctx, '🧭 操作顺序', x + 9, y + 12, { color: C.blue, fs: 8.2, weight: 900 })
  STEPS.forEach((t, i) => {
    const on = i <= active
    txt(ctx, t, x + 9, y + 23.5 + i * lh, { color: on ? C.ink : C.gray, fs: 7.6, weight: on ? 800 : 600 })
  })
  return y + h
}

function drawRecordsMini(ctx, x, y, w, records) {
  const st = rocketStats(records)
  const rows = [
    { key: 'single', nm: '① 单级', ok: st.singleDone, txt: st.singleN ? `已测 ${st.singleN} 组 · 最高 ${(st.singleBest / 1000).toFixed(2)} < 7.9 ✗` : '待测（至少 1 组）' },
    { key: 'two', nm: '② 两级', ok: st.twoDone, txt: st.twoOk ? `✓ 已有 Δv ≥ 7.9（已测 ${st.twoN} 组）` : st.twoN ? `已测 ${st.twoN} 组 · 还差 Δv ≥ 7.9` : '待测（至少 1 组达标）' },
    { key: 'three', nm: '③ 三级', ok: st.threeDone, txt: st.threeOk ? `✓ 已有 Δv ≥ 7.9（已测 ${st.threeN} 组）` : st.threeN ? `已测 ${st.threeN} 组 · 还差 Δv ≥ 7.9` : '待测（至少 1 组达标）' },
  ]
  const h = 20 + rows.length * 18 + 4
  card(ctx, x, y, w, h, { r: 8, fill: '#FFFFFF', stroke: C.line })
  txt(ctx, `📋 记录表（达标 ${st.okCount} · 未达 ${st.failCount}）`, x + 9, y + 12, { color: C.green, fs: 8.2, weight: 900 })
  rows.forEach((r, i) => {
    const ry = y + 25 + i * 18
    const col = r.ok ? C.green : C.gray
    ctx.fillStyle = col
    ctx.beginPath(); ctx.arc(x + 15, ry, 2.6, 0, Math.PI * 2); ctx.fill()
    txt(ctx, r.nm, x + 22, ry, { color: C.ink, fs: 8.0, weight: 900 })
    fitText(ctx, r.txt, x + 52, ry, w - 60, { fs: 7.5, weight: 700, color: r.ok ? C.green : C.sub })
  })
  return y + h
}

/* ================================================================== */
/* 画布：装配态                                                        */
/* ================================================================== */
function drawBuildScene(ctx, L, G, S, clock) {
  const sc = SCH_MAP[S.scheme]
  const inst = instOf(S, S.scheme)
  const groundY = L.bottom - 62
  const baseY0 = groundY - 9
  drawPad(ctx, G.cx, groundY, { dark: false, width: 3000, groundH: 22 })
  txt(ctx, '1D 竖直上升示意 · 画面加速 ×10（非真实时间）', G.x0 + 6, groundY + 12.5, { color: '#5D4037', fs: 7.4, weight: 700 })

  // 顶部提示条
  // 手机横屏：SceneShell 的「🧩 动手任务」气泡浮在画布左上角，整体下移让开
  const topY = L.top + (S.compact ? 46 : 40)
  card(ctx, G.x0, topY, G.stageW, 30, { r: 9, fill: 'rgba(255,255,255,0.95)', stroke: hexA(C.gold, 0.6) })
  const builtN = PART_ORDER.filter((p) => inst[p]).length
  fitText(ctx, `🧰 装配 ${sc.name}（${builtN}/4）：按顺序点装 4 件`, G.x0 + 10, topY + 15, G.stageW - 20, { fs: 9.6, weight: 900, color: '#8D6E00' })

  // 火箭（已装上的件）
  const scale = S.compact ? 0.9 : 1.25
  drawRocket(ctx, G.cx, baseY0, { scheme: S.scheme, parts: inst, scale, clock, stageLabels: false })

  // 下一件的 ghost 框
  const next = nextPartOf(S, S.scheme)
  if (next) {
    const box = rkPartBox(S.scheme, next, G.cx, baseY0, scale)
    const tip = sc.partTips[next]
    const label = `点这里安装：${sc.partNames[next]}`
    // 把 ghost 限制在舞台内，并配提示条
    const bx = Math.max(G.x0 + 4, Math.min(G.stageRight - box.w - 4, box.x))
    drawGvGhost(ctx, { x: bx, y: box.y, w: box.w, h: box.h }, label, clock)
    // 右下方提示卡（tip）
    const tw = Math.min(G.stageW - 12, 220)
    const th = 34
    const tx = G.x0 + 6
    const ty = topY + 40
    card(ctx, tx, ty, tw, th, { r: 8, fill: 'rgba(255,253,246,0.97)', stroke: hexA(C.gold, 0.55) })
    fitText(ctx, `💡 ${tip}`, tx + 8, ty + 17, tw - 16, { fs: 7.8, weight: 800, color: '#6D4C00' })
  } else {
    const tw = Math.min(G.stageW - 12, 230)
    const tx = G.x0 + 6
    const ty = topY + 40
    card(ctx, tx, ty, tw, 32, { r: 8, fill: 'rgba(232,245,233,0.97)', stroke: hexA(C.green, 0.5) })
    fitText(ctx, '✓ 4 件已装齐 → 调喷气速度 u → 点火升空', tx + 8, ty + 16, tw - 16, { fs: 7.8, weight: 800, color: C.green })
  }
}

function drawBuildPanel(ctx, L, G, S) {
  const sc = SCH_MAP[S.scheme]
  const inst = instOf(S, S.scheme)
  let y = L.top + 14
  drawHeadCard(ctx, G.panelX, y, G.panelW, sc)
  y += 44 + 8
  // 装配清单
  const lh = 31
  const hList = 26 + PART_ORDER.length * lh + 4
  card(ctx, G.panelX, y, G.panelW, hList, { r: 9, fill: '#FFFFFF', stroke: C.line })
  txt(ctx, '🧰 装配清单（按顺序）', G.panelX + 10, y + 14, { color: C.orange, fs: 8.6, weight: 900 })
  PART_ORDER.forEach((p, i) => {
    const ry = y + 30 + i * lh
    const done = !!inst[p]
    const isNext = nextPartOf(S, S.scheme) === p
    card(ctx, G.panelX + 8, ry, G.panelW - 16, lh - 5, {
      r: 7, fill: done ? 'rgba(232,245,233,0.9)' : isNext ? 'rgba(255,248,225,0.95)' : '#F7FAFD',
      stroke: done ? hexA(C.green, 0.45) : isNext ? '#FFB300' : C.line,
    })
    txt(ctx, done ? '✓' : `${i + 1}`, G.panelX + 20, ry + (lh - 5) / 2, { color: done ? C.green : isNext ? '#E65100' : C.gray, fs: 10, weight: 900, align: 'center' })
    txt(ctx, `${PART_GLYPH[p]} ${sc.partShort[p]}`, G.panelX + 30, ry + (lh - 5) / 2, { color: done ? C.green : C.ink, fs: 9.4, weight: 900 })
    fitText(ctx, done ? '已安装' : isNext ? '← 下一件' : '待安装', G.panelX + G.panelW - 14, ry + (lh - 5) / 2, 60, { fs: 7.8, weight: 800, color: isNext ? C.orange : C.sub, align: 'right' })
  })
  y += hList + 8
  // 说明卡
  const tips = [
    '三档喷气速度 u：2.8 / 3.2 / 3.5 km/s（各方案全级统一，便于控制变量）',
    '装齐 4 件后：调 u → ▶ 点火升空 → 看读数 → 📌 记录数据',
    '目标：让单级、两级、三级都至少测 1 组，其中两级 / 三级有 Δv ≥ 7.9 km/s',
  ]
  const hTip = 24 + tips.length * 13.5
  card(ctx, G.panelX, y, G.panelW, hTip, { r: 9, fill: '#F7FAFD', stroke: C.line })
  txt(ctx, '💡 实验任务', G.panelX + 10, y + 13, { color: C.blue, fs: 8.6, weight: 900 })
  tips.forEach((t, i) => fitText(ctx, `· ${t}`, G.panelX + 10, y + 28 + i * 13.5, G.panelW - 20, { fs: 7.8, weight: 700, color: C.ink }))
  y += hTip + 8
  drawRecordsMini(ctx, G.panelX, y, G.panelW, S.records)
}

/* ================================================================== */
/* 画布：点火升空（运行 / 暂停 / 结束）                                  */
/* ================================================================== */
function drawRunScene(ctx, L, G, S, clock) {
  const run = S.run
  const sc = SCH_MAP[run.scheme]
  const plan = stagePlan(run.scheme, run.u)
  const sim = run.sim
  const groundY = L.bottom - 62
  const baseY0 = groundY - 9
  drawPad(ctx, G.cx, groundY, { dark: false, width: 3000, groundH: 22 })
  txt(ctx, '1D 竖直上升示意 · 画面加速 ×10（非真实时间）· 真实发射需斜向入轨', G.x0 + 6, groundY + 12.5, { color: '#5D4037', fs: 7.4, weight: 700 })

  // 顶部 Δv 阶梯卡（下移让开左上角「🧩 动手任务」气泡）
  const topY = L.top + (S.compact ? 46 : 40)
  const cardH = 78
  card(ctx, G.x0, topY, G.stageW, cardH, { r: 9, fill: 'rgba(255,255,255,0.96)', stroke: C.line })
  fitText(ctx, `📊 Δv 阶梯（理想）：${sc.short} · u = ${(run.u / 1000).toFixed(1)} km/s`, G.x0 + 10, topY + 14, G.stageW - 20, { fs: 8.8, weight: 900, color: C.ink })

  // 时间与实时读数
  const tS = simTimeOf(run, S.simT)
  const cur = simAt(sim, tS)
  const n = plan.stages.length
  let stg = 0
  sim.stageEnds.forEach((e, i) => { if (tS >= e.t) stg = i + 1 })
  const flame = flameOf(run, S.simT)

  // Δv 阶梯条：done[i] = 当前级已获 / 此前级已满
  const done = plan.stages.map((st, i) => {
    if (i < stg) return st.dv
    if (i === stg && flame > 0) {
      // 用质量比精确计算本级已获 Δv：u·ln(m0/m)
      const mNow = Math.max(st.m1, cur.m)
      return Math.max(0, Math.min(st.dv, run.u * Math.log(st.m0 / mNow)))
    }
    return 0
  })
  const maxV = 10000
  const doneTotal = done.reduce((a, b) => a + b, 0)
  const ladY = topY + 44
  drawDvLadder(ctx, G.x0 + 14, ladY, G.stageW - 28, 11, {
    plan, done, maxV, target: V_ORBIT, actual: tS >= run.tBurn ? sim.vBurn : null, dark: false, labels: true,
  })
  // 实时小读数（贴阶梯卡左上角右侧）
  fitText(ctx, `实时 v = ${(cur.v / 1000).toFixed(2)} km/s · t = ${tS.toFixed(0)} s`, G.x0 + G.stageW - 10, topY + 14, 170, { fs: 8.0, weight: 800, color: C.blue, font: MONO, align: 'right' })

  // 高度轴
  const rockH = 172 * 0.92
  const yTopAxis = topY + cardH + 22
  const scale = 0.92
  const travel = Math.max(40, baseY0 - yTopAxis - rockH)
  const ax = altAxis(sim.hBurn)
  drawAltRuler(ctx, G.x0 + 38, yTopAxis, baseY0, ax.max, { dark: false, step: ax.step, label: null })
  txt(ctx, '高度 / km（示意）', G.x0 + 2, yTopAxis - 9, { color: C.sub, fs: 7.2, weight: 800 })

  // 上升轨迹虚线
  const baseY = baseY0 - (Math.min(cur.h, ax.max) / ax.max) * travel
  const rcx = G.cx + 12
  ctx.save()
  ctx.setLineDash([2.5, 4])
  ctx.strokeStyle = hexA(C.blue, 0.35); ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(rcx, baseY0); ctx.lineTo(rcx, Math.min(baseY, baseY0)); ctx.stroke()
  ctx.restore()

  // 已抛壳体（下落 + 淡出）
  sim.stageEnds.forEach((e, i) => {
    if (i >= n - 1) return // 末级不抛
    const dtF = tS - e.t
    if (dtF >= 0 && dtF < 2.2) {
      const yE = baseY0 - (Math.min(e.h, ax.max) / ax.max) * travel
      const dir = i % 2 ? 1 : -1
      drawSpentStage(ctx, rcx + dir * (5 + 16 * dtF), yE + 6 + 26 * dtF * dtF + 14 * dtF, run.scheme, i, {
        alpha: Math.max(0, 1 - dtF / 2.2), scale, tilt: dir * dtF * 0.42,
      })
    }
  })

  // 火箭本体
  drawRocket(ctx, rcx, baseY, { scheme: run.scheme, stage: Math.min(stg, n - 1), flame, scale, clock, stageLabels: n > 1 })

  // 顶点 / 滑行提示
  if (tS >= run.tBurn) {
    const up = baseY0 - (Math.min(cur.h, ax.max) / ax.max) * travel
    if (up <= yTopAxis + 6) {
      txt(ctx, '↑ 继续滑行到最高', rcx + 46, yTopAxis + 8, { color: C.red, fs: 8.2, weight: 900 })
    }
  }
  if (stg >= n && tS >= run.tBurn) {
    txt(ctx, `末级关机 · 竖直末速 ${(sim.vBurn / 1000).toFixed(2)} km/s`, rcx - 44, yTopAxis + 20, { color: C.red, fs: 8.0, weight: 900, align: 'right' })
  }
  // Δv 实时值标在阶梯卡右下（不入阶梯条标签区）
  txt(ctx, `已获 Δv = ${(doneTotal / 1000).toFixed(2)} km/s`, G.x0 + 14, topY + cardH - 4, { color: C.ink, fs: 7.6, weight: 800, font: MONO })
}

function drawRunPanel(ctx, L, G, S) {
  const run = S.run
  const sc = SCH_MAP[run.scheme]
  let y = L.top + 14
  drawHeadCard(ctx, G.panelX, y, G.panelW, sc)
  y += 44 + 8
  y = drawReadCards(ctx, G.panelX, y, G.panelW, readCards(S)) + 8
  y = drawDeriveCard(ctx, G.panelX, y, G.panelW, deriveLines(S)) + 8
  const active = S.sub === 'stopped' ? 3 : S.sub === 'moving' ? 2 : 1
  y = drawStepsMini(ctx, G.panelX, y, G.panelW, active) + 8
  drawRecordsMini(ctx, G.panelX, y, G.panelW, S.records)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
function initInstalled() {
  const o = {}
  SCHEME_IDS.forEach((id) => { o[id] = { engine: false, tank: false, body: false, payload: false } })
  return o
}
function initState() {
  const scheme = 'single'
  return {
    tab: 2, compact: false,
    scheme,
    installed: initInstalled(),
    u: VEX_DEFAULT,
    phase: 'build', // 'build' | 'run'
    sub: 'idle', // idle | moving | paused | stopped
    simT: 0, t0: 0, clock: 0,
    run: null,
    records: [], concluded: false,
    tone: 'info',
    msg: `方案「${SCHEMES[scheme].name}」：先在左侧舞台按顺序点装 4 件（发动机 → 推进剂贮箱 → 箭体外壳 → 卫星载荷）。`,
  }
}

export default function NbRocketLab() {
  const canvasRef = useRef(null)
  const wrapRef = useRef(null)
  const S = useRef(initState())
  const [, bump] = useState(0)
  const bumpUI = () => bump((x) => x + 1)
  const animRef = useRef(0)

  const resize = () => {
    const wrap = wrapRef.current
    const cv = canvasRef.current
    if (!wrap || !cv) return
    S.current.compact = window.innerWidth <= 900
    const host = cv.parentElement || wrap
    const w = Math.max(300, host.clientWidth)
    const h = Math.max(260, host.clientHeight)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = Math.round(w * dpr)
    cv.height = Math.round(h * dpr)
    cv.style.width = `${w}px`
    cv.style.height = `${h}px`
    S.current.dpr = dpr
  }

  const draw = () => {
    const cv = canvasRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    const w = cv.width / (S.current.dpr || 1)
    const h = cv.height / (S.current.dpr || 1)
    if (!w || !h) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)
    const k = Math.min(h / 500, w / 700) || 1
    ctx.setTransform(k * (S.current.dpr || 1), 0, 0, k * (S.current.dpr || 1), cv.width / 2, cv.height / 2)
    const L = rkLayout(w, h)
    const s = S.current
    const panelW = s.compact ? 238 : RK_PANEL_W
    const G = rkLabGeom(L, { panelW })
    try {
      drawGvLightSpace(ctx, L)
      if (s.phase === 'build') {
        drawBuildScene(ctx, L, G, s, s.clock)
        drawBuildPanel(ctx, L, G, s)
      } else {
        drawRunScene(ctx, L, G, s, s.clock)
        drawRunPanel(ctx, L, G, s)
      }
      drawEStatus(ctx, L, s.msg, s.tone)
    } catch (err) {
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#C62828'
      ctx.font = '700 14px sans-serif'
      ctx.fillText(`绘制异常：${err && err.message ? err.message : err}`, 20, 30)
      ctx.restore()
    }
  }

  useEffect(() => {
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { resize(); draw() }) : null
    if (ro && wrapRef.current) ro.observe(wrapRef.current)
    const onWin = () => { resize(); draw() }
    window.addEventListener('resize', onWin)
    let stop = false
    const loop = (now) => {
      if (stop) return
      const s = S.current
      s.clock = now / 1000
      if (s.tab === 2) {
        if (s.phase === 'run' && s.sub === 'moving' && s.run) {
          s.simT = s.clock - s.t0
          if (s.simT >= s.run.dur) {
            s.simT = s.run.dur
            s.sub = 'stopped'
            s.tone = stagePlan(s.run.scheme, s.run.u).orbit ? 'ok' : 'warn'
            s.msg = doneMsg(s.run)
            bumpUI()
          }
        }
        draw()
      }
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
  const resetRun = (s) => {
    s.phase = 'run'
    s.sub = 'idle'
    s.simT = 0
    s.run = makeRun(s.scheme, s.u)
    s.tone = 'info'
    s.msg = describe(s)
  }
  const act = (fn) => { fn(S.current); bumpUI(); draw() }

  const chooseScheme = (id) => act((s) => {
    if (s.scheme === id) return
    s.scheme = id
    if (builtOf(s, id)) {
      resetRun(s)
    } else {
      s.phase = 'build'
      s.sub = 'idle'
      s.run = null
      s.simT = 0
      s.tone = 'info'
      s.msg = `方案「${SCHEMES[id].name}」：先在左侧舞台按顺序点装 4 件（发动机 → 推进剂贮箱 → 箭体外壳 → 卫星载荷）。`
    }
  })

  const installPart = (part) => act((s) => {
    if (s.phase !== 'build') return
    const next = nextPartOf(s, s.scheme)
    if (!next) return
    if (part !== next) {
      const nm = SCHEMES[s.scheme].partNames
      s.tone = 'warn'
      s.msg = `安装顺序不对：应该先装「${nm[next]}」（${SCHEMES[s.scheme].partTips[next].split('：')[0]}）。`
      return
    }
    s.installed[s.scheme] = { ...s.installed[s.scheme], [part]: true }
    if (builtOf(s, s.scheme)) {
      resetRun(s)
    } else {
      const nxt = nextPartOf(s, s.scheme)
      s.tone = 'info'
      s.msg = `✓ 已装「${SCHEMES[s.scheme].partNames[part]}」。下一件：${nxt ? SCHEMES[s.scheme].partNames[nxt] : ''}。`
    }
  })

  const buildNext = () => act((s) => {
    const next = nextPartOf(s, s.scheme)
    if (s.phase !== 'build' || !next) return
    installPart(next)
  })

  const setU = (u) => act((s) => {
    if (s.u === u) return
    s.u = u
    if (s.phase === 'run') resetRun(s)
  })

  const drive = () => act((s) => {
    if (s.phase !== 'run' || !s.run) return
    if (s.sub === 'moving') {
      s.sub = 'paused'
      s.tone = 'info'
      s.msg = '已暂停 —— 点「▶ 继续」接着飞，或「↺ 回起点」重新开始。'
      return
    }
    if (s.sub === 'paused') {
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = `继续：${SCH_MAP[s.run.scheme].short} · u = ${(s.run.u / 1000).toFixed(1)} km/s`
      return
    }
    if (s.sub === 'stopped') {
      // 再点火：从起点重播
      s.run = makeRun(s.scheme, s.u)
      s.sub = 'idle'
      s.simT = 0
    }
    s.t0 = s.clock
    s.simT = 0
    s.sub = 'moving'
    s.tone = 'info'
    s.msg = `点火升空（画面加速 ×10）… 看 Δv 阶梯逐级累加，末级关机后再记录。`
  })

  const rewind = () => act((s) => {
    if (s.phase !== 'run') return
    s.sub = 'idle'
    s.simT = 0
    s.tone = 'info'
    s.msg = describe(s)
  })

  const record = () => act((s) => {
    if (s.sub !== 'stopped' || !s.run) {
      s.tone = 'warn'
      s.msg = '先点「▶ 点火升空」把这一组飞完（末级关机），再记录数据。'
      return
    }
    const rec = makeRocketRecord(s.run.scheme, s.run.u)
    const res = addRocketRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'
      s.msg = res.reason
      return
    }
    s.records = res.records
    s.tone = 'ok'
    s.msg = `📌 已记录 #${s.records.length}：${recText(rec)}`
    if (s.concluded) s.concluded = false
  })

  const conclude = () => act((s) => {
    const c = concludeRocket(s.records)
    s.concluded = c.done
    s.tone = c.done ? 'ok' : 'warn'
    s.msg = c.msg
  })

  const resetAll = () => act((s) => {
    const fresh = initState()
    fresh.u = s.u
    fresh.tab = 2
    fresh.compact = s.compact
    Object.assign(s, fresh)
    s.tone = 'info'
    s.msg = '已重置本台：三方案的装配、参数与记录都清空了。先在左侧舞台按顺序点装 4 件。'
  })

  /* ---------------- 渲染数据 ---------------- */
  const s = S.current
  s.compact = typeof window !== 'undefined' && window.innerWidth <= 900
  const sc = SCH_MAP[s.scheme]
  const inst = instOf(s, s.scheme)
  const nextPart = nextPartOf(s, s.scheme)
  const st = rocketStats(s.records)
  const cards = readCards(s)
  const run = s.run
  const driveLabel = s.sub === 'moving' ? '⏸ 暂停' : s.sub === 'paused' ? '▶ 继续' : s.sub === 'stopped' ? '▶ 再点火' : '▶ 点火升空'
  const recKey = run ? rocketRecordKey(run.scheme, run.u) : rocketRecordKey(s.scheme, s.u)
  const alreadyRec = s.records.some((r) => r.key === recKey)
  const concl = concludeRocket(s.records)
  const tone = s.tone === 'ok' ? C.green : s.tone === 'warn' ? C.orange : C.blue

  return (
    <div ref={wrapRef} className="res" style={styles.bench}>
      <div className="res-canvas" style={{ position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', padding: 6, boxSizing: 'border-box' }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>
      <aside className="res-bench" style={{ ...styles.panel, ...(s.compact ? styles.panelCompact : null) }}>
        <div style={styles.pTitle}>🚀 火箭设计实验台</div>
        <div style={styles.pSub}>反冲 · 齐奥尔科夫斯基公式 · 多级火箭</div>
        <div style={styles.pBadge}>自己动手 · 定量模型</div>

        {/* 方案 */}
        <div style={styles.secLabel}>① 选方案</div>
        <div style={styles.row}>
          {SCH.map((x) => {
            const on = x.id === s.scheme
            const ok = x.id === 'single' ? st.singleDone : x.id === 'two' ? st.twoDone : st.threeDone
            return (
              <button key={x.id} type="button" data-act="scheme" data-v={x.id} data-on={on ? '1' : '0'}
                className={`res-sample${on ? ' is-on' : ''}`}
                onClick={() => chooseScheme(x.id)} style={{ ...styles.btn, ...(on ? styles.btnOn : null), ...(s.compact ? styles.btnCompact : null) }}>
                {x.btn}{ok ? ' ✓' : ''}
              </button>
            )
          })}
        </div>

        {/* 装配 */}
        {s.phase === 'build' ? (
          <div style={styles.box}>
            <div style={styles.secLabel}>② 按顺序装 4 件（点右图虚线框或下面按钮）</div>
            <div style={styles.palGrid}>
              {PART_ORDER.map((p) => (
                <button key={p} type="button" data-act="part" data-v={p} data-part={p}
                  data-state={inst[p] ? 'done' : p === nextPart ? 'next' : 'todo'}
                  className={`res-part${inst[p] ? ' is-on' : ''}${p === nextPart ? ' is-next' : ''}`}
                  onClick={() => installPart(p)}
                  style={{ ...styles.partBtn, ...(inst[p] ? styles.partDone : p === nextPart ? styles.partNext : null) }}>
                  {PART_GLYPH[p]} {sc.partNames[p]}
                </button>
              ))}
            </div>
            {nextPart && (
              <button type="button" className="res-primary res-start" data-act="build" onClick={buildNext} style={{ ...styles.primary, ...styles.orange }}>
                ▶ 装下一件：{sc.partNames[nextPart]}
              </button>
            )}
            <div style={styles.tip}>装配顺序：{PART_ORDER.map((p) => sc.partShort[p]).join(' → ')}（发动机提供推力，贮箱装燃料，箭体连上面级，卫星在最顶端）</div>
          </div>
        ) : (
          <div style={styles.box}>
            <div style={styles.secLabel}>② 调喷气速度 u（全级统一，★ 为默认）</div>
            <div style={styles.row}>
              {VEX_LEVELS.map((u) => (
                <button key={u} type="button" data-act="opt" data-val="u" data-v={u} data-on={u === s.u ? '1' : '0'}
                  onClick={() => setU(u)} style={{ ...styles.btn, ...(u === s.u ? styles.btnOn : null), ...(s.compact ? styles.btnCompact : null) }}>
                  {u / 1000 === 3.2 ? '3.2 km/s ★' : `${(u / 1000).toFixed(1)} km/s`}
                </button>
              ))}
            </div>
            <div style={styles.secLabel}>③ 点火升空（画面加速 ×10）</div>
            <div style={styles.btnRow}>
              <button type="button" className="res-primary res-start res-drive" data-act="drive" data-sub={s.sub} onClick={drive}
                style={{ ...styles.primary, ...styles.orange, flex: '2 1 60%', width: 'auto' }}>
                {driveLabel}
              </button>
              <button type="button" data-act="rewind" onClick={rewind} style={styles.ghost}>↺ 回起点</button>
            </div>
            <div style={styles.tip}>
              演示为 1D 竖直上升（含重力 g(h) 与空气阻力）：燃烧段 ×10，滑行段时间压缩；末级关机后「实际末速」总是小于理想 Δv。
            </div>
          </div>
        )}

        {/* 读数 */}
        <div style={styles.secLabel}>④ 读数（同一块画布右侧也有）</div>
        <div style={styles.cards} data-role="cards">
          {cards.map((c) => (
            <div key={c.k} style={{ ...styles.card, borderColor: c.color + '55' }}>
              <div style={{ ...styles.cardLabel, color: c.color }}>{c.label}</div>
              <div style={styles.cardVal}>{c.value}</div>
              <div style={styles.cardSub}>{c.sub}</div>
            </div>
          ))}
        </div>

        {/* 记录 */}
        <div style={styles.secLabel}>⑤ 记录与结论</div>
        <div style={styles.recList} data-role="records">
          {st.total === 0 ? (
            <div style={styles.recEmpty}>还没有记录：飞完一组 → 点「📌 记录数据」。</div>
          ) : s.records.map((r, i) => (
            <div key={r.key} data-role="record-row" style={styles.recRow}>
              <span style={{ color: r.orbit ? C.green : C.red, ...styles.recNo }}>#{i + 1}</span> {recText(r)}
            </div>
          ))}
        </div>
        <div style={styles.btnRow}>
          <button type="button" className="res-record" data-act="record" onClick={record} disabled={alreadyRec || s.sub !== 'stopped'}
            style={{ ...styles.recBtn, ...(alreadyRec ? styles.busy : null) }}>
            {alreadyRec ? '✓ 这组已记录（换参数再测）' : '📌 记录数据'}
          </button>
          <button type="button" className="res-primary res-start" data-act="conclude" onClick={conclude} style={{ ...styles.ghost, ...(s.concluded ? styles.busy : null) }}>
            ✓ 得出结论
          </button>
        </div>
        <div data-role="conclusion" data-done={s.concluded ? '1' : '0'}
          style={{ ...styles.concl, ...(s.concluded ? styles.conclOk : { borderColor: '#FFE0B2', background: '#FFF8E1' }) }}>
          <span style={{ color: s.concluded ? C.green : '#8D6E00' }}>
            {s.concluded ? concl.msg : (s.records.length === 0 ? '先飞完一组 → 点「📌 记录数据」；三方案达标后再点「✓ 得出结论」。' : concl.msg)}
          </span>
        </div>
        <div style={styles.statusBox} data-role="status" data-tone={s.tone} data-scheme={s.scheme} data-phase={s.phase} data-sub={s.sub}>
          <span style={{ ...styles.statusDot, background: tone }} />
          <span style={{ color: tone }}>{s.msg}</span>
        </div>
        <button type="button" data-act="res-reset" className="res-reset" onClick={resetAll} style={styles.reset}>↺ 重置本台</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 样式                                                                */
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
  pSub: { fontSize: 11.5, color: C.sub, marginTop: -3 },
  pBadge: { alignSelf: 'flex-start', fontSize: 10.5, fontWeight: 800, color: C.orange, background: '#FFF3E0', border: '1px solid #FFCC80', borderRadius: 9, padding: '2px 8px' },
  secLabel: { fontSize: 11.5, fontWeight: 800, color: C.sub, marginTop: 2 },
  row: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  btn: {
    flex: '1 1 0', minWidth: 70, padding: '7px 6px', borderRadius: 8, border: '1.5px solid #CFD8DC', background: '#fff',
    color: C.ink, fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap',
  },
  btnOn: { borderColor: C.orange, background: '#FFF3E0', color: C.orange, boxShadow: '0 0 0 2px rgba(230,81,0,0.12)' },
  btnCompact: { flex: '1 1 0', minWidth: 0, fontSize: 10.2, padding: '6px 2px' },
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
  orange: {},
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
  tip: { fontSize: 10.8, lineHeight: 1.55, color: C.sub, background: '#F7FAFD', border: '1px solid #E3EAF1', borderRadius: 8, padding: '5px 7px' },
  cards: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
  card: { background: '#fff', border: '1.5px solid #DBE4EC', borderRadius: 9, padding: '5px 8px', display: 'flex', flexDirection: 'column', gap: 1 },
  cardLabel: { fontSize: 11, fontWeight: 800 },
  cardVal: { fontSize: 19, fontWeight: 900, color: C.ink, fontFamily: 'Consolas, monospace', lineHeight: 1.15 },
  cardSub: { fontSize: 10, color: C.sub },
  recList: { display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 96, overflowY: 'auto' },
  recEmpty: { fontSize: 11, color: C.sub },
  recRow: { fontSize: 11, color: C.ink, background: '#fff', border: '1px solid #E3EAF1', borderRadius: 7, padding: '4px 6px', lineHeight: 1.4 },
  recNo: { fontWeight: 900 },
  concl: { fontSize: 11.5, lineHeight: 1.55, border: '1.5px solid #FFE0B2', borderRadius: 9, padding: '6px 8px', background: '#FFF8E1', fontWeight: 700 },
  conclOk: { borderColor: '#A5D6A7', background: '#E8F5E9', color: C.green },
  statusBox: { display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: 11.5, lineHeight: 1.5, background: '#fff', border: '1px solid #DBE4EC', borderRadius: 9, padding: '6px 8px', fontWeight: 700 },
  statusDot: { flex: '0 0 auto', width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  reset: { padding: '7px 8px', borderRadius: 9, border: '1.5px solid #CFD8DC', background: '#F5F7FA', color: C.sub, fontSize: 12, fontWeight: 800, cursor: 'pointer' },
}