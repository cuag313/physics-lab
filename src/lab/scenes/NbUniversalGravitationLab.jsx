import { useEffect, useRef, useState } from 'react'
import {
  TORSION, TORSION_ANIM, FORCE_M_LEVELS, FORCE_R_LEVELS, FORCE_DEFAULT, FORCE_REF,
  ORBIT_BODIES, G_SURFACE, R_EARTH, M_EARTH_REAL,
  orbitState, gravForce, sphereRadius, torsionState, torsionBigRadius, torsionSep, torsionKappa, torsionI,
  torsionThetaRel, torsionApproachRel, makeForceRecord, makeTorsionRecord, makeOrbitRecord,
  addGravityRecord, gravityStats, concludeGravityLab, recText, earthMass, moonTest, fmtDistance,
} from './gravitationModel'
import {
  GP_PANEL_W, FORCE_PPM, TORSION_PPM, TORSION_MAG,
  gravLayout, gvGeom, drawGvLightSpace, drawLeadSphere, drawGvArrow, drawGvTag, drawGvGhost, drawForceTrack,
  torsionBox, drawTorsionRig, drawEarth, drawMoon, drawSatellite,
  hexA, rr, txt, FONT, MONO,
} from './gravitationRig'
import { drawECards, drawEStatus } from './energyRig'

const C_BLUE = '#2F7FE0'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'
const C_TEAL = '#00897B'
const C_RED = '#C62828'

/* ================================================================== */
/* 三方案定义：① 两球引力（对标 PhET Gravity Force Lab）               */
/*            ② 卡文迪什扭秤（1:1 实物，人教必修二 图 7.2-3）          */
/*            ③ 月–地检验（近地卫星 / 同步卫星 / 月球，示意）          */
/* ================================================================== */
const SCHEMES = [
  {
    id: 'force', btn: '① 两球引力', short: '两球引力', title: '两球引力 · F = Gm₁m₂/r²', formula: 'F = Gm₁m₂/r²',
    col: C_BLUE, bg: '#E3F2FD',
    order: ['track', 'ballA', 'ballB', 'arrows'],
    parts: {
      track: '水平距离标尺轨道（0 在正中）',
      ballA: '蓝球 m₁（100 kg 铅球 Ø25.6 cm）',
      ballB: '红球 m₂（400 kg 铅球 Ø40.7 cm）',
      arrows: '一对引力箭头 F₁₂ = F₂₁',
    },
    shortPart: { track: '距离标尺轨道', ballA: '蓝球 m₁', ballB: '红球 m₂', arrows: '引力箭头' },
    tips: {
      track: '先铺水平距离标尺轨道：0 在正中，每 0.25 m 一小格、每 1 m 一大格 —— 用来读两球球心距 r',
      ballA: '放蓝球 m₁：默认 100 kg 铅球（Ø25.6 cm）—— 半径按 1:1 铅球 r = (3m/4πρ)^(1/3) 画，ρ = 11 340 kg/m³',
      ballB: '再放红球 m₂：默认 400 kg 铅球（Ø40.7 cm）—— 对标 PhET Gravity Force Lab 默认 m₁ = 100 kg、m₂ = 400 kg、r = 4 m',
      arrows: '最后装一对引力箭头：从两球球心出发、指向对方（F₁₂ 与 F₂₁ 等大反向）；箭头长度 ∝ √F（统一标度 Fmax = 10.68 μN，封顶不越过对方球心）',
    },
    drive: () => '标尺扫出球心距 r，一对引力箭头同时从两球球心展开…',
  },
  {
    id: 'torsion', btn: '② 扭秤测 G', short: '扭秤测 G', title: '卡文迪什扭秤 · 测引力常量 G', formula: 'G = κθr²/(L·M·m)',
    col: C_ORANGE, bg: '#FFF3E0',
    order: ['stand', 'frame', 'big', 'optic'],
    parts: {
      stand: '底座 + 支架 + 悬丝 N（T = 600 s）',
      frame: 'T 形架：横杆 L = 200 mm + 两小球 m + 平面镜 M',
      big: '两个大球 M′（3 / 6 / 9 kg 铅球）',
      optic: '光源 + 刻度尺（±45 mm 光杠杆）',
    },
    shortPart: { stand: '支架 + 悬丝 N', frame: 'T 形架 + 小球 + 平面镜', big: '两个大球 M′', optic: '光源 + 刻度尺' },
    tips: {
      stand: '先立支架：木底座 + 两根立柱 + 顶梁，正中倒挂一根石英悬丝 N（长 0.28 m；扭摆周期 T = 600 s → κ = 4π²I/T²）',
      frame: '挂上 T 形架（人教 2019 必修二 图 7.2-3）：横杆 L = 200 mm、两端铅球 m = 20 g（Ø15 mm）、竖直杆顶部装小平面镜 M',
      big: '把两个大球 M′（3 / 6 / 9 kg 铅球，Ø79.6 / 100.4 / 114.8 mm）放到两小球旁：球心距 r = r_M + r_m + 0.5 mm（表面间隙 0.5 mm）',
      optic: '最后装光杠杆：小灯照向平面镜 → 反射光斑落在刻度尺上（±45 mm，0 居中，1 mm = 1 px）；光路横向距离为示意（真实 D = 1.50 m），光点位移 s 按 2D·tanθ 真实计算',
    },
    drive: () => '大球移近小球 → 引力使 T 形架扭转 θ → 平面镜把扭角放大、光点偏到 s…',
  },
  {
    id: 'orbit', btn: '③ 月–地检验', short: '月–地检验', title: '月–地检验 · 平方反比与称量地球', formula: 'a = 4π²r/T² vs g(R/r)²',
    col: C_TEAL, bg: '#E0F2F1',
    order: ['earth', 'orbit', 'body', 'arrow'],
    parts: {
      earth: '地球（R = 6 371 km）',
      orbit: '圆形轨道（近地 / 同步 / 月球 3 档）',
      body: '绕行天体（近地卫星 / 同步卫星 / 月球）',
      arrow: '向心加速度箭头 a（指向地心）',
    },
    shortPart: { earth: '地球', orbit: '圆形轨道', body: '绕行天体', arrow: '向心加速度箭头' },
    tips: {
      earth: '先在中心放地球（模型半径 17 px，示意）',
      orbit: '画出 3 条圆形轨道：近地卫星 r = R、同步卫星 6.62 R、月球 60.34 R —— 示意放大，非真实比例',
      body: '把绕行天体放到轨道上：可选近地卫星（T = 84.4 min）/ 同步卫星（23.93 h）/ 月球（27.32 天）',
      arrow: '最后装向心加速度箭头：始终指向地心 —— 把 a观 = 4π²r/T² 与 a理 = g(R/r)² 比较，看平方反比是否成立',
    },
    drive: (run) => `${orbitState(run.body).name}沿轨道绕 1 圈（示意 ${run.dur.toFixed(1)} s），读出 a观 = 4π²r/T² 与 a理 = g(R/r)² 比一比…`,
  },
]
const SCHEME_MAP = Object.fromEntries(SCHEMES.map((s) => [s.id, s]))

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
function runKey(run) {
  if (run.scheme === 'force') return `force|m1=${run.m1}|m2=${run.m2}|r=${run.r}`
  if (run.scheme === 'torsion') return `torsion|M=${run.M}|side=${run.side}`
  return `orbit|body=${run.body}`
}
function makeRecord(run) {
  if (run.scheme === 'force') return makeForceRecord(run.m1, run.m2, run.r)
  if (run.scheme === 'torsion') return makeTorsionRecord(run.M, run.side)
  return makeOrbitRecord(run.body)
}
function easeOut(u) { return 1 - (1 - Math.min(1, Math.max(0, u))) ** 3 }
function easeIO(u) { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

function initState() {
  return {
    phase: 'build', // build | run
    scheme: 'force',
    installed: {
      force: { track: false, ballA: false, ballB: false, arrows: false },
      torsion: { stand: false, frame: false, big: false, optic: false },
      orbit: { earth: false, orbit: false, body: false, arrow: false },
    },
    m1: FORCE_DEFAULT.m1, m2: FORCE_DEFAULT.m2, r: FORCE_DEFAULT.r,
    bigM: 6, side: 'A', body: 'near',
    sub: 'idle', // idle | moving | paused | stopped
    t0: 0, simT: 0, run: null,
    records: [], concluded: false, tone: 'info',
    msg: '方案 ① 两球引力：按顺序点装 4 件（距离标尺轨道 → 蓝球 m₁ → 红球 m₂ → 引力箭头），也可以点橙色按钮一件一件装。',
    clock: 0, compact: false,
  }
}

function currentParams(s) {
  if (s.scheme === 'force') return { m1: s.m1, m2: s.m2, r: s.r }
  if (s.scheme === 'torsion') return { M: s.bigM, side: s.side }
  return { body: s.body }
}

function describe(s) {
  if (s.scheme === 'force') {
    const f = gravForce(s.m1, s.m2, s.r)
    return { tone: 'info', msg: `当前 m₁ = ${s.m1} kg、m₂ = ${s.m2} kg、r = ${s.r.toFixed(1)} m → F = Gm₁m₂/r² = ${(f * 1e6).toFixed(3)} μN（m₁m₂ = ${s.m1 * s.m2} kg²）。点「▶ 演示」看标尺读数与箭头展开。` }
  }
  if (s.scheme === 'torsion') {
    const st = torsionState(s.bigM, s.side)
    return { tone: 'info', msg: `当前大球 M = ${s.bigM} kg（Ø${(2 * torsionBigRadius(s.bigM) * 1000).toFixed(1)} mm）、方位 ${s.side}（${s.side === 'A' ? '正放' : '半周法'}）：球心距 r = ${(st.r * 1000).toFixed(2)} mm → F = ${st.FnN.toFixed(3)} nN，平衡扭角 θ = ${st.thetaDegMag.toFixed(3)}°、光点 s = ${st.s.toFixed(1)} mm。点「▶ 演示」。` }
  }
  const b = orbitState(s.body)
  return { tone: 'info', msg: `当前${b.name}：r = ${fmtDistance(b.rKm)}（${b.rOverR.toFixed(2)} R）、T = ${b.Ttxt} → a观 = 4π²r/T² = ${b.aObs.toExponential(3)} m/s²，a理 = g(R/r)² = ${b.aTh.toExponential(3)} m/s²（比值 ${b.ratio.toFixed(3)}）。点「▶ 演示」。` }
}

function doneMsg(s) {
  const r = s.run
  if (!r) return ''
  if (r.scheme === 'force') {
    const f = gravForce(r.m1, r.m2, r.r)
    return `演示完成：m₁ = ${r.m1} kg、m₂ = ${r.m2} kg、r = ${r.r.toFixed(1)} m → F₁₂ = F₂₁ = ${(f * 1e6).toFixed(3)} μN。点「📌 记录数据」。`
  }
  if (r.scheme === 'torsion') {
    const st = torsionState(r.M, r.side)
    return `演示完成：大球 ${r.M} kg · ${r.side} → F = ${st.FnN.toFixed(3)} nN、θ = ${st.thetaDeg.toFixed(3)}°、s = ${st.s.toFixed(1)} mm → 测得 G = ${(st.Gmeas * 1e11).toFixed(3)}×10⁻¹¹ N·m²/kg²。点「📌 记录数据」。`
  }
  const b = orbitState(r.body)
  return `演示完成：${b.name} T = ${b.Ttxt} → a观 = ${b.aObs.toExponential(3)} m/s²，a理 = ${b.aTh.toExponential(3)} m/s²（a观/a理 = ${b.ratio.toFixed(3)}）。点「📌 记录数据」。`
}

/** 读数卡（画布与 HTML 同源） */
function readCards(S, t) {
  const run = S.run
  const p = run || currentParams(S)
  if (S.scheme === 'force') {
    const F = gravForce(p.m1, p.m2, p.r)
    return [
      { k: 'F12', label: 'F₁₂（m₁ 受到的引力）', value: (F * 1e6).toFixed(3), color: C_BLUE, sub: 'μN' },
      { k: 'F21', label: 'F₂₁（m₂ 受到的引力）', value: (F * 1e6).toFixed(3), color: C_RED, sub: 'μN（= F₁₂）' },
      { k: 'r', label: '球心距 r', value: p.r.toFixed(1), color: C_ORANGE, sub: 'm' },
      { k: 'mm', label: '质量乘积 m₁·m₂', value: String(p.m1 * p.m2), color: C_PURPLE, sub: 'kg²' },
    ]
  }
  if (S.scheme === 'torsion') {
    const st = torsionState(p.M, p.side)
    const rel = run ? torsionThetaRel(t) : 1
    const th = st.theta * rel
    const sNow = 2 * TORSION.D * Math.tan(th) * 1000
    const gNow = rel >= 1 ? st.Gmeas : st.Gmeas * rel
    return [
      { k: 'F', label: '大球–小球间引力 F', value: st.FnN.toFixed(3), color: C_ORANGE, sub: 'nN' },
      { k: 'theta', label: '扭转角 θ', value: `${(th * 180 / Math.PI).toFixed(3)}`, color: C_BLUE, sub: '°（放大 12× 显示）' },
      { k: 's', label: '光点偏移 s = 2D·tanθ', value: sNow.toFixed(1), color: C_RED, sub: 'mm' },
      { k: 'G', label: '测得 G', value: (gNow * 1e11).toFixed(3), color: C_GREEN, sub: '×10⁻¹¹ N·m²/kg²' },
    ]
  }
  const b = orbitState(p.body)
  return [
    { k: 'r', label: '轨道半径 r', value: fmtDistance(b.rKm), color: C_BLUE, sub: `${b.rOverR.toFixed(2)} R` },
    { k: 'T', label: '周期 T', value: b.Ttxt, color: C_ORANGE, sub: '观测值' },
    { k: 'aObs', label: '观测 a观 = 4π²r/T²', value: b.aObs.toExponential(3), color: C_TEAL, sub: 'm/s²' },
    { k: 'aTh', label: '理论 a理 = g(R/r)²', value: b.aTh.toExponential(3), color: C_PURPLE, sub: 'm/s²' },
  ]
}
function recColor(scheme) {
  if (scheme === 'force') return C_BLUE
  if (scheme === 'torsion') return C_ORANGE
  return C_TEAL
}

/* ---------------- 器材小图标 ---------------- */
function PartThumb({ kind, small }) {
  const common = { width: '100%', height: small ? 24 : 30, viewBox: '0 0 64 44', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': true }
  if (kind === 'track') {
    return (
      <svg {...common}>
        <rect x="4" y="24" width="56" height="8" rx="2" fill="#90A4AE" stroke="#455A64" strokeWidth="0.8" />
        {[10, 18, 26, 32, 38, 46, 54].map((x) => <path key={x} d={`M${x} 24 v6`} stroke="#263238" strokeWidth="1" />)}
        <text x="32" y="40" textAnchor="middle" fontSize="8" fontWeight="800" fill="#546E7A" fontFamily="monospace">r / m</text>
      </svg>
    )
  }
  if (kind === 'ballA' || kind === 'ballB') {
    const col = kind === 'ballA' ? ['#8CC0EE', '#1565C0', '#0A2E5C'] : ['#FF8A65', '#D84315', '#6E1B06']
    const r = kind === 'ballA' ? 10 : 13
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`gt_${kind}`} cx="35%" cy="32%" r="72%">
            <stop offset="0" stopColor={col[0]} /><stop offset="0.5" stopColor={col[1]} /><stop offset="1" stopColor={col[2]} />
          </radialGradient>
        </defs>
        <circle cx="32" cy="22" r={r} fill={`url(#gt_${kind})`} stroke="#37474F" strokeWidth="0.6" />
        <ellipse cx={32 - r * 0.35} cy={22 - r * 0.38} rx={r * 0.22} ry={r * 0.12} fill="#fff" opacity="0.55" />
      </svg>
    )
  }
  if (kind === 'arrows') {
    return (
      <svg {...common}>
        <path d="M8 22 H27" stroke="#E65100" strokeWidth="2.6" /><path d="M28 22 l-7 -4.5 v9 z" fill="#E65100" />
        <path d="M56 22 H37" stroke="#E65100" strokeWidth="2.6" /><path d="M36 22 l7 -4.5 v9 z" fill="#E65100" />
        <text x="17" y="14" textAnchor="middle" fontSize="8" fontWeight="800" fill="#E65100" fontFamily="monospace">F₁₂</text>
        <text x="47" y="14" textAnchor="middle" fontSize="8" fontWeight="800" fill="#E65100" fontFamily="monospace">F₂₁</text>
      </svg>
    )
  }
  if (kind === 'stand') {
    return (
      <svg {...common}>
        <rect x="12" y="8" width="40" height="5" rx="1.5" fill="#8D6E63" />
        <rect x="15" y="12" width="4.5" height="26" fill="#795548" /><rect x="44.5" y="12" width="4.5" height="26" fill="#795548" />
        <rect x="8" y="37" width="48" height="4.5" rx="1.5" fill="#6D4C41" />
        <path d="M32 13 V36" stroke="#78909C" strokeWidth="1.2" />
      </svg>
    )
  }
  if (kind === 'frame') {
    return (
      <svg {...common}>
        <path d="M10 26 H54" stroke="#90A4AE" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="10" cy="26" r="4" fill="#CFD8DC" stroke="#546E7A" strokeWidth="0.8" /><circle cx="54" cy="26" r="4" fill="#CFD8DC" stroke="#546E7A" strokeWidth="0.8" />
        <path d="M32 26 V12" stroke="#78909C" strokeWidth="3" strokeLinecap="round" />
        <rect x="27.5" y="4" width="9" height="13" rx="3.5" fill="#90CAF9" stroke="#1E88E5" strokeWidth="1" />
      </svg>
    )
  }
  if (kind === 'big') {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id="gt_big" cx="35%" cy="32%" r="72%">
            <stop offset="0" stopColor="#FFFDE7" /><stop offset="0.4" stopColor="#FFD54F" /><stop offset="1" stopColor="#B07A00" />
          </radialGradient>
        </defs>
        <circle cx="18" cy="30" r="11" fill="url(#gt_big)" stroke="#7A5200" strokeWidth="0.7" />
        <circle cx="46" cy="14" r="11" fill="url(#gt_big)" stroke="#7A5200" strokeWidth="0.7" />
      </svg>
    )
  }
  if (kind === 'optic') {
    return (
      <svg {...common}>
        <rect x="48" y="5" width="11" height="34" rx="2.5" fill="#fff" stroke="#546E7A" strokeWidth="1.1" />
        {[9, 15, 21, 27, 33].map((y) => <path key={y} d={`M48 ${y} h4`} stroke="#37474F" strokeWidth="0.9" />)}
        <rect x="6" y="15" width="13" height="12" rx="3" fill="#546E7A" /><circle cx="12.5" cy="21" r="3.2" fill="#FFF59D" />
        <path d="M19 21 L43 10" stroke="#FFB300" strokeWidth="1.5" />
        <path d="M43 10 L48 22" stroke="#FF5722" strokeWidth="1.5" />
        <circle cx="48" cy="22" r="2.4" fill="#FF3D00" />
      </svg>
    )
  }
  if (kind === 'earth') {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id="gt_earth" cx="34%" cy="30%" r="72%">
            <stop offset="0" stopColor="#E3F2FD" /><stop offset="0.35" stopColor="#64B5F6" /><stop offset="1" stopColor="#0D47A1" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="22" r="15" fill="url(#gt_earth)" />
        <ellipse cx="26" cy="19" rx="5" ry="3.4" fill="#81C784" opacity="0.8" transform="rotate(25 26 19)" />
        <ellipse cx="38" cy="27" rx="4" ry="2.8" fill="#81C784" opacity="0.8" transform="rotate(-20 38 27)" />
      </svg>
    )
  }
  if (kind === 'orbit') {
    return (
      <svg {...common}>
        <circle cx="32" cy="22" r="4" fill="#1E88E5" />
        <circle cx="32" cy="22" r="9" fill="none" stroke="#90A4AE" strokeWidth="1" strokeDasharray="3 2" />
        <circle cx="32" cy="22" r="14" fill="none" stroke="#00897B" strokeWidth="1.3" strokeDasharray="4 2.4" />
        <circle cx="32" cy="22" r="19" fill="none" stroke="#78909C" strokeWidth="1" strokeDasharray="3 2.4" />
      </svg>
    )
  }
  if (kind === 'body') {
    return (
      <svg {...common}>
        <rect x="8" y="18" width="16" height="8" rx="1.5" fill="#1565C0" /><rect x="40" y="18" width="16" height="8" rx="1.5" fill="#1565C0" />
        <rect x="26" y="15" width="12" height="14" rx="3" fill="#00897B" /><circle cx="32" cy="22" r="2.6" fill="#FFF59D" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M32 34 L32 12" stroke="#E65100" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 36 l-5.5 -8 h11 z" fill="#E65100" />
      <text x="42" y="20" fontSize="9" fontWeight="800" fill="#E65100" fontFamily="monospace">a</text>
    </svg>
  )
}

/* ================================================================== */
/* 画布小工具                                                          */
/* ================================================================== */
function drawPills(ctx, L, G, compact, y, tStr, pStr) {
  ctx.save(); ctx.font = `800 9.2px ${MONO}`
  const wT = ctx.measureText(tStr).width + 22
  ctx.font = `800 9.2px ${FONT}`
  const wP = ctx.measureText(pStr).width + 22
  ctx.restore()
  let xT; let xP
  if (compact) { xP = G.stageRight - wP; xT = xP - 6 - wT } else { xT = L.left + 16; xP = xT + wT + 8 }
  rr(ctx, xT, y, wT, 24, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
  ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, tStr, xT + wT / 2, y + 12.5, { color: '#37474F', fs: 9.2, weight: 800, align: 'center', font: MONO })
  rr(ctx, xP, y, wP, 24, 12)
  ctx.fillStyle = 'rgba(106,27,154,0.08)'; ctx.fill()
  ctx.strokeStyle = 'rgba(106,27,154,0.45)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, pStr, xP + 11, y + 12.5, { color: C_PURPLE, fs: 9.2, weight: 900 })
}

/* ================================================================== */
/* 方案 ①：两球引力场景（亮色）                                        */
/* ================================================================== */
function drawForceScene(ctx, G, p, { parts, t = 0, live = false }) {
  const ppm = FORCE_PPM
  const trackY = G.cy + 84
  if (parts.track) drawForceTrack(ctx, G.cx, trackY, ppm, { dark: false })
  const xL = G.cx - (p.r / 2) * ppm
  const xR = G.cx + (p.r / 2) * ppm
  const rL = Math.max(4.5, sphereRadius(p.m1) * ppm)
  const rR = Math.max(4.5, sphereRadius(p.m2) * ppm)
  const yL = trackY - rL - 1
  const yR = trackY - rR - 1
  const F = gravForce(p.m1, p.m2, p.r)
  const dist = Math.hypot(xR - xL, yR - yL)
  const ux = (xR - xL) / dist
  const uy = (yR - yL) / dist
  const full = 14 + 90 * Math.sqrt(F / FORCE_REF)
  const Lmax = Math.max(16, dist - 12)

  // 驱动动画：0.15~0.85 s 标尺扫过，0.5~1.35 s 箭头展开
  const sweep = live ? easeIO((t - 0.15) / 0.7) : 1
  const grow = live ? easeOut((t - 0.5) / 0.85) : 1

  // 轨道上的球心投影点（虚线到球心）
  if (parts.track) {
    ;[[xL, yL], [xR, yR]].forEach(([px, py]) => {
      ctx.save(); ctx.strokeStyle = 'rgba(70,110,150,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, trackY); ctx.stroke(); ctx.restore()
    })
    // 标尺扫过的高亮条
    if (live && t < 1.1) {
      const sx = xL + (xR - xL) * Math.min(1, sweep)
      ctx.save()
      ctx.strokeStyle = '#FFB300'; ctx.lineWidth = 3; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(xL, trackY + 19); ctx.lineTo(sx, trackY + 19); ctx.stroke()
      ctx.restore()
    }
  }

  if (parts.ballA) {
    drawLeadSphere(ctx, xL, yL, rL, { tone: 'blue', dark: false, shadow: false })
    drawGvTag(ctx, `m₁ = ${p.m1} kg`, xL, yL - rL - 14, C_BLUE, { fs: 8.4 })
  }
  if (parts.ballB) {
    drawLeadSphere(ctx, xR, yR, rR, { tone: 'red', dark: false, shadow: false })
    drawGvTag(ctx, `m₂ = ${p.m2} kg`, xR, yR - rR - 14, C_RED, { fs: 8.4 })
  }

  // 球心距 r（尺寸线）
  if (live && t >= 0.8) {
    const dimY = Math.min(yL - rL, yR - rR) - 34
    const a = easeOut((t - 0.8) / 0.4)
    ctx.save(); ctx.globalAlpha = a
    // 球心引出的虚线
    ctx.strokeStyle = 'rgba(230,81,0,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(xL, yL); ctx.lineTo(xL, dimY); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(xR, yR); ctx.lineTo(xR, dimY); ctx.stroke()
    ctx.restore()
    ctx.save(); ctx.globalAlpha = a
    drawGvArrow(ctx, xR - 0.01, dimY, xL, dimY, '#B26500', 1.3, 6)
    drawGvArrow(ctx, xL + 0.01, dimY, xR, dimY, '#B26500', 1.3, 6)
    ctx.restore()
    drawGvTag(ctx, `r = ${p.r.toFixed(2)} m`, (xL + xR) / 2, dimY - 1, '#B26500', { fs: 8.6 })
  }

  // 一对引力箭头
  if (parts.arrows) {
    const L = Math.min(full, Lmax) * grow
    if (L > 3) {
      const lx1 = xL + ux * L
      const ly1 = yL + uy * L
      const rx1 = xR - ux * L
      const ry1 = yR - uy * L
      // 白色描边打底（压住球面，保持可读）
      ctx.save(); ctx.lineCap = 'round'
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5.4
      ctx.beginPath(); ctx.moveTo(xL, yL); ctx.lineTo(lx1, ly1); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xR, yR); ctx.lineTo(rx1, ry1); ctx.stroke()
      ctx.restore()
      drawGvArrow(ctx, xL, yL, lx1, ly1, '#E65100', 2.6, 9)
      drawGvArrow(ctx, xR, yR, rx1, ry1, '#E65100', 2.6, 9)
      ctx.beginPath(); ctx.arc(xL, yL, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#E65100'; ctx.fill()
      ctx.beginPath(); ctx.arc(xR, yR, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#E65100'; ctx.fill()
      if (L > 26) {
        // 标签放在箭头中段、垂直于连线的一侧：左箭头标签放上方，右箭头放下方
        const nx = -uy
        const ny = ux
        const f1x = xL + ux * (L * 0.55) + nx * 12
        const f1y = yL + uy * (L * 0.55) + ny * 12
        const f2x = xR - ux * (L * 0.55) - nx * 12
        const f2y = yR - uy * (L * 0.55) - ny * 12
        drawGvTag(ctx, `F₁₂ = ${(F * 1e6).toFixed(3)} μN`, f1x, f1y, '#E65100', { fs: 8.0 })
        drawGvTag(ctx, `F₂₁ = ${(F * 1e6).toFixed(3)} μN`, f2x, f2y, '#E65100', { fs: 8.0 })
      }
    }
  }

  // 底部口径小字
  txt(ctx, `铅球 1:1：1 m = ${ppm} px（ρ = 11 340 kg/m³）· 箭头统一标度：长度 ∝ √F，Fmax = ${(FORCE_REF * 1e6).toFixed(2)} μN`, G.x0 + 4, G.stageBot + 12, { color: '#78909C', fs: 7.4, weight: 700 })
}

/* ================================================================== */
/* 方案 ②：卡文迪什扭秤场景（亮色）                                    */
/* ================================================================== */
// 扭秤整机含光路宽约 343 单位（左 r 标签 138、右 光源 205），按横向居中摆放：ax = cx - 34（避免左端 r 标签被裁、右端光源顶到面板）
function torsionAxis(G) { return { ax: G.cx - 34, ay: G.cy + 32 } }

function drawTorsionScene(ctx, G, p, { parts, t = 0, live = false }) {
  const { ax, ay } = torsionAxis(G)
  const st = torsionState(p.M, p.side)
  const approach = live ? torsionApproachRel(t) : 1
  const rel = live ? torsionThetaRel(t) : 1
  const phi = st.theta * TORSION_MAG * rel
  const spotMm = st.s * rel
  drawTorsionRig(ctx, {
    ax, ay, ppm: TORSION_PPM, M: p.M, side: p.side, phi, approach, spotMm, parts, dark: false,
    labels: {
      wire: parts.stand && parts.frame,
      mirror: parts.frame,
      small: parts.frame && parts.big,
      big: parts.big && parts.frame,
      r: parts.big && parts.frame && rel > 0.05,
    },
  })
  if (parts.big && parts.optic) {
    // 大球方位提示（正放 / 半周法）
    drawGvTag(ctx, p.side === 'A' ? '大球方位 A（正放）→ 逆时针扭' : '大球方位 B（半周法）→ 顺时针扭', ax, ay - 0.28 * TORSION_PPM + 4, p.side === 'A' ? C_ORANGE : '#6A1B9A', { fs: 7.6 })
  }
  txt(ctx, `1:1 教学型扭秤：1 m = ${TORSION_PPM} px · 横杆 L = 200 mm · 小球 20 g Ø15 mm · 刻度尺 1 mm = 1 px · 光路为示意（真实 D = 1.50 m）· 扭角放大 ${TORSION_MAG}× 显示`, G.x0 + 4, G.stageBot + 12, { color: '#78909C', fs: 7.2, weight: 700 })
}

/* ================================================================== */
/* 方案 ③：月–地检验场景（亮色示意）                                   */
/* ================================================================== */
function orbitGhostBox(G, key, bodyId) {
  const ex = G.cx
  const ey = G.cy + 4
  const b = orbitState(bodyId)
  if (key === 'earth') return { x: ex - 26, y: ey - 26, w: 52, h: 52 }
  if (key === 'orbit') return { x: ex - b.orbitPx - 12, y: ey - b.orbitPx - 12, w: 2 * b.orbitPx + 24, h: 2 * b.orbitPx + 24 }
  if (key === 'body') return { x: ex - 18, y: ey - b.orbitPx - 18, w: 36, h: 36 }
  return { x: ex - 22, y: ey - b.orbitPx, w: 44, h: 40 }
}

function drawOrbitScene(ctx, G, p, { parts, t = 0, live = false }) {
  const ex = G.cx
  const ey = G.cy + 4
  const b = orbitState(p.body)
  const R = b.orbitPx
  const u = live ? Math.min(1, Math.max(0, t / 2.8)) : 0
  const th = -Math.PI / 2 + 2 * Math.PI * u
  const bx = ex + R * Math.cos(th)
  const by = ey + R * Math.sin(th)

  // 三条示意轨道
  if (parts.orbit) {
    ORBIT_BODIES.forEach((o) => {
      const on = o.id === p.body
      ctx.save()
      ctx.strokeStyle = on ? o.color : 'rgba(120,144,156,0.55)'
      ctx.lineWidth = on ? 2.4 : 1.3
      if (!on) ctx.setLineDash([5, 4])
      ctx.beginPath(); ctx.arc(ex, ey, o.orbitPx, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
      txt(ctx, `${o.short} ${o.rOverR.toFixed(o.rOverR < 2 ? 2 : 1)} R`, ex + o.orbitPx + 5, ey - 8, { color: on ? o.color : '#90A4AE', fs: 7.4, weight: on ? 900 : 700 })
    })
  }
  if (parts.earth) {
    drawEarth(ctx, ex, ey, 17)
    txt(ctx, '地球 R = 6 371 km', ex, ey + 30, { color: '#1565C0', fs: 7.8, weight: 800, align: 'center' })
  }
  if (live && parts.orbit && u > 0) {
    // 已走过的弧
    ctx.save()
    ctx.strokeStyle = hexA(b.color, 0.85); ctx.lineWidth = 3.2; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(ex, ey, R, -Math.PI / 2, th); ctx.stroke()
    ctx.restore()
  }
  if (parts.body) {
    if (p.body === 'moon') drawMoon(ctx, bx, by, 8.5)
    else drawSatellite(ctx, bx, by, p.body === 'near' ? 4.6 : 5.4, p.body === 'near' ? '#1E88E5' : '#00897B', { dark: false })
    if (live) drawGvTag(ctx, `${b.name} · T = ${b.Ttxt}`, bx, by - 20, b.color, { fs: 8.0 })
  }
  if (parts.arrow) {
    const dx = ex - bx
    const dy = ey - by
    const dl = Math.hypot(dx, dy) || 1
    const aL = 26
    drawGvArrow(ctx, bx, by, bx + (dx / dl) * aL, by + (dy / dl) * aL, '#E65100', 2.4, 8)
    drawGvTag(ctx, `a = ${b.aObs.toExponential(2)} m/s²`, bx + (dx / dl) * (aL + 14), by + (dy / dl) * (aL + 14) + (p.body === 'near' ? 14 : 0), '#E65100', { fs: 7.8 })
  }
  txt(ctx, '示意：轨道半径经放大，非真实比例；读数按真实 r、T 计算（g = 9.80 m/s²）', G.x0 + 4, G.stageTop + 2, { color: '#78909C', fs: 7.6, weight: 700 })
  txt(ctx, `a观 = 4π²r/T² · a理 = g(R/r)² · a观/a理 = ${b.ratio.toFixed(3)}（${((b.ratio - 1) * 100 >= 0 ? '+' : '')}${((b.ratio - 1) * 100).toFixed(1)}%）`, G.x0 + 4, G.stageBot + 12, { color: '#546E7A', fs: 7.8, weight: 800 })
}

/* ================================================================== */
/* 场景总调度（build / run）                                           */
/* ================================================================== */
function drawBuildPanel(ctx, L, G, S) {
  const sc = SCHEME_MAP[S.scheme]
  const inst = S.installed[S.scheme]
  const n = sc.order.filter((k) => inst[k]).length
  const next = sc.order.find((k) => !inst[k])
  const px = G.panelX
  const pw = G.panelW
  const y0 = L.top + 16
  rr(ctx, px, y0, pw, 124, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🧰 装配模型（${n}/${sc.order.length}）`, px + 14, y0 + 19, { color: '#263238', fs: 12.4, weight: 900 })
  txt(ctx, sc.btn, px + pw - 12, y0 + 19, { color: sc.col, fs: 8.6, weight: 900, align: 'right' })
  if (next) {
    txt(ctx, `下一件：${sc.parts[next]}`, px + 14, y0 + 42, { color: C_ORANGE, fs: 9.4, weight: 900 })
    const lines = wrapLines(ctx, sc.tips[next], pw - 28, `700 9.2px ${FONT}`, 4)
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 60 + i * 14.5, { color: '#546E7A', fs: 9.2, weight: 700 }))
  } else {
    txt(ctx, '4 件齐了 ✓', px + 14, y0 + 46, { color: C_GREEN, fs: 12, weight: 900 })
    const lines = wrapLines(ctx, `${sc.short}搭好了：点下方「▶ 演示」开始测量。`, pw - 28, `700 9.2px ${FONT}`, 3)
    lines.forEach((ln, i) => txt(ctx, ln, px + 14, y0 + 66 + i * 14.5, { color: '#546E7A', fs: 9.2, weight: 700 }))
  }
}

function drawStepsMini(ctx, px, y, pw, activeIdx) {
  const steps = [
    '① 选方案 → 按顺序装 4 件（或点橙色按钮一件一件装）',
    '② 调参数（m₁ / m₂ / r / 大球 M / 方位 / 天体）→ 点「▶ 演示」',
    '③ 读数完成 → 点「📌 记录数据」（同参数只记 1 次）',
    '④ 三方案都达标 → 点「✓ 得出结论」',
  ]
  const lh = 13.2
  const h = 16 + steps.length * lh + 5
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,248,231,0.96)'; ctx.fill()
  ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '🧭 操作顺序', px + 12, y + 13.5, { color: '#8A5A00', fs: 9.4, weight: 900 })
  ctx.save(); ctx.font = `800 7.8px ${FONT}`
  steps.forEach((ln, i) => {
    const maxW = pw - 22
    let t = ln
    if (ctx.measureText(t).width > maxW) {
      // 逐个缩短到「t…」能放进卡片（先截断再补省略号，避免把省略号再截掉造成死循环）
      let cut = t.length
      while (cut > 1 && ctx.measureText(`${t.slice(0, cut)}…`).width > maxW) cut -= 1
      t = `${t.slice(0, cut)}…`
    }
    const on = i === activeIdx
    txt(ctx, t, px + 12, y + 16 + (i + 1) * lh - 1.5, { color: on ? C_ORANGE : '#A1887F', fs: 8.0, weight: on ? 900 : 700 })
  })
  ctx.restore()
  return h
}

function drawRecordsMini(ctx, px, y, pw, records) {
  const st = gravityStats(records)
  const rowH = 20
  const h = 19 + 3 * rowH + 4
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '📋 记录表（三方案各需达标）', px + 12, y + 12.5, { color: '#263238', fs: 9.6, weight: 900 })
  txt(ctx, `共 ${records.length} 组`, px + pw - 10, y + 12.5, { color: '#78909C', fs: 8.2, weight: 800, align: 'right' })
  const slots = [
    { on: st.forceOk, col: C_BLUE, name: `① 两球引力：质量组 ${Math.min(st.massGroup, 2)}/2 + 距离组 ${Math.min(st.distGroup, 2)}/2`, val: st.forceOk ? '✓ F∝m₁m₂/r²' : '待测' },
    { on: st.torsionOk, col: C_ORANGE, name: `② 扭秤测 G：大球档 ${Math.min(st.torsM.length, 2)}/2 + 半周法 ${Math.min(st.torsSide.length, 2)}/2`, val: st.torsionOk ? '✓ G 一致' : '待测' },
    { on: st.orbitOk, col: C_TEAL, name: `③ 月–地检验：天体 ${Math.min(st.orbitIds.length, 3)}/3`, val: st.orbitOk ? '✓ 平方反比' : '待测' },
  ]
  slots.forEach((sl, i) => {
    const ry = y + 21 + i * rowH
    rr(ctx, px + 7, ry, pw - 14, rowH - 3, 6)
    ctx.fillStyle = sl.on ? 'rgba(232,245,233,0.92)' : '#F4F6F8'; ctx.fill()
    ctx.strokeStyle = sl.on ? '#C8E6C9' : '#E0E7EE'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.beginPath(); ctx.arc(px + 15, ry + (rowH - 3) / 2, 2.6, 0, Math.PI * 2); ctx.fillStyle = sl.col; ctx.fill()
    txt(ctx, sl.name, px + 21, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#546E7A', fs: 7.8, weight: 900 })
    txt(ctx, sl.val, px + pw - 12, ry + (rowH - 3) / 2, { color: sl.on ? '#1B5E20' : '#90A4AE', fs: 7.5, weight: 800, align: 'right', font: MONO })
  })
  return h
}

function wrapLines(ctx, text, maxW, font, maxLines) {
  ctx.save(); ctx.font = font
  const lines = []
  let rest = text
  while (rest.length && lines.length < maxLines) {
    let cut = rest.length
    while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxW) cut -= 1
    if (lines.length === maxLines - 1 && cut < rest.length) {
      let t = rest.slice(0, cut)
      while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
      lines.push(`${t}…`); rest = ''
    } else {
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut)
    }
  }
  ctx.restore()
  return lines
}

/** 读数栏补充卡：① 力标度条；② 扭秤推导；③ 称量地球 */
// 单行自适应：超宽时按比例缩小字号（下限 5.2px），保证 compact（pw=238）下也落在卡内
function fitText(ctx, str, x, y, maxW, o = {}) {
  const base = o.fs || 8
  ctx.save(); ctx.font = `${o.weight || 700} ${base}px ${o.font || FONT}`
  const w = ctx.measureText(str).width
  ctx.restore()
  const fs = w > maxW ? Math.max(5.2, base * maxW / w) : base
  txt(ctx, str, x, y, { ...o, fs })
}
function drawExtraCard(ctx, px, y, pw, S) {
  const h = 76
  const maxW = pw - 24
  rr(ctx, px, y, pw, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1; ctx.stroke()
  if (S.scheme === 'force') {
    const p = S.run || currentParams(S)
    const F = gravForce(p.m1, p.m2, p.r)
    const ratio = F / FORCE_REF
    txt(ctx, '📏 当前 F 在实验台统一标度中的位置', px + 12, y + 14, { color: '#263238', fs: 9.2, weight: 900 })
    const bx = px + 12
    const bw = pw - 24
    rr(ctx, bx, y + 28, bw, 10, 5); ctx.fillStyle = '#ECEFF1'; ctx.fill()
    rr(ctx, bx, y + 28, Math.max(4, bw * ratio), 10, 5); ctx.fillStyle = C_BLUE; ctx.fill()
    txt(ctx, '0', bx, y + 50, { color: '#90A4AE', fs: 7.2, weight: 800, font: MONO })
    txt(ctx, `Fmax = ${(FORCE_REF * 1e6).toFixed(2)} μN`, bx + bw, y + 50, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'right', font: MONO })
    fitText(ctx, `F / Fmax = ${(ratio * 100).toFixed(2)}% · 箭头长 ${(14 + 90 * Math.sqrt(ratio)).toFixed(0)} px（∝ √F）`, bx, y + 66, maxW, { color: '#546E7A', fs: 8.0, weight: 800, font: MONO })
    return h
  }
  if (S.scheme === 'torsion') {
    const p = S.run || currentParams(S)
    const st = torsionState(p.M, p.side)
    txt(ctx, '📐 扭秤测 G 的推导链', px + 12, y + 14, { color: '#263238', fs: 9.6, weight: 900 })
    fitText(ctx, `I = ${torsionI().toExponential(3)} kg·m² → κ = 4π²I/T² = ${torsionKappa().toExponential(3)} N·m/rad`, px + 12, y + 31, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
    fitText(ctx, `κθ = F·L（L = 200 mm）→ F = κθ/L；s = 2D·tanθ（D = 1.50 m）`, px + 12, y + 47, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
    fitText(ctx, `G = κθr²/(L·M·m) = ${(st.Gmeas * 1e11).toFixed(3)}×10⁻¹¹ N·m²/kg²`, px + 12, y + 64, maxW, { color: C_GREEN, fs: 8.4, weight: 900, font: MONO })
    return h
  }
  const mt = moonTest()
  txt(ctx, '🌍 称量地球 + 月–地检验', px + 12, y + 14, { color: '#263238', fs: 9.6, weight: 900 })
  fitText(ctx, `M = gR²/G = ${G_SURFACE.toFixed(2)}×(${(R_EARTH / 1000).toFixed(0)} km)²/G = ${(earthMass() / 1e24).toFixed(2)}×10²⁴ kg`, px + 12, y + 31, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
  fitText(ctx, `真实值 5.97×10²⁴ kg（差 ${(Math.abs(earthMass() - M_EARTH_REAL) / M_EARTH_REAL * 100).toFixed(1)}%）· g/a月 = ${mt.gOverA.toFixed(0)} ≈ ${mt.rOverRSq.toFixed(0)} = (r/R)²`, px + 12, y + 47, maxW, { color: '#37474F', fs: 8.0, weight: 800, font: MONO })
  fitText(ctx, `月球：a观 = 4π²r/T² = ${mt.aObs.toExponential(3)} vs a理 = g(R/r)² = ${mt.aTh.toExponential(3)}（差 ${mt.diffPct.toFixed(1)}%）`, px + 12, y + 64, maxW, { color: C_TEAL, fs: 7.8, weight: 900, font: MONO })
  return h
}

function drawScene(ctx, L, S, clock) {
  const G = gvGeom(L, { panelW: S.compact ? 238 : GP_PANEL_W })
  drawGvLightSpace(ctx, L)
  const sc = SCHEME_MAP[S.scheme]
  const inst = S.installed[S.scheme]
  const p = currentParams(S)

  const drawOne = (params, { parts, t = 0, live = false }) => {
    if (S.scheme === 'force') drawForceScene(ctx, G, params, { parts, t, live })
    else if (S.scheme === 'torsion') drawTorsionScene(ctx, G, params, { parts, t, live })
    else drawOrbitScene(ctx, G, params, { parts, t, live })
  }

  if (S.phase === 'build') {
    drawOne(p, { parts: inst })
    const next = sc.order.find((k) => !inst[k])
    if (next) {
      let box
      if (S.scheme === 'force') {
        const trackY = G.cy + 84
        const xL = G.cx - (p.r / 2) * FORCE_PPM
        const xR = G.cx + (p.r / 2) * FORCE_PPM
        const rL = Math.max(4.5, sphereRadius(p.m1) * FORCE_PPM)
        const rR = Math.max(4.5, sphereRadius(p.m2) * FORCE_PPM)
        if (next === 'track') box = { x: G.cx - 222, y: trackY - 8, w: 444, h: 54 }
        else if (next === 'ballA') box = { x: xL - rL - 12, y: trackY - rL * 2 - 34, w: rL * 2 + 24, h: rL * 2 + 40 }
        else if (next === 'ballB') box = { x: xR - rR - 12, y: trackY - rR * 2 - 34, w: rR * 2 + 24, h: rR * 2 + 40 }
        else box = { x: G.cx - 70, y: trackY - Math.max(rL, rR) * 2 - 70, w: 140, h: 44 }
      } else if (S.scheme === 'torsion') {
        const { ax, ay } = torsionAxis(G)
        box = torsionBox(ax, ay, TORSION_PPM, p.M, next)
      } else {
        box = orbitGhostBox(G, next, p.body)
      }
      drawGvGhost(ctx, box, `点这里安装：${sc.shortPart[next]}`, clock)
    }
    drawBuildPanel(ctx, L, G, S)
    const nInst = sc.order.filter((k) => inst[k]).length
    const ySteps = L.top + 16 + 124 + 8
    const hs = drawStepsMini(ctx, G.panelX, ySteps, G.panelW, nInst >= sc.order.length ? 1 : 0)
    drawRecordsMini(ctx, G.panelX, ySteps + hs + 6, G.panelW, S.records)
    drawEStatus(ctx, L, S.msg, S.tone)
    return
  }

  const run = S.run || { scheme: S.scheme, ...p, dur: 0 }
  const t = S.run ? S.simT : 0
  const all = { track: true, ballA: true, ballB: true, arrows: true, stand: true, frame: true, big: true, optic: true, earth: true, orbit: true, body: true, arrow: true }
  drawOne(p, { parts: all, t, live: !!S.run })

  /* ----- 顶部胶囊：时间 + 参数 ----- */
  const pillY = S.compact ? L.top + 14 : L.top + 48
  let tStr = `t = ${t.toFixed(2)} s`
  let pStr = ''
  if (run.scheme === 'force') pStr = `m₁ = ${p.m1} kg · m₂ = ${p.m2} kg · r = ${p.r.toFixed(1)} m`
  else if (run.scheme === 'torsion') pStr = `M = ${p.M} kg · ${p.side === 'A' ? '正放 A' : '半周 B'} · r = ${(torsionSep(p.M) * 1000).toFixed(2)} mm`
  else {
    const b = orbitState(p.body)
    tStr = `u = ${(Math.min(1, t / 2.8) * 100).toFixed(0)}%（1 圈示意）`
    pStr = `${b.name} · r = ${b.rOverR.toFixed(2)} R · T = ${b.Ttxt}`
  }
  drawPills(ctx, L, G, S.compact, pillY, tStr, pStr)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  const yHead = L.top + 16
  rr(ctx, px, yHead, pw, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, `🔭 ${sc.title}`, px + 12, yHead + 14, { color: '#263238', fs: S.compact ? 9.2 : 10.6, weight: 900 })
  txt(ctx, sc.formula, px + pw - 10, yHead + 14, { color: sc.col, fs: S.compact ? 7.4 : 8.8, weight: 900, align: 'right', font: MONO })
  const headSub = run.scheme === 'force'
    ? `m₁ = ${p.m1} kg · m₂ = ${p.m2} kg · r = ${p.r.toFixed(1)} m（铅球 1:1）`
    : run.scheme === 'torsion'
      ? `M = ${p.M} kg · ${p.side === 'A' ? '正放 A' : '半周 B'} · r = ${(torsionSep(p.M) * 1000).toFixed(2)} mm（1:1 教学型扭秤）`
      : `${orbitState(p.body).name} · r = ${orbitState(p.body).rOverR.toFixed(2)} R · T = ${orbitState(p.body).Ttxt}（示意放大）`
  fitText(ctx, headSub, px + 12, yHead + 30, pw - 24, { color: '#78909C', fs: 7.8, weight: 700, font: MONO })

  let y = yHead + 50
  y = drawECards(ctx, px, y, pw, readCards(S, t)) + 7
  y = drawExtraCard(ctx, px, y, pw, S) + 7

  const activeStep = S.concluded ? 3 : S.sub === 'stopped' ? 2 : 1
  y += drawStepsMini(ctx, px, y, pw, activeStep) + 6
  drawRecordsMini(ctx, px, y, pw, S.records)

  drawEStatus(ctx, L, S.msg, S.tone)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
function SegRow({ act, name, label, disp, options, onPick, disabled, compact, basis }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div style={styles.ctlHead}>
        <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.2 } : null) }}>{label}</span>
        <b style={{ ...styles.ctlVal, color: C_PURPLE, ...(compact ? { fontSize: 8.8 } : null) }}>{disp}</b>
      </div>
      <div style={styles.btnRow}>
        {options.map((o) => {
          return (
            <button
              key={String(o.v)} type="button" data-act={act} data-val={name} data-v={o.v}
              className={`res-sample${o.on ? ' is-on' : ''}`}
              style={{ ...styles.surfBtn, flex: `1 1 ${basis || '30%'}`, ...(o.on ? styles.surfOn : null), ...(compact ? { fontSize: 8.6, padding: '4px 1px' } : { fontSize: 9.8, padding: '5px 2px' }) }}
              disabled={disabled}
              onClick={() => onPick(o.v)}
            >
              {o.on ? '✓ ' : ''}{o.t}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function NbUniversalGravitationLab() {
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
        if (el >= run.dur) {
          S.simT = run.dur
          S.sub = 'stopped'
          S.tone = 'ok'
          S.msg = doneMsg(S)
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
        const layout = gravLayout(w, h)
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
      const instN = SCHEME_MAP[S.scheme].order.filter((k) => S.installed[S.scheme][k]).length
      const bucket = S.sub === 'moving' ? Math.floor(S.simT * 8) : 0
      const key = `${S.phase}|${S.scheme}|${instN}|${S.m1}|${S.m2}|${S.r}|${S.bigM}|${S.side}|${S.body}|${S.sub}|${bucket}|${S.records.length}|${S.concluded ? 1 : 0}|${S.msg}`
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
    if (s.phase === 'run' && s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再换方案。'
      tickSound(); bump(); return
    }
    if (s.scheme === id) return
    s.scheme = id
    resetRun(s)
    const sc = SCHEME_MAP[id]
    const all = sc.order.every((k) => s.installed[id][k])
    s.phase = all ? 'run' : 'build'
    if (all) {
      const d = describe(s)
      s.tone = 'info'; s.msg = `已切到「${sc.btn}」：4 件都已装好。${d.msg}`
    } else {
      s.tone = 'info'
      s.msg = `已切到「${sc.btn}」：按顺序点装 4 件（${sc.order.map((k) => sc.shortPart[k]).join(' → ')}）。`
    }
    tickSound(); bump()
  }

  function installPart(k) {
    const s = S_.current
    if (s.phase !== 'build') return
    const sc = SCHEME_MAP[s.scheme]
    const inst = s.installed[s.scheme]
    const nextPart = sc.order.find((x) => !inst[x])
    if (k !== nextPart) {
      s.tone = 'warn'
      s.msg = `「${sc.shortPart[k]}」先等等：要先装「${sc.shortPart[nextPart]}」（第 ${sc.order.indexOf(nextPart) + 1} 个）。`
      tickSound(); bump(); return
    }
    inst[k] = true
    s.tone = 'info'
    s.msg = `已装好「${sc.shortPart[k]}」。`
    tickSound()
    if (sc.order.every((x) => inst[x])) {
      s.phase = 'run'
      s.sub = 'idle'
      s.run = null
      const d = describe(s)
      s.tone = 'info'
      s.msg = `4 件都装好了！${d.msg}`
    }
    bump()
  }
  function installNext() {
    const s = S_.current
    const sc = SCHEME_MAP[s.scheme]
    const n = sc.order.find((x) => !s.installed[s.scheme][x])
    if (n) installPart(n)
  }

  function setOpt(name, v) {
    const s = S_.current
    if (s.phase === 'run' && s.sub === 'moving') {
      s.tone = 'warn'; s.msg = '正在演示：等这一趟结束（或先「⏸ 暂停」→「↺ 回起点」）再调参数。'
      tickSound(); bump(); return
    }
    if (s[name] === v) {
      if (s.phase === 'run') {
        resetRun(s)
        const d = describe(s)
        s.tone = d.tone; s.msg = d.msg; bump()
      }
      return
    }
    s[name] = v
    const d = describe(s)
    if (s.phase === 'run') {
      resetRun(s)
      s.tone = d.tone
      s.msg = d.msg
    } else {
      s.tone = 'info'
      s.msg = d.msg
    }
    tickSound(); bump()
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
      s.t0 = s.clock - s.simT
      s.sub = 'moving'
      s.tone = 'info'
      s.msg = '继续演示…'
      beep(880, 0.05, 0.05, 'triangle'); bump(); return
    }
    const p = currentParams(s)
    let run
    if (s.scheme === 'force') run = { scheme: 'force', m1: p.m1, m2: p.m2, r: p.r, dur: 1.6 }
    else if (s.scheme === 'torsion') run = { scheme: 'torsion', M: p.M, side: p.side, dur: TORSION_ANIM.dur }
    else run = { scheme: 'orbit', body: p.body, dur: 2.8 }
    s.run = run
    s.simT = 0
    s.t0 = s.clock
    s.sub = 'moving'
    s.concluded = false
    s.tone = 'info'
    s.msg = `演示中：${SCHEME_MAP[s.scheme].drive(run)}`
    beep(880, 0.05, 0.05, 'triangle'); bump()
  }

  function onRewind() {
    const s = S_.current
    if (s.phase !== 'run') return
    resetRun(s)
    const d = describe(s)
    s.tone = 'info'
    s.msg = `已回到起点（t = 0）。${d.msg}`
    tickSound(); bump()
  }

  function onRecord() {
    const s = S_.current
    if (s.phase !== 'run' || s.sub !== 'stopped' || !s.run) return
    const rec = makeRecord(s.run)
    const res = addGravityRecord(s.records, rec)
    if (!res.ok) {
      s.tone = 'warn'; s.msg = res.reason
      tickSound(); bump(); return
    }
    s.records = res.records
    const n = s.records.length
    s.tone = 'ok'
    s.msg = `已记录第 ${n} 组：${recText(rec)} ✓`
    dingSound(); bump()
  }

  function onConclude() {
    const s = S_.current
    if (s.phase !== 'run') return
    unlockAudio()
    const c = concludeGravityLab(s.records)
    if (c.done) {
      s.concluded = true
      s.tone = 'ok'
      s.msg = c.msg.startsWith('✓') ? c.msg : `✓ ${c.msg}`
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
  const sc = SCHEME_MAP[s.scheme]
  const inst = s.installed[s.scheme]
  const nextPart = sc.order.find((k) => !inst[k])
  const moving = s.sub === 'moving'
  const paused = s.sub === 'paused'
  const stopped = s.sub === 'stopped'
  const tShown = s.run ? s.simT : 0
  const cards = readCards(s, tShown)
  const concl = concludeGravityLab(s.records)
  const stat = gravityStats(s.records)
  const already = !!s.run && stopped && s.records.some((r) => r.key === runKey(s.run))
  const recDisabled = !stopped
  const schemeDone = { force: stat.forceOk, torsion: stat.torsionOk, orbit: stat.orbitOk }
  const bOr = orbitState(s.body)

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
        text: `${concl.msg}。三条合起来：两球引力 F = G·m₁m₂/r²（F ∝ m₁m₂、F ∝ 1/r²）→ 扭秤测出 G = 6.674×10⁻¹¹ N·m²/kg²（与 M、方位无关）→ 地面 mg = GMm/R² 给出 g = 9.8 m/s²，月–地检验 a ∝ 1/r² 成立 → 万有引力定律 + 称量地球 M = gR²/G = 5.96×10²⁴ kg。`,
      }
    }
    return {
      tone: 'part',
      head: '还不能下结论：',
      text: `${concl.msg.replace(/^还不能下结论：/, '')}。需：① 两球引力（同 r 换 m₁m₂ 2 档 + 同 m₁m₂ 换 r 2 档）+ ② 扭秤测 G（大球 2 档 × 正放/半周法）+ ③ 月–地检验 3 档天体，各演示结束后点「📌 记录数据」。当前共 ${s.records.length} 组。`,
    }
  })()

  const tipText = '口径：人教版必修二 7.2《万有引力定律》F = G·m₁m₂/r²（r：两球球心距，G = 6.674×10⁻¹¹ N·m²/kg²）。① 两球引力对标 PhET Gravity Force Lab：默认 m₁ = 100 kg、m₂ = 400 kg、r = 4 m → F = 0.167 μN；铅球半径 r = (3m/4πρ)^(1/3)（ρ = 11 340 kg/m³）按 1:1 画，1 m = 80 px；力箭头长度 ∝ √F，统一标度 Fmax = F(400 kg, 400 kg, 1 m) = 10.68 μN。② 卡文迪什扭秤按人教 2019 必修二 图 7.2-3 做 1:1 教学型：横杆 L = 200 mm、两端铅球 m = 20 g（Ø15 mm）、大球 M = 3/6/9 kg 铅球（Ø79.6/100.4/114.8 mm）、球心距 r = r_M + r_m + 0.5 mm、悬丝扭摆周期 T = 600 s → κ = 4π²I/T² = 4.815×10⁻⁸ N·m/rad；κθ = F·L、s = 2D·tanθ（D = 1.50 m，光路横向距离为示意）、G = κθr²/(L·M·m) = 6.674×10⁻¹¹ N·m²/kg²。③ 月–地检验：近地卫星 r = R、T = 84.4 min；同步卫星 6.62 R、23.93 h；月球 60.34 R、27.32 天；a观 = 4π²r/T² 与 a理 = g(R/r)²（g = 9.80 m/s²）比值 1.000 / 1.002 / 1.012；称量地球 M = gR²/G = 5.96×10²⁴ kg（真实 5.97×10²⁴ kg）。演示为示意动画，读数按模型实时计算。'

  return (
    <div className="res" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="res-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas ref={canvasRef} style={styles.canvas} />
        </div>
      </div>

      <aside className="res-bench" style={{ ...styles.bench, ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null) }}>
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 11.4 } : null) }}>{compact ? '🔭 万有引力定律' : '🧰 万有引力 · 实验台'}</span>
          <span style={styles.benchSub}>{s.phase === 'build' ? '自己动手 · 装配 4 件' : '人教必修二 7.2'}</span>
        </div>

        <div style={styles.schemeRow} data-role="schemes">
          {SCHEMES.map((x) => {
            const on = x.id === s.scheme
            return (
              <button
                key={x.id} type="button" data-act="scheme" data-v={x.id}
                className={`res-sample${on ? ' is-on' : ''}`}
                style={{ ...styles.schemeBtn, ...(on ? { ...styles.schemeOn, borderColor: x.col, background: x.bg, color: x.col } : null), ...(compact ? { fontSize: 8.4, padding: '4px 1px' } : null) }}
                disabled={moving}
                onClick={() => switchScheme(x.id)}
              >
                {on ? '✓ ' : ''}{x.btn}{schemeDone[x.id] ? ' ✓' : ''}
              </button>
            )
          })}
        </div>

        {s.phase === 'build' && (
          <>
            <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }} data-role="parts">
              {sc.order.map((k) => {
                const on = !!inst[k]
                const isNext = !on && k === nextPart
                const base = compact ? (on ? styles.palCardOnSmall : styles.palCardSmall) : (on ? styles.palCardOn : styles.palCard)
                return (
                  <button
                    key={k} type="button" data-part={k}
                    className={`res-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                    style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                    onClick={() => installPart(k)}
                    title={`${sc.parts[k]}：${sc.tips[k]}`}
                  >
                    <PartThumb kind={k} small={compact} />
                    <span style={styles.palName}>{sc.shortPart[k]}{on ? ' ✓' : ''}</span>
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
              ▶ 装 下一件：{nextPart ? sc.shortPart[nextPart] : '（已装齐）'}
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
              {s.scheme === 'force' && (
                <>
                  <SegRow act="opt" name="m1" label="🔵 蓝球质量 m₁（铅球 1:1）" disp={`m₁ = ${s.m1} kg`} compact={compact} disabled={moving} basis="30%"
                    options={FORCE_M_LEVELS.map((v) => ({ v, t: `${v} kg`, on: v === s.m1 }))} onPick={(v) => setOpt('m1', v)} />
                  <SegRow act="opt" name="m2" label="🔴 红球质量 m₂" disp={`m₂ = ${s.m2} kg`} compact={compact} disabled={moving} basis="30%"
                    options={FORCE_M_LEVELS.map((v) => ({ v, t: `${v} kg`, on: v === s.m2 }))} onPick={(v) => setOpt('m2', v)} />
                  <SegRow act="opt" name="r" label="📏 球心距 r（固定质量再换它）" disp={`r = ${s.r.toFixed(1)} m`} compact={compact} disabled={moving} basis="22%"
                    options={FORCE_R_LEVELS.map((v) => ({ v, t: `${v} m`, on: v === s.r }))} onPick={(v) => setOpt('r', v)} />
                </>
              )}
              {s.scheme === 'torsion' && (
                <>
                  <SegRow act="opt" name="bigM" label="⚖️ 大球 M′（铅球档位）" disp={`M = ${s.bigM} kg · Ø${(2 * torsionBigRadius(s.bigM) * 1000).toFixed(1)} mm`} compact={compact} disabled={moving} basis="30%"
                    options={TORSION.mBigLevels.map((v) => ({ v, t: `${v} kg`, on: v === s.bigM }))} onPick={(v) => setOpt('bigM', v)} />
                  <SegRow act="opt" name="side" label="🔄 大球方位（半周法）" disp={s.side === 'A' ? '正放 A · 逆时针扭' : '半周 B · 顺时针扭'} compact={compact} disabled={moving} basis="44%"
                    options={[{ v: 'A', t: '正放 A', on: s.side === 'A' }, { v: 'B', t: '半周法 B', on: s.side === 'B' }]} onPick={(v) => setOpt('side', v)} />
                </>
              )}
              {s.scheme === 'orbit' && (
                <SegRow act="opt" name="body" label="🛰️ 绕行天体（真实 r、T）" disp={`${bOr.name} · T = ${bOr.Ttxt}`} compact={compact} disabled={moving} basis="30%"
                  options={ORBIT_BODIES.map((b) => ({ v: b.id, t: b.short, on: b.id === s.body }))} onPick={(v) => setOpt('body', v)} />
              )}
            </div>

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
                style={{ ...styles.actBtn, flex: '1 1 30%', width: 'auto', ...(compact ? { padding: '6px 2px', fontSize: 10 } : { padding: '8px 4px', fontSize: 11 }) }}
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

            {stat.total > 0 && (
              <div style={styles.records} data-role="records">
                <div style={styles.recTitle}>📋 记录表（{stat.total} 组 · ① {stat.slots.force.n}/4 · ② {stat.slots.torsion.n}/2 · ③ {stat.slots.orbit.n}/3）</div>
                {s.records.map((r, i) => (
                  <div key={r.key} style={styles.recRow}>
                    <b style={{ color: recColor(r.scheme) }}>{i + 1}. {recText(r)} ✓</b>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button" className="res-primary res-start res-drive" data-act="conclude"
              style={{ ...styles.actBtn, ...(stat.done ? { borderColor: '#2E7D32', background: '#E8F5E9', color: '#1B5E20' } : null), ...(compact ? { padding: '5px 4px', fontSize: 10.4 } : null) }}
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
/* 样式（与 NbKeplerLab 同一套实验台外观）                              */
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
  schemeRow: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4, minWidth: 0 },
  schemeBtn: { border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '5px 2px', fontSize: 9.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden' },
  schemeOn: { borderWidth: 1.5, fontWeight: 900 },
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
  btnRow: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  actBtn: {
    width: '100%', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '7px 4px', fontSize: 11.4, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1.3, flexShrink: 0,
  },
  surfBtn: {
    flex: '1 1 40%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 8, padding: '6px 4px', fontSize: 10.2,
    fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minWidth: 0,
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