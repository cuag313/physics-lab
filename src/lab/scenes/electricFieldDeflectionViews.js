/**
 * electricFieldDeflectionViews.js — Tab1 两个「仪器子项」的绘制（电学第 19 项，2026-12-25）
 *
 * 用户要求「Tab1 加载原先的三栏作子项」：老版三个 tab 的内容一件不丢地收进 Tab1 的三个子项 ——
 *   ① 分步演示（在 Scene 里画，示波管剖面四步）
 *   ② 示波器  ← 本文件 drawOscView：教学型示波器 1:1 面板（8 个旋钮 + 衰减 5 档 + 扫描范围 6 档 +
 *               同步 + DC/AC + 电源）+ 放大圆屏 + 8 条气泡式操作指南，旋钮/档位全部可拖可点，屏上即时变化
 *   ③ 示波器原理 ← 本文件 drawPrincView：示波管结构 + U_Y 正弦 + U_X 锯齿（或正弦）双曲线 + 大圆屏
 *               （扫描周期 = n × 信号周期 ⇒ 屏上 n 个正弦；X 也加正弦 ⇒ 利萨如）
 *
 * 物理口径（与 electricFieldDeflectionModel.js 一致）：
 *   · 机内信号 f = 50 Hz 正弦（示波器校准信号），峰值 30 V；U_Y 板让亮点上下位移 ∝ U（Y ∝ U）；
 *   · X 板锯齿：亮点匀速横扫，横轴 = 时间；扫描频率 f扫 = 档位基数 × 微调，
 *     n = 50 / f扫；n 为整数（误差 < 6%）时波形停住，屏上 n 个完整正弦，否则左右跑动（不同步）；
 *   · 衰减 ∿ 档＝接入机内信号（不是衰减）；×1…×1000 是 Y 输入衰减，本台外部未接信号 ⇒ 屏上一条水平亮线；
 *   · DC 耦合保留信号的直流分量（波形整体偏上），AC 耦合去掉直流分量（波形回中心）；
 *   · 聚焦/辅助聚焦改光点直径与线宽，灰度改亮度 —— 都是示波器的真实作用，不是装饰。
 *
 * 画法约定：本文件只画、不存 React 状态；面板上每个可操作件把命中区 push 进 areas（逻辑画布坐标），
 * 由 Scene 的指针事件统一处理（旋钮竖直拖动、档位/开关/指南点击）。
 */
import { DF, scopeSpot, scopeWave } from './electricFieldDeflectionModel.js'
import {
  rr, txt, EFC, DFC, drawCard, drawBanner, hexA,
} from './electricFieldDeflectionRig.js'

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const INK = EFC.ink
const DIM = 'rgba(206,224,244,0.80)'
const FAINT = 'rgba(176,200,226,0.52)'

/* ==================== ② 示波器：面板状态与档位 ==================== */
/** 开机前状态（对齐参考视频：灰度不满、位移居中、衰减 ×1000、扫描范围外X） */
export const OSC_INIT = {
  power: false, warm: 0,
  bright: 0.55, focus: 0.40, aux: 0.45, yPos: 0.5, xPos: 0.5,
  yGain: 0.75, xGain: 1, fine: 5,
  atten: 3, scan: 5, sync: 0, acdc: 'DC', guide: 0,
}

/** 8 个连续旋钮 */
export const OSC_KNOBS = {
  bright: { label: '灰度', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
  focus: { label: '聚焦', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
  aux: { label: '辅助聚焦', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
  yPos: { label: '垂直位移', min: 0, max: 1, fmt: (v) => `${v >= 0.5 ? '+' : '−'}${Math.abs(v - 0.5).toFixed(2)}` },
  xPos: { label: '水平位移', min: 0, max: 1, fmt: (v) => `${v >= 0.5 ? '+' : '−'}${Math.abs(v - 0.5).toFixed(2)}` },
  yGain: { label: 'Y 增益', min: 0.15, max: 1.6, fmt: (v) => `×${v.toFixed(2)}` },
  xGain: { label: 'X 增益', min: 0.5, max: 1.8, fmt: (v) => `×${v.toFixed(2)}` },
  fine: { label: '扫描微调', min: 1, max: 10, fmt: (v) => `×${v.toFixed(1)}` },
}
/* 手机档的短名（844×390 下面板只有 316 px 宽，四字标签会溢出） */
const SHORT_LABEL = { bright: '灰度', focus: '聚焦', aux: '辅焦', yPos: '垂直', xPos: '水平', yGain: 'Y增益', xGain: 'X增益', fine: '微调' }

export const ATTEN_LABELS = ['×1', '×10', '×100', '×1000', '∿']
const ATTEN_RATIO = [1, 0.1, 0.01, 0.001, 1]
export const SCAN_LABELS = ['10 Hz', '100 Hz', '1 kHz', '10 kHz', '100 kHz', '外X']
/* 手机档：刻字环上放不下「10 Hz」这种全写，收成一位单位写法 */
const SCAN_LABELS_COMPACT = ['10', '100', '1k', '10k', '100k', '外X']
const ATTEN_LABELS_COMPACT = ['×1', '×10', '×100', '×1000', '∿']
const SCAN_BASE = [10, 100, 1000, 10000, 100000, 0]

/** 旋钮命中区 ↔ 档位：把竖直拖动的比例（0 = 底、1 = 顶）写回状态 */
export function setKnobRatio(o, key, ratio) {
  const cfg = OSC_KNOBS[key]
  if (!cfg) return
  const v = cfg.min + clamp(ratio, 0, 1) * (cfg.max - cfg.min)
  o[key] = Math.round(v * 100) / 100
}

/** 8 条操作指南（老版 Tab2 的气泡指南，口径一致） */
export const OSC_GUIDE = [
  { n: 1, t: '归位', keys: ['bright', 'atten', 'scan'], text: '灰度到底、位移居中、衰减 ×1000、扫描范围「外X」' },
  { n: 2, t: '开机', keys: ['power'], text: '按下电源，预热约 1 s，屏中央先出现一个亮点' },
  { n: 3, t: '调亮调圆', keys: ['bright', 'focus', 'aux'], text: '灰度调亮看清亮点，聚焦/辅助聚焦把它收成小圆点' },
  { n: 4, t: '接信号', keys: ['atten'], text: '衰减转 ∿：接入机内 50 Hz 正弦（这档不是衰减）' },
  { n: 5, t: '配扫描', keys: ['scan', 'fine'], text: '扫描范围放 10 Hz，慢转扫描微调配到 50 Hz ÷ n' },
  { n: 6, t: '看稳定', keys: [], text: '扫描是信号的整数分之一 ⇒ 屏上停住 n 个完整正弦' },
  { n: 7, t: '位移增益', keys: ['yPos', 'xPos', 'yGain', 'xGain'], text: '位移只平移波形；Y/X 增益改幅度与宽窄' },
  { n: 8, t: '耦合同步', keys: ['acdc', 'sync'], text: 'DC 含直流分量、AC 去直流（回中心）；同步定起扫半周' },
]

/** 扫描—信号模型：n = 一屏内的信号周期数；n 非整数 ⇒ 波形跑动 */
export function oscModel(o) {
  const internal = o.atten === 4
  const noSeq = o.scan === 5
  const fScan = SCAN_BASE[o.scan] * o.fine
  const n = fScan > 0 ? DF.F_SIGNAL / fScan : 0
  const frac = n - Math.round(n)
  const stable = fScan > 0 && n >= 0.3 && Math.abs(frac) < 0.06
  const amp = clamp(0.42 * ATTEN_RATIO[o.atten] * o.yGain, 0.02, 0.95)
  return { internal, noSeq, fScan, n, frac, stable, amp }
}

/** 一键「按 8 步指南开机」：直接落到第 ⑥ 步稳定 2 个波形 */
export function oscPreset() {
  return { ...OSC_INIT, power: true, warm: 1, bright: 0.82, focus: 0.86, aux: 0.80, atten: 4, scan: 0, fine: 2.5, guide: 6 }
}

/** 当前该做第几步 */
export function oscGuideStep(o, m) {
  if (!o.power) return 1
  if (o.warm < 1) return 2
  if (o.bright < 0.7 || o.focus < 0.6 || o.aux < 0.6) return 3
  if (!m.internal) return 4
  if (m.noSeq || !m.stable) return 5
  return 6
}

/** 屏上状态一句话 */
export function oscStateText(o, m) {
  if (!o.power) return '电源关闭：先按下「电源」'
  if (o.warm < 1) return '预热中…'
  if (!m.internal) return `衰减 ${ATTEN_LABELS[o.atten]}：Y 输入没有信号 ⇒ 屏上一条水平亮线`
  if (m.noSeq) return '扫描范围在「外X」：没有锯齿扫描 ⇒ 光点只上下振动'
  if (m.stable) return `波形稳定：扫描 ${m.fScan.toFixed(1)} Hz = ${DF.F_SIGNAL} Hz ÷ ${Math.round(m.n)} ⇒ 屏上 ${Math.round(m.n)} 个波形`
  return `波形在滚动：扫描 ${m.fScan.toFixed(1)} Hz 与 ${DF.F_SIGNAL} Hz 不成整数比（n = ${m.n.toFixed(2)}）`
}

/** 手机档用的短状态句（横幅只有一屏宽的三分之一，长句会溢出） */
export function oscStateTextShort(o, m) {
  if (!o.power) return '电源关闭'
  if (o.warm < 1) return '预热中…'
  if (!m.internal) return `衰减 ${ATTEN_LABELS[o.atten]}：无 Y 信号`
  if (m.noSeq) return '外X：光点只上下'
  if (m.stable) return `稳定 ${m.fScan.toFixed(0)} Hz = 50÷${Math.round(m.n)}`
  return `滚动 ${m.fScan.toFixed(0)} Hz`
}

/* ---------------- 面板小件 ---------------- */
function knobUi(ctx, areas, o, key, x, y, r, hl, opt = {}) {
  const cfg = OSC_KNOBS[key]
  const ratio = clamp((o[key] - cfg.min) / (cfg.max - cfg.min), 0, 1)
  if (hl) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r + 6, 0, TAU)
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = EFC.amber
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()
  }
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.12, x, y, r)
  g.addColorStop(0, '#64727F')
  g.addColorStop(0.66, '#3B4652')
  g.addColorStop(1, '#232B34')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(168,198,226,0.42)'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 指示线：-135° → +135°，与老版机箱同口径 */
  const a = -Math.PI * 0.75 + ratio * Math.PI * 1.5
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78)
  ctx.strokeStyle = EFC.amber
  ctx.lineWidth = Math.max(1.4, r * 0.14)
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
  ctx.beginPath()
  ctx.arc(x, y, Math.max(1.5, r * 0.2), 0, TAU)
  ctx.fillStyle = '#8FA0AE'
  ctx.fill()
  if (!opt.noLabel) {
    const nm = opt.short && SHORT_LABEL[key] ? SHORT_LABEL[key] : cfg.label
    const txt2 = `${nm} ${cfg.fmt(o[key])}`
    if (opt.labelLeft) {
      txt(ctx, txt2, x - r - 5, y + 2, { color: hl ? EFC.amber : DIM, fs: Math.max(opt.labelFs || 6.6, r * 0.52), align: 'right', weight: 800 })
    } else {
      txt(ctx, txt2, x, y - r - 7, { color: hl ? EFC.amber : DIM, fs: Math.max(opt.labelFs || 6.6, r * 0.52), align: 'center', weight: 800 })
    }
  }
  areas.push({
    kind: 'knob', key, x: x - r - 6, y: y - r - 6, w: r * 2 + 12, h: r * 2 + 12, top: y - r, bot: y + r,
  })
}

function rotaryUi(ctx, areas, o, key, x, y, r, labels, title, hl, onNext, opt = {}) {
  /* 标题：贴着刻字环的顶部缺口（离旋钮中心 40 px 左右），比"上一排小旋钮的读数"近得多，
     不会被读成邻钮标签；刻字环收窄到 210°，顶部才留得出这块空位 */
  const tFs = Math.max(opt.titleFs || 8.2, r * 0.42)
  txt(ctx, title, x, y - r - Math.max(22, r * 0.9), {
    color: hl ? EFC.amber : 'rgba(214,232,248,0.95)', fs: tFs, align: 'center', weight: 900,
  })
  if (hl) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r + 5, 0, TAU)
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = EFC.amber
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()
  }
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.12, x, y, r)
  g.addColorStop(0, '#64727F')
  g.addColorStop(0.66, '#3B4652')
  g.addColorStop(1, '#232B34')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(168,198,226,0.42)'
  ctx.lineWidth = 1
  ctx.stroke()
  const a0 = -Math.PI * (132 / 360)
  const a1 = Math.PI * (132 / 360)
  const idx = o[key]
  const tickR = r + Math.max(10, r * 0.40)
  const tickFs = Math.max(opt.tickFs || 6.2, r * 0.30)
  if (opt.hideTicks) {
    /* 手机档：844×390 上刻字环只剩 4 px，读不出 —— 改成「指针位置 + 档位大字」，刻度不画 */
    txt(ctx, labels[idx], x, y - r - 6, {
      color: EFC.amber, fs: Math.max(11, r * 0.62), align: 'center', weight: 900,
    })
  } else {
    labels.forEach((lb, i) => {
      const a = a0 + (i / (labels.length - 1)) * (a1 - a0)
      txt(ctx, lb, x + Math.cos(a) * tickR, y + Math.sin(a) * tickR, {
        color: i === idx ? EFC.amber : FAINT, fs: tickFs, align: 'center', weight: i === idx ? 900 : 700,
      })
    })
  }
  const a = a0 + (idx / (labels.length - 1)) * (a1 - a0)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + Math.cos(a) * r * 0.80, y + Math.sin(a) * r * 0.80)
  ctx.strokeStyle = EFC.amber
  ctx.lineWidth = Math.max(1.8, r * 0.10)
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
  areas.push({ kind: 'click', key, x: x - r - 6, y: y - r - 6, w: r * 2 + 12, h: r * 2 + 12, fn: onNext })
}

function switchUi(ctx, areas, x, y, w, h, labels, idx, hl, onNext, opt = {}) {
  if (hl) {
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = EFC.amber
    ctx.lineWidth = 1.4
    rr(ctx, x - 4, y - 4, w + 8, h + 8, 5)
    ctx.stroke()
    ctx.restore()
  }
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = 'rgba(22,32,44,0.92)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,186,220,0.42)'
  ctx.lineWidth = 1
  ctx.stroke()
  const stepW = (w - 8) / labels.length
  const hx = x + 4 + stepW * idx + stepW / 2
  rr(ctx, hx - Math.min(8, stepW * 0.34), y + 2, Math.min(16, stepW * 0.68), h - 4, 3)
  ctx.fillStyle = EFC.amber
  ctx.fill()
  labels.forEach((lb, i) => {
    txt(ctx, lb, x + 4 + stepW * i + stepW / 2, y + h + 9, {
      color: i === idx ? EFC.amber : FAINT, fs: Math.max(opt.labelFs || 6.4, h * 0.62), align: 'center', weight: i === idx ? 900 : 700,
    })
  })
  areas.push({ kind: 'click', x: x - 4, y: y - 4, w: w + 8, h: h + 8, fn: onNext })
}

function bncUi(ctx, x, y, r, label) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fillStyle = '#7F8D99'
  ctx.fill()
  ctx.strokeStyle = 'rgba(30,42,54,0.8)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, y, r * 0.6, 0, TAU)
  ctx.fillStyle = '#D6E0E8'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r * 0.2, 0, TAU)
  ctx.fillStyle = '#4C5B67'
  ctx.fill()
  txt(ctx, label, x, y + r + 8, { color: FAINT, fs: 6.8, align: 'center', weight: 700 })
}

/**
 * 荧光屏（方块＝机箱屏，圆＝放大屏同一套网格与轨迹）
 * 状态口径：未开机 / 预热 / 无 Y 信号（横线）/ 无扫描（竖线）/ 波形（稳定或跑动）
 */
function drawFace(ctx, box, round, o, m, tSec, small, { trace = true } = {}) {
  const cx = box.cx
  const cy = box.cy
  const rx = round ? box.r : box.w / 2
  const ry = round ? box.r : box.h / 2
  const face = () => {
    ctx.beginPath()
    if (round) ctx.arc(cx, cy, rx, 0, TAU)
    else rr(ctx, cx - rx, cy - ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.16)
  }
  const on = o.power && o.warm >= 1
  ctx.save()
  face()
  const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.32, rx * 0.05, cx, cy, Math.max(rx, ry) * 1.16)
  g.addColorStop(0, on ? 'rgba(46,78,56,0.98)' : 'rgba(30,42,34,0.98)')
  g.addColorStop(0.7, on ? 'rgba(22,38,28,0.99)' : 'rgba(18,26,21,0.99)')
  g.addColorStop(1, 'rgba(11,17,14,1)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.clip()

  /* 网格 8×8 + 中心十字（与 5 mm 屏格同构） */
  const gN = 8
  ctx.strokeStyle = `rgba(146,214,168,${on ? 0.16 : 0.09})`
  ctx.lineWidth = 1
  for (let i = 1; i < gN; i += 1) {
    const t = -1 + (2 * i) / gN
    ctx.beginPath(); ctx.moveTo(cx + t * rx, cy - ry); ctx.lineTo(cx + t * rx, cy + ry); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx - rx, cy + t * ry); ctx.lineTo(cx + rx, cy + t * ry); ctx.stroke()
  }
  ctx.strokeStyle = `rgba(178,238,198,${on ? 0.34 : 0.14})`
  ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx, cy + ry); ctx.stroke()

  if (!on) {
    txt(ctx, o.power ? '预热中…' : '电源关闭', cx, cy + ry * 0.58, {
      color: 'rgba(196,220,204,0.62)', fs: small ? 8.4 : 10.4, align: 'center', weight: 800,
    })
  } else if (trace) {
    const alpha = 0.26 + 0.74 * o.bright
    const sharp = clamp(1.1 + 4.6 * (1 - o.focus) + 2.4 * (1 - o.aux), 0.9, 8.5)
    const ox = (o.xPos - 0.5) * 1.12 * rx
    const oy = -(o.yPos - 0.5) * 1.12 * ry
    const trace = (path, width) => {
      ctx.save()
      ctx.shadowColor = `rgba(220,255,130,${0.7 * alpha})`
      ctx.shadowBlur = (small ? 5 : 9) + 10 * o.bright
      ctx.strokeStyle = `rgba(216,255,124,${alpha})`
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      path()
      ctx.stroke()
      ctx.restore()
    }
    if (!m.internal) {
      /* 无 Y 信号 + 有扫描 ⇒ 一条水平亮线 */
      const yy = cy + oy
      trace(() => { ctx.beginPath(); ctx.moveTo(cx - rx * 0.9 + ox * 0.4, yy); ctx.lineTo(cx + rx * 0.9 + ox * 0.4, yy) }, sharp)
    } else if (m.noSeq) {
      /* 有信号没扫描 ⇒ 光点只上下振动（竖线） */
      const dc = o.acdc === 'DC' ? 0.5 : 0
      const yTop = cy + oy - (m.amp + dc * m.amp) * ry * 0.9
      const yBot = cy + oy - (-m.amp + dc * m.amp) * ry * 0.9
      trace(() => { ctx.beginPath(); ctx.moveTo(cx + ox, yTop); ctx.lineTo(cx + ox, yBot) }, sharp)
    } else {
      /* 波形：x 锯齿匀速，y 正弦；不稳定时整幅随 frac 跑动 */
      const phi = o.sync ? Math.PI : 0
      const roll = m.stable ? 0 : TAU * m.frac * tSec * 0.55
      const dc = o.acdc === 'DC' ? 0.5 : 0
      const spanX = rx * 0.90 * o.xGain
      trace(() => {
        ctx.beginPath()
        for (let i = 0; i <= 150; i += 1) {
          const u = i / 150
          const xx = cx + ox + (u - 0.5) * 2 * spanX
          const yy = cy + oy - (m.amp * Math.sin(TAU * m.n * u + phi + roll) + dc * m.amp) * ry * 0.90
          if (i === 0) ctx.moveTo(xx, yy)
          else ctx.lineTo(xx, yy)
        }
      }, sharp)
    }
  }
  ctx.restore()

  face()
  if (round) {
    ctx.strokeStyle = 'rgba(120,146,134,0.82)'
    ctx.lineWidth = Math.max(2.4, rx * 0.03)
    ctx.stroke()
    const bez = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry)
    bez.addColorStop(0, 'rgba(226,238,244,0.92)')
    bez.addColorStop(0.5, 'rgba(138,158,168,0.92)')
    bez.addColorStop(1, 'rgba(226,238,244,0.92)')
    ctx.strokeStyle = bez
    ctx.lineWidth = Math.max(3.4, rx * 0.045)
    ctx.beginPath()
    ctx.arc(cx, cy, rx + Math.max(2, rx * 0.03), 0, TAU)
    ctx.stroke()
  } else {
    ctx.strokeStyle = 'rgba(150,178,200,0.62)'
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
}

/* ---------------- ② 主体 ---------------- */
export function drawOscView(ctx, stage, o, areas, tSec, compact = false) {
  const m = oscModel(o)
  const cur = oscGuideStep(o, m)
  const shown = o.guide || cur
  const hl = (k) => {
    const gd = OSC_GUIDE[shown - 1]
    return !!gd && gd.keys.indexOf(k) >= 0
  }

  /* 手机档：面板吃满更多宽度、字号下限抬一档（844×390 下面板原字号只剩 4 px，读不出档位） */
  const K = compact ? 1.3 : 1
  const guideH = compact ? 58 : 80
  const panelH = stage.h - guideH - 6
  const panelW = Math.min(stage.w * 0.52, 470)
  /* 手机档只是把字号下限抬高，版式与桌面完全同构 —— 面板一旦放宽，旋钮就会压住标签 */
  const opt = compact
    ? { titleFs: 11, tickFs: 7.4, labelFs: 7, noLabel: true, hideTicks: true }
    : { titleFs: 8.2, tickFs: 6.2, labelFs: 6.6 }
  const scanLabels = compact ? SCAN_LABELS_COMPACT : SCAN_LABELS
  const attenLabels = compact ? ATTEN_LABELS_COMPACT : ATTEN_LABELS
  const P = { x: stage.x0, y: stage.top, w: panelW, h: panelH }

  /* 机身 + 面板 */
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 5
  rr(ctx, P.x - 6, P.y - 6, P.w + 12, P.h + 12, 12)
  ctx.fillStyle = '#1B222A'
  ctx.fill()
  ctx.restore()
  const body = ctx.createLinearGradient(P.x, P.y, P.x, P.y + P.h)
  body.addColorStop(0, '#2E3945')
  body.addColorStop(1, '#212932')
  rr(ctx, P.x, P.y, P.w, P.h, 9)
  ctx.fillStyle = body
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,186,220,0.34)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 机箱小屏（方形） */
  const sc = { x: P.x + 14, y: P.y + 14, w: P.w * 0.615, h: P.h * (compact ? 0.36 : 0.42) }
  rr(ctx, sc.x - 4, sc.y - 4, sc.w + 8, sc.h + 8, 7)
  ctx.fillStyle = '#141B21'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,150,174,0.42)'
  ctx.lineWidth = 1
  ctx.stroke()
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    ctx.beginPath()
    ctx.arc(sc.x + dx * sc.w, sc.y + dy * sc.h, 3, 0, TAU)
    ctx.fillStyle = '#5E6B76'
    ctx.fill()
  }
  drawFace(ctx, { cx: sc.x + sc.w / 2, cy: sc.y + sc.h / 2, w: sc.w - 12, h: sc.h - 12 }, false, o, m, tSec, true)

  /* 右上：电源指示灯 + 电源按钮（放在竖排旋钮之上，避开中部标签） */
  const kx = P.x + P.w * 0.845
  const kr = clamp(P.w * 0.033, 9, 15)
  const ledY = P.y + P.h * 0.052
  const pwW = P.w * 0.20
  const pwH = Math.max(17, P.h * 0.042)
  const pwX = P.x + P.w - pwW - 8
  const pwY = ledY - pwH / 2
  ctx.beginPath()
  ctx.arc(pwX - 26, ledY, 4, 0, TAU)
  ctx.fillStyle = o.power ? EFC.pos : '#5B6874'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(pwX - 13, ledY, 3.2, 0, TAU)
  ctx.fillStyle = o.power ? EFC.amber : '#68757F'
  ctx.fill()
  rr(ctx, pwX, pwY, pwW, pwH, 6)
  ctx.fillStyle = o.power ? 'rgba(28,110,96,0.95)' : 'rgba(38,50,62,0.95)'
  ctx.fill()
  ctx.strokeStyle = o.power ? 'rgba(120,230,200,0.7)' : hl('power') ? EFC.amber : 'rgba(150,180,206,0.42)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, o.power ? '电源 开' : '电源 关', pwX + pwW / 2, pwY + pwH / 2, {
    color: o.power ? '#DFFFF4' : 'rgba(206,224,244,0.8)', fs: Math.max(7.2 * K, pwH * 0.44), align: 'center', weight: 900,
  })
  areas.push({
    kind: 'click', key: 'power', x: pwX, y: pwY, w: pwW, h: pwH,
    fn: () => { o.power = !o.power; o.warm = 0 },
  })

  /* 右侧竖排：灰度 / 聚焦 / 辅助聚焦 */
  const colKeys = ['bright', 'focus', 'aux']
  colKeys.forEach((k, i) => {
    knobUi(ctx, areas, o, k, kx, P.y + P.h * ((compact ? 0.19 : 0.175) + i * (compact ? 0.126 : 0.118)), kr, hl(k), compact ? { ...opt, labelLeft: true } : opt)
  })

  /* 中部四个旋钮：垂直位移 / Y 增益 / X 增益 / 水平位移 */
  const midY = P.y + P.h * 0.555
  const mr = clamp(P.w * 0.036, 10, 16)
  const midKeys = ['yPos', 'yGain', 'xGain', 'xPos']
  midKeys.forEach((k, i) => {
    knobUi(ctx, areas, o, k, P.x + P.w * [0.115, 0.365, 0.615, 0.865][i], midY, mr, hl(k), compact ? { ...opt, noLabel: false, short: true } : opt)
  })

  /* 下部：衰减（5 档）/ 扫描微调 / 扫描范围（6 档）——标题贴在旋钮正上方，和上一排读数拉开 */
  const bigY = P.y + P.h * 0.795
  const bigR = clamp(P.w * 0.044, 12, 21)
  rotaryUi(ctx, areas, o, 'atten', P.x + P.w * 0.20, bigY, bigR, attenLabels, '衰减', hl('atten'), () => {
    o.atten = (o.atten + 1) % ATTEN_LABELS.length
  }, opt)
  knobUi(ctx, areas, o, 'fine', P.x + P.w * 0.5, bigY, clamp(P.w * 0.032, 9, 15), hl('fine'), compact ? { ...opt, short: true } : opt)
  rotaryUi(ctx, areas, o, 'scan', P.x + P.w * 0.80, bigY, bigR, scanLabels, compact ? '扫描范围 /Hz' : '扫描范围', hl('scan'), () => {
    o.scan = (o.scan + 1) % SCAN_LABELS.length
  }, opt)

  /* 底部：DC/AC 耦合 · Y 输入 · X 输入 · 同步 */
  const botY = P.y + P.h * 0.905
  const swH = Math.max(11, P.h * 0.024)
  switchUi(ctx, areas, P.x + P.w * 0.045, botY, P.w * 0.185, swH, ['DC', 'AC'], o.acdc === 'DC' ? 0 : 1, hl('acdc'), () => {
    o.acdc = o.acdc === 'DC' ? 'AC' : 'DC'
  }, opt)
  txt(ctx, 'Y 输入', P.x + P.w * 0.345, botY - 9, { color: FAINT, fs: opt.labelFs, align: 'center', weight: 800 })
  bncUi(ctx, P.x + P.w * 0.345, botY + 12, clamp(P.w * 0.024, 7, 11), '')
  txt(ctx, 'X 输入', P.x + P.w * 0.62, botY - 9, { color: FAINT, fs: opt.labelFs, align: 'center', weight: 800 })
  bncUi(ctx, P.x + P.w * 0.62, botY + 12, clamp(P.w * 0.024, 7, 11), '')
  switchUi(ctx, areas, P.x + P.w * 0.755, botY, P.w * 0.185, swH, ['+', '−'], o.sync ? 1 : 0, hl('sync'), () => {
    o.sync = o.sync ? 0 : 1
  }, opt)
  txt(ctx, '同步', P.x + P.w * 0.905, botY - 9, { color: FAINT, fs: 7, align: 'center', weight: 800 })

  /* 放大圆屏 */
  const gx0 = P.x + P.w + 24
  const r = clamp(Math.min((stage.x1 - gx0) / 2 - 8, stage.h * 0.285), 52, 150)
  const g = { cx: gx0 + (stage.x1 - gx0) / 2, cy: P.y + r + 24, r }
  ctx.beginPath()
  ctx.arc(g.cx, g.cy, r + 10, 0, TAU)
  ctx.fillStyle = 'rgba(160,182,200,0.16)'
  ctx.fill()
  drawFace(ctx, g, true, o, m, tSec, false)
  txt(ctx, compact ? '荧光屏 · 每格 5 mm' : '荧光屏（放大）· 每格 5 mm', g.cx, g.cy + r + 16, { color: DIM, fs: compact ? 8.6 : 8.2, align: 'center', weight: 800 })

  const stText = compact ? oscStateTextShort(o, m) : oscStateText(o, m)
  const okState = o.power && o.warm >= 1 && m.internal && m.stable && !m.noSeq
  drawBanner(ctx, g.cx, g.cy + r + 38, Math.max(150, (stage.x1 - gx0) - 6), stText, {
    color: okState ? EFC.green : EFC.amber, fs: compact ? 8.4 : 8.6,
  })

  /* 8 条气泡指南（点开看文字） */
  const gd = OSC_GUIDE[shown - 1]
  const gStr = `第 ${gd.n} 步 · ${gd.t}：${gd.text}`
  let gW = 0
  for (const ch of gStr) gW += /[\u4e00-\u9fa5]/.test(ch) ? 1 : 0.54
  const gfs = Math.max(compact ? 7.8 : 6.8, Math.min(compact ? 9.4 : 8.6, ((stage.w - 8) / gW) * 1.02))
  txt(ctx, gStr, stage.x0 + 2, stage.bot - 56, {
    color: shown === cur ? EFC.amber : DIM, fs: gfs, weight: 800,
  })
  const gap = 4
  const chipW = (stage.w - gap * 7) / 8
  OSC_GUIDE.forEach((s, i) => {
    const x = stage.x0 + i * (chipW + gap)
    const y = stage.bot - 40
    const on = s.n === shown
    const isCur = s.n === cur
    rr(ctx, x, y, chipW, 26, 13)
    ctx.fillStyle = on ? hexA(EFC.amber, 0.22) : 'rgba(14,24,38,0.86)'
    ctx.fill()
    ctx.strokeStyle = on ? EFC.amber : isCur ? hexA(EFC.amber, 0.66) : EFC.cardLine
    ctx.lineWidth = on ? 1.6 : 1
    ctx.stroke()
    txt(ctx, `${s.n} ${s.t}`, x + chipW / 2, y + 13, {
      color: on ? EFC.amber : isCur ? '#FFD98A' : DIM,
      fs: Math.max(6.6, Math.min(9.2, chipW / 8)), align: 'center', weight: on ? 900 : 800,
    })
    areas.push({ kind: 'click', key: `guide${s.n}`, x, y, w: chipW, h: 26, fn: () => { o.guide = o.guide === s.n ? 0 : s.n } })
  })
}

/* ==================== ③ 示波器原理 ==================== */
function drawVoltChart(ctx, box, kind, n, xMode, tCur) {
  const x0 = box.x + 30
  const x1 = box.x + box.w - 10
  const y0 = box.y + 10
  const y1 = box.y + box.h - 22
  const yMid = (y0 + y1) / 2
  const amp = (y1 - y0) / 2 - 8
  ctx.strokeStyle = 'rgba(150,186,220,0.42)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x0 - 5, yMid); ctx.lineTo(x1, yMid); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x0, y0 - 2); ctx.lineTo(x0, y1 + 2); ctx.stroke()
  txt(ctx, kind === 'y' ? 'U_Y' : 'U_X', box.x + 2, y0 + 6, { color: kind === 'y' ? EFC.pos : EFC.cyan, fs: 8, weight: 900 })
  txt(ctx, 'O', x0 - 8, yMid, { color: FAINT, fs: 7, align: 'center' })
  txt(ctx, 't', x1 - 2, yMid + 9, { color: FAINT, fs: 7, align: 'right' })
  ctx.save()
  ctx.setLineDash([3, 4])
  ctx.strokeStyle = 'rgba(150,186,220,0.24)'
  ctx.beginPath(); ctx.moveTo(x0, yMid - amp); ctx.lineTo(x1, yMid - amp); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x0, yMid + amp); ctx.lineTo(x1, yMid + amp); ctx.stroke()
  ctx.restore()
  txt(ctx, '+U', x1 - 2, yMid - amp - 6, { color: FAINT, fs: 6.6, align: 'right' })
  txt(ctx, '−U', x1 - 2, yMid + amp + 6, { color: FAINT, fs: 6.6, align: 'right' })

  const val = (u) => {
    if (kind === 'y') return Math.sin(TAU * n * u)
    return xMode === 'sin' ? Math.sin(TAU * u) : 2 * u - 1
  }
  const color = kind === 'y' ? EFC.pos : EFC.cyan
  ctx.beginPath()
  for (let i = 0; i <= 160; i += 1) {
    const u = i / 160
    const xx = x0 + u * (x1 - x0)
    const yy = yMid - val(u) * amp
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  ctx.stroke()
  if (tCur != null) {
    const xx = x0 + tCur * (x1 - x0)
    ctx.save()
    ctx.setLineDash([3, 4])
    ctx.strokeStyle = 'rgba(226,240,255,0.42)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(xx, y0 - 2); ctx.lineTo(xx, y1 + 2); ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(xx, yMid - val(tCur) * amp, 3.2, 0, TAU)
    ctx.fillStyle = color
    ctx.fill()
  }
}

/** 示波管结构（老版 Tab3 区 A 的紧凑版） */
function drawStructCard(ctx, box, uy) {
  drawCard(ctx, box.x, box.y, box.w, box.h, { title: '① 示波管里发生了什么', accent: EFC.cyan, fs: 9.4 })
  const xL = box.x + 16
  const xR = box.x + box.w - 16
  const W = xR - xL
  /* 竖直方向按卡片高度分配：下半留公式区，其余全部给示波管 */
  const contentTop = box.y + 42
  const contentBot = box.y + box.h - clamp(box.h * 0.26, 132, 176)
  const yMid = (contentTop + contentBot) / 2
  const scrHalf = clamp((contentBot - contentTop) / 2 - 12, 30, 96)
  const dPx = clamp(scrHalf * 0.40, 14, 30)
  const gapY = clamp(dPx * 0.95, 10, 26)
  /* 屏上落点（先算：X 板的缝要比束的偏移更宽，束才真的从缝里穿过） */
  const hitY = yMid - clamp(uy, -1, 1) * scrHalf * 0.76
  const xGap = Math.max(dPx * 1.7, Math.abs(hitY - yMid) * 0.78)

  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(150,186,220,0.34)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(xL, yMid); ctx.lineTo(xR, yMid); ctx.stroke()
  ctx.restore()

  /* 电子枪 */
  const gunH = clamp(dPx * 0.62, 14, 24)
  rr(ctx, xL + 2, yMid - gunH / 2, gunH * 1.1, gunH, 4)
  ctx.fillStyle = '#46535F'
  ctx.fill()
  ctx.strokeStyle = 'rgba(170,200,225,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(xL + 8, yMid, 2.6, 0, TAU)
  ctx.fillStyle = EFC.amber
  ctx.fill()
  txt(ctx, 'K 阴极', xL + 12, yMid - gunH / 2 - 9, { color: DIM, fs: 7, align: 'center', weight: 800 })

  /* 加速极 A / B */
  const accA = xL + W * 0.24
  const accB = xL + W * 0.325
  for (const xx of [accA, accB]) {
    ctx.beginPath()
    ctx.moveTo(xx, yMid - gapY - 10); ctx.lineTo(xx, yMid - 8)
    ctx.moveTo(xx, yMid + 8); ctx.lineTo(xx, yMid + gapY + 10)
    ctx.strokeStyle = EFC.neg
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  txt(ctx, '加速极 A/B · Ua', (accA + accB) / 2, yMid + gapY + 24, { color: FAINT, fs: 7.4, align: 'center', weight: 700 })

  /* Y 偏转板 */
  const ypA = xL + W * 0.46
  const ypB = xL + W * 0.64
  for (const sg of [-1, 1]) {
    rr(ctx, ypA, yMid + sg * dPx - 3, ypB - ypA, 6, 2)
    ctx.fillStyle = '#6C7A86'
    ctx.fill()
    ctx.strokeStyle = 'rgba(180,206,230,0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  txt(ctx, '+Y', (ypA + ypB) / 2, yMid - dPx - 8, { color: EFC.pos, fs: 6.8, align: 'center', weight: 900 })
  txt(ctx, '−Y', (ypA + ypB) / 2, yMid + dPx + 12, { color: EFC.neg, fs: 6.8, align: 'center', weight: 900 })

  /* X 偏转板（在 Y 板之后；板间距按束的实际偏移放宽 ⇒ 束从缝中穿过，不会从板上方飞过） */
  const xpA = xL + W * 0.71
  const xpB = xL + W * 0.80
  for (const sg of [-1, 1]) {
    rr(ctx, xpA, yMid + sg * xGap - 3, xpB - xpA, 6, 2)
    ctx.fillStyle = '#6C7A86'
    ctx.fill()
    ctx.strokeStyle = 'rgba(180,206,230,0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  txt(ctx, 'X 偏转板', (xpA + xpB) / 2, yMid + xGap + 13, { color: EFC.cyan, fs: 6.8, align: 'center', weight: 800 })

  /* 荧光屏 + 亮点 */
  const scrX = xR - 6
  rr(ctx, scrX - 5, yMid - scrHalf, 10, scrHalf * 2, 3)
  ctx.fillStyle = '#26412F'
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,196,175,0.6)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(scrX - 1, hitY, 4, 0, TAU)
  ctx.fillStyle = DFC.phosphor
  ctx.fill()
  txt(ctx, '荧光屏', scrX - 8, yMid + scrHalf + 13, { color: FAINT, fs: 6.8, align: 'center', weight: 800 })

  /* 轨迹：枪 → 加速 → Y 板内抛物 → 屏 */
  ctx.beginPath()
  ctx.moveTo(xL + 24, yMid)
  ctx.lineTo(ypA, yMid)
  ctx.quadraticCurveTo((ypA + ypB) / 2, yMid + (hitY - yMid) * 0.26, ypB, yMid + (hitY - yMid) * 0.42)
  ctx.lineTo(scrX - 5, hitY)
  ctx.strokeStyle = 'rgba(124,231,255,0.9)'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.stroke()

  /* 下面：公式 + 三条原理链 */
  const fy = contentBot + 16
  ctx.beginPath(); ctx.moveTo(box.x + 14, fy); ctx.lineTo(box.x + box.w - 14, fy)
  ctx.strokeStyle = 'rgba(150,186,220,0.30)'
  ctx.lineWidth = 1
  ctx.stroke()
  const fs1 = clamp(box.h * 0.016, 8.2, 10.4)
  txt(ctx, '板内类平抛 y = ½at²', box.x + 14, fy + fs1 * 2.0, { color: INK, fs: fs1, weight: 900 })
  txt(ctx, 't = L/v₀ 不变 ⇒ y ∝ a ∝ U', box.x + 14, fy + fs1 * 3.8, { color: DIM, fs: fs1 * 0.94 })
  txt(ctx, '⇒ 屏上 Y ∝ U（灵敏度 S）', box.x + 14, fy + fs1 * 5.6, { color: EFC.green, fs: fs1 * 0.98, weight: 900 })
  const lines = [
    ['Y 板加电压', '亮点上下 = 电压高低'],
    ['X 板加锯齿', '亮点横扫 = 时间流逝'],
    ['两者叠加', '屏上画出 U–t 曲线'],
  ]
  const stepY = clamp((box.h - (fy - box.y) - fs1 * 6.6 - 26) / 3, 14, 24)
  lines.forEach(([k, v], i) => {
    const yy = fy + fs1 * 6.6 + 12 + i * stepY
    ctx.beginPath()
    ctx.arc(box.x + 18, yy, 2.4, 0, TAU)
    ctx.fillStyle = EFC.cyan
    ctx.fill()
    txt(ctx, k, box.x + 26, yy, { color: INK, fs: clamp(fs1 * 0.9, 7.6, 9.4), weight: 900 })
    txt(ctx, v, box.x + 26 + k.length * fs1 * 0.98 + 6, yy, { color: DIM, fs: clamp(fs1 * 0.86, 7.2, 9) })
  })
}

export function drawPrincView(ctx, stage, { n, xMode, t01 }) {
  const leftW = Math.min(stage.w * 0.315, 300)
  const cardA = { x: stage.x0, y: stage.top, w: leftW, h: stage.h }
  const midX = cardA.x + leftW + 12
  const midW = Math.min(stage.w * 0.245, 236)
  const halfH = (stage.h - 12) / 2
  const cardB = { x: midX, y: stage.top, w: midW, h: halfH }
  const cardC = { x: midX, y: stage.top + halfH + 12, w: midW, h: halfH }

  const uy = Math.sin(TAU * n * t01)
  drawStructCard(ctx, cardA, uy)

  drawCard(ctx, cardB.x, cardB.y, cardB.w, cardB.h, { title: '② Y 板加待测电压（正弦）', accent: EFC.pos, fs: 9 })
  drawVoltChart(ctx, { x: cardB.x + 6, y: cardB.y + 30, w: cardB.w - 12, h: cardB.h - 44 }, 'y', n, xMode, t01)
  txt(ctx, '电压往复 ⇒ 亮点上下往复', cardB.x + cardB.w - 10, cardB.y + cardB.h - 12, { color: DIM, fs: 7.4, align: 'right' })

  drawCard(ctx, cardC.x, cardC.y, cardC.w, cardC.h, {
    title: xMode === 'sin' ? '③ X 板也加正弦（利萨如）' : '③ X 板加锯齿扫描电压', accent: EFC.cyan, fs: 9,
  })
  drawVoltChart(ctx, { x: cardC.x + 6, y: cardC.y + 30, w: cardC.w - 12, h: cardC.h - 44 }, 'x', n, xMode, t01)
  txt(ctx, xMode === 'sin' ? '两个正弦合成 ⇒ 利萨如' : '电压匀速上升 ⇒ 亮点匀速右移', cardC.x + cardC.w - 10, cardC.y + cardC.h - 12, {
    color: DIM, fs: 7.4, align: 'right',
  })

  /* 大圆屏：锯齿 ⇒ n 个正弦；正弦 ⇒ 利萨如 */
  const gx0 = midX + midW + 16
  const r = clamp(Math.min((stage.x1 - gx0) / 2 - 14, stage.h * 0.30), 54, 152)
  const g = { cx: gx0 + (stage.x1 - gx0) / 2, cy: stage.top + r + 32, r }
  let wave
  let spot
  if (xMode === 'sin') {
    wave = []
    for (let i = 0; i <= 240; i += 1) {
      const u = i / 240
      wave.push({ x: Math.sin(TAU * u), y: Math.sin(TAU * n * u) })
    }
    spot = { x: Math.sin(TAU * t01), y: Math.sin(TAU * n * t01) }
  } else {
    wave = scopeWave(n, 160)
    spot = scopeSpot(n, t01)
  }
  drawFace(ctx, g, true, {
    power: true, warm: 1, bright: 0.86, focus: 0.9, aux: 0.86, yPos: 0.5, xPos: 0.5, yGain: 1, xGain: 1,
  }, { internal: true, noSeq: false, fScan: DF.F_SIGNAL / n, n, frac: 0, stable: true, amp: 0.55 }, 0, false, { trace: false })
  /* 上面 drawFace 画的是扫描波形；这里再叠一条静态全轨迹 + 亮点，口径与模型一致 */
  ctx.save()
  ctx.beginPath()
  ctx.arc(g.cx, g.cy, g.r * 0.985, 0, TAU)
  ctx.clip()
  ctx.beginPath()
  wave.forEach((p, i) => {
    const xx = g.cx + p.x * g.r * 0.88
    const yy = g.cy - p.y * g.r * 0.64
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  })
  ctx.strokeStyle = 'rgba(185,255,107,0.22)'
  ctx.lineWidth = Math.max(4, g.r * 0.07)
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.strokeStyle = DFC.phosphor
  ctx.lineWidth = Math.max(1.6, g.r * 0.02)
  ctx.stroke()
  const sx = g.cx + spot.x * g.r * 0.88
  const sy = g.cy - spot.y * g.r * 0.64
  const gl = ctx.createRadialGradient(sx, sy, 1, sx, sy, g.r * 0.15)
  gl.addColorStop(0, 'rgba(250,255,235,0.98)')
  gl.addColorStop(0.34, hexA(DFC.phosphor, 0.8))
  gl.addColorStop(1, 'rgba(185,255,107,0)')
  ctx.fillStyle = gl
  ctx.beginPath()
  ctx.arc(sx, sy, g.r * 0.15, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(sx, sy, Math.max(1.6, g.r * 0.026), 0, TAU)
  ctx.fillStyle = '#F6FFE2'
  ctx.fill()
  ctx.restore()

  txt(ctx, xMode === 'sin' ? `X 也加正弦：Y:X = ${n}:1 的利萨如图` : `扫描周期 = 信号周期 × ${n} ⇒ 屏上 ${n} 个完整正弦`, g.cx, g.cy + g.r + 18, {
    color: INK, fs: 9.4, align: 'center', weight: 900,
  })
  txt(ctx, '横向位移代表时间，纵向位移代表电压', g.cx, g.cy + g.r + 34, { color: DIM, fs: 8, align: 'center', weight: 700 })
  txt(ctx, '（屏上画的是电压—时间曲线，不是电子的飞行轨迹）', g.cx, g.cy + g.r + 49, {
    color: FAINT, fs: 7.4, align: 'center', weight: 700,
  })
}