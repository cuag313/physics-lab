/**
 * NbAtmosphericLab.jsx — Tab2「自己动手」：大气压强 · 写实实验台（三个子实验台）
 * 对标：NOBOOK / 帧理 SVG 同类实验台（装配式实验台 + 读数卡 + 记录表 + 引导式结论）。
 *   A 托里拆利实验：装（4 件：水银槽 → 玻璃管 → 水银 → 刻度尺）→ 检（灌满倒插、管口没入液面、管内无空气）
 *        → 调（外界气压 80–105 kPa / 管径 Ø8·16·24 mm / 倾角 0–35° / 混入空气）→ 读（📏 读数）→ 记录 → 结论
 *   B 海拔与气压：只改海拔（0–9000 m，步进 100 m + 快捷点海平面/黄山/拉萨/珠峰）→ 读数自动联动 → 记录 → 结论
 *   C 马德堡半球：装（左半球 → 右半球 → 密封圈气阀 → 抽气筒）→ 检（空球轻拉，未抽气 Δp=0 一拉就开）
 *        → 调（半径 R 10–30 cm / 球内气压目标 0–100 kPa）→ 抽气 → 拉（拉力滑杆 0–30 kN）→ 记录 → 结论
 * 物理口径统一来自 atmosphericModel.js；画法统一来自 atmosphericRig.js（托里拆利 0.34 px/mm、马德堡 3.2 px/cm）。
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  HG_PA_PER_MM, EXT_MIN_KPA, EXT_MAX_KPA, EXT_STEP_KPA,
  TUBE_MM_OPTIONS, TILT_MIN_DEG, TILT_MAX_DEG, TILT_STEP_DEG, ALT_PRESETS,
  R_MIN_CM, R_MAX_CM, R_STEP_CM, PIN_MIN_KPA, PIN_MAX_KPA, PIN_STEP_KPA,
  PULL_MIN_KN, PULL_MAX_KN, PULL_STEP_KN, clampExtKpa, clampTiltDeg, clampAltM, clampRCm,
  torricelli, makeTorrRecord, findTorrRecord, concludeTorr,
  altitudeInfo, makeAltRecord, findAltRecord, concludeAlt,
  magdeburg, makeMagRecord, findMagRecord, concludeMag,
  formatKpa, formatKpaVal, formatHgMm, formatMmH, formatForce, formatTon, formatAreaCm2, formatAlt, formatM2,
} from './atmosphericModel'
import {
  drawAtmRoom, drawTorricelli, drawAltSky, drawAltitudeScene, drawMagdeburg, drawMagPump, MAG_PPC,
} from './atmosphericRig'
import { drawGhost, card, tagC, txt } from './densityRig'

const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const DEFAULT_H_MM = 760.24 // 标准大气压、真空（展示用，仅装配阶段占位）

/* ==================== A 托里拆利：装配 ==================== */
const ORDER_T = ['trough', 'tube', 'mercury', 'ruler']
const T_INFO = {
  trough: { name: '水银槽', tip: '陶瓷槽 Ø200 mm、深 65 mm，盛水银到槽口下约 10 mm' },
  tube: { name: '玻璃管', tip: '长 1000 mm 一端封闭，内径 Ø16 mm；管口浸入液面下约 26 mm' },
  mercury: { name: '水银', tip: '先把玻璃管灌满水银、堵住管口倒插进槽里，再放开（管内留真空）' },
  ruler: { name: '刻度尺', tip: '立在槽右侧，0–100 cm，分度 5 cm、标注每 10 cm' },
}
const NEXT_T = { trough: '放好水银槽', tube: '插入玻璃管', mercury: '倒入水银并灌满倒插', ruler: '立好刻度尺' }
const INSTALL_T = {
  trough: '水银槽放好了（Ø200 mm 陶瓷槽）：槽内还没有水银。',
  tube: '玻璃管插好了（长 1000 mm，内径 Ø16 mm）：管口已没入槽内（液面以下 26 mm）。',
  mercury: '水银已灌满玻璃管并倒插、放开手指：管内水银下降后停在 760 mm 左右，管顶出现真空。四件差最后一件：刻度尺。',
  ruler: '刻度尺立好了（0–100 cm）。四件齐了！下一步：调条件后点「📏 读数」。',
}
const TINIT = '按顺序装配：① 水银槽 → ② 玻璃管 → ③ 水银 → ④ 刻度尺。点橙色按钮，或直接点画布上亮着的虚线框。'

const TX_TORR = -112
const TY_TORR = 174
const TORR_TABLE = 188
const T_GHOSTS = {
  trough: { x: TX_TORR - 44, y: TY_TORR - 8, w: 88, h: 38, txt: '① 水银槽' },
  tube: { x: TX_TORR - 13, y: TY_TORR - 172, w: 26, h: 196, txt: '② 玻璃管' },
  mercury: { x: TX_TORR - 78, y: TY_TORR - 4, w: 54, h: 34, txt: '③ 水银' },
  ruler: { x: TX_TORR + 33, y: TY_TORR - 330, w: 27, h: 360, txt: '④ 刻度尺' },
}

/* ==================== C 马德堡半球：装配 ==================== */
const ORDER_M = ['left', 'right', 'seal', 'pump']
const M_INFO = {
  left: { name: '左半球', tip: '空心铜半球 R = 20 cm（默认），带拉环；合拢面有法兰' },
  right: { name: '右半球', tip: '与左半球配对的空心铜半球，顶部带抽气阀' },
  seal: { name: '密封圈', tip: '橡胶 O 形圈 + 气阀：合拢后必须气密，不能漏气' },
  pump: { name: '抽气筒', tip: '软管接右半球气阀，把球内空气抽走（抽成真空）' },
}
const NEXT_M = { left: '放好左半球', right: '合上右半球', seal: '装上密封圈', pump: '接上抽气筒' }
const INSTALL_M = {
  left: '左半球已放好（紫铜空心半球，R = 20 cm，带拉环）。',
  right: '右半球已合上（两半球法兰对齐，中缝有密封面）。',
  seal: '密封圈与气阀已装好（橡胶 O 形圈压紧中缝）。四件差最后一件：抽气筒。',
  pump: '抽气筒已接到右半球气阀（软管直连阀口）。四件齐了！下一步：先不抽气，轻拉一下检查装配。',
}
const MINIT = '按顺序装配：① 左半球 → ② 右半球 → ③ 密封圈 → ④ 抽气筒。点橙色按钮，或直接点画布上亮着的虚线框。'

const MAG_CX = -86
const MAG_CY = 64
const MAG_TABLE = 188
const R_BUILD = 20 * MAG_PPC // 64
const MAG_GHOSTS = {
  left: { x: MAG_CX - R_BUILD - 28, y: MAG_CY - R_BUILD - 14, w: 76, h: 158, txt: '① 左半球' },
  right: { x: MAG_CX + 8, y: MAG_CY - R_BUILD - 14, w: 76, h: 158, txt: '② 右半球' },
  seal: { x: MAG_CX - 32, y: MAG_CY - R_BUILD - 4, w: 64, h: 138, txt: '③ 密封圈' },
  pump: { x: MAG_CX + R_BUILD * 0.64 + 18, y: MAG_CY - R_BUILD * 0.68 - 2, w: 58, h: 100, txt: '④ 抽气筒' },
}

const TORR_READ_DUR = 0.8
const MAG_CHECK_DUR = 1.4
const MAG_PUMP_DUR = 1.2
const MAG_PULL_DUR = 0.7
const MAG_SEP_PX = 28

/* ---------------- 音效（失败静默） ---------------- */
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

function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function clamp01(v) { return Math.max(0, Math.min(1, v)) }

function initState() {
  return {
    sub: 'torricelli',
    clock: 0,
    lastT: 0,
    torr: {
      phase: 'build',
      installed: { trough: false, tube: false, mercury: false, ruler: false },
      extKpa: 101.325,
      tubeMm: 16,
      tiltDeg: 0,
      leak: false,
      measured: false,
      readAnim: null,
      records: [],
      concluded: false,
      msg: TINIT,
    },
    alt: {
      altM: 0,
      records: [],
      concluded: false,
      msg: '拖动「海拔」滑块，或点快捷海拔（海平面 / 黄山 / 拉萨 / 珠峰）：同一只气压计，只改海拔，看气压读数如何变化，再点「✓ 记录」。',
    },
    mag: {
      phase: 'build',
      installed: { left: false, right: false, seal: false, pump: false },
      checked: false,
      checkAnim: null,
      rCm: 20,
      pInSetKpa: 0,
      curInKpa: 101.325,
      pumpAnim: null,
      pullKN: 0,
      pullAnim: null,
      separated: false,
      sepPx: 0,
      resultMsg: '',
      records: [],
      concluded: false,
      msg: MINIT,
    },
  }
}

function wrapLines(ctx, text, maxW, maxLines = 4) {
  const tokens = []
  let ascii = ''
  for (const ch of text) {
    if (/[A-Za-z0-9\u2080-\u209c.\-+×/%=≈()]/.test(ch)) ascii += ch
    else {
      if (ascii) { tokens.push(ascii); ascii = '' }
      tokens.push(ch)
    }
  }
  if (ascii) tokens.push(ascii)
  const lines = []
  let cur = ''
  for (const tk of tokens) {
    if (cur && ctx.measureText(cur + tk).width > maxW && tk !== ' ' && !/^[，。；、：）」』！？·→]$/.test(tk)) {
      lines.push(cur.replace(/\s+$/, ''))
      cur = tk === ' ' ? '' : tk
    } else cur += tk
  }
  if (cur.trim()) lines.push(cur.replace(/\s+$/, ''))
  return lines.slice(0, maxLines)
}

/* ---------------- 器材小图标（侧栏） ---------------- */
function PartThumb({ kind, small }) {
  const H = small ? 24 : 34
  const common = { width: '100%', height: H, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'trough') {
    return (
      <svg {...common}>
        <path d="M10 22 H54 V34 Q54 39 48 39 H16 Q10 39 10 34 Z" fill="#e3eef5" stroke="#6f8da3" strokeWidth="1.4" />
        <rect x="12" y="24" width="40" height="10" fill="#b4bec6" />
        <line x1="10" y1="22" x2="54" y2="22" stroke="#3f6e96" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'tube') {
    return (
      <svg {...common}>
        <rect x="27" y="3" width="10" height="38" rx="4" fill="#e8f4fa" stroke="#5f8da3" strokeWidth="1.4" />
        <line x1="30" y1="8" x2="30" y2="36" stroke="#ffffff" strokeWidth="1.6" />
        <rect x="28.5" y="20" width="7" height="19" fill="#b3bdc5" />
      </svg>
    )
  }
  if (kind === 'mercury') {
    return (
      <svg {...common}>
        <path d="M34 6 H44 V18 Q44 20 42 20 H36 Q34 20 34 18 Z" fill="#e3eef5" stroke="#6f8da3" strokeWidth="1.4" />
        <rect x="36" y="12" width="6" height="7" fill="#b4bec6" />
        <path d="M39 22 Q41 28 43 31" stroke="#8a97a1" strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="44" cy="33" r="2.4" fill="#b4bec6" stroke="#6f7b85" strokeWidth="0.8" />
        <circle cx="20" cy="30" r="5" fill="#dce3e8" stroke="#6f7b85" strokeWidth="1" />
        <circle cx="18" cy="28.5" r="1.4" fill="#ffffff" />
      </svg>
    )
  }
  if (kind === 'ruler') {
    return (
      <svg {...common}>
        <rect x="24" y="4" width="16" height="36" rx="2" fill="#fffdf1" stroke="#b7a582" strokeWidth="1.3" />
        {[9, 14, 19, 24, 29, 34, 39].map((y, i) => [<line key={`l${y}`} x1="24" y1={y} x2={i % 2 === 0 ? 31 : 28} y2={y} stroke="#37474f" strokeWidth="1.1" />, i % 2 === 0 ? <text key={`t${y}`} x="35" y={y + 1.6} fontSize="4.8" fill="#37474f" textAnchor="middle" fontWeight="700">{i / 2 + 1}0</text> : null])}
      </svg>
    )
  }
  if (kind === 'left' || kind === 'right') {
    return (
      <svg {...common}>
        <path d={kind === 'left' ? 'M32 8 A14 14 0 0 0 32 36 Z' : 'M32 8 A14 14 0 0 1 32 36 Z'} fill="#c97b3e" stroke="#5c2e12" strokeWidth="1.4" />
        <rect x={kind === 'left' ? 4 : 50} y="20" width="10" height="4" rx="1.5" fill="#dd9550" stroke="#5c2e12" strokeWidth="1" />
        <ellipse cx="32" cy="22" rx="2.4" ry="14" fill="#2f3437" />
      </svg>
    )
  }
  if (kind === 'seal') {
    return (
      <svg {...common}>
        <ellipse cx="32" cy="22" rx="9" ry="15" fill="none" stroke="#2f3437" strokeWidth="3.2" />
        <ellipse cx="32" cy="22" rx="11.5" ry="16" fill="none" stroke="#f6cc97" strokeWidth="1" />
        <rect x="18" y="29" width="8" height="10" rx="2" fill="#b08a3e" stroke="#6b4e19" strokeWidth="1" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <rect x="14" y="10" width="20" height="28" rx="4" fill="#d6ecf6" stroke="#5f8da3" strokeWidth="1.4" />
      <rect x="17" y="20" width="14" height="4" rx="1.5" fill="#90a4ae" />
      <line x1="24" y1="8" x2="24" y2="20" stroke="#78909c" strokeWidth="2" />
      <rect x="17" y="4" width="14" height="5" rx="2" fill="#546e7a" />
      <path d="M14 16 Q6 12 8 6" stroke="#708591" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="10" y="37" width="28" height="5" rx="2" fill="#b0bec5" stroke="#607d8b" strokeWidth="1" />
    </svg>
  )
}

export default function NbAtmosphericLab() {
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
  const compactRef = useRef(compact)
  compactRef.current = compact
  const R_ = useRef({ W: 720, H: 480, k: 1, dpr: 1 })
  const animRef = useRef(0)
  const lastKey = useRef('')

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
      const dt = Math.min(0.05, Math.max(0, s.lastT ? (now - s.lastT) / 1000 : 0))
      s.lastT = now
      s.clock = clock

      // ---------- A 托里拆利：读数动画 ----------
      const t = s.torr
      if (t.readAnim && clock - t.readAnim.t0 >= t.readAnim.dur) {
        t.readAnim = null
        t.measured = true
        const m = torricelli(t)
        t.msg = `已读数：竖直高度 h = ${formatMmH(m.hMm)}，斜长 L = ${formatMmH(m.slantMm)}，管内气压 ${t.leak ? '20 kPa（混入空气）' : '≈ 0（真空）'}。点「✓ 记录这一组」存下。`
        tickSound()
      }

      // ---------- C 马德堡：检查 / 抽气 / 拉 / 分开 ----------
      const g = s.mag
      if (g.phase === 'check' && g.checkAnim) {
        const p = clamp01((clock - g.checkAnim.t0) / g.checkAnim.dur)
        if (p >= 1) {
          g.checkAnim = null
          g.phase = 'run'
          g.checked = true
          g.msg = '轻轻一拉就开了：没抽气时球内、球外都是大气压，Δp = 0 → F = 0 ✓ 装配气密合格。现在选半径与球内气压，点「🕳 抽气」。'
          dingSound()
        }
      }
      if (g.pumpAnim) {
        const a = g.pumpAnim
        const p = clamp01((clock - a.t0) / a.dur)
        g.curInKpa = a.from + (a.to - a.from) * easeInOut(p)
        if (p >= 1) {
          g.curInKpa = a.to
          g.pumpAnim = null
          g.separated = false
          g.pullAnim = null
          g.msg = a.to <= 0.01
            ? '抽气完成：球内接近真空（p内 ≈ 0 kPa），Δp ≈ 101.3 kPa。先看读数 →「✓ 记录」，再把拉力滑杆调到所需值以上试「💪 用力拉」。'
            : `抽气完成：球内气压 = ${a.to} kPa，压强差 Δp = ${(magdeburg({ rCm: g.rCm, pInKpa: a.to }).deltaPa / 1000).toFixed(1)} kPa。看读数 → 记录。`
          tickSound()
        }
      }
      if (g.pullAnim) {
        const p = clamp01((clock - g.pullAnim.t0) / g.pullAnim.dur)
        g.shakeK = p < 1 && !g.pullAnim.ok ? 1 - p : 0
        if (p >= 1) {
          const a = g.pullAnim
          g.pullAnim = null
          g.shakeK = 0
          if (a.ok) {
            g.separated = true
            g.resultMsg = `💨 拉开啦！F拉 = ${a.pullKN.toFixed(1)} kN ≥ 所需 ${formatForce(a.needN)}（${formatTon(a.needN)} 物体的重力）`
            g.msg = `💨 两半球分开了：F拉 = ${a.pullKN.toFixed(1)} kN ≥ 所需 ${formatForce(a.needN)} → 大气压压不住。可「↺ 合上」再试，或换条件。` 
            dingSound()
          } else {
            g.resultMsg = `拉不开！F拉 = ${a.pullKN.toFixed(1)} kN ＜ 所需 ${formatForce(a.needN)}（还差 ${formatForce(a.needN - a.pullKN * 1000)}）`
            g.msg = `🔒 拉不开：F拉 = ${a.pullKN.toFixed(1)} kN ＜ 所需 ${formatForce(a.needN)}（还差 ${formatForce(a.needN - a.pullKN * 1000)}）→ 两半球仍被大气压压紧。把拉力调大再试。` 
            tickSound()
          }
        }
      }
      if (g.separated) g.sepPx += (MAG_SEP_PX - g.sepPx) * Math.min(1, dt * 9)
      else g.sepPx += (0 - g.sepPx) * Math.min(1, dt * 12)

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const sc = R.k * (R.dpr || 1)
      ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
      drawScene(ctx, s, clock, compactRef.current)
      ctx.restore()

      const magPumpDone = !g.pumpAnim && Math.abs(g.curInKpa - g.pInSetKpa) < 0.05 && g.curInKpa < 101.0
      const key = [
        s.sub, t.phase, ORDER_T.filter((k) => t.installed[k]).length, t.extKpa, t.tubeMm, t.tiltDeg, t.leak ? 1 : 0,
        t.measured ? 1 : 0, t.readAnim ? 'R' : '', t.records.length, t.concluded ? 1 : 0, t.msg,
        s.alt.altM, s.alt.records.length, s.alt.concluded ? 1 : 0, s.alt.msg,
        g.phase, ORDER_M.filter((k) => g.installed[k]).length, g.rCm, g.pInSetKpa, Math.round(g.curInKpa * 10),
        g.pumpAnim ? 'P' : '', g.pullAnim ? 'U' : '', g.separated ? 1 : 0, g.records.length, g.concluded ? 1 : 0,
        g.checkAnim ? 'C' : '', g.resultMsg, g.msg, magPumpDone ? 1 : 0,
      ].join('|')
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ==================== 交互：切换子实验台 ==================== */
  function switchSub(k) {
    const s = S_.current
    if (s.sub === k) return
    s.sub = k
    lastKey.current = ''
    tickSound()
    bump()
  }

  function resetAll() {
    const s = S_.current
    const keep = s.sub
    const next = initState()
    next.sub = keep
    S_.current = next
    lastKey.current = ''
    tickSound()
    bump()
  }

  /* ==================== A 托里拆利 ==================== */
  function tPart(k) {
    const t = S_.current.torr
    if (t.phase !== 'build') return
    const next = ORDER_T.find((x) => !t.installed[x])
    if (k !== next) {
      t.msg = `「${T_INFO[k].name}」先等等：要先装「${T_INFO[next].name}」（第 ${ORDER_T.indexOf(next) + 1} 个）。`
      tickSound(); bump(); return
    }
    t.installed[k] = true
    t.msg = INSTALL_T[k]
    tickSound()
    if (!ORDER_T.some((x) => !t.installed[x])) {
      t.phase = 'run'
      t.msg = '四件齐了：管内灌满水银倒插后已放开，液面停在 760 mm 左右。调条件（外界气压 / 管径 / 倾角 / 混入空气）后点「📏 读数」，再「✓ 记录」。'
    }
    bump()
  }
  function tNext() {
    const t = S_.current.torr
    const next = ORDER_T.find((x) => !t.installed[x])
    if (next) tPart(next)
  }
  function tPatch(patch, msg) {
    const t = S_.current.torr
    if (t.phase !== 'run' || t.readAnim) return
    Object.assign(t, patch)
    t.measured = false
    t.msg = msg
    tickSound(); bump()
  }
  function tExt(v) {
    const t = S_.current.torr
    const extKpa = clampExtKpa(v)
    if (Math.abs(extKpa - t.extKpa) < 1e-9) return
    const m = torricelli({ ...t, extKpa })
    tPatch({ extKpa }, `外界气压调到 ${extKpa.toFixed(1)} kPa：理论 h₀ = ${formatMmH(m.h0Mm)}。点「📏 读数」重新读数（任一条件改变后都要重新读）。`)
  }
  function tTube(mm) {
    const t = S_.current.torr
    if (mm === t.tubeMm) return
    tPatch({ tubeMm: mm }, `玻璃管内径换成 Ø${mm} mm：预测一下竖直高度 h 会变吗？点「📏 读数」验证。`)
  }
  function tTilt(deg) {
    const t = S_.current.torr
    if (deg === t.tiltDeg) return
    tPatch({ tiltDeg: deg }, `玻璃管倾斜到 θ = ${deg}°：竖直高度 h 不变，斜长 L = h/cosθ 会变长。点「📏 读数」验证。`)
  }
  function tLeak() {
    const t = S_.current.torr
    tPatch({ leak: !t.leak }, t.leak ? '已抽走管内空气（管内为真空）。点「📏 读数」重新读数。' : '管内混入了空气（示意 p气 = 20 kPa）：p外 = p气 + ρgh → 水银柱变矮。点「📏 读数」。')
  }
  function tRead() {
    const t = S_.current.torr
    if (t.phase !== 'run' || t.readAnim) return
    unlockAudio()
    t.measured = false
    t.readAnim = { t0: S_.current.clock, dur: TORR_READ_DUR }
    t.msg = '读数中…看红色虚线标出的竖直高度差 h（槽内液面 → 管内水银面）。'
    bump()
  }
  function tRecord() {
    const t = S_.current.torr
    if (!t.measured || t.readAnim) return
    if (findTorrRecord(t.records, t)) return
    const rec = makeTorrRecord(t)
    t.records = [...t.records, rec]
    t.concluded = false
    t.msg = `已记录第 ${t.records.length} 组：Ø${rec.tubeMm} mm · θ${rec.tiltDeg}° · ${rec.leak ? '混入空气 20 kPa' : '真空'} → h = ${formatMmH(rec.hMm)}，L = ${formatMmH(rec.slantMm)}。`
    tickSound(); bump()
  }
  function tConclude() {
    const t = S_.current.torr
    const c = concludeTorr(t.records)
    t.concluded = true
    if (c.done) dingSound(); else tickSound()
    bump()
  }

  /* ==================== B 海拔与气压 ==================== */
  function aSetAlt(v, fromPreset = null) {
    const a = S_.current.alt
    const altM = clampAltM(v)
    if (altM === a.altM) return
    a.altM = altM
    const info = altitudeInfo(altM)
    a.msg = `${fromPreset ? `已切到「${fromPreset}」` : '海拔调到'} ${formatAlt(altM)}：大气压 ${formatKpa(info.pressurePa)}（${formatHgMm(info.hgMm)}）。点「✓ 记录这一海拔」。`
    tickSound(); bump()
  }
  function aRecord() {
    const a = S_.current.alt
    if (findAltRecord(a.records, a.altM)) return
    const rec = makeAltRecord(a.altM)
    a.records = [...a.records, rec]
    a.concluded = false
    a.msg = `已记录第 ${a.records.length} 组：海拔 ${formatAlt(rec.altM)} → 大气压 ${formatKpa(rec.pressurePa)}（${formatHgMm(rec.hgMm)}）。`
    tickSound(); bump()
  }
  function aConclude() {
    const a = S_.current.alt
    const c = concludeAlt(a.records)
    a.concluded = true
    if (c.done) dingSound(); else tickSound()
    bump()
  }

  /* ==================== C 马德堡半球 ==================== */
  function mPart(k) {
    const g = S_.current.mag
    if (g.phase !== 'build') return
    const next = ORDER_M.find((x) => !g.installed[x])
    if (k !== next) {
      g.msg = `「${M_INFO[k].name}」先等等：要先装「${M_INFO[next].name}」（第 ${ORDER_M.indexOf(next) + 1} 个）。`
      tickSound(); bump(); return
    }
    g.installed[k] = true
    g.msg = INSTALL_M[k]
    tickSound()
    if (!ORDER_M.some((x) => !g.installed[x])) {
      g.phase = 'check'
      g.msg = '四件齐了！先检查：不抽气，点「👐 空球轻拉」——球内外都是大气压，看看能不能拉开？'
    }
    bump()
  }
  function mNext() {
    const g = S_.current.mag
    const next = ORDER_M.find((x) => !g.installed[x])
    if (next) mPart(next)
  }
  function mCheck() {
    const g = S_.current.mag
    if (g.phase !== 'check' || g.checkAnim) return
    unlockAudio()
    g.checkAnim = { t0: S_.current.clock, dur: MAG_CHECK_DUR }
    g.msg = '空球轻拉中（未抽气）：球内气压 = 球外气压，Δp = 0 → F = 0，轻轻一拉就开…'
    bump()
  }
  function mResetPull(msg) {
    const g = S_.current.mag
    g.pullAnim = null
    g.separated = false
    g.sepPx = 0
    g.resultMsg = ''
    g.shakeK = 0
    if (msg) g.msg = msg
  }
  function mRadius(v) {
    const g = S_.current.mag
    if (g.phase !== 'run' || g.pumpAnim) return
    const rCm = clampRCm(v)
    if (rCm === g.rCm) return
    g.rCm = rCm
    g.curInKpa = 101.325
    g.pInSetKpa = 0
    mResetPull(`半球半径换成 R = ${rCm} cm（受力面积 S = ${formatAreaCm2(Math.PI * rCm * rCm)}）：换球后球内是空气（p内 = 101.3 kPa），需要重新点「🕳 抽气」。`)
    tickSound(); bump()
  }
  function mPin(v) {
    const g = S_.current.mag
    if (g.phase !== 'run' || g.pumpAnim) return
    const kpa = Math.round(v / PIN_STEP_KPA) * PIN_STEP_KPA
    const val = Math.min(PIN_MAX_KPA, Math.max(PIN_MIN_KPA, kpa))
    if (val === g.pInSetKpa && g.curInKpa < 101) return
    g.pInSetKpa = val
    g.curInKpa = 101.325
    mResetPull(`球内气压目标改成 ${val} kPa：点「🕳 抽气」把球内气压抽到 ${val} kPa，才能读数。`)
    tickSound(); bump()
  }
  function mPump() {
    const g = S_.current.mag
    if (g.phase !== 'run' || g.pumpAnim) return
    unlockAudio()
    mResetPull()
    g.pumpAnim = { t0: S_.current.clock, dur: MAG_PUMP_DUR, from: g.curInKpa, to: g.pInSetKpa }
    g.msg = `抽气中…抽气筒把球内空气抽走，球内气压 ${g.curInKpa.toFixed(1)} → ${g.pInSetKpa} kPa`
    tickSound(); bump()
  }
  function mPull(v) {
    const g = S_.current.mag
    if (g.phase !== 'run' || g.pumpAnim) return
    const kn = Math.round(v / PULL_STEP_KN) * PULL_STEP_KN
    g.pullKN = Math.min(PULL_MAX_KN, Math.max(PULL_MIN_KN, kn))
    g.resultMsg = ''
    bump()
  }
  function mPullGo() {
    const g = S_.current.mag
    if (g.phase !== 'run' || g.pumpAnim || g.pullAnim) return
    if (g.separated) return
    if (!mPumpDone()) {
      g.msg = '还没抽气：先点「🕳 抽气」把球内气压抽到目标值，再用力拉。'
      tickSound(); bump(); return
    }
    unlockAudio()
    const m = magdeburg({ rCm: g.rCm, pInKpa: g.pInSetKpa })
    const needN = m.forceN
    const ok = g.pullKN * 1000 >= needN - 1e-6
    g.resultMsg = ''
    g.pullAnim = { t0: S_.current.clock, dur: MAG_PULL_DUR, ok, pullKN: g.pullKN, needN }
    g.msg = ok ? `用力拉：F拉 = ${g.pullKN.toFixed(1)} kN ≥ 所需 ${formatForce(needN)}，两半球正在被拉开…` : `用力拉：F拉 = ${g.pullKN.toFixed(1)} kN ＜ 所需 ${formatForce(needN)}，拉不动…`
    tickSound(); bump()
  }
  function mRegroup() {
    const g = S_.current.mag
    if (g.phase !== 'run' || g.pumpAnim) return
    mResetPull('已重新合上半球（球内仍是抽气后的气压）。调拉力再试，或换半径 / 球内气压再抽气。')
    tickSound(); bump()
  }
  function mPumpDone() {
    const g = S_.current.mag
    return g.phase === 'run' && !g.pumpAnim && Math.abs(g.curInKpa - g.pInSetKpa) < 0.05 && g.curInKpa < 101.0
  }
  function mRecord() {
    const g = S_.current.mag
    if (!mPumpDone() || g.pumpAnim) return
    if (findMagRecord(g.records, g.rCm, g.pInSetKpa)) return
    const rec = makeMagRecord(g.rCm, g.pInSetKpa)
    g.records = [...g.records, rec]
    g.concluded = false
    g.msg = `已记录第 ${g.records.length} 组：R = ${rec.rCm} cm · 球内 ${rec.pInKpa} kPa → S = ${formatAreaCm2(rec.areaCm2)}，Δp = ${(rec.deltaPa / 1000).toFixed(1)} kPa，F = ${formatForce(rec.forceN)}。`
    tickSound(); bump()
  }
  function mConclude() {
    const g = S_.current.mag
    const c = concludeMag(g.records)
    g.concluded = true
    if (c.done) dingSound(); else tickSound()
    bump()
  }

  /* ==================== 画布点击热区 ==================== */
  function toLogical(e) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const cssK = Math.min(rect.width / 720, rect.height / 480) || 1
    return {
      x: (e.clientX - rect.left - rect.width / 2) / cssK,
      y: (e.clientY - rect.top - rect.height / 2) / cssK,
    }
  }
  const inBox = (px, py, b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h
  function onClick(e) {
    const s = S_.current
    const { x, y } = toLogical(e)
    if (s.sub === 'torricelli' && s.torr.phase === 'build') {
      const next = ORDER_T.find((k) => !s.torr.installed[k])
      if (next && inBox(x, y, T_GHOSTS[next])) { tPart(next); return }
      for (const k of ORDER_T) if (!s.torr.installed[k] && inBox(x, y, T_GHOSTS[k])) { tPart(k); break }
    } else if (s.sub === 'magdeburg' && s.mag.phase === 'build') {
      const next = ORDER_M.find((k) => !s.mag.installed[k])
      if (next && inBox(x, y, MAG_GHOSTS[next])) { mPart(next); return }
      for (const k of ORDER_M) if (!s.mag.installed[k] && inBox(x, y, MAG_GHOSTS[k])) { mPart(k); break }
    }
  }
  function onMove(e) {
    const s = S_.current
    const c = canvasRef.current
    if (!c) return
    const { x, y } = toLogical(e)
    let ptr = false
    if (s.sub === 'torricelli' && s.torr.phase === 'build') {
      for (const k of ORDER_T) if (!s.torr.installed[k] && inBox(x, y, T_GHOSTS[k])) ptr = true
    } else if (s.sub === 'magdeburg' && s.mag.phase === 'build') {
      for (const k of ORDER_M) if (!s.mag.installed[k] && inBox(x, y, MAG_GHOSTS[k])) ptr = true
    }
    c.style.cursor = ptr ? 'pointer' : 'default'
  }

  /* ==================== 渲染派生值 ==================== */
  const s = S_.current
  const sub = s.sub
  const t = s.torr
  const a = s.alt
  const g = s.mag

  /* ---- A 派生 ---- */
  const tm = torricelli(t)
  const tShown = t.phase === 'run' && t.measured && !t.readAnim
  const tReading = !!t.readAnim
  const tNextPart = ORDER_T.find((k) => !t.installed[k]) || null
  const tCount = ORDER_T.filter((k) => t.installed[k]).length
  const tAlready = !!findTorrRecord(t.records, t)
  const tCanRecord = tShown && !tAlready
  const tConcl = concludeTorr(t.records)
  let tHead = `装配器材 ${tCount}/4`
  let tTone = C_ORANGE
  if (t.phase === 'run') {
    if (tReading) { tHead = '读数中…'; tTone = C_BLUE }
    else if (!t.measured) { tHead = '第 1 步 · 调条件 → 📏 读数'; tTone = C_BLUE }
    else if (tAlready) { tHead = '这组已记录 · 换条件再读'; tTone = C_GREEN }
    else { tHead = '已读数 · 待记录'; tTone = C_GREEN }
  }
  let tConclusionView
  if (!t.concluded) {
    tConclusionView = {
      tone: 'hint', head: '结论区：',
      text: t.records.length === 0
        ? '先读数记录。要下三类结论：① 换 2 种以上管径（Ø8 / Ø16 / Ø24 mm）看 h；② 换 2 个以上倾角（0° 与 30°）看 h 与 L；③ 开/关「混入空气」对比 h。'
        : `已记录 ${t.records.length} 组。${tConcl.hint || '三类对比都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (tConcl.done) {
    tConclusionView = { tone: 'ok', head: '结论：', text: `① ${tConcl.thickText}\n② ${tConcl.tiltText}\n③ ${tConcl.leakText}\n${tConcl.summary}` }
  } else if (tConcl.thickOk || tConcl.tiltOk || tConcl.leakOk) {
    const lines = []
    if (tConcl.thickOk) lines.push(`✓ ${tConcl.thickText}`)
    if (tConcl.tiltOk) lines.push(`✓ ${tConcl.tiltText}`)
    if (tConcl.leakOk) lines.push(`✓ ${tConcl.leakText}`)
    tConclusionView = { tone: 'part', head: '已得出部分结论：', text: `${lines.join('\n')}\n${tConcl.hint}` }
  } else {
    tConclusionView = { tone: 'hint', head: '还不能下结论：', text: tConcl.hint }
  }
  const tReadCards = [
    { label: '竖直高度 h', value: tShown ? formatMmH(tm.hMm) : '—', color: C_BLUE, sub: t.leak ? 'p外 = p气 + ρgh' : 'p外 = ρgh（管内真空）' },
    { label: '斜长 L = h/cosθ', value: tShown ? formatMmH(tm.slantMm) : '—', color: C_ORANGE, sub: `倾角 θ = ${t.tiltDeg}°` },
    { label: '管内气压 p气', value: tShown ? (t.leak ? `${(tm.gasPa / 1000).toFixed(0)} kPa` : '0 kPa') : '—', color: C_PURPLE, sub: t.leak ? '混入空气（示意）' : '真空 ≈ 0' },
    { label: '外界气压 p外', value: formatKpaVal(t.extKpa), color: C_RED, sub: `${(t.extKpa * 1000 / HG_PA_PER_MM).toFixed(0)} mmHg` },
  ]

  /* ---- B 派生 ---- */
  const ai = altitudeInfo(a.altM)
  const aAlready = !!findAltRecord(a.records, a.altM)
  const aConcl = concludeAlt(a.records)
  let aConclusionView
  if (!a.concluded) {
    aConclusionView = {
      tone: 'hint', head: '结论区：',
      text: a.records.length === 0
        ? '先记录数据：至少 3 个不同海拔（如 0 m、3000 m、8848 m），再看气压随海拔怎样变化。'
        : `已记录 ${a.records.length} 组。${aConcl.hint || '数据够了，点「✓ 得出结论」。'}`,
    }
  } else if (aConcl.done) {
    aConclusionView = { tone: 'ok', head: '结论：', text: `${aConcl.altText}\n${aConcl.summary}` }
  } else {
    aConclusionView = { tone: 'hint', head: '还不能下结论：', text: aConcl.hint }
  }
  const aReadCards = [
    { label: '海拔 h', value: formatAlt(ai.altM), color: C_TEAL, sub: '只改海拔（同一只气压计）' },
    { label: '大气压 p', value: formatKpa(ai.pressurePa), color: C_BLUE, sub: 'ISA 标准大气模型' },
    { label: '水银柱等效', value: formatHgMm(ai.hgMm), color: C_ORANGE, sub: '海平面 760 mmHg ≈ 101.3 kPa' },
  ]

  /* ---- C 派生 ---- */
  const gCount = ORDER_M.filter((k) => g.installed[k]).length
  const gNextPart = ORDER_M.find((k) => !g.installed[k]) || null
  const gm = magdeburg({ rCm: g.rCm, pInKpa: g.pInSetKpa })
  const gPumping = !!g.pumpAnim
  const gPumpDone = mPumpDone()
  const gPulling = !!g.pullAnim
  const gShown = gPumpDone && !gPulling
  const gAlready = !!findMagRecord(g.records, g.rCm, g.pInSetKpa)
  const gCanRecord = gShown && !gAlready
  const gConcl = concludeMag(g.records)
  let gHead = `装配器材 ${gCount}/4`
  let gTone = C_ORANGE
  if (g.phase === 'check') {
    gHead = g.checkAnim ? '空球轻拉 · 未抽气…' : '检查装配：空球轻拉'
    gTone = C_BLUE
  } else if (g.phase === 'run') {
    if (gPumping) { gHead = '抽气中…'; gTone = C_BLUE }
    else if (gPulling) { gHead = '用力拉中…'; gTone = C_BLUE }
    else if (!gPumpDone) { gHead = '第 1 步 · 设半径/气压 → 🕳 抽气'; gTone = C_BLUE }
    else if (g.separated) { gHead = '两半球已分开 · 可重新合上'; gTone = C_GREEN }
    else if (gAlready) { gHead = '这组已记录 · 换半径 / 气压再抽气'; gTone = C_GREEN }
    else if (g.resultMsg) { gHead = '已试拉 · 看读数并可记录'; gTone = g.resultMsg.startsWith('💨') ? C_GREEN : C_RED }
    else { gHead = '已抽气 · 看读数 → 记录 / 试拉'; gTone = C_GREEN }
  }
  let gConclusionView
  if (!g.concluded) {
    gConclusionView = {
      tone: 'hint', head: '结论区：',
      text: g.records.length === 0
        ? '先抽气读数记录。要下两类结论：① 半径 R 不变，换 2 个以上球内气压（如 0 与 50 kPa）看 F；② 球内气压不变（如都 0 kPa），换 2 种以上半径（10 / 20 / 30 cm）看 F。'
        : `已记录 ${g.records.length} 组。${gConcl.hint || '两类对比都齐了，点「✓ 得出结论」。'}`,
    }
  } else if (gConcl.done) {
    gConclusionView = { tone: 'ok', head: '结论：', text: `① ${gConcl.vacText}\n② ${gConcl.sizeText}\n${gConcl.summary}` }
  } else if (gConcl.vacOk || gConcl.sizeOk) {
    const lines = []
    if (gConcl.vacOk) lines.push(`✓ ${gConcl.vacText}`)
    if (gConcl.sizeOk) lines.push(`✓ ${gConcl.sizeText}`)
    gConclusionView = { tone: 'part', head: '已得出部分结论：', text: `${lines.join('\n')}\n${gConcl.hint}` }
  } else {
    gConclusionView = { tone: 'hint', head: '还不能下结论：', text: gConcl.hint }
  }
  const gReadCards = [
    { label: '半球半径 R', value: `${g.rCm} cm`, color: C_TEAL, sub: '可换 10 / 20 / 30 cm' },
    { label: '受力面积 S = πR²', value: gShown ? formatAreaCm2(gm.areaCm2) : '—', color: C_PURPLE, sub: `S = ${formatM2(gm.areaM2)}` },
    { label: '压强差 Δp = p外 − p内', value: gShown ? `${(gm.deltaPa / 1000).toFixed(1)} kPa` : '—', color: C_BLUE, sub: `球内 ${g.curInKpa.toFixed(1)} kPa（目标 ${g.pInSetKpa}）` },
    { label: '所需拉力 F = Δp·S', value: gShown ? formatForce(gm.forceN) : '—', color: C_ORANGE, sub: gShown ? `≈ ${formatTon(gm.forceN)} 物体的重力` : '先抽气再读数' },
  ]

  const subTitle = sub === 'torricelli' ? '🔬 托里拆利' : sub === 'altitude' ? '⛰ 海拔气压' : '🐴 半球'
  const benchTitle = sub === 'torricelli' ? '🧰 器材台 · 托里拆利' : sub === 'altitude' ? '⛰ 海拔调节台' : '🧰 器材台 · 马德堡'
  const benchSub = sub === 'torricelli'
    ? (t.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : (compact ? '调条件 · 读数 · 记录' : '调条件 · 读数 · 记录 · 结论'))
    : sub === 'altitude'
      ? (compact ? '拖滑块 · 记录 · 结论' : '拖动海拔 · 记录 · 得出结论')
      : (g.phase === 'build' ? (compact ? '' : '点橙色「▶」按钮逐件装配') : g.phase === 'check' ? '先空球轻拉 → 抽气 → 读数' : (compact ? '抽气 · 试拉 · 记录' : '设半径/气压 · 抽气 · 试拉 · 记录'))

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
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{benchTitle}</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>{benchSub}</span>
        </div>

        {/* 三个子实验台 */}
        <div style={styles.subRow} data-role="sub">
          {[
            { k: 'torricelli', l: '🔬 托里拆利' },
            { k: 'altitude', l: '⛰ 海拔气压' },
            { k: 'magdeburg', l: '🐴 半球' },
          ].map((x) => (
            <button
              key={x.k}
              type="button"
              data-sub={x.k}
              className={`res-sub${sub === x.k ? ' is-on' : ''}`}
              style={{ ...styles.subBtn, ...(sub === x.k ? styles.subOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
              onClick={() => switchSub(x.k)}
              title={`${subTitle}：切换到「${x.l}」子实验台`}
            >
              {x.l}
            </button>
          ))}
        </div>

        {/* ================= 子台 A：托里拆利 ================= */}
        {sub === 'torricelli' && (
          <>
            {t.phase === 'build' && (
              <>
                <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
                  {ORDER_T.map((k) => {
                    const pi = T_INFO[k]
                    const on = !!t.installed[k]
                    const isNext = !on && k === tNextPart
                    const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                    return (
                      <button
                        key={k}
                        type="button"
                        data-part={k}
                        className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                        style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                        onClick={() => tPart(k)}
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
                  type="button"
                  className="res-primary res-start"
                  data-act="build"
                  style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
                  onClick={tNext}
                >
                  ▶ {NEXT_T[tNextPart || 'trough']}
                </button>
              </>
            )}

            <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
              <b style={{ color: tTone, fontSize: compact ? 10.5 : 11 }}>{tHead}</b>
              <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{t.msg}</span>
            </div>

            {t.phase === 'run' && (
              <>
                <div style={styles.ctlBox}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🌡 外界大气压</span>
                    <b style={{ ...styles.ctlVal, color: C_RED, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{t.extKpa.toFixed(1)} kPa</b>
                  </div>
                  <input
                    type="range" data-act="ext" aria-label="外界大气压（kPa）"
                    min={EXT_MIN_KPA} max={EXT_MAX_KPA} step={EXT_STEP_KPA} value={t.extKpa}
                    onChange={(e) => tExt(Number(e.target.value))} style={styles.slider}
                  />
                  <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                    80–105 kPa（步进 0.5）· 标准 101.325 kPa → h₀ = 760.2 mm（课本记 760 mm）
                  </div>
                </div>

                <div style={styles.ctlBox}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🧪 玻璃管内径</span>
                    <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>Ø{t.tubeMm} mm</b>
                  </div>
                  <div style={styles.btnRow}>
                    {TUBE_MM_OPTIONS.map((mm) => {
                      const on = t.tubeMm === mm
                      return (
                        <button
                          key={mm} type="button" data-tube={mm}
                          className={`res-sample${on ? ' is-on' : ''}`}
                          style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                          onClick={() => tTube(mm)}
                          title={`内径 Ø${mm} mm：验证水银柱竖直高度与管径无关`}
                        >
                          Ø{mm} mm
                        </button>
                      )
                    })}
                  </div>
                  <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                    换管径看竖直高度 h 变不变（管长都是 1000 mm）
                  </div>
                </div>

                <div style={styles.ctlBox}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>📐 玻璃管倾角 θ</span>
                    <b style={{ ...styles.ctlVal, color: C_ORANGE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{t.tiltDeg}°</b>
                  </div>
                  <input
                    type="range" data-act="tilt" aria-label="玻璃管倾角（度）"
                    min={TILT_MIN_DEG} max={TILT_MAX_DEG} step={TILT_STEP_DEG} value={t.tiltDeg}
                    onChange={(e) => tTilt(clampTiltDeg(Number(e.target.value)))} style={{ ...styles.slider, accentColor: '#EF6C00' }}
                  />
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      type="button" data-act="leak" className={`res-sample${t.leak ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(t.leak ? styles.surfLeak : null), ...(compact ? { fontSize: 9.4, padding: '4px 2px' } : null) }}
                      onClick={tLeak}
                      title="开关：管内混入 20 kPa 空气（p外 = p气 + ρgh → h 变小）"
                    >
                      {t.leak ? '💨 已混入空气 20 kPa（点此抽走）' : '💨 混入空气（打开）'}
                    </button>
                  </div>
                  <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                    0°–35°（步进 5°）· 倾斜时竖直高度 h 不变，斜长 L 变长
                  </div>
                </div>

                <button
                  type="button" className="res-primary res-start res-drive" data-act="read"
                  disabled={tReading}
                  style={{ ...styles.actBtn, ...(tReading ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
                  onClick={tRead}
                >
                  {tReading ? '⏳ 读数中…看红色虚线 h' : '📏 读数（量竖直高度 h 与斜长 L）'}
                </button>

                <button
                  type="button" className="res-primary res-start" data-act="record"
                  disabled={!tCanRecord}
                  style={{ ...styles.actBtn, ...(tCanRecord ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={tRecord}
                >
                  {tReading
                    ? '⏳ 等读数完成后再记录'
                    : !t.measured
                      ? '先点「📏 读数」，再记录'
                      : tAlready
                        ? '✓ 这组已记录'
                        : `✓ 记录：Ø${t.tubeMm} · θ${t.tiltDeg}° → h ${formatMmH(tm.hMm)}`}
                </button>

                <div className="res-readrow" style={styles.readRow}>
                  {tReadCards.map((c) => (
                    <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                      <span>{c.label}</span>
                      <b style={{ color: c.value === '—' ? '#B0BEC5' : c.color, fontSize: compact ? 9.4 : (c.value.length > 9 ? 13.5 : 15.5), fontFamily: MONO }}>{c.value}</b>
                    </div>
                  ))}
                </div>

                {t.records.length > 0 && (
                  <div style={styles.records} data-role="records">
                    <div style={styles.recTitle}>📋 记录表（{t.records.length} 组）· 管径 / 倾角 / 空气 / h / L</div>
                    {t.records.map((r) => (
                      <div key={r.key} style={styles.recRow}>
                        <b style={{ color: C_TEAL }}>Ø{r.tubeMm} · θ{r.tiltDeg}°</b>
                        <span> · {r.leak ? '混空气' : '真空'}</span>
                        <span> · <b style={{ color: C_BLUE, fontFamily: MONO }}>h = {formatMmH(r.hMm)}</b></span>
                        <span> · L = {formatMmH(r.slantMm)}</span>
                        <span> · p外 {r.extKpa.toFixed(1)} kPa</span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button" className="res-primary res-start res-drive" data-act="conclude"
                  disabled={tReading}
                  style={{ ...styles.actBtn, ...(tReading ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={tConclude}
                >
                  ✓ 得出结论
                </button>
                <div
                  style={{
                    ...styles.conclusion,
                    ...(tConclusionView.tone === 'ok' ? styles.concOk : tConclusionView.tone === 'part' ? styles.concPart : styles.concHint),
                    ...(compact ? { fontSize: 9.2, padding: '4px 6px' } : null),
                  }}
                  data-role="conclusion" data-done={t.concluded && tConcl.done ? '1' : '0'}
                >
                  <b style={{ color: tConclusionView.tone === 'ok' ? C_GREEN : tConclusionView.tone === 'part' ? C_ORANGE : '#546E7A' }}>{tConclusionView.head}</b>
                  {tConclusionView.text}
                </div>

                {!compact && (
                  <div style={styles.tipBox}>
                    💡 <b>口径</b>：ρ汞 = 13.6×10³ kg/m³，g = 9.8 N/kg → 1 mmHg = 133.28 Pa；p外 = 101.325 kPa → h₀ = 760.2 mm（课本记 760 mm）。水银柱高度是<b>竖直高度差</b>：与管径（Ø8/16/24 mm）、倾斜（θ ≤ 35°）、上下移动无关，前提是<b>管口不离开液面</b>、<b>管内为真空</b>。混入空气（示意 20 kPa）时 p外 = p气 + ρgh，h 变小 → 测得大气压偏小。
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ================= 子台 B：海拔与气压 ================= */}
        {sub === 'altitude' && (
          <>
            <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
              <b style={{ color: C_TEAL, fontSize: compact ? 10.5 : 11 }}>{`海拔 ${formatAlt(ai.altM)} · ${formatKpa(ai.pressurePa)}`}</b>
              <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{a.msg}</span>
            </div>

            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>⛰ 海拔（只改海拔）</span>
                <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{formatAlt(a.altM)}</b>
              </div>
              <input
                type="range" data-act="altitude" aria-label="海拔（米）"
                min={0} max={9000} step={100} value={a.altM}
                onChange={(e) => aSetAlt(Number(e.target.value))} style={{ ...styles.slider, accentColor: '#00796B' }}
              />
              <div style={styles.btnRow}>
                {ALT_PRESETS.map((p) => {
                  const on = Math.abs(a.altM - p.altM) < 1
                  return (
                    <button
                      key={p.id} type="button" data-preset={p.id}
                      className={`res-sample${on ? ' is-on' : ''}`}
                      style={{ ...styles.surfBtn, ...(on ? styles.surfOn : null), ...(compact ? { fontSize: 8.8, padding: '4px 1px' } : null) }}
                      onClick={() => aSetAlt(p.altM, p.name)}
                      title={`${p.name}：海拔 ${p.altM} m`}
                    >
                      {p.name}
                    </button>
                  )
                })}
              </div>
              <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                0–9000 m（滑块步进 100 m）· 快捷点：海平面 / 黄山 1864 / 拉萨 3650 / 珠峰 8848 m
              </div>
            </div>

            <button
              type="button" className="res-primary res-start" data-act="record"
              disabled={aAlready}
              style={{ ...styles.actBtn, ...(aAlready ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
              onClick={aRecord}
            >
              {aAlready ? '✓ 这个海拔已记录' : `✓ 记录：${formatAlt(ai.altM)} → ${formatKpa(ai.pressurePa)}`}
            </button>

            <div className="res-readrow" style={styles.readRow3}>
              {aReadCards.map((c) => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 14.5, fontFamily: MONO }}>{c.value}</b>
                </div>
              ))}
            </div>

            {a.records.length > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{a.records.length} 组）· 海拔 / 气压 / 水银柱</div>
                {a.records.map((r) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: C_TEAL }}>海拔 {formatAlt(r.altM)}</b>
                    <span> · <b style={{ color: C_BLUE, fontFamily: MONO }}>{formatKpa(r.pressurePa)}</b></span>
                    <span> · {formatHgMm(r.hgMm)}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
              onClick={aConclude}
            >
              ✓ 得出结论
            </button>
            <div
              style={{
                ...styles.conclusion,
                ...(aConclusionView.tone === 'ok' ? styles.concOk : styles.concHint),
                ...(compact ? { fontSize: 9.2, padding: '4px 6px' } : null),
              }}
              data-role="conclusion" data-done={a.concluded && aConcl.done ? '1' : '0'}
            >
              <b style={{ color: aConclusionView.tone === 'ok' ? C_GREEN : '#546E7A' }}>{aConclusionView.head}</b>
              {aConclusionView.text}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>口径</b>：国际标准大气 ISA（海平面 15 ℃）：p(h) = 101325·(1 − 2.25577×10⁻⁵·h)^5.25588（0–11 km）。0 m：101.3 kPa / 760 mmHg；3000 m：70.1 kPa / 526 mmHg；6000 m：47.2 kPa / 354 mmHg；8848 m：31.4 kPa / 236 mmHg；9000 m：30.7 kPa / 231 mmHg。「每升高 12 m 约降 1 mmHg」只是近地面近似，越高降得越慢。
              </div>
            )}
          </>
        )}

        {/* ================= 子台 C：马德堡半球 ================= */}
        {sub === 'magdeburg' && (
          <>
            {g.phase === 'build' && (
              <>
                <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
                  {ORDER_M.map((k) => {
                    const pi = M_INFO[k]
                    const on = !!g.installed[k]
                    const isNext = !on && k === gNextPart
                    const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                    return (
                      <button
                        key={k}
                        type="button"
                        data-part={k}
                        className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                        style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                        onClick={() => mPart(k)}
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
                  type="button"
                  className="res-primary res-start"
                  data-act="build"
                  style={{ ...styles.startBtn, ...(compact ? { padding: '6px 4px', fontSize: 11 } : null) }}
                  onClick={mNext}
                >
                  ▶ {NEXT_M[gNextPart || 'left']}
                </button>
              </>
            )}

            <div style={{ ...styles.statusBox, ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null) }} data-role="status">
              <b style={{ color: gTone, fontSize: compact ? 10.5 : 11 }}>{gHead}</b>
              <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{g.msg}</span>
            </div>

            {g.phase === 'check' && (
              <div style={styles.ctlBox}>
                <div style={styles.ctlHead}>
                  <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔎 检查装配（用前必查）</span>
                </div>
                <button
                  type="button" className="res-primary res-start res-drive" data-act="check"
                  disabled={!!g.checkAnim}
                  style={{ ...styles.actBtn, ...(g.checkAnim ? styles.actBtnDim : { borderColor: '#1E88E5', background: '#E3F2FD', color: '#0D47A1' }), ...(compact ? { padding: '6px 4px', fontSize: 10.8 } : null) }}
                  onClick={mCheck}
                >
                  {g.checkAnim ? '⏳ 空球轻拉中…看半球' : '👐 空球轻拉（未抽气）'}
                </button>
                <div style={{ fontSize: compact ? 8.4 : 8.8, color: '#78909C', lineHeight: 1.45 }}>
                  不抽气时球内、球外都是大气压 → <b style={{ color: '#C62828' }}>Δp = 0</b> → 轻轻一拉就开，说明装配到位、气密圈压紧。
                </div>
              </div>
            )}

            {g.phase === 'run' && (
              <>
                <div style={styles.ctlBox}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>⚪ 半球半径 R</span>
                    <b style={{ ...styles.ctlVal, color: C_TEAL, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{g.rCm} cm</b>
                  </div>
                  <input
                    type="range" data-act="radius" aria-label="半球半径（cm）"
                    min={R_MIN_CM} max={R_MAX_CM} step={R_STEP_CM} value={g.rCm}
                    onChange={(e) => mRadius(Number(e.target.value))} style={{ ...styles.slider, accentColor: '#00796B' }}
                  />
                  <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                    10–30 cm（步进 1 cm）· 换球后球内回到大气压，要重新抽气
                  </div>
                </div>

                <div style={styles.ctlBox}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🫧 球内气压（抽到多少）</span>
                    <b style={{ ...styles.ctlVal, color: C_PURPLE, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{g.pInSetKpa} kPa</b>
                  </div>
                  <input
                    type="range" data-act="pin" aria-label="球内气压目标（kPa）"
                    min={PIN_MIN_KPA} max={PIN_MAX_KPA} step={PIN_STEP_KPA} value={g.pInSetKpa}
                    onChange={(e) => mPin(Number(e.target.value))} style={{ ...styles.slider, accentColor: '#6A1B9A' }}
                  />
                  <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                    0–100 kPa（步进 5）· 0 ≈ 真空；不能超过外界大气压 101.3 kPa
                  </div>
                </div>

                <button
                  type="button" className="res-primary res-start res-drive" data-act="pump"
                  disabled={gPumping || gPulling}
                  style={{ ...styles.actBtn, ...(gPumping || gPulling ? styles.actBtnDim : { borderColor: '#6A1B9A', background: '#F3E5F5', color: '#4A148C' }), ...(compact ? { padding: '6px 4px', fontSize: 10.6 } : null) }}
                  onClick={mPump}
                >
                  {gPumping ? '⏳ 抽气中…' : gPumpDone ? `↻ 重新抽气到 ${g.pInSetKpa} kPa` : `🕳 抽气（抽到球内 ${g.pInSetKpa} kPa）`}
                </button>

                <div style={styles.ctlBox}>
                  <div style={styles.ctlHead}>
                    <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>💪 拉力 F拉</span>
                    <b style={{ ...styles.ctlVal, color: C_RED, fontFamily: MONO, ...(compact ? { fontSize: 10 } : null) }}>{g.pullKN.toFixed(1)} kN</b>
                  </div>
                  <input
                    type="range" data-act="pull" aria-label="拉力（kN）"
                    min={PULL_MIN_KN} max={PULL_MAX_KN} step={PULL_STEP_KN} value={g.pullKN}
                    onChange={(e) => mPull(Number(e.target.value))} style={styles.slider}
                  />
                  <div style={styles.btnRow}>
                    <button
                      type="button" className="res-primary res-start res-drive" data-act="pull-go"
                      disabled={gPumping || gPulling || g.separated || !gPumpDone}
                      style={{ ...styles.actBtn, flex: 1, ...(gPumping || gPulling || g.separated || !gPumpDone ? styles.actBtnDim : { borderColor: '#E65100', background: '#FFE0B2', color: '#BF360C' }), ...(compact ? { padding: '6px 4px', fontSize: 10.4 } : null) }}
                      onClick={mPullGo}
                    >
                      {gPulling ? '⏳ 拉…' : g.separated ? '已分开 ✓' : !gPumpDone ? '先抽气再拉' : '💪 用力拉'}
                    </button>
                    {g.separated && (
                      <button
                        type="button" data-act="regroup"
                        style={{ ...styles.surfBtn, flex: '0 0 74px', ...(compact ? { fontSize: 9.2, padding: '5px 2px' } : null) }}
                        onClick={mRegroup}
                      >
                        ↺ 合上
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize: compact ? 8.2 : 8.8, color: '#78909C', lineHeight: 1.4 }}>
                    0–30 kN（步进 0.5 kN）· F拉 ≥ 所需拉力即可拉开
                  </div>
                </div>

                <button
                  type="button" className="res-primary res-start" data-act="record"
                  disabled={!gCanRecord}
                  style={{ ...styles.actBtn, ...(gCanRecord ? null : styles.actBtnDim), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={mRecord}
                >
                  {gPumping
                    ? '⏳ 等抽气完成后再记录'
                    : !gPumpDone
                      ? '先点「🕳 抽气」，再记录'
                      : gAlready
                        ? '✓ 这组已记录'
                        : `✓ 记录：R${g.rCm} · p内${g.pInSetKpa} kPa → F ${formatForce(gm.forceN)}`}
                </button>

                <div className="res-readrow" style={styles.readRow}>
                  {gReadCards.map((c) => (
                    <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.2 } : null) }}>
                      <span>{c.label}</span>
                      <b style={{ color: c.value === '—' ? '#B0BEC5' : c.color, fontSize: compact ? 9.4 : (c.value.length > 9 ? 12.5 : 15.5), fontFamily: MONO }}>{c.value}</b>
                    </div>
                  ))}
                </div>

                {g.records.length > 0 && (
                  <div style={styles.records} data-role="records">
                    <div style={styles.recTitle}>📋 记录表（{g.records.length} 组）· R / 球内气压 / Δp / S / F</div>
                    {g.records.map((r) => (
                      <div key={r.key} style={styles.recRow}>
                        <b style={{ color: C_TEAL }}>R{r.rCm} cm · 内 {r.pInKpa} kPa</b>
                        <span> · Δp {(r.deltaPa / 1000).toFixed(1)} kPa</span>
                        <span> · S {formatAreaCm2(r.areaCm2)}</span>
                        <span> · <b style={{ color: C_ORANGE, fontFamily: MONO }}>F = {formatForce(r.forceN)}</b></span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button" className="res-primary res-start res-drive" data-act="conclude"
                  disabled={gPumping || gPulling}
                  style={{ ...styles.actBtn, ...(gPumping || gPulling ? styles.actBtnDim : null), ...(compact ? { padding: '6px 4px', fontSize: 10.5 } : null) }}
                  onClick={mConclude}
                >
                  ✓ 得出结论
                </button>
                <div
                  style={{
                    ...styles.conclusion,
                    ...(gConclusionView.tone === 'ok' ? styles.concOk : gConclusionView.tone === 'part' ? styles.concPart : styles.concHint),
                    ...(compact ? { fontSize: 9.2, padding: '4px 6px' } : null),
                  }}
                  data-role="conclusion" data-done={g.concluded && gConcl.done ? '1' : '0'}
                >
                  <b style={{ color: gConclusionView.tone === 'ok' ? C_GREEN : gConclusionView.tone === 'part' ? C_ORANGE : '#546E7A' }}>{gConclusionView.head}</b>
                  {gConclusionView.text}
                </div>

                {!compact && (
                  <div style={styles.tipBox}>
                    💡 <b>口径</b>：p外 = 101.325 kPa（标准大气压）；F = Δp·S = (p外 − p内)·πR²，是拉开两半球所需的<b>最小拉力</b>（理想模型，不计密封圈摩擦）。R = 10 / 20 / 30 cm → S = 314.16 / 1256.64 / 2827.43 cm²；真空时 F = 3.18 / 12.73 / 28.65 kN（≈ 0.32 / 1.27 / 2.86 吨物体的重力，按 g = 10 N/kg 折算）。历史：1654 年马德堡，直径 35.5 cm 铜半球，每边 8 匹共 16 匹马。
                  </div>
                )}
              </>
            )}
          </>
        )}

        <button type="button" className="res-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始（当前子实验台）</button>
      </aside>
    </div>
  )
}

/* ================================================================== */
/* 画布绘制（设计坐标 720×480，原点居中）                              */
/* ================================================================== */

function drawReadCards(ctx, cards, compact, { y = -236, h = 68, w = 163, gap = 9 } = {}) {
  const n = cards.length
  const total = n * w + (n - 1) * gap
  const x0 = compact ? -(total / 2) : -(total / 2)
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: c.on ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 13.5, { color: '#78909C', fs: 9.0, weight: 800, align: 'center' })
    const fsV = c.value.length > 9 ? 13.5 : 18
    txt(ctx, c.value, x + w / 2, y + 35, { color: c.on ? c.color : '#B0BEC5', fs: fsV, weight: 900, align: 'center', font: MONO })
    txt(ctx, c.sub, x + w / 2, y + 56, { color: '#90A4AE', fs: 7.0, weight: 700, align: 'center' })
  })
}

function drawCoachCardAt(ctx, coach, x, y, w, h) {
  card(ctx, x, y, w, h, { r: 12, fill: coach.bg, stroke: coach.stroke, lw: 1.3 })
  ctx.save()
  ctx.font = `800 11.2px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
  const titleLines = wrapLines(ctx, coach.title, w - 20).slice(0, 2)
  ctx.font = `700 8.6px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
  const subLines = wrapLines(ctx, coach.sub, w - 20).slice(0, 4)
  ctx.restore()
  let ty = y + 20
  for (const ln of titleLines) {
    txt(ctx, ln, x + w / 2, ty, { color: coach.color, fs: 11.2, weight: 800, align: 'center' })
    ty += 15
  }
  ty += 2
  for (const ln of subLines) {
    txt(ctx, ln, x + w / 2, ty, { color: '#546E7A', fs: 8.6, weight: 700, align: 'center' })
    ty += 12.6
  }
}

function drawBuildBanner(ctx, title, nextTip, compact) {
  const bx0 = compact ? -288 : -344
  const bw = compact ? 632 : 688
  card(ctx, bx0, -230, bw, 58, { r: 12 })
  txt(ctx, title, bx0 + 16, -210, { color: '#263238', fs: 14.6, weight: 800 })
  if (nextTip) txt(ctx, nextTip, bx0 + 16, -189, { color: '#E65100', fs: 10.4, weight: 700 })
}

function drawArrowH(ctx, x1, x2, y, color, lw = 3) {
  const dir = Math.sign(x2 - x1) || 1
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y)
  ctx.lineTo(x2 - dir * 8, y)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y)
  ctx.lineTo(x2 - dir * 11, y - 5)
  ctx.lineTo(x2 - dir * 11, y + 5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/* ---------------- A 托里拆利画布 ---------------- */
function drawTorrScene(ctx, s, clock, compact) {
  drawAtmRoom(ctx, 720, 480, TORR_TABLE)
  const t = s.torr
  const m = torricelli(t)

  if (t.phase === 'build') {
    const inst = t.installed
    if (ORDER_T.some((k) => inst[k])) {
      ctx.save()
      ctx.translate(TX_TORR, TY_TORR)
      drawTorricelli(ctx, {
        hMm: DEFAULT_H_MM, tubeMm: 16, tiltDeg: 0, clock,
        showRuler: true, showArrows: true, showLabels: false,
        parts: { trough: !!inst.trough, tube: !!inst.tube, mercury: !!inst.mercury, ruler: !!inst.ruler },
      })
      ctx.restore()
    }
    const n = ORDER_T.filter((k) => inst[k]).length
    const next = ORDER_T.find((k) => !inst[k])
    drawBuildBanner(ctx, `🧰 按顺序装配器材（${n}/4）· 托里拆利实验`, next ? `下一件：${T_INFO[next].name} — ${T_INFO[next].tip}` : '', compact)
    if (next) {
      const gh = T_GHOSTS[next]
      drawGhost(ctx, gh.x, gh.y, gh.w, gh.h, gh.txt, clock, ORDER_T.indexOf(next))
    }
    return
  }

  // run：完整装置
  ctx.save()
  ctx.translate(TX_TORR, TY_TORR)
  const geo = drawTorricelli(ctx, {
    hMm: m.hMm, tubeMm: t.tubeMm, tiltDeg: t.tiltDeg, leak: t.leak, gasPa: m.gasPa, clock,
    showRuler: true, showArrows: true, showLabels: true,
  })
  ctx.restore()

  // h 数值浮签（竖直虚线括号正下方，木桌前沿上）
  const tagX = TX_TORR + geo.bracketX
  const tagY = TORR_TABLE + 22
  if (t.measured && !t.readAnim) {
    tagC(ctx, tagX, tagY, `h = ${formatMmH(m.hMm)}`, { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#C62828', fs: 9.8, h: 20, padX: 10 })
  } else if (t.readAnim) {
    tagC(ctx, tagX, tagY, '📏 读数中…', { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10 })
  } else {
    tagC(ctx, tagX, tagY, 'h = ?（点「📏 读数」）', { bg: 'rgba(246,248,250,0.97)', stroke: '#CFD8DC', color: '#78909C', fs: 9.0, h: 20, padX: 10 })
  }

  // 读数卡（顶部四格）
  const shown = t.measured && !t.readAnim
  drawReadCards(ctx, [
    { label: '竖直高度 h', value: shown ? formatMmH(m.hMm) : '—', color: C_BLUE, sub: t.leak ? 'p外 = p气 + ρgh' : 'p外 = ρgh（真空）', on: shown },
    { label: '斜长 L = h/cosθ', value: shown ? formatMmH(m.slantMm) : '—', color: C_ORANGE, sub: `倾角 θ = ${t.tiltDeg}°`, on: shown },
    { label: '管内气压 p气', value: shown ? (t.leak ? '20 kPa' : '0 kPa') : '—', color: C_PURPLE, sub: t.leak ? '混入空气（示意）' : '真空 ≈ 0', on: shown },
    { label: '外界气压 p外', value: formatKpaVal(t.extKpa), color: C_RED, sub: `${(t.extKpa * 1000 / HG_PA_PER_MM).toFixed(0)} mmHg`, on: true },
  ], compact)

  // 教练卡（右侧）
  let coach
  if (t.readAnim) {
    coach = { title: '📏 读数中…', sub: '红色虚线 h 是槽内液面到管内水银面的竖直高度差；倾斜时 L = h/cosθ 变长', bg: 'rgba(227,242,253,0.95)', stroke: '#90CAF9', color: '#0D47A1' }
  } else if (!t.measured) {
    coach = { title: '① 调好条件 → 点「📏 读数」', sub: '水银柱竖直高度只由 p外、ρ、g 决定；换管径、换倾角再读一次做对比', bg: 'rgba(255,248,231,0.95)', stroke: '#E6C37A', color: '#8A5A00' }
  } else {
    const already = !!findTorrRecord(t.records, t)
    coach = already
      ? { title: '✓ 这组数据已记录', sub: '只改一个条件：换管径 Ø8/Ø24、换倾角 0°/30°、或开「混入空气」再读', bg: 'rgba(232,245,233,0.95)', stroke: '#81C784', color: '#1B5E20' }
      : { title: `h = ${formatMmH(m.hMm)} · L = ${formatMmH(m.slantMm)}`, sub: `点「✓ 记录」存下；想对比就只改一个条件再读一次（当前 Ø${t.tubeMm} mm · θ${t.tiltDeg}°）`, bg: 'rgba(255,248,231,0.95)', stroke: '#E6C37A', color: '#8A5A00' }
  }
  drawCoachCardAt(ctx, coach, 100, 62, 236, 104)
}

/* ---------------- B 海拔与气压画布 ---------------- */
function drawAltCanvas(ctx, s, clock) {
  drawAltSky(ctx)
  drawAltitudeScene(ctx, { altM: s.alt.altM, clock, showGauge: true, showScale: true })
  const ai = altitudeInfo(s.alt.altM)
  drawReadCards(ctx, [
    { label: '海拔 h', value: formatAlt(ai.altM), color: C_TEAL, sub: '只改海拔（同一只气压计）', on: true },
    { label: '大气压 p', value: formatKpa(ai.pressurePa), color: C_BLUE, sub: 'ISA 标准大气模型', on: true },
    { label: '水银柱等效', value: formatHgMm(ai.hgMm), color: C_ORANGE, sub: '海平面 760 mmHg ≈ 101.3 kPa', on: true },
  ], false, { w: 196, gap: 10, y: -236, h: 64 })
  // 底部教练条
  const a = s.alt
  const already = !!findAltRecord(a.records, a.altM)
  card(ctx, -344, 184, 688, 46, { r: 11, fill: already ? 'rgba(232,245,233,0.95)' : 'rgba(255,255,255,0.95)', stroke: already ? '#81C784' : '#DDE5ED', lw: 1.2 })
  const tip = already
    ? `✓ 这个海拔已记录：${formatAlt(ai.altM)} → ${formatKpa(ai.pressurePa)}（${formatHgMm(ai.hgMm)}）；换个海拔再记录（至少 3 个）。`
    : `当前：海拔 ${formatAlt(ai.altM)} → 大气压 ${formatKpa(ai.pressurePa)}（${formatHgMm(ai.hgMm)}）· 点「✓ 记录」存下这组`
  txt(ctx, tip, 0, 207, { color: already ? '#1B5E20' : '#37474F', fs: 10.6, weight: 800, align: 'center' })
}

/* ---------------- C 马德堡半球画布 ---------------- */
function drawMagCanvas(ctx, s, clock, compact) {
  drawAtmRoom(ctx, 720, 480, MAG_TABLE)
  const g = s.mag
  const R = g.rCm * MAG_PPC
  const hook = { x: MAG_CX + R * 0.64, y: MAG_CY - R * 0.68 }

  if (g.phase === 'build') {
    const inst = g.installed
    ctx.save()
    ctx.translate(MAG_CX, MAG_CY)
    drawMagdeburg(ctx, {
      rCm: g.rCm, clock, pressureArrows: false,
      parts: { left: !!inst.left, right: !!inst.right, seal: !!inst.seal },
    })
    ctx.restore()
    if (inst.pump) drawMagPump(ctx, hook.x, hook.y, { pump: 0, clock })
    const n = ORDER_M.filter((k) => inst[k]).length
    const next = ORDER_M.find((k) => !inst[k])
    drawBuildBanner(ctx, `🧰 按顺序装配器材（${n}/4）· 马德堡半球`, next ? `下一件：${M_INFO[next].name} — ${M_INFO[next].tip}` : '', compact)
    if (next) {
      const gh = MAG_GHOSTS[next]
      drawGhost(ctx, gh.x, gh.y, gh.w, gh.h, gh.txt, clock, ORDER_M.indexOf(next))
    }
    return
  }

  // 检查 / 运行
  let sep = g.sepPx
  if (g.phase === 'check' && g.checkAnim) {
    const p = clamp01((clock - g.checkAnim.t0) / g.checkAnim.dur)
    sep = Math.sin(p * Math.PI) * 12
  }
  const pulling = g.pullAnim && g.phase === 'run'
  const shakeX = pulling ? Math.sin(clock * 46) * 3.2 * (g.shakeK || 0) : 0
  const curShown = g.phase === 'run' ? g.curInKpa : 101.325

  ctx.save()
  ctx.translate(MAG_CX + shakeX, MAG_CY)
  drawMagdeburg(ctx, {
    rCm: g.rCm, sepPx: sep, clock, pressureArrows: true, cutaway: true,
    showAir: curShown > 0.6 && sep < 2,
    airFrac: curShown / 101.325,
    vacuum: curShown <= 0.6 && sep < 2,
  })
  ctx.restore()
  drawMagPump(ctx, hook.x + sep, hook.y, { pump: g.pumpAnim ? 1 : 0, clock })

  if (g.phase === 'check') {
    const bx0 = compact ? -288 : -344
    const bw = compact ? 632 : 688
    card(ctx, bx0, -228, bw, 58, { r: 12, fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', lw: 1.3 })
    txt(ctx, '🔎 检查装配：不抽气，空球轻拉', bx0 + 16, -208, { color: '#0D47A1', fs: 14.2, weight: 800 })
    txt(ctx, g.checkAnim
      ? '球内气压 = 球外气压（101.3 kPa）→ Δp = 0 → F = 0：轻轻一拉就开…'
      : '球内、球外都是大气压 → Δp = 0 → 轻轻一拉就开，说明密封圈/半球装配到位', bx0 + 16, -187, { color: '#1565C0', fs: 10.4, weight: 700 })
    return
  }

  // ---------- run：顶部四读数卡 ----------
  const pumping = !!g.pumpAnim
  const pullingNow = !!g.pullAnim
  const shown = magPumped(g) && !pullingNow
  drawReadCards(ctx, [
    { label: '半球半径 R', value: `${g.rCm} cm`, color: C_TEAL, sub: '可换 10 / 20 / 30 cm', on: true },
    { label: '受力面积 S = πR²', value: shown ? formatAreaCm2(gmOf(g).areaCm2) : '—', color: C_PURPLE, sub: 'S = πR²（圆截面）', on: shown },
    { label: '压强差 Δp', value: shown ? `${(gmOf(g).deltaPa / 1000).toFixed(1)} kPa` : '—', color: C_BLUE, sub: `球内 ${g.curInKpa.toFixed(1)} kPa · 球外 101.3 kPa`, on: shown },
    { label: '拉开所需拉力 F', value: shown ? formatForce(gmOf(g).forceN) : '—', color: C_ORANGE, sub: shown ? `≈ ${formatTon(gmOf(g).forceN)} 物体的重力` : '先抽气，再读数', on: shown },
  ], compact)

  // ---------- 拉力箭头 ----------
  if (!pullingNow && !g.separated && g.pullKN > 0.01 && shown) {
    const needN = gmOf(g).forceN
    const ok = g.pullKN * 1000 >= needN - 1e-6
    const col = ok ? '#2E7D32' : '#C62828'
    const len = 16 + (g.pullKN / 30) * 46
    const y0 = MAG_CY
    drawArrowH(ctx, MAG_CX + R + 24, MAG_CX + R + 24 + len, y0, col, 3)
    drawArrowH(ctx, MAG_CX - R - 24, MAG_CX - R - 24 - len, y0, col, 3)
    tagC(ctx, MAG_CX + R + 24 + len / 2, y0 - 16, `F拉 = ${g.pullKN.toFixed(1)} kN`, { bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 8.8, h: 18, padX: 8 })
  }

  // ---------- 教练卡（右下） ----------
  let coach
  if (pumping) {
    coach = { title: '🕳 抽气中…', sub: `抽气筒把球内空气抽走：球内 ${g.curInKpa.toFixed(1)} → ${g.pInSetKpa} kPa`, bg: 'rgba(243,229,245,0.95)', stroke: '#CE93D8', color: '#4A148C' }
  } else if (pullingNow) {
    coach = { title: '💪 用力拉…', sub: `F拉 = ${g.pullKN.toFixed(1)} kN，所需 F = ${formatForce(gmOf(g).forceN)}`, bg: 'rgba(255,243,224,0.95)', stroke: '#FFB74D', color: '#BF360C' }
  } else if (!shown) {
    coach = { title: '① 设 R 与球内气压 → 🕳 抽气', sub: '抽气前读数卡显示“—”；抽到目标气压后才读数、记录、试拉', bg: 'rgba(255,248,231,0.95)', stroke: '#E6C37A', color: '#8A5A00' }
  } else if (g.separated) {
    coach = { title: '💨 半球分开啦！', sub: `F拉 ≥ F需 = ${formatForce(gmOf(g).forceN)}；点「↺ 合上」或换条件再试`, bg: 'rgba(232,245,233,0.95)', stroke: '#81C784', color: '#1B5E20' }
  } else if (g.resultMsg.startsWith('拉不开')) {
    coach = { title: '🔒 拉不开！', sub: `${g.resultMsg.replace('拉不开！', '')}。把拉力滑杆调大再试` , bg: 'rgba(255,235,238,0.95)', stroke: '#EF9A9A', color: '#C62828' }
  } else {
    const ok = g.pullKN * 1000 >= gmOf(g).forceN - 1e-6
    coach = { title: `F = Δp·S = ${formatForce(gmOf(g).forceN)}`, sub: `Δp = ${(gmOf(g).deltaPa / 1000).toFixed(1)} kPa × S = ${formatAreaCm2(gmOf(g).areaCm2)}；把拉力调到≥F再点「💪 用力拉」，或点「✓ 记录」`, bg: 'rgba(255,248,231,0.95)', stroke: '#E6C37A', color: ok ? '#1B5E20' : '#8A5A00' }
  }
  drawCoachCardAt(ctx, coach, 62, 118, 274, 96)
}

function gmOf(g) {
  return magdeburg({ rCm: g.rCm, pInKpa: g.pInSetKpa })
}

function magPumped(g) {
  return g.phase === 'run' && !g.pumpAnim && Math.abs(g.curInKpa - g.pInSetKpa) < 0.05 && g.curInKpa < 101.0
}

function drawScene(ctx, s, clock, compact) {
  if (s.sub === 'torricelli') drawTorrScene(ctx, s, clock, compact)
  else if (s.sub === 'altitude') drawAltCanvas(ctx, s, clock)
  else drawMagCanvas(ctx, s, clock, compact)
}

/* ================================================================== */
/* 样式（与 NbPascalLab 同一套实验台外观）                              */
/* ================================================================== */
const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, background: '#F4F7FA' },
  wrapStack: { flexDirection: 'column', overflowY: 'auto' },
  pane: { flex: '1 1 auto', minWidth: 0, minHeight: 0, position: 'relative', background: '#F4F7FA', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  paneStack: { flex: '0 0 auto', height: 250 },
  canvasWrap: { position: 'relative', width: '100%', height: '100%' },
  canvas: { display: 'block', width: '100%', height: '100%', cursor: 'default', touchAction: 'manipulation' },
  bench: {
    width: 282, flex: '0 0 282px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
    padding: '8px 10px 8px', boxSizing: 'border-box', gap: 6, overflowY: 'auto',
  },
  benchCompact: { width: 214, flex: '0 0 214px', padding: '5px 6px 30px', gap: 4 },
  benchStack: { width: '100%', flex: '1 1 auto', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.06)' },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 12.8, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 9.4, color: '#90A4AE', whiteSpace: 'nowrap' },
  subRow: { display: 'flex', gap: 4 },
  subBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 2px',
    fontSize: 10.4, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
  subOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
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
    padding: '9px 6px', fontSize: 12.6, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(251,140,0,0.45)', flexShrink: 0, textShadow: '0 1px 2px rgba(120,50,0,0.35)',
  },
  statusBox: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 8px', fontSize: 10,
    lineHeight: 1.52, display: 'flex', flexDirection: 'column', gap: 2,
  },
  ctlBox: { display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px 5px' },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800, whiteSpace: 'nowrap' },
  btnRow: { display: 'flex', gap: 5, alignItems: 'center' },
  slider: { flex: '1 1 auto', minWidth: 0, accentColor: '#C62828', cursor: 'pointer', margin: 0 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.2, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3,
  },
  surfBtn: {
    flex: 1, border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 4px', fontSize: 10.6,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  },
  surfOn: { border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', fontWeight: 800 },
  surfLeak: { border: '1.5px solid #6A1B9A', background: '#F3E5F5', color: '#4A148C', fontWeight: 800 },
  actBtnDim: { opacity: 0.55, cursor: 'default' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 },
  readRow3: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 8.8, color: '#78909C', minWidth: 0 },
  records: { display: 'flex', flexDirection: 'column', gap: 3, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '5px 7px', fontSize: 9.2, color: '#455A64', lineHeight: 1.5, fontFamily: MONO },
  recTitle: { fontWeight: 800, color: '#37474F', fontSize: 9.4, fontFamily: 'inherit' },
  recRow: { borderTop: '1px dashed #E0E7EE', paddingTop: 3 },
  tipBox: { fontSize: 9.4, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8, padding: '5px 8px', lineHeight: 1.55 },
  conclusion: { borderRadius: 8, padding: '6px 8px', fontSize: 10, lineHeight: 1.6, whiteSpace: 'pre-wrap' },
  concOk: { background: '#F1F8E9', border: '1px solid #A5D6A7', color: '#33691E' },
  concPart: { background: '#FFF8E1', border: '1px solid #FFE082', color: '#6A4A12' },
  concHint: { background: '#F8FAFC', border: '1px solid #DDE5ED', color: '#546E7A' },
  resetBtn: { width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8, padding: '5px 6px', fontSize: 10.6, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 },
}