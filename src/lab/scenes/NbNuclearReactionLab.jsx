/**
 * NbNuclearReactionLab.jsx — 「核裂变与核聚变模拟」Tab2 自己动手 · 链式反应堆芯实验台
 *
 * 设计：720 × 480（与 NbElectronDoubleSlitLab / NbBlackbodyLab 一致）。左侧写实实验场景，右侧器材台（4 件器材按顺序装配）。
 *
 * 实验台（从左到右）：
 *   ① 中子源（Am–Be 中子源 + 铅屏蔽罐）：出束口对准堆芯，每代注入 6 个中子（教学设定）
 *   ② ²³⁵U 燃料块 + 石墨慢化体堆芯：铀块质量可选 26 kg（0.5 m_c）/ 52 kg（m_c）/ 78 kg（1.5 m_c），m_c = 52 kg
 *   ③ 控制棒（碳化硼 B₄C）：2 根，插入深度 0–100% 可拖，插到底吸收 90% 的中子
 *   ④ 中子计数器（BF₃ 计数管 + 定标器）：LED 显示每代裂变数 F(g)（计数率）与累计裂变次数
 * 顶部：左「各代裂变数 F(g)」卡（模拟柱状图 + 理论期望虚线）；右「读数」卡（k_eff / 当前代数 / 本代 F / 累计能量）。
 *
 * 物理（模型见 nuclearReactionModel.js）：
 *   k_eff = (m/m_c)·(1 − 0.9r)；每个中子引起下一代裂变的概率 p = k_eff/3（每次裂变放出 3 个中子）。
 *   F(0) = 二项抽样(6, p)；F(g+1) = 二项抽样(3F(g)+6, p)；理论期望 E[F(g)] = 2k(1−k^{g+1})/(1−k)（k≠1），k=1 时 2(g+1)。
 *   k < 1 次临界：F 稳定在有限小值（源维持的零星裂变），不能自持 → 熄灭；k = 1 临界：自持，随源线性缓增；
 *   k > 1 超临界：F 按 k^g 指数增长 → 激增；插入控制棒使 k 减小直至 < 1。
 *   屏显慢动：1 代 1.2 s，共 13 代（0..12）= 15.6 s；真实链式反应在微秒以内完成，画面不是真实时间尺度。
 *   每次裂变按 ²³⁵U + n → ¹⁴¹Ba + ⁹²Kr + 3n 放能 173.3 MeV 估算累计能量。
 *
 * 交互与 DOM 约定（QA 用）：
 *   .res-canvas canvas；.res-bench；[data-role="status"|"records"|"conclusion"]；.res-part[data-part="source"|"fuel"|"rod"|"counter"]
 *   .res-primary.res-start[data-act="build"]；[data-act="drive"]；[data-act="rewind"]；.res-reset
 *   .res-slider[data-role="rod"]（range 0..100, step 5）；[data-mass="26"|"52"|"78"]
 *   画布热区：build 阶段点亮的虚线框可装对应器材；run 阶段调参用右侧器材台。
 */
import { useEffect, useRef, useState } from 'react'
import {
  MASS_OPTIONS,
  MAX_GEN,
  GEN_DUR,
  NEUTRONS_PER_FISSION,
  CRITICAL_MASS_KG,
  ROD_ABSORPTION,
  SOURCE_S,
  FISSION_E_MEV,
  MEV_TO_J,
  kEff,
  regimeOf,
  expectedFissions,
  simulateChain,
} from './nuclearReactionModel'

const FONT = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'

const ORDER = ['source', 'fuel', 'rod', 'counter']
const CHART = { x: -344, y: -180, w: 392, h: 84 }
const READ = { x: 58, y: -180, w: 286, h: 84 }
const CHART_BOX = { x0: CHART.x + 30, x1: CHART.x + CHART.w - 10, y0: CHART.y + 24, y1: CHART.y + CHART.h - 17 }
const MAT = { x0: -338, x1: 338, y0: -92, y1: 98 }

const SRC = { x0: -318, x1: -218, top: -14, bot: 78, cx: -268, nozX: -190, beamY: 13 }
const CORE = { x0: -190, x1: 70, y0: -50, y1: 86 }
const BLOCK_X = [-152, -76, 0]
const BLOCK = { w: 66, h: 88, top: -38, bot: 50 }
const ROD_X = [-106, -34]
const ROD = { top: -66, tipOut: -54, tipIn: 54, w: 7 }
const TUBE = { x: 142, top: -40, w: 14, h: 92 }
const BOX = { x: 172, y: -56, w: 162, h: 142 }

const RUN_DUR = GEN_DUR * (MAX_GEN + 1) // 15.6 s（慢动示意）
const KG_PER_BLOCK = 26

const REG = {
  sub: { color: '#FFB74D', word: '次临界 · 熄灭', short: '次临界', tag: '次临界（熄灭）' },
  crit: { color: '#81C784', word: '临界 · 自持', short: '临界', tag: '临界（自持）' },
  super: { color: '#FF5252', word: '超临界 · 激增', short: '超临界', tag: '超临界（激增）' },
}

const PART_INFO = {
  source: {
    name: '中子源（Am–Be 中子源 + 铅屏蔽罐）',
    short: '中子源',
    desc: '镅–铍（Am–Be）中子源放在铅屏蔽罐里，出束口对准堆芯：每代向堆芯注入 6 个中子（教学设定），用来点燃链式反应。',
  },
  fuel: {
    name: '²³⁵U 燃料块（石墨慢化体堆芯）',
    short: '²³⁵U 燃料块',
    desc: '高浓铀-235 燃料块嵌在石墨慢化体中（石墨把裂变放出的快中子慢化成更容易被 ²³⁵U 俘获的慢中子）：质量可选 26 kg（0.5 m_c）/ 52 kg（m_c）/ 78 kg（1.5 m_c），m_c = 52 kg 是裸球高浓 ²³⁵U 的临界质量。',
  },
  rod: {
    name: '控制棒（碳化硼 B₄C，吸收中子）',
    short: '控制棒',
    desc: '含硼的中子吸收体：插入越深，吸收的中子越多，k_eff 越小。插到底可吸收 90% 的中子，把超临界压回次临界 —— 反应堆安全控制的关键。',
  },
  counter: {
    name: '中子计数器（BF₃ 计数管 + 定标器）',
    short: '计数器',
    desc: 'BF₃ 正比计数管把中子转化成电脉冲，定标器用 LED 显示每代裂变数 F（计数率）与累计裂变次数：F 衰减 → 次临界；恒定/缓增 → 临界；剧增 → 超临界。',
  },
}
const ORDER_TEXT = '① 中子源 → ② ²³⁵U 燃料块 → ③ 控制棒 → ④ 中子计数器'
const NEXT_BTN = { source: '装「中子源」', fuel: '装「²³⁵U 燃料块」', rod: '装「控制棒」', counter: '装「计数器」' }
const INSTALL_MSG = {
  source: '✓ 中子源装好了 —— Am–Be 中子源封在铅屏蔽罐里，出束口对准堆芯：每代向堆芯注入 6 个中子（教学设定）用来点燃链式反应。',
  fuel: '✓ ²³⁵U 燃料块装好了 —— 默认 m = 52 kg（= 临界质量 m_c），嵌在石墨慢化体里；可在右侧换 26 / 52 / 78 kg。',
  rod: '✓ 控制棒装好了 —— 2 根碳化硼（B₄C）棒插入堆芯，当前插入深度 0%（全部提出）：k_eff = (m/m_c)(1 − 0.9r)。',
  counter: '✓ 中子计数器装好了！BF₃ 计数管 + 定标器已连好，能显示每代裂变数 F(g) 与累计裂变次数。',
}
const READY_MSG = `✓ 四件器材全部装好！默认铀块 m = 52 kg（= m_c）、控制棒插入 0% → k_eff = 1.00（临界）。点「▶ 启动链式反应」：中子源每代注入 ${SOURCE_S} 个中子，逐代记录裂变数（画面慢动：1 代 ${GEN_DUR} s，共 ${MAX_GEN + 1} 代）。`
const INIT_MSG = '按顺序装配：① 中子源 → ② ²³⁵U 燃料块 → ③ 控制棒 → ④ 中子计数器（点右侧橙色「▶」按钮，或点画布上亮着的虚线框）。装好后启动链式反应，看不同铀块质量与控制棒深度下链式反应能否自持。'
const RUN_MSG = `中子源不断放出中子进入堆芯：每次裂变放出 ${NEUTRONS_PER_FISSION} 个中子，其中平均有 p = k_eff/3 个能引起下一代裂变……盯住定标器和上方曲线，看裂变数怎样随代数变化。`

const GHOST_RECT = {
  source: [-268, 21, 132, 154],
  fuel: [-60, 18, 272, 152],
  rod: [-30, 16, 190, 152],
  counter: [252, 20, 172, 150],
}
const GHOST_TXT = {
  source: ['中子源', '点这里安装 ①'],
  fuel: ['²³⁵U 燃料块', '点这里安装 ②'],
  rod: ['控制棒', '点这里安装 ③'],
  counter: ['中子计数器', '点这里安装 ④'],
}
const GHOST_COL = { source: '#FFB74D', fuel: '#FFB74D', rod: '#FFB74D', counter: '#FFB74D' }

const clamp01 = v => Math.max(0, Math.min(1, v))
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const pctOf = rod => Math.round(rod * 100)

/* ---------------- 数字格式 ---------------- */
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' }
function fmtSci(v, d = 1) {
  if (!isFinite(v) || v === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(v)))
  const m = v / Math.pow(10, e)
  const sup = String(e).split('').map(c => SUP[c] || c).join('')
  return `${m.toFixed(d)}×10${sup}`
}
function fmtMeV(v) {
  return v >= 1e4 ? `${fmtSci(v, 1)} MeV` : `${Math.round(v)} MeV`
}
function fmtJoule(v) {
  if (v === 0) return '0 J'
  return v >= 0.01 ? `${v.toPrecision(3)} J` : `${fmtSci(v, 1)} J`
}

/* ============================================================
 * 状态与文案
 * ============================================================ */
function seedOf(s) {
  // 第一次启动（runIndex = 1）统一用 seed = 7：与 Tab1 步骤②的 19 / 103 / 1976 次一致、可复现；
  // 完成后再点「再启动一次」/「清空重来」（runIndex ≥ 2）换随机种子，可看到统计涨落但结论不变
  if (s.runIndex <= 1) return 7
  return ((s.massKg * 131 + Math.round(s.rod * 100) * 977 + s.runIndex * 7919 + 13) % 1000003) || 1
}
function simKeyOf(s) {
  return `${s.massKg}|${s.rod.toFixed(3)}|${s.runIndex}`
}
function ensureSim(s) {
  const key = simKeyOf(s)
  if (s.simKey !== key || !s.sim) {
    s.sim = simulateChain({ massKg: s.massKg, rod: s.rod, seed: seedOf(s) })
    s.simKey = key
  }
  return s.sim
}

function makeState() {
  const s = {
    phase: 'build',
    installed: { source: false, fuel: false, rod: false, counter: false },
    massKg: 52, // 铀块质量（kg）
    rod: 0, // 控制棒插入深度 0..1
    running: false,
    completed: false,
    t: 0, // 本次运行屏显时间（0..RUN_DUR）
    clock: 0,
    runIndex: 1,
    sim: null,
    simKey: '',
    records: [], // { massKg, rod, k, lastF, total, regime }
    msg: INIT_MSG,
  }
  ensureSim(s)
  return s
}

/** 复位本次运行（保留测量记录）：停表、清计数、按当前参数重算模拟 */
function resetRun(s, keepRecords = true, nextRun = false) {
  s.running = false
  s.completed = false
  s.t = 0
  if (nextRun) s.runIndex += 1
  if (!keepRecords) s.records = []
  ensureSim(s)
}

function lastRecord(s) {
  return s.records.length ? s.records[s.records.length - 1] : null
}

/** 当前显示的代数与代内进度（未启动或未暂停过返回 null） */
function runView(s) {
  if (!(s.running || s.completed || s.t > 0)) return null
  if (s.completed) return { g: MAX_GEN, u: 1 }
  const g = Math.min(MAX_GEN, Math.floor(s.t / GEN_DUR))
  const u = s.t >= RUN_DUR ? 1 : clamp01((s.t - g * GEN_DUR) / GEN_DUR)
  return { g, u }
}

function conclusionText(s) {
  const r = lastRecord(s)
  if (!r) return ''
  const pct = Math.round(r.rod * 100)
  const reg = regimeOf(r.k)
  const nm = `m = ${r.massKg} kg（${(r.massKg / CRITICAL_MASS_KG).toFixed(1)} m_c）· 控制棒 ${pct}%`
  if (reg.key === 'sub') {
    const extra = r.massKg < CRITICAL_MASS_KG
      ? `铀块质量小于临界质量 ${CRITICAL_MASS_KG} kg，裂变放出的中子大量泄漏或发生非裂变俘获`
      : `控制棒吸收了 ${pct}% 深度对应的中子`
    return `次临界（k_eff = ${r.k.toFixed(2)} < 1）：${nm} —— ${extra}，每个中子平均只有 ${(r.k / 3 * 100).toFixed(0)}% 的概率引起下一代裂变。13 代累计只发生 ${r.total} 次裂变（平均每代约 ${(r.total / (MAX_GEN + 1)).toFixed(1)} 次，全靠中子源维持零星裂变），链式反应不能自持 —— 熄灭。要让它自持：增大铀块质量到 ≥ ${CRITICAL_MASS_KG} kg，或拔出控制棒使 k_eff ≥ 1。`
  }
  if (reg.key === 'crit') {
    return `临界（k_eff = 1.00）：${nm} —— 恰好达到临界质量：每次裂变放出的 3 个中子平均恰好有 1 个引起下一代裂变，链式反应恰好自持！13 代累计裂变 ${r.total} 次（末代 ${r.lastF} 次）—— 有中子源持续注入，裂变数随代数线性缓增（去掉中子源后保持恒定）。试试换 26 kg 或 78 kg，看看 k_eff 偏离 1 会怎样。`
  }
  const eMeV = r.total * FISSION_E_MEV
  return `超临界（k_eff = ${r.k.toFixed(2)} > 1）：${nm} —— 铀块质量超过临界质量，裂变放出的中子中引起下一代裂变的比例大于 1/3，裂变数逐代剧增：13 代累计 ${r.total} 次裂变、末代 ${r.lastF} 次，释放能量 ${fmtMeV(eMeV)} ≈ ${fmtJoule(eMeV * MEV_TO_J)}。不加控制会指数增长（核弹或失控堆芯）—— 往右拖「控制棒插入深度」吸收中子，把 k_eff 压回 1 以下就能停堆，这就是反应堆控制棒的原理。`
}

function doneMsg(s) {
  const r = lastRecord(s)
  if (!r) return '演示完成。'
  const reg = regimeOf(r.k)
  const pct = Math.round(r.rod * 100)
  if (reg.key === 'sub') {
    return `完成：m = ${r.massKg} kg、控制棒 ${pct}% → k_eff = ${r.k.toFixed(2)} < 1（次临界）。13 代累计 ${r.total} 次裂变，平均每代约 ${(r.total / (MAX_GEN + 1)).toFixed(1)} 次（全靠中子源维持），链式反应不能自持。换 52 kg 或拔出控制棒再试一次对比！`
  }
  if (reg.key === 'crit') {
    return `完成：m = ${r.massKg} kg、控制棒 ${pct}% → k_eff = 1.00（临界）。13 代累计 ${r.total} 次裂变（末代 ${r.lastF} 次），链式反应恰好自持、裂变数随代数线性缓增。换 26 kg 或 78 kg 再测几组对比！`
  }
  return `完成：m = ${r.massKg} kg、控制棒 ${pct}% → k_eff = ${r.k.toFixed(2)} > 1（超临界）。裂变数逐代剧增，13 代累计 ${r.total} 次（末代 ${r.lastF} 次）！现在往右拖「控制棒插入深度」，把 k_eff 压回 1 以下再启动一次试试。`
}

function statusHeading(s) {
  if (s.phase === 'build') {
    const n = ORDER.filter(k => s.installed[k]).length
    return n === 0 ? '🔧 先装「中子源」' : `🔧 装配中（${n}/4）`
  }
  const k = kEff(s.massKg, s.rod)
  const reg = regimeOf(k)
  if (s.running) return `⏱ 链式反应进行中 · 第 ${runView(s).g} 代`
  if (s.completed) return `✓ 演示完成 · ${REG[reg.key].tag}`
  if (s.t > 0) return '⏸ 已暂停'
  return '✓ 已装好 · 待启动'
}

/* ---------------- 画布小工具 ---------------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function txt(ctx, s, x, y, { fs = 8, color = '#CFD8DC', weight = 600, align = 'left', base = 'middle', alpha = 1, font = FONT } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = base
  ctx.fillText(s, x, y)
  ctx.restore()
}
function fitFs(ctx, s, maxW, fs, weight = 600, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(5, (fs * maxW) / w) : fs
}
function miniChip(ctx, text, x, y, { fs = 7.2, color = '#CFD8DC', bg = 'rgba(10,18,24,0.88)', stroke = 'rgba(120,160,185,0.35)', pad = 6 } = {}) {
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + pad * 2
  const h = fs + 6
  rr(ctx, x - w / 2, y - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}
function hash01(a, b) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0
  x = Math.imul(x ^ (x >>> 13), 1274126177)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

/* ---------------- 场景底板 ---------------- */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#14202B')
  g.addColorStop(0.5, '#0E1821')
  g.addColorStop(1, '#090F15')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-120, -170, 10, -120, -170, 440)
  rg.addColorStop(0, 'rgba(130,190,235,0.10)')
  rg.addColorStop(1, 'rgba(130,190,235,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
  ctx.fillStyle = 'rgba(90,140,180,0.06)'
  for (let x = -300; x <= 300; x += 150) ctx.fillRect(x, top, 2, bot - top)
}

function drawDeskAndMat(ctx) {
  const dx = -352
  const dy = -100
  const dw = 704
  const dh = 268
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 8
  const wood = ctx.createLinearGradient(0, dy, 0, dy + dh)
  wood.addColorStop(0, '#7A5638')
  wood.addColorStop(0.14, '#5E412A')
  wood.addColorStop(0.24, '#3F2B1C')
  wood.addColorStop(1, '#2A1C12')
  rr(ctx, dx, dy, dw, dh, 10)
  ctx.fillStyle = wood
  ctx.fill()
  ctx.restore()
  const hi = ctx.createLinearGradient(0, dy, 0, dy + 45)
  hi.addColorStop(0, 'rgba(255,220,170,0.22)')
  hi.addColorStop(1, 'rgba(255,220,170,0)')
  rr(ctx, dx + 2, dy + 1, dw - 4, 44, 8)
  ctx.fillStyle = hi
  ctx.fill()
  ctx.save()
  ctx.globalAlpha = 0.14
  for (let i = 0; i < 9; i++) {
    const y = dy + dh - 118 + i * 11
    ctx.beginPath()
    ctx.moveTo(dx + 14, y)
    ctx.bezierCurveTo(dx + dw * 0.3, y + 2, dx + dw * 0.6, y - 2, dx + dw - 14, y + 1)
    ctx.strokeStyle = '#1A0F08'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
  rr(ctx, MAT.x0, MAT.y0, MAT.x1 - MAT.x0, MAT.y1 - MAT.y0, 8)
  const mat = ctx.createLinearGradient(0, MAT.y0, 0, MAT.y1)
  mat.addColorStop(0, '#1B2C3B')
  mat.addColorStop(0.5, '#14222E')
  mat.addColorStop(1, '#0F1A24')
  ctx.fillStyle = mat
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,150,180,0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.save()
  ctx.globalAlpha = 0.5
  ctx.strokeStyle = 'rgba(90,130,160,0.10)'
  ctx.lineWidth = 1
  for (let x = MAT.x0 + 14; x < MAT.x1; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x, MAT.y0 + 4)
    ctx.lineTo(x, MAT.y1 - 4)
    ctx.stroke()
  }
  ctx.restore()
  txt(ctx, '链式反应堆芯实验台 · 示意：铅罐中子源 / 石墨慢化 ²³⁵U 燃料块 / B₄C 控制棒 / BF₃ 计数管 + 定标器（器材外形、块数与尺寸为示意，非真实比例）', MAT.x1 - 10, MAT.y1 + 30, { fs: 7.6, color: 'rgba(230,205,170,0.55)', align: 'right', weight: 700 })
}

function drawDarkCard(ctx, c) {
  ctx.save()
  rr(ctx, c.x, c.y, c.w, c.h, 8)
  ctx.fillStyle = 'rgba(8,18,27,0.95)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,165,205,0.38)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
}

function inGhost(rect, p) {
  const [cx, cy, w, h] = rect
  return Math.abs(p.x - cx) <= w / 2 && Math.abs(p.y - cy) <= h / 2
}

function drawGhostBox(ctx, rect, lines, clock, color) {
  const [cx, cy, w, h] = rect
  ctx.save()
  const pulse = 0.55 + 0.35 * Math.sin(clock * 4.2)
  rr(ctx, cx - w / 2, cy - h / 2, w, h, 9)
  ctx.fillStyle = `rgba(255,174,60,${0.08 + 0.04 * pulse})`
  ctx.fill()
  ctx.setLineDash([5, 4])
  ctx.lineDashOffset = -clock * 14
  ctx.strokeStyle = `rgba(255,183,77,${0.55 + 0.35 * pulse})`
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.setLineDash([])
  const fs = fitFs(ctx, lines[0], w - 22, 10.5, 800)
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(lines[0]).width
  const cyT = cy - 6
  rr(ctx, cx - tw / 2 - 9, cyT - 9, tw + 18, 18, 9)
  ctx.fillStyle = 'rgba(24,16,6,0.82)'
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(lines[0], cx, cyT + 0.5)
  ctx.font = `700 8px ${FONT}`
  ctx.fillStyle = 'rgba(255,224,178,0.85)'
  ctx.fillText(lines[1], cx, cy + 10)
  ctx.restore()
}

/* ============================================================
 * 顶部两张卡：各代裂变数 F(g) + 读数
 * ============================================================ */
function niceCeil(v) {
  if (!(v > 0)) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const r = v / p
  const s = r <= 1 ? 1 : r <= 1.5 ? 1.5 : r <= 2 ? 2 : r <= 3 ? 3 : r <= 4 ? 4 : r <= 5 ? 5 : r <= 6 ? 6 : r <= 8 ? 8 : 10
  return Math.max(2, s * p)
}
function fmtCount(v) {
  if (v >= 10000) return fmtSci(v, 1)
  return String(Math.round(v))
}

function drawChartCard(ctx, s) {
  const c = CHART
  drawDarkCard(ctx, c)
  const B = CHART_BOX
  ensureSim(s)
  const sim = s.sim
  const reg = regimeOf(sim.k)
  const rc = REG[reg.key]
  const title = '各代裂变数 F(g)（定标器计数 / 代）'
  const titleFs = fitFs(ctx, title, c.w - 190, 7.3, 700)
  txt(ctx, title, c.x + 10, c.y + 11, { fs: titleFs, color: '#DCE8F0', weight: 700 })
  ctx.save()
  ctx.font = `700 ${titleFs}px ${FONT}`
  const titleW = ctx.measureText(title).width
  ctx.restore()
  txt(ctx, '▮模拟 ┄理论期望', c.x + 10 + titleW + 10, c.y + 11, { fs: 5.9, color: 'rgba(170,195,210,0.82)', weight: 700 })
  txt(ctx, `k_eff = ${sim.k.toFixed(2)} · ${rc.word}`, c.x + c.w - 10, c.y + 11, { fs: fitFs(ctx, `k_eff = ${sim.k.toFixed(2)} · ${rc.word}`, 180, 7.8, 800), color: rc.color, weight: 800, align: 'right' })

  const rv = runView(s)
  const active = !!rv
  const gShow = active ? rv.g : -1
  let ymax = 4
  if (active) {
    const eMax = Math.max(...sim.gens.map((_, i) => expectedFissions(sim.k, i)))
    ymax = niceCeil(Math.max(1, sim.peak, eMax * 1.03))
  }

  // 坐标轴
  ctx.save()
  ctx.strokeStyle = 'rgba(150,180,200,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()

  if (!active) {
    txt(ctx, '点「▶ 启动链式反应」后，逐代记录裂变数 F(g)', (B.x0 + B.x1) / 2, B.y1 - 12, { fs: 7.6, color: 'rgba(170,195,210,0.78)', align: 'center', weight: 700 })
    txt(ctx, 'k < 1 次临界 → 衰减到很低；k = 1 临界 → 自持缓增；k > 1 超临界 → 逐代激增', (B.x0 + B.x1) / 2, B.y1 - 26, { fs: 6.3, color: 'rgba(150,180,200,0.7)', align: 'center' })
    return
  }

  // （图例已并入卡片标题行：▮模拟 ┄理论期望）

  // 纵轴刻度
  for (const v of [0, ymax / 2, ymax]) {
    const y = B.y1 - (v / ymax) * (B.y1 - B.y0)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,180,200,0.24)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    txt(ctx, fmtCount(v), B.x0 - 4, y, { fs: 6.1, color: 'rgba(160,185,200,0.85)', align: 'right' })
  }

  const slot = (B.x1 - B.x0) / (MAX_GEN + 1)
  const gx = g => B.x0 + (g + 0.5) * slot

  // 横轴刻度（每 2 代）
  for (let g = 0; g <= MAX_GEN; g += 2) {
    ctx.strokeStyle = 'rgba(150,180,200,0.5)'
    ctx.beginPath()
    ctx.moveTo(gx(g), B.y1)
    ctx.lineTo(gx(g), B.y1 + 2.5)
    ctx.stroke()
    if (g < MAX_GEN) txt(ctx, String(g), gx(g), B.y1 + 8.5, { fs: 6.0, color: 'rgba(160,185,200,0.85)', align: 'center' })
  }
  // 轴末代刻度处让位给轴标题，避免「12」与「代数 g →」相碰
  txt(ctx, '代数 g →', B.x1, B.y1 + 8.5, { fs: 6.0, color: 'rgba(160,185,200,0.75)', align: 'right' })

  // 模拟柱（g ≤ gShow）
  const bw = Math.max(3, slot * 0.56)
  for (let g = 0; g <= gShow; g++) {
    const f = sim.gens[g].fissions
    const h = Math.max(f > 0 ? 1.2 : 0, (f / ymax) * (B.y1 - B.y0))
    const cur = g === gShow && !s.completed
    ctx.fillStyle = cur ? rc.color : `${rc.color}88`
    if (h > 0) ctx.fillRect(gx(g) - bw / 2, B.y1 - h, bw, h)
    if (cur) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'
      ctx.lineWidth = 0.8
      ctx.strokeRect(gx(g) - bw / 2, B.y1 - h, bw, h)
    }
  }
  // 当前代数值标签
  if (gShow >= 0) {
    const f = sim.gens[gShow].fissions
    const h = Math.max(f > 0 ? 1.2 : 0, (f / ymax) * (B.y1 - B.y0))
    const tx = clamp(gx(gShow), B.x0 + 18, B.x1 - 20)
    miniChip(ctx, `F = ${fmtCount(f)}`, tx, Math.max(B.y0 + 11, B.y1 - h - 8), { fs: 6.3, color: rc.color, bg: 'rgba(8,18,27,0.92)', stroke: 'rgba(150,180,200,0.4)', pad: 4 })
  }

  // 理论期望曲线（虚线）
  ctx.save()
  ctx.strokeStyle = 'rgba(128,222,234,0.85)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([3, 2.4])
  ctx.beginPath()
  for (let g = 0; g <= MAX_GEN; g++) {
    const e = expectedFissions(sim.k, g)
    const px = gx(g)
    const py = B.y1 - clamp01(e / ymax) * (B.y1 - B.y0)
    if (g === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}

function drawReadCard(ctx, s) {
  const c = READ
  drawDarkCard(ctx, c)
  ensureSim(s)
  const sim = s.sim
  const k = sim.k
  const reg = regimeOf(k)
  const rc = REG[reg.key]
  const rv = runView(s)
  const g = rv ? rv.g : null
  const fr = g == null ? null : sim.gens[g]
  const cumF = fr ? fr.cumFissions : 0
  const eMeV = cumF * FISSION_E_MEV
  const cells = [
    { label: '有效增殖系数 k_eff', value: k.toFixed(2), color: rc.color },
    { label: '当前代数 g', value: rv ? `${rv.g}/${MAX_GEN}` : '—', color: '#80DEEA' },
    { label: '本代裂变数 F', value: rv ? fmtCount(fr.fissions) : '—', color: '#FFD54F' },
    { label: '累计释放能量', value: rv ? fmtMeV(eMeV) : '—', color: '#A5D6A7' },
  ]
  const gap = 5
  const cw = (c.w - 20 - gap * 3) / 4
  cells.forEach((cell, i) => {
    const x = c.x + 10 + i * (cw + gap)
    const y = c.y + 8
    rr(ctx, x, y, cw, 46, 6)
    ctx.fillStyle = 'rgba(22,38,52,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,150,180,0.28)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, cell.label, x + cw / 2, y + 11, { fs: fitFs(ctx, cell.label, cw - 6, 6.8, 700), color: 'rgba(160,190,210,0.9)', align: 'center', weight: 700 })
    const fs = cell.value.length > 9 ? 8.4 : cell.value.length > 6 ? 9.6 : 11
    txt(ctx, cell.value, x + cw / 2, y + 31, { fs, color: cell.color, align: 'center', weight: 800 })
  })
  // 底部：状态灯 + 质量 / 控制棒
  const by = c.y + c.h - 15
  ctx.beginPath()
  ctx.arc(c.x + 18, by, 4.6, 0, Math.PI * 2)
  const lamp = s.running ? '#FF5252' : s.completed ? rc.color : '#455A64'
  ctx.fillStyle = lamp
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  const stxt = s.running ? `运行中 · 第 ${g} 代（${fr.fissions} 次裂变）` : s.completed ? `完成 · ${rc.word}` : s.t > 0 ? '已暂停' : '待启动 · 点右侧「▶ 启动链式反应」'
  txt(ctx, stxt, c.x + 28, by, { fs: fitFs(ctx, stxt, c.w - 150, 8, 700), color: '#E6EEF2', weight: 700 })
  txt(ctx, `m = ${s.massKg} kg · 棒 ${pctOf(s.rod)}%`, c.x + c.w - 10, by, { fs: 6.8, color: 'rgba(160,190,210,0.85)', align: 'right', weight: 700 })
}

/* ============================================================
 * 器材 ① 中子源
 * ============================================================ */
function drawSource(ctx, s, clock) {
  txt(ctx, '① 中子源（Am–Be + 铅屏蔽罐）', -330, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  // 底座
  const base = ctx.createLinearGradient(0, 78, 0, 88)
  base.addColorStop(0, '#8B9AA5')
  base.addColorStop(1, '#3E4C56')
  rr(ctx, SRC.x0 - 6, 78, SRC.x1 - SRC.x0 + 12, 10, 3)
  ctx.fillStyle = base
  ctx.fill()
  ctx.strokeStyle = '#232F38'
  ctx.lineWidth = 1
  ctx.stroke()

  // 屏蔽罐罐体（圆柱）
  const body = ctx.createLinearGradient(SRC.x0, 0, SRC.x1, 0)
  body.addColorStop(0, '#4E5C67')
  body.addColorStop(0.28, '#9EACB7')
  body.addColorStop(0.55, '#7B8A95')
  body.addColorStop(1, '#39454F')
  rr(ctx, SRC.x0, SRC.top, SRC.x1 - SRC.x0, SRC.bot - SRC.top, 9)
  ctx.fillStyle = body
  ctx.fill()
  ctx.strokeStyle = '#1F2A32'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 顶盖椭圆与加强箍
  ctx.beginPath()
  ctx.ellipse(SRC.cx, SRC.top + 3, 48, 6.5, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#B8C4CD'
  ctx.fill()
  ctx.strokeStyle = '#2B3740'
  ctx.lineWidth = 1
  ctx.stroke()
  for (const yy of [14, 66]) {
    ctx.fillStyle = 'rgba(20,30,38,0.35)'
    ctx.fillRect(SRC.x0 + 2, yy, SRC.x1 - SRC.x0 - 4, 3)
  }
  // 提手
  ctx.strokeStyle = '#26323B'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(SRC.cx, SRC.top + 2, 15, Math.PI * 1.08, Math.PI * 1.92)
  ctx.stroke()

  // 电离辐射警示标志（黄底 + 三叶）
  const hx = SRC.cx - 22
  const hy = 34
  ctx.beginPath()
  ctx.arc(hx, hy, 16, 0, Math.PI * 2)
  ctx.fillStyle = '#FFD600'
  ctx.fill()
  ctx.strokeStyle = '#212121'
  ctx.lineWidth = 1.2
  ctx.stroke()
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3
    ctx.beginPath()
    ctx.moveTo(hx, hy)
    ctx.arc(hx, hy, 11.5, a - 0.52, a + 0.52)
    ctx.closePath()
    ctx.fillStyle = '#212121'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(hx, hy, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#FFD600'
  ctx.fill()
  txt(ctx, 'Am–Be', SRC.cx - 22, 60, { fs: 6.8, color: '#12212B', weight: 800, align: 'center' })
  txt(ctx, '铅屏蔽', SRC.cx + 22, 32, { fs: 6.6, color: '#E7EEF2', weight: 700, align: 'center' })
  txt(ctx, '中子源', SRC.cx + 22, 44, { fs: 7.4, color: '#FFFFFF', weight: 800, align: 'center' })
  txt(ctx, 'n', SRC.cx + 22, 58, { fs: 7, color: '#B3E5FC', weight: 800, align: 'center' })

  // 出束管（准直口，指向堆芯）
  const pipe = ctx.createLinearGradient(0, SRC.beamY - 8, 0, SRC.beamY + 8)
  pipe.addColorStop(0, '#AEBBC6')
  pipe.addColorStop(0.5, '#6F7E8A')
  pipe.addColorStop(1, '#3C4954')
  rr(ctx, SRC.x1 - 2, SRC.beamY - 8, SRC.nozX - SRC.x1 + 4, 16, 3)
  ctx.fillStyle = pipe
  ctx.fill()
  ctx.strokeStyle = '#1F2A32'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, SRC.x1 - 6, SRC.beamY - 11, 7, 22, 2)
  ctx.fillStyle = '#55636E'
  ctx.fill()
  ctx.stroke()
  // 束口
  ctx.beginPath()
  ctx.arc(SRC.nozX, SRC.beamY, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = '#7FD8FF'
  ctx.fill()

  // 运行时：束口射出的中子脉冲（慢动示意）
  if (s.phase === 'run' && s.running) {
    for (let k = 0; k < 3; k++) {
      const p = (clock * 0.55 + k / 3) % 1
      const x = SRC.nozX + 4 + p * 52
      const a = Math.sin(Math.PI * p)
      if (x > CORE.x0 + 4) continue
      ctx.beginPath()
      ctx.arc(x, SRC.beamY, 3.4, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(140,220,255,${0.25 * a})`
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x, SRC.beamY, 1.6, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(200,240,255,${0.9 * a})`
      ctx.fill()
    }
  }
}

/* ============================================================
 * 器材 ② ²³⁵U 燃料块 + 石墨慢化体堆芯
 * ============================================================ */
function drawCore(ctx, s, _clock) {
  txt(ctx, '② ²³⁵U 燃料块（石墨慢化体堆芯）', CORE.x0, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  const rv = runView(s)
  const F = rv && s.sim ? s.sim.gens[rv.g].fissions : 0

  // 外壳（钢壳）
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 4
  rr(ctx, CORE.x0, CORE.y0, CORE.x1 - CORE.x0, CORE.y1 - CORE.y0, 8)
  const shell = ctx.createLinearGradient(0, CORE.y0, 0, CORE.y1)
  shell.addColorStop(0, '#5A6B79')
  shell.addColorStop(0.15, '#465765')
  shell.addColorStop(1, '#2A3742')
  ctx.fillStyle = shell
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(160,190,210,0.55)'
  ctx.lineWidth = 1.2
  rr(ctx, CORE.x0, CORE.y0, CORE.x1 - CORE.x0, CORE.y1 - CORE.y0, 8)
  ctx.stroke()
  // 四角螺栓
  for (const [bx, by] of [[CORE.x0 + 6, CORE.y0 + 6], [CORE.x1 - 6, CORE.y0 + 6], [CORE.x0 + 6, CORE.y1 - 6], [CORE.x1 - 6, CORE.y1 - 6]]) {
    ctx.beginPath()
    ctx.arc(bx, by, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = '#94A5B2'
    ctx.fill()
  }

  // 石墨慢化体（砖缝）
  rr(ctx, CORE.x0 + 7, CORE.y0 + 7, CORE.x1 - CORE.x0 - 14, CORE.y1 - CORE.y0 - 14, 4)
  const gr = ctx.createLinearGradient(0, CORE.y0 + 7, 0, CORE.y1 - 7)
  gr.addColorStop(0, '#333B42')
  gr.addColorStop(1, '#22292F')
  ctx.fillStyle = gr
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.rect(CORE.x0 + 7, CORE.y0 + 7, CORE.x1 - CORE.x0 - 14, CORE.y1 - CORE.y0 - 14)
  ctx.clip()
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const y = CORE.y0 + 7 + i * 14
    ctx.beginPath()
    ctx.moveTo(CORE.x0 + 7, y)
    ctx.lineTo(CORE.x1 - 7, y)
    ctx.stroke()
    for (let x = CORE.x0 + 7 + ((i % 2) * 14); x < CORE.x1 - 7; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + 14)
      ctx.stroke()
    }
  }
  ctx.restore()

  // 运行时的堆芯热辉光（裂变越多越亮）
  if (rv && s.running && F > 0) {
    const glow = Math.min(0.30, 0.06 + 0.05 * Math.log10(1 + F))
    const rg = ctx.createRadialGradient(-60, 4, 8, -60, 4, 150)
    rg.addColorStop(0, `rgba(255,170,70,${glow})`)
    rg.addColorStop(1, 'rgba(255,170,70,0)')
    rr(ctx, CORE.x0 + 7, CORE.y0 + 7, CORE.x1 - CORE.x0 - 14, CORE.y1 - CORE.y0 - 14, 4)
    ctx.fillStyle = rg
    ctx.fill()
  }

  // 三个铀块位：已装的金色金属块 + 空位虚线框
  const nBlocks = Math.round(s.massKg / KG_PER_BLOCK)
  for (let i = 0; i < 3; i++) {
    const cx = BLOCK_X[i]
    const bx = cx - BLOCK.w / 2
    if (i < nBlocks) {
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.4)'
      ctx.shadowBlur = 5
      ctx.shadowOffsetY = 2
      rr(ctx, bx, BLOCK.top, BLOCK.w, BLOCK.h, 5)
      const ug = ctx.createLinearGradient(0, BLOCK.top, 0, BLOCK.bot)
      ug.addColorStop(0, '#E3C77A')
      ug.addColorStop(0.16, '#C2A15A')
      ug.addColorStop(0.55, '#9A7D42')
      ug.addColorStop(1, '#6A552B')
      ctx.fillStyle = ug
      ctx.fill()
      ctx.restore()
      ctx.strokeStyle = '#3B2E12'
      ctx.lineWidth = 1.2
      rr(ctx, bx, BLOCK.top, BLOCK.w, BLOCK.h, 5)
      ctx.stroke()
      // 内框
      ctx.strokeStyle = 'rgba(255,240,200,0.35)'
      ctx.lineWidth = 1
      rr(ctx, bx + 4, BLOCK.top + 4, BLOCK.w - 8, BLOCK.h - 8, 3)
      ctx.stroke()
      // 标签
      rr(ctx, cx - 22, BLOCK.top + 13, 44, 16, 3)
      ctx.fillStyle = 'rgba(26,20,8,0.72)'
      ctx.fill()
      txt(ctx, '²³⁵U', cx, BLOCK.top + 21.5, { fs: 9, color: '#FFE9A8', weight: 800, align: 'center' })
      txt(ctx, '燃料块', cx, BLOCK.top + 42, { fs: 6.8, color: 'rgba(40,28,8,0.85)', weight: 800, align: 'center' })
      txt(ctx, `${KG_PER_BLOCK} kg`, cx, BLOCK.top + 54, { fs: 7.4, color: 'rgba(40,28,8,0.9)', weight: 800, align: 'center' })
      txt(ctx, '铀-235', cx, BLOCK.top + 68, { fs: 6.4, color: 'rgba(60,42,10,0.75)', weight: 700, align: 'center' })
    } else {
      ctx.save()
      ctx.setLineDash([4, 3])
      ctx.strokeStyle = 'rgba(160,180,195,0.35)'
      ctx.lineWidth = 1
      rr(ctx, bx, BLOCK.top, BLOCK.w, BLOCK.h, 5)
      ctx.stroke()
      ctx.restore()
      txt(ctx, '空位', cx, BLOCK.top + BLOCK.h / 2, { fs: 7, color: 'rgba(160,180,195,0.5)', weight: 700, align: 'center' })
    }
  }

  // 块下方：质量信息
  const info = `堆芯 m = ${s.massKg} kg = ${(s.massKg / CRITICAL_MASS_KG).toFixed(1)} m_c（m_c = ${CRITICAL_MASS_KG} kg）`
  txt(ctx, info, -60, 67, { fs: fitFs(ctx, info, 226, 7.6, 800), color: s.massKg > CRITICAL_MASS_KG ? '#FFB3AB' : s.massKg === CRITICAL_MASS_KG ? '#C8E6C9' : '#B3E5FC', weight: 800, align: 'center' })

  // 裂变闪光（每代开始时在本代裂变的铀块位置闪）
  if (rv && s.running && F > 0 && rv.u < 0.5) {
    const fade = 1 - rv.u / 0.5
    const n = Math.min(10, F)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < n; i++) {
      const bi = Math.floor(hash01(rv.g * 53 + 11, i) * nBlocks)
      const cx = BLOCK_X[bi] + (hash01(rv.g * 53 + 12, i) - 0.5) * 44
      const cy = -22 + (hash01(rv.g * 53 + 13, i) - 0.5) * 46
      const r = 6 + 9 * fade
      const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      fg.addColorStop(0, `rgba(255,250,220,${0.95 * fade})`)
      fg.addColorStop(0.35, `rgba(255,196,90,${0.75 * fade})`)
      fg.addColorStop(1, 'rgba(255,120,30,0)')
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = `rgba(255,236,180,${0.6 * fade})`
      ctx.lineWidth = 0.9
      ctx.beginPath()
      for (let a = 0; a < 4; a++) {
        const ang = a * (Math.PI / 4) + hash01(rv.g + a, i) * 0.6
        ctx.moveTo(cx - Math.cos(ang) * (r + 2), cy - Math.sin(ang) * (r + 2))
        ctx.lineTo(cx + Math.cos(ang) * (r + 2), cy + Math.sin(ang) * (r + 2))
      }
      ctx.stroke()
    }
    ctx.restore()
  }
}

/* ============================================================
 * 器材 ③ 控制棒
 * ============================================================ */
function drawRods(ctx, s, _clock) {
  txt(ctx, '③ 控制棒（B₄C，吸收中子）', 36, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  const depth = s.rod
  const tipY = ROD.tipOut + depth * (ROD.tipIn - ROD.tipOut)

  // 驱动横梁
  const rail = ctx.createLinearGradient(0, -72, 0, -64)
  rail.addColorStop(0, '#CBD5DC')
  rail.addColorStop(1, '#5E6D79')
  rr(ctx, ROD_X[0] - 8, -72, 30 + 78, 8, 2.5)
  ctx.fillStyle = rail
  ctx.fill()
  ctx.strokeStyle = '#1F2A32'
  ctx.lineWidth = 1
  ctx.stroke()

  // 两根控制棒
  for (const rx of ROD_X) {
    // 棒身（从顶到棒尖）
    const rodG = ctx.createLinearGradient(rx - 3.5, 0, rx + 3.5, 0)
    rodG.addColorStop(0, '#EEF3F6')
    rodG.addColorStop(0.45, '#B4C0C9')
    rodG.addColorStop(1, '#5B6975')
    rr(ctx, rx - ROD.w / 2, ROD.top, ROD.w, tipY - ROD.top, 3)
    ctx.fillStyle = rodG
    ctx.fill()
    ctx.strokeStyle = '#1F2A32'
    ctx.lineWidth = 1
    ctx.stroke()
    // 吸收段（靠棒尖 20 px 深色 B₄C）
    const segTop = Math.max(ROD.top + 2, tipY - 20)
    if (tipY - segTop > 1) {
      rr(ctx, rx - ROD.w / 2 + 0.6, segTop, ROD.w - 1.2, tipY - segTop, 2)
      ctx.fillStyle = '#333C44'
      ctx.fill()
    }
    // 棒身刻度线
    ctx.strokeStyle = 'rgba(30,42,52,0.45)'
    ctx.lineWidth = 0.8
    for (let y = ROD.top + 8; y < tipY - 4; y += 10) {
      ctx.beginPath()
      ctx.moveTo(rx - 2, y)
      ctx.lineTo(rx + 2, y)
      ctx.stroke()
    }
    // 棒顶吊耳
    rr(ctx, rx - 5, -68, 10, 5, 1.5)
    ctx.fillStyle = '#8FA0AD'
    ctx.fill()
    ctx.stroke()
    // 插入液中时的提示红光（吸收中子）
    if (depth > 0.02 && tipY > CORE.y0) {
      ctx.beginPath()
      ctx.arc(rx, tipY - 4, 6, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,82,82,0.28)'
      ctx.fill()
    }
  }

  // 驱动头（右侧）：控制棒提升/下插机构
  const dh = { x: 24, y: -74, w: 44, h: 22 }
  rr(ctx, dh.x, dh.y, dh.w, dh.h, 4)
  const dg = ctx.createLinearGradient(0, dh.y, 0, dh.y + dh.h)
  dg.addColorStop(0, '#D8E0E6')
  dg.addColorStop(1, '#7D8C98')
  ctx.fillStyle = dg
  ctx.fill()
  ctx.strokeStyle = '#1F2A32'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, '驱动', dh.x + 11, dh.y + 11, { fs: 6.4, color: '#1F2A32', weight: 800, align: 'center' })
  // 指示条：当前插入深度
  rr(ctx, dh.x + 22, dh.y + 4, 17, 14, 2)
  ctx.fillStyle = '#0E1A22'
  ctx.fill()
  ctx.fillStyle = depth > 0.02 ? '#FF8A65' : '#4DD0E1'
  ctx.fillRect(dh.x + 23, dh.y + 5, Math.max(1.5, (15 * (1 - depth))), 12)
  txt(ctx, `${pctOf(depth)}%`, dh.x + 30.5, dh.y + 11.2, { fs: 5.6, color: '#ECEFF1', weight: 800, align: 'center' })

  // 深度标尺（堆芯左侧边框内）
  ctx.strokeStyle = 'rgba(160,190,210,0.5)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(CORE.x0 + 12, ROD.tipOut)
  ctx.lineTo(CORE.x0 + 12, ROD.tipIn)
  ctx.stroke()
  for (let i = 0; i <= 4; i++) {
    const y = ROD.tipOut + (i / 4) * (ROD.tipIn - ROD.tipOut)
    ctx.beginPath()
    ctx.moveTo(CORE.x0 + 9, y)
    ctx.lineTo(CORE.x0 + 15, y)
    ctx.stroke()
  }
  txt(ctx, '提', CORE.x0 + 12, ROD.tipOut - 7, { fs: 5.8, color: 'rgba(160,190,210,0.7)', align: 'center' })
  txt(ctx, '插', CORE.x0 + 12, ROD.tipIn + 7, { fs: 5.8, color: 'rgba(160,190,210,0.7)', align: 'center' })
  // 棒尖当前深度标记（三角）
  ctx.beginPath()
  ctx.moveTo(CORE.x0 + 17, tipY)
  ctx.lineTo(CORE.x0 + 23, tipY - 3.4)
  ctx.lineTo(CORE.x0 + 23, tipY + 3.4)
  ctx.closePath()
  ctx.fillStyle = '#FFD54F'
  ctx.fill()
}

/* ============================================================
 * 器材 ④ 中子计数器
 * ============================================================ */
function drawCounter(ctx, s, clock) {
  txt(ctx, '④ 中子计数器（BF₃ 管 + 定标器）', 172, -79, { fs: 7.4, color: '#B0BEC5', weight: 700 })
  const rv = runView(s)
  const g = rv ? rv.g : null
  const fr = g == null ? null : s.sim.gens[g]
  const F = fr ? fr.fissions : 0
  const cum = fr ? fr.cumFissions : 0

  // BF₃ 正比计数管（立式）
  const tx = TUBE.x
  const tg = ctx.createLinearGradient(tx, 0, tx + TUBE.w, 0)
  tg.addColorStop(0, '#5C6A75')
  tg.addColorStop(0.35, '#D6DEE4')
  tg.addColorStop(0.7, '#9AA8B3')
  tg.addColorStop(1, '#4A5761')
  rr(ctx, tx, TUBE.top, TUBE.w, TUBE.h, 5)
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#1F2A32'
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, tx - 2, TUBE.top + 8, TUBE.w + 4, 6, 2)
  ctx.fillStyle = '#34424C'
  ctx.fill()
  rr(ctx, tx - 2, TUBE.top + TUBE.h - 16, TUBE.w + 4, 6, 2)
  ctx.fillStyle = '#34424C'
  ctx.fill()
  // 管内探测到的中子脉冲（运行时闪烁）
  if (s.running) {
    const blink = Math.sin(clock * 9 + 1) > 0.2
    ctx.beginPath()
    ctx.arc(tx + TUBE.w / 2, TUBE.top + 34, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = blink ? '#69F0AE' : '#1E3B31'
    ctx.fill()
  }
  txt(ctx, 'BF₃', tx + TUBE.w / 2, TUBE.top + 50, { fs: 6.4, color: '#1F2A32', weight: 800, align: 'center' })
  txt(ctx, '计数管', tx + TUBE.w / 2, TUBE.top + TUBE.h + 8, { fs: 6.4, color: '#90A4AE', weight: 700, align: 'center' })
  // 信号电缆：管顶 → 定标器左侧
  ctx.save()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(tx + TUBE.w / 2, TUBE.top)
  ctx.bezierCurveTo(tx + TUBE.w / 2, TUBE.top - 22, BOX.x - 6, BOX.y - 8, BOX.x + 8, BOX.y + 6)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(160,190,210,0.45)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()

  // 定标器机箱
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 5
  rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 8)
  const bg = ctx.createLinearGradient(0, BOX.y, 0, BOX.y + BOX.h)
  bg.addColorStop(0, '#DCE4EA')
  bg.addColorStop(0.12, '#B9C5CE')
  bg.addColorStop(1, '#7E8D99')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = '#2B3740'
  ctx.lineWidth = 1.3
  rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 8)
  ctx.stroke()
  // 面板
  rr(ctx, BOX.x + 6, BOX.y + 7, BOX.w - 12, BOX.h - 14, 5)
  ctx.fillStyle = '#16232E'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,150,170,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()

  // LED 显示屏
  rr(ctx, BOX.x + 12, BOX.y + 12, BOX.w - 24, 44, 3)
  ctx.fillStyle = '#04110C'
  ctx.fill()
  ctx.strokeStyle = 'rgba(105,240,174,0.35)'
  ctx.stroke()
  txt(ctx, '每代裂变数 F（计数/代）', BOX.x + 17, BOX.y + 20, { fs: 6.2, color: '#7FB7A4', weight: 700 })
  const digits = rv ? fmtCount(F) : '0'
  txt(ctx, digits, BOX.x + BOX.w - 18, BOX.y + 35, { fs: digits.length > 4 ? 15 : 21, color: rv ? '#69F0AE' : '#2F5E4E', weight: 800, align: 'right', font: 'ui-monospace,Consolas,monospace' })
  txt(ctx, `Σ ${rv ? fmtCount(cum) : '0'} 次`, BOX.x + 17, BOX.y + 48, { fs: 7.2, color: '#FFD54F', weight: 800, font: 'ui-monospace,Consolas,monospace' })
  txt(ctx, `k=${s.sim.k.toFixed(2)}`, BOX.x + BOX.w - 18, BOX.y + 48, { fs: 6.4, color: REG[regimeOf(s.sim.k).key].color, weight: 800, align: 'right' })

  // 计数率指示条（对数刻度：1 次 → 10 → 100 → 1000 次）
  const bar = { x: BOX.x + 12, y: BOX.y + 61, w: BOX.w - 24, h: 12 }
  rr(ctx, bar.x, bar.y, bar.w, bar.h, 2)
  ctx.fillStyle = '#0A1512'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,150,170,0.4)'
  ctx.lineWidth = 1
  ctx.stroke()
  const frac = rv && F > 0 ? clamp01((Math.log10(F) + 0.3) / 3.3) : 0
  const segs = 22
  for (let i = 0; i < segs; i++) {
    const on = i / segs < frac
    const sx = bar.x + 2 + i * ((bar.w - 4) / segs)
    ctx.fillStyle = on
      ? i > 17 ? '#FF5252' : i > 12 ? '#FFD54F' : '#69F0AE'
      : 'rgba(105,240,174,0.10)'
    ctx.fillRect(sx, bar.y + 2, (bar.w - 4) / segs - 1.2, bar.h - 4)
  }
  txt(ctx, '1', bar.x + 1, bar.y + bar.h + 7, { fs: 5.8, color: 'rgba(160,190,210,0.7)' })
  txt(ctx, '10', bar.x + bar.w * 0.38, bar.y + bar.h + 7, { fs: 5.8, color: 'rgba(160,190,210,0.7)', align: 'center' })
  txt(ctx, '100', bar.x + bar.w * 0.7, bar.y + bar.h + 7, { fs: 5.8, color: 'rgba(160,190,210,0.7)', align: 'center' })
  txt(ctx, '1000 次', bar.x + bar.w, bar.y + bar.h + 7, { fs: 5.8, color: 'rgba(160,190,210,0.7)', align: 'right' })

  // 旋钮 / 按钮 / 喇叭孔 / 指示灯
  const ky = BOX.y + 100
  for (const [kx, ang] of [[BOX.x + 26, -0.6], [BOX.x + 50, 0.9]]) {
    ctx.beginPath()
    ctx.arc(kx, ky, 8, 0, Math.PI * 2)
    const kg = ctx.createRadialGradient(kx - 2, ky - 3, 1, kx, ky, 9)
    kg.addColorStop(0, '#6C7B87')
    kg.addColorStop(1, '#232E37')
    ctx.fillStyle = kg
    ctx.fill()
    ctx.strokeStyle = '#0E161C'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(kx, ky)
    ctx.lineTo(kx + Math.cos(ang) * 5.6, ky + Math.sin(ang) * 5.6)
    ctx.stroke()
  }
  rr(ctx, BOX.x + 68, ky - 6, 26, 13, 3)
  ctx.fillStyle = s.running ? '#EF5350' : '#B71C1C'
  ctx.fill()
  ctx.strokeStyle = '#0E161C'
  ctx.stroke()
  txt(ctx, '复位', BOX.x + 81, ky + 30, { fs: 5.6, color: 'rgba(160,190,210,0.7)', align: 'center' })
  // 喇叭孔
  ctx.fillStyle = 'rgba(10,18,24,0.85)'
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    ctx.beginPath()
    ctx.arc(BOX.x + 112 + c * 5.2, ky - 5 + r * 5.2, 1.3, 0, Math.PI * 2)
    ctx.fill()
  }
  // 运行指示灯
  ctx.beginPath()
  ctx.arc(BOX.x + BOX.w - 20, ky, 4, 0, Math.PI * 2)
  ctx.fillStyle = s.running ? '#69F0AE' : s.completed ? '#FFD54F' : '#3C4B57'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, 'RUN', BOX.x + BOX.w - 20, ky + 12, { fs: 5.4, color: 'rgba(160,190,210,0.75)', align: 'center', weight: 700 })
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fillRect(BOX.x + 10, BOX.y + 112, BOX.w - 20, 1)

  txt(ctx, '定标器 · 中子计数率仪', BOX.x + BOX.w / 2, BOX.y + BOX.h - 12, { fs: 7.6, color: '#ECEFF1', weight: 800, align: 'center' })
}

/* ============================================================
 * 飞行中子（裂变产物 → 下一代 / 被吸收、泄漏）
 * ============================================================ */
function drawNeutrons(ctx, s) {
  const rv = runView(s)
  if (!rv || !s.sim || !s.running) return
  const F = s.sim.gens[rv.g].fissions
  const n = Math.min(42, F * NEUTRONS_PER_FISSION)
  if (!n) return
  const p = clamp01(rv.u * 1.2)
  const nBlocks = Math.round(s.massKg / KG_PER_BLOCK)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const bi = Math.floor(hash01(rv.g * 29 + 3, i) * nBlocks)
    const ox = BLOCK_X[bi] + (hash01(rv.g * 29 + 4, i) - 0.5) * 46
    const oy = -22 + (hash01(rv.g * 29 + 5, i) - 0.5) * 48
    const ang = hash01(rv.g * 29 + 6, i) * Math.PI * 2
    const reach = 24 + hash01(rv.g * 29 + 7, i) * 34
    const d = reach * (1 - Math.pow(1 - p, 2))
    const x = ox + Math.cos(ang) * d
    const y = oy + Math.sin(ang) * d
    const a = 0.95 * (1 - p * 0.65)
    ctx.beginPath()
    ctx.arc(x, y, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(110,200,255,${0.22 * a})`
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, 1.5, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(190,235,255,${a})`
    ctx.fill()
  }
  ctx.restore()
  // 图注：本代放出中子数
  const label = `第 ${rv.g} 代：${F} 次裂变 → ${F * NEUTRONS_PER_FISSION} 个中子 + 源 ${SOURCE_S} 个 → 下一代`
  if (rv.u < 0.85) {
    miniChip(ctx, label, -60, CORE.y1 + 12, { fs: 6.4, color: '#B3E5FC', bg: 'rgba(8,18,27,0.9)', stroke: 'rgba(100,181,246,0.4)', pad: 5 })
  }
}

/* ============================================================
 * 整帧绘制
 * ============================================================ */
function drawScene(ctx, s, W, H, clock) {
  drawRoom(ctx, W, H)
  drawDeskAndMat(ctx)

  // 器材（已安装的）
  if (s.installed.source) drawSource(ctx, s, clock)
  if (s.installed.fuel) drawCore(ctx, s, clock)
  if (s.installed.rod) drawRods(ctx, s, clock)
  if (s.installed.counter) drawCounter(ctx, s, clock)
  if (s.installed.fuel) drawNeutrons(ctx, s)

  // 装配阶段的虚线提示框（只提示“下一件”）
  if (s.phase === 'build') {
    const next = ORDER.find(k => !s.installed[k])
    if (next) drawGhostBox(ctx, GHOST_RECT[next], GHOST_TXT[next], clock, GHOST_COL[next])
    const hint = `装配阶段：按顺序点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框（${ORDER_TEXT}）`
    txt(ctx, hint, 0, MAT.y1 + 13, { fs: 7.4, color: 'rgba(255,214,140,0.9)', align: 'center', weight: 700 })
  }

  drawChartCard(ctx, s)
  drawReadCard(ctx, s)
}

/* ============================================================
 * 器材缩略图（右栏 96×44 画布，原点居中）
 * ============================================================ */
function drawThumb(ctx, kind) {
  ctx.save()
  ctx.lineCap = 'round'
  if (kind === 'source') {
    const g = ctx.createLinearGradient(-26, 0, -6, 0)
    g.addColorStop(0, '#5C6A75')
    g.addColorStop(0.4, '#C6D1D9')
    g.addColorStop(1, '#4A5761')
    rr(ctx, -30, -15, 26, 30, 4)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#1F2A32'
    ctx.lineWidth = 1.2
    ctx.stroke()
    rr(ctx, -5, -4, 14, 8, 2)
    ctx.fillStyle = '#8794A0'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(15, 0, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#4FC3F7'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(24, 0, 2, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(129,212,250,0.8)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-17, -2, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#FFD600'
    ctx.fill()
  } else if (kind === 'fuel') {
    rr(ctx, -34, -15, 68, 30, 4)
    ctx.fillStyle = '#3E4C58'
    ctx.fill()
    ctx.strokeStyle = '#8FA2B0'
    ctx.lineWidth = 1
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      rr(ctx, -29 + i * 20, -11, 17, 22, 2.5)
      const g = ctx.createLinearGradient(0, -11, 0, 11)
      g.addColorStop(0, '#E3C77A')
      g.addColorStop(1, '#7C6330')
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = '#4A3816'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(26, -10, 2.4, 0, Math.PI * 2)
    ctx.fillStyle = '#FFD54F'
    ctx.fill()
  } else if (kind === 'rod') {
    rr(ctx, -30, -18, 60, 5, 2)
    ctx.fillStyle = '#B0BEC5'
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1
    ctx.stroke()
    for (const x of [-14, 6]) {
      rr(ctx, x - 3, -14, 6, 30, 2)
      const g = ctx.createLinearGradient(x - 3, 0, x + 3, 0)
      g.addColorStop(0, '#EEF3F6')
      g.addColorStop(1, '#6B7985')
      ctx.fillStyle = g
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#333C44'
      ctx.fillRect(x - 2.2, 8, 4.4, 8)
    }
    rr(ctx, 18, -19, 15, 12, 2)
    ctx.fillStyle = '#9EACB7'
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#FF8A65'
    ctx.fillRect(21, -16, 3, 6)
  } else {
    rr(ctx, -30, -17, 60, 34, 5)
    const g = ctx.createLinearGradient(0, -17, 0, 17)
    g.addColorStop(0, '#C6D0D8')
    g.addColorStop(1, '#7B8A96')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#2B3740'
    ctx.lineWidth = 1.1
    ctx.stroke()
    rr(ctx, -25, -12, 50, 24, 3)
    ctx.fillStyle = '#16232E'
    ctx.fill()
    rr(ctx, -21, -9, 42, 13, 1.5)
    ctx.fillStyle = '#04110C'
    ctx.fill()
    ctx.fillStyle = '#69F0AE'
    ctx.font = '800 9px ui-monospace,Consolas,monospace'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText('128', 18, -2.5)
    ctx.fillStyle = 'rgba(105,240,174,0.55)'
    ctx.fillRect(-19, 7, 26, 2.4)
    ctx.fillStyle = '#EF5350'
    ctx.beginPath()
    ctx.arc(15, 9, 2.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 2, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, 96, 44)
    ctx.translate(48, 22)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

/* ============================================================
 * 实验台主组件
 * ============================================================ */
export default function NbNuclearReactionLab() {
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
  const compactSide = compact && !portrait

  const canvasRef = useRef(null)
  const S_ = useRef(null)
  if (!S_.current) S_.current = makeState()
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const [, setTick] = useState(0)
  const bump = () => setTick(t => t + 1)

  function toDesign(e) {
    const c = canvasRef.current
    const rect = c.getBoundingClientRect()
    const { k } = R_.current
    return {
      x: (e.clientX - rect.left - rect.width / 2) / k,
      y: (e.clientY - rect.top - rect.height / 2) / k,
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 720, H: 480, k: 1, dpr: 1 }
    R_.current = R
    let raf = 0
    let last = performance.now()
    let lastKey = ''
    const resize = () => {
      const cw = canvas.clientWidth || 720
      const ch = canvas.clientHeight || 480
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(cw * dpr))
      const h = Math.max(1, Math.round(ch * dpr))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      R.k = Math.min(cw / 720, ch / 480)
      R.dpr = dpr
      R.W = cw / R.k
      R.H = ch / R.k
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const frame = now => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const s = S_.current
      const clock = (s.clock += dt)
      if (s.phase === 'run' && s.running) stepRun(s, dt)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, R.W, R.H, clock)
      ctx.restore()
      const key = buildKey(s)
      if (key !== lastKey) {
        lastKey = key
        setTick(t => t + 1)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---- 运行一步：逐代推进（慢动 1 代 1.2 s，共 13 代 15.6 s） ---- */
  function stepRun(s, dt) {
    s.t = Math.min(s.t + dt, RUN_DUR)
    if (s.t >= RUN_DUR) {
      s.t = RUN_DUR
      s.running = false
      s.completed = true
      ensureSim(s)
      const sim = s.sim
      s.records.push({
        massKg: s.massKg,
        rod: s.rod,
        k: sim.k,
        lastF: sim.gens[MAX_GEN].fissions,
        total: sim.totalFissions,
        regime: sim.regime.key,
      })
      s.msg = doneMsg(s)
    }
  }

  function buildKey(s) {
    return [
      s.phase,
      ORDER.map(k => (s.installed[k] ? 1 : 0)).join(''),
      s.running ? 1 : 0,
      s.completed ? 1 : 0,
      Math.round(s.t * 10),
      s.massKg,
      Math.round(s.rod * 100),
      s.runIndex,
      s.records.length,
      s.msg,
    ].join('|')
  }

  /* ---- 交互 ---- */
  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    s.installed[key] = true
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) {
      s.phase = 'run'
      s.msg = READY_MSG
    } else {
      s.msg = INSTALL_MSG[key] || READY_MSG
    }
    bump()
  }

  function toggleDrive() {
    const s = S_.current
    if (s.phase !== 'run') return
    if (s.running) {
      s.running = false
      const rv = runView(s)
      const g = s.sim.gens[rv.g]
      s.msg = `已暂停：第 ${rv.g} 代，F = ${g.fissions} 次裂变（累计 ${g.cumFissions} 次）。点「▶ 继续」接着演示到第 ${MAX_GEN} 代，或「↺ 清空重来」从第 0 代重新开始。`
      bump()
      return
    }
    if (s.completed) {
      resetRun(s, true, true)
    }
    if (s.t === 0) ensureSim(s)
    s.running = true
    s.msg = RUN_MSG
    bump()
  }

  function rewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s, true, true)
    s.msg = '已清空本次演示（回到第 0 代，测量记录保留）。点「▶ 启动链式反应」重新开始。'
    bump()
  }

  function setMass(v) {
    const s = S_.current
    if (s.phase !== 'run') return
    if (v === s.massKg) return
    s.massKg = v
    resetRun(s, true, false)
    const k = kEff(s.massKg, s.rod)
    const reg = regimeOf(k)
    const word = reg.key === 'sub' ? '小于临界质量，中子泄漏多，链式反应不能自持' : reg.key === 'crit' ? '恰好达到临界质量，链式反应恰好自持' : '超过临界质量，裂变数将逐代激增'
    s.msg = `铀块质量换为 m = ${v} kg（${(v / CRITICAL_MASS_KG).toFixed(1)} m_c）→ k_eff = (m/m_c)(1 − 0.9r) = ${k.toFixed(2)}（${reg.short}）：${word}。点「▶ 启动链式反应」验证。`
    bump()
  }

  function setRod(pct) {
    const s = S_.current
    if (s.phase !== 'run') return
    const v = clamp(Math.round(pct / 100 * 20) / 20, 0, 1)
    if (Math.abs(v - s.rod) < 1e-9) return
    s.rod = v
    resetRun(s, true, false)
    const k = kEff(s.massKg, s.rod)
    const reg = regimeOf(k)
    s.msg = `控制棒插入 ${pctOf(v)}%：吸收更多中子 → k_eff = (m/m_c)(1 − 0.9r) = ${k.toFixed(2)}（${reg.short}）${reg.key === 'sub' ? ' —— 已压到临界以下，链式反应不能自持' : reg.key === 'super' ? ' —— 仍然超临界，继续下插控制棒' : ''}。点「▶ 启动链式反应」验证。`
    bump()
  }

  function resetAll() {
    S_.current = makeState()
    bump()
  }

  function onClick(e) {
    const s = S_.current
    if (s.phase !== 'build') return
    const p = toDesign(e)
    for (const k of ORDER) {
      if (s.installed[k]) continue
      if (inGhost(GHOST_RECT[k], p)) {
        installPart(k)
        return
      }
    }
  }

  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    let hand = false
    if (s.phase === 'build') {
      const p = toDesign(e)
      for (const k of ORDER) if (!s.installed[k] && inGhost(GHOST_RECT[k], p)) hand = true
    }
    c.style.cursor = hand ? 'pointer' : 'default'
  }

  /* ---- 渲染数据 ---- */
  const s = S_.current
  ensureSim(s)
  const next = ORDER.find(k => !s.installed[k])
  const k = s.sim.k
  const reg = regimeOf(k)
  const rv = runView(s)
  const curF = rv ? s.sim.gens[rv.g].fissions : null
  const stColor = s.phase === 'build' ? '#E65100' : s.running ? '#1565C0' : s.completed ? (reg.key === 'super' ? '#C62828' : reg.key === 'crit' ? '#2E7D32' : '#EF6C00') : '#37474F'
  const heading = statusHeading(s)
  const ck = s.completed
  const conclusion = ck ? conclusionText(s) : ''
  const atRest = !s.running && !ck && s.t === 0
  const recs = s.records.slice(-6)
  const pct = pctOf(s.rod)

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} onClick={onClick} onMouseMove={onMove} />
        </div>
      </div>

      <aside className={`res-bench${compactSide ? ' is-compact' : ''}`} style={{ ...styles.bench, ...(compactSide ? styles.benchCompact : null), ...(compact && portrait ? styles.benchStack : null) }}>
        <div style={styles.benchHead}>
          <span style={styles.benchTitle}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { display: 'none' } : null) }}>{s.phase === 'build' ? '点橙色「▶」开始' : '点器材 / 换参数'}</span>
        </div>

        <div style={styles.palGrid}>
          {ORDER.map((key, idx) => {
            const info = PART_INFO[key]
            const on = s.installed[key]
            const showIsNext = s.phase === 'build' && key === next
            const base = compactSide ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={key}
                type="button"
                data-part={key}
                className={`res-part${on ? ' is-on' : ''}${showIsNext ? ' is-next' : ''}`}
                style={{ ...base, ...(showIsNext ? styles.palCardNext : null) }}
                onClick={() => installPart(key)}
                title={`${info.name}：${info.desc}`}
              >
                <PartThumb kind={key} small={compactSide} />
                <span style={styles.palName}>{compactSide ? `${idx + 1} ${info.short}` : info.short}{on ? ' ✓' : ''}</span>
                {showIsNext && <em style={styles.palBadge}>点我</em>}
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
            onClick={() => next && installPart(next)}
          >
            ▶ {NEXT_BTN[next || 'source']}
          </button>
        )}

        <div
          className="res-status"
          data-role="status"
          style={{ ...styles.buildStatus, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }}
        >
          <b style={{ color: stColor, fontSize: compact ? 10.5 : 11 }}>{heading}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            {/* 控制棒插入深度滑块 */}
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.4 } : null) }}>🧯 {compact ? '控制棒插入深度' : '控制棒插入深度 r（吸收中子）'}</span>
                <b style={{ ...styles.ctlVal, color: s.rod > 0 ? '#C62828' : '#00838F', ...(compact ? { fontSize: 10 } : null) }}>{pct}%</b>
              </div>
              <input
                type="range"
                className="res-slider"
                data-role="rod"
                min={0}
                max={100}
                step={5}
                value={pct}
                onChange={e => setRod(parseFloat(e.target.value))}
                style={{ ...styles.slider, background: 'linear-gradient(90deg, #4DD0E1 0%, #FFD54F 55%, #EF5350 100%)' }}
              />
              <div style={styles.sliderScale}>
                <span>0% 全提出</span>
                <span style={{ color: '#C62828', fontWeight: 800 }}>插得越深 → k_eff 越小</span>
                <span>100% 全插入</span>
              </div>
            </div>

            {/* 铀块质量 */}
            <div style={styles.optBox}>
              <div style={{ ...styles.optLabel, ...(compact ? { fontSize: 9 } : null) }}>⚛️ {compact ? '铀块质量 m' : `铀块质量 m（临界质量 m_c = ${CRITICAL_MASS_KG} kg）`}</div>
              <div style={styles.chipRow}>
                {MASS_OPTIONS.map(m => {
                  const on = s.massKg === m
                  return (
                    <button
                      key={m}
                      type="button"
                      data-mass={String(m)}
                      style={{ ...styles.optChip, ...(on ? styles.optChipOn : null), ...(compact ? { padding: '2px 1px', fontSize: 9.2 } : null) }}
                      onClick={() => setMass(m)}
                    >
                      {compact ? `${m}kg` : `${m} kg`}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={styles.btnRow}>
              <button
                type="button"
                className="res-primary res-drive"
                data-act="drive"
                style={{
                  ...styles.driveBtn,
                  ...(s.running ? styles.driveBtnOn : null),
                  ...(compact ? { padding: '6px 4px', fontSize: 10.2 } : null),
                }}
                onClick={toggleDrive}
              >
                {s.running ? '■ 暂停' : ck ? '↺ 再启动一次' : s.t > 0 ? '▶ 继续' : '▶ 启动链式反应'}
              </button>
              <button
                type="button"
                className="res-rewind"
                data-act="rewind"
                style={{ ...styles.rewindBtn, ...(atRest ? styles.busy : null), ...(compact ? { padding: '6px 4px', fontSize: 10 } : null) }}
                disabled={atRest}
                onClick={rewind}
              >
                ↺ 清空重来
              </button>
            </div>

            <div style={styles.readRow}>
              {[
                { label: 'k_eff', value: k.toFixed(2), color: reg.key === 'sub' ? '#E65100' : reg.key === 'crit' ? '#2E7D32' : '#C62828' },
                { label: '本代裂变 F', value: rv ? fmtCount(curF) : '—', color: '#B26A00' },
                { label: '判定', value: reg.short, color: reg.key === 'sub' ? '#E65100' : reg.key === 'crit' ? '#2E7D32' : '#C62828' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{c.label}</span>
                  <b style={{ color: c.color, fontSize: c.value.length > 6 ? (compact ? 9 : 10.5) : compact ? 10 : 12, whiteSpace: 'nowrap' }}>{c.value}</b>
                </div>
              ))}
            </div>

            <div style={styles.recBox} data-role="records">
              <div style={styles.recHead}>
                <span>📋 实验记录</span>
                <b style={{ color: ck ? (reg.key === 'super' ? '#C62828' : reg.key === 'crit' ? '#2E7D32' : '#E65100') : '#90A4AE' }}>{s.records.length ? `已测 ${s.records.length} 组${ck ? ' ✓' : ''}` : '未测'}</b>
              </div>
              {s.records.length === 0 ? (
                <span style={{ fontSize: 9, color: '#90A4AE' }}>还没有记录 —— 点「▶ 启动链式反应」演示完 13 代，自动记入下表</span>
              ) : (
                <div style={styles.recTable}>
                  <div style={{ ...styles.recTr, ...styles.recTh }}>
                    <span>m/kg</span><span>棒/%</span><span>k_eff</span><span>末代F</span><span>判定</span>
                  </div>
                  {recs.map((r, i) => (
                    <div key={`${r.massKg}-${r.rod}-${i}`} style={styles.recTr}>
                      <span style={{ color: '#B26A00' }}>{r.massKg}</span>
                      <span style={{ color: '#546E7A' }}>{pctOf(r.rod)}</span>
                      <span style={{ color: r.regime === 'sub' ? '#E65100' : r.regime === 'crit' ? '#2E7D32' : '#C62828' }}>{r.k.toFixed(2)}</span>
                      <span style={{ color: '#37474F' }}>{r.lastF}</span>
                      <span style={{ color: r.regime === 'sub' ? '#E65100' : r.regime === 'crit' ? '#2E7D32' : '#C62828' }}>{r.regime === 'sub' ? '熄灭' : r.regime === 'crit' ? '临界' : '激增'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>有效增殖系数</b> k_eff = 3p = (m/m_c)(1 − {ROD_ABSORPTION}r)：m_c = {CRITICAL_MASS_KG} kg（裸球高浓 ²³⁵U 临界质量约 52 kg），r 为控制棒插入深度，p 为每个中子引起下一代裂变的概率。<b>逐代演化</b>：F(g+1) 为 3F(g) + {SOURCE_S} 个中子里引起裂变的个数（二项抽样），理论期望 E[F(g)] = 2k(1 − k^(g+1))/(1 − k)。k &lt; 1 次临界、k = 1 临界、k &gt; 1 超临界。<b>说明</b>：1 代屏显 {GEN_DUR} s 为慢动示意（真实链式反应在微秒内完成）；累计能量按 ²³⁵U + n → ¹⁴¹Ba + ⁹²Kr + 3n 放能 {FISSION_E_MEV.toFixed(1)} MeV/次 估算。
              </div>
            )}

            {ck && (
              <div style={{ ...styles.conclusion, ...(reg.key === 'super' ? styles.conclusionSuper : reg.key === 'sub' ? styles.conclusionSub : null) }} data-role="conclusion">
                <b style={{ color: reg.key === 'super' ? '#B71C1C' : reg.key === 'sub' ? '#E65100' : '#2E7D32' }}>结论：</b>{conclusion}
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
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 248,
    flex: '0 0 248px',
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
    width: 200,
    flex: '0 0 200px',
    padding: '6px 7px 36px',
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
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palBadge: {
    position: 'absolute', right: -4, top: -8, background: '#FB8C00', color: '#fff', fontStyle: 'normal',
    fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap',
    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
  },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  startBtn: {
    width: '100%', border: '2px solid #E65100', background: 'linear-gradient(180deg, #FFB74D, #FB8C00)',
    color: '#fff', borderRadius: 10, padding: '10px 6px', fontSize: 13, fontWeight: 900,
    cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0,
    textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  optBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 6px' },
  optLabel: { fontSize: 9.8, fontWeight: 800, color: '#37474F' },
  chipRow: { display: 'flex', gap: 4 },
  optChip: {
    flex: '1 1 0', minWidth: 0, border: '1px solid #CFD8DC', background: '#FFFFFF', color: '#546E7A',
    borderRadius: 7, padding: '4px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  optChipOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 5px', flexShrink: 0,
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F', whiteSpace: 'nowrap' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  slider: { width: '100%', height: 8, borderRadius: 999, appearance: 'none', WebkitAppearance: 'none', outline: 'none', margin: '6px 0 3px', cursor: 'pointer', accentColor: '#FB8C00', border: '1px solid rgba(120,144,156,0.35)' },
  sliderScale: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', fontSize: 8.6, color: '#90A4AE', gap: 3 },
  btnRow: { display: 'flex', gap: 5, flexShrink: 0 },
  driveBtn: {
    flex: '1.3 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100',
    borderRadius: 8, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  driveBtnOn: { borderColor: '#C62828', background: '#FFEBEE', color: '#C62828' },
  rewindBtn: {
    flex: '1 1 0', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#546E7A', background: '#ECEFF1', color: '#455A64',
    borderRadius: 8, padding: '8px 4px', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  busy: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  recBox: { background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 4 },
  recHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, fontSize: 9.5, color: '#546E7A', fontWeight: 700, whiteSpace: 'nowrap' },
  recTable: { display: 'flex', flexDirection: 'column', fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontSize: 9.0 },
  recTr: { display: 'grid', gridTemplateColumns: '0.8fr 0.7fr 0.8fr 0.8fr 0.8fr', alignItems: 'center', padding: '1.5px 1px', color: '#37474F', fontWeight: 700, borderTop: '1px solid #EEF2F6' },
  recTh: { color: '#90A4AE', fontSize: 8.0, fontWeight: 700, borderTop: 'none' },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  conclusionSuper: { background: '#FFEBEE', border: '1px solid #EF9A9A', color: '#8E1B1B' },
  conclusionSub: { background: '#FFF3E0', border: '1px solid #FFCC80', color: '#7A4100' },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}