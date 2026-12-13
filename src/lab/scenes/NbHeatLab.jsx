import { useEffect, useMemo, useRef, useState } from 'react'
import NbConfRenderer from './NbConfRenderer'
import { playStopwatchTick, primeStopwatchAudio } from '../audio/stopwatchTick'

import standConf from '../../assets/nb/conf/Brandreth_table_B_conf.json'
import burnerConf from '../../assets/nb/conf/Bunsena6f0c02e1c824dbaf0f2953e82bd02c2_conf.json'
import burnerGapConf from '../../assets/nb/conf/BunsenGap_conf.json'
import gauzeConf from '../../assets/nb/conf/Gauze_with_asbestos_conf.json'
import waterConf from '../../assets/nb/conf/Cold_water_conf.json'
import boardConf from '../../assets/nb/conf/BoardWithHole_conf.json'
import timerConf from '../../assets/nb/conf/ComTimerNew_conf.json'
import matchConf from '../../assets/nb/conf/Match_conf.json'
import sensorConf from '../../assets/nb/conf/SensorTemperature_conf.json'

import iconCold from '../../assets/nb/icon256/4/Cold_water.png'
import iconHot from '../../assets/nb/icon256/4/Hot_water.png'
import iconThermometer from '../../assets/nb/icon256/4/Thermometer.png'
import iconMatch from '../../assets/nb/icon256/4/Match.png'
import sensorIcon from '../../assets/nb/frames/SensorTemperature/SensorTemperature_温度传感器a.png.png'
import boardIcon from '../../assets/nb/frames/BoardWithHole/BoardWithHole_前.png.png'
import burnerIcon from '../../assets/nb/frames/Bunsen/Bunsen_酒精灯.png.png'

/**
 * NbBoilingLab — 「探究水的沸腾」自己动手
 *
 * 器材与画法和「探究固体熔化特点」那台完全一致（NB 原站素材 1:1）：
 * 铁架台 + 石棉网 + 烧杯（冷水/热水）+ 带孔硬纸板 + 玻璃温度计（顶部十字夹夹住、可上下拖）
 * + 酒精灯（取灯帽→点火→盖灭）+ 火柴 + 秒表。
 * 物理：水从 20 ℃ 一路升到 100 ℃，到沸点后温度不再上升（沸腾平台）。
 */

/* 手机上舞台本来就只有两百来像素高，装置按桌面尺寸塞进去会把酒精灯缩没，
   所以手机端用小一号的世界比例，桌面端放大一点填满舞台 */
const PHONE = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(max-height: 560px), (max-width: 700px)').matches
  : false
const SCALE = PHONE ? 0.6 : 0.86
const WORLD_X = x => (x + 1600) * SCALE
const WORLD_Y = y => (y + 600) * SCALE

const HIDDEN_STAND = ['3.0', '1.1', '1.2', 'shang', 'xia']
const HIDDEN_WATER = ['sanMC']
const HIDDEN_BOARD = []
const HIDDEN_TIMER = ['0.0', 'tline', 'miao', 'fen']

const RIG_X = -1080
const BOIL_T = 100

const cards = [
  { id: 'water', name: '水 100 g', tone: '#3EA8DE' },
  { id: 'oil', name: '食用油 100 g', tone: '#E8A317' },
  { id: 'thermometer', name: '玻璃温度计', icon: iconThermometer },
  { id: 'sensor', name: '温度传感器', icon: sensorIcon },

  { id: 'burner', name: '酒精灯', icon: burnerIcon },
  { id: 'match', name: '火柴', icon: iconMatch },
]

const LENS_TICKS = [0, 20, 40, 60, 80, 100]
const clamp100 = v => Math.max(0, Math.min(100, v))

/* 每种液体各留一套数据：换液体只换当前加热对象，温度和加热累计时间都不清零，
   这样才能用“加热相同时间、比升高的温度”横向对比 */
const bank0 = () => ({ water: { temp: 20, hT: 0, recs: [] }, oil: { temp: 20, hT: 0, recs: [] } })

function ThermometerLens({ temp }) {
  const level = clamp100(temp)
  return (
    <div className="nb-lens nb-temp-lens">
      <div className="nb-lens-read">{temp.toFixed(1)}<small>℃</small></div>
      <div className="nb-lens-scale">
        {LENS_TICKS.map(value => (
          <span key={value} style={{ bottom: `${value}%` }}><i />{value}</span>
        ))}
        <div className="nb-lens-red" style={{ height: `${level}%` }} />
        <div className="nb-lens-mark" style={{ bottom: `${level}%` }} />
        <div className="nb-lens-bulb" />
      </div>
    </div>
  )
}

/* 温度计照 NB：被顶部十字夹夹住、垂直悬垂，拖管身只改浸入深度 */
const THERMO_TOP = -412
const THERMO_H = 388
const THERMO_SCALE_BOTTOM = 24
const THERMO_SCALE_TOP = 34
const THERMO_SCALE_H = THERMO_H - THERMO_SCALE_BOTTOM - THERMO_SCALE_TOP
const THERMO_TICKS = Array.from({ length: 51 }, (_, i) => i * 2)
const THERMO_NUMS = [0, 20, 40, 60, 80, 100]

function HangingThermometer({ temp, dragging, onPointerDown }) {
  const level = clamp100(temp)
  const yOf = v => THERMO_SCALE_BOTTOM + (v / 100) * THERMO_SCALE_H
  return (
    <div
      className={`nb-hang-thermometer${dragging ? ' is-dragging' : ''}`}
      onPointerDown={onPointerDown}
      title="上下拖动可调整温度计浸入深度"
    >
      <div className="nb-hang-hook" />
      <div className="nb-hang-glass">
        {THERMO_TICKS.map(v => (
          <div
            key={v}
            className={`nb-hang-tick${v % 10 === 0 ? ' is-major' : ''}`}
            style={{ bottom: yOf(v) }}
          />
        ))}
        {THERMO_NUMS.map(v => (
          <div key={`n${v}`} className="nb-hang-num" style={{ bottom: yOf(v) - 4 }}>
            {v}
          </div>
        ))}
        <div className="nb-hang-red" style={{ height: yOf(level) - 16 }} />
        <div className="nb-hang-bulb" />
      </div>
    </div>
  )
}

function ThermoClamp() {
  return (
    <div className="nb-hang-clampwrap" aria-hidden="true">
      <div className="nb-hang-clampbody" />
      <div className="nb-hang-clampbar" />
      <div className="nb-hang-clampring" />
    </div>
  )
}

function WorldItem({
  x, y, zIndex = 1, children, className = '', dataTemp = null,
  off = null, onPointerDown = null, title = '', dataItem = '',
}) {
  const ox = off ? off.x : 0
  const oy = off ? off.y : 0
  return (
    <div
      className={`nb-world-item ${className}`}
      style={{ transform: `translate(${WORLD_X(x + ox)}px, ${WORLD_Y(y + oy)}px) scale(${SCALE})`, zIndex }}
      data-temp={dataTemp}
      data-item={dataItem || undefined}
      onPointerDown={onPointerDown || undefined}
      title={title}
    >
      {children}
    </div>
  )
}

/* 水、油两条升温曲线并排画在一张小图上，横轴是各自的加热累计时间 */
function HeatCurves({ bank, liquid, heating }) {
  const W = 244
  const H = 126
  const PL = 30
  const PR = 10
  const PT = 12
  const PB = 18
  const COLOR = { water: '#4FC3F7', oil: '#F5A623' }
  const series = ['water', 'oil'].map(k => {
    const pts = bank[k].recs.length ? [[0, 20], ...bank[k].recs.map(r => [r.t, r.temp])] : []
    if (k === liquid && heating) pts.push([bank[k].hT, bank[k].temp])
    return { k, pts }
  })
  const all = series.flatMap(s => s.pts)
  const maxX = all.reduce((m, p) => Math.max(m, p[0]), 0)
  const maxV = all.reduce((m, p) => Math.max(m, p[1]), 20)
  const xMax = Math.max(60, Math.ceil(maxX / 30) * 30)
  const yMax = Math.min(160, Math.max(30, Math.ceil((maxV + 4) / 10) * 10))
  const sx = t => PL + (Math.min(t, xMax) / xMax) * (W - PL - PR)
  const sy = v => H - PB - ((Math.min(v, yMax) - 20) / (yMax - 20)) * (H - PT - PB)
  const span = yMax - 20
  const yStep = span <= 10 ? 5 : span <= 40 ? 10 : span <= 100 ? 20 : 40
  const yTicks = []
  for (let v = 20; v <= yMax; v += yStep) yTicks.push(v)
  return (
    <div className="nb-curve">
      <div className="nb-curve-head">
        <span>升温对比 · 横轴＝加热时间</span>
        <span className="nb-curve-legend">
          <i style={{ background: COLOR.water }} />水
          <i style={{ background: COLOR.oil }} />油
        </span>
      </div>
      <svg className="nb-curve-svg" viewBox={`0 0 ${W} ${H}`}>
        {yTicks.map(v => (
          <g key={`y${v}`}>
            <line x1={PL} y1={sy(v)} x2={W - PR} y2={sy(v)} stroke="rgba(255,255,255,.12)" />
            <text x={PL - 5} y={sy(v) + 3.5} textAnchor="end" fontSize="8" fill="#9aa6ae">{v}</text>
          </g>
        ))}
        {[0, xMax / 2, xMax].map((t, i) => (
          <g key={`x${i}`}>
            <line x1={sx(t)} y1={PT} x2={sx(t)} y2={H - PB} stroke="rgba(255,255,255,.10)" />
            <text x={sx(t)} y={H - 5} textAnchor="middle" fontSize="8" fill="#9aa6ae">{Math.round(t)}s</text>
          </g>
        ))}
        {series.map(s => s.pts.length > 1 && (
          <polyline
            key={s.k}
            fill="none"
            stroke={COLOR[s.k]}
            strokeWidth="2"
            strokeLinejoin="round"
            points={s.pts.map(([t, v]) => `${sx(t)},${sy(v)}`).join(' ')}
          />
        ))}
        {series.map(s => s.pts.length > 0 && (
          <circle
            key={`d${s.k}`}
            cx={sx(s.pts[s.pts.length - 1][0])}
            cy={sy(s.pts[s.pts.length - 1][1])}
            r="2.6"
            fill={COLOR[s.k]}
          />
        ))}
        {all.length === 0 && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="10" fill="#8d979e">开始加热后出曲线</text>}
      </svg>
      <div className="nb-curve-foot">同质量 100 g，油升温更快</div>
    </div>
  )
}

export default function NbHeatLab() {
  const [heating, setHeating] = useState(false)
  const [lit, setLit] = useState(false)
  const [lampState, setLampState] = useState('capped') // capped | open | lit
  const lampStateRef = useRef('capped')
  const litRef = useRef(false)
  const [matchLit, setMatchLit] = useState(false)
  const [striking, setStriking] = useState(false)
  const [bank, setBank] = useState(bank0)
  const [liquid, setLiquid] = useState('water')
  const [measure, setMeasure] = useState('thermometer')
  const [cardboard, setCardboard] = useState(false)
  const [installed, setInstalled] = useState({ burner: false, beaker: false, measure: false })
  const [sw, setSw] = useState({ t: 0, running: false })
  const [tableOpen, setTableOpen] = useState(false)
  const [curveOpen, setCurveOpen] = useState(!PHONE)
  const [toast, setToast] = useState('')

  const temp = bank[liquid].temp
  const hT = bank[liquid].hT
  const records = useMemo(() => {
    const list = []
    for (const k of ['water', 'oil']) for (const r of bank[k].recs) list.push({ ...r, liq: k })
    return list.sort((a, b) => a.t - b.t || (a.liq === 'water' ? -1 : 1))
  }, [bank])

  const toastTimer = useRef(null)
  const strikeTimer = useRef(null)
  const matchBurnTimer = useRef(null)
  const lastRecordRef = useRef({ water: 0, oil: 0 })
  const swBaseRef = useRef(0)

  const [offsets, setOffsets] = useState({})
  const [draggingId, setDraggingId] = useState(null)
  const offsetsRef = useRef({})
  const suppressClickRef = useRef(0)

  const stageRef = useRef(null)
  const worldRef = useRef(null)
  const fitRef = useRef(1)
  const viewRef = useRef({ sw: 0, sh: 0, cw: 0, ch: 0, k: 1, x0: 0, y0: 0 })
  const panRef = useRef({ x: 0, y: 0 })
  const panDragRef = useRef(null)

  function beginPan(e) {
    const stage = stageRef.current
    if (!stage || !viewRef.current.k) return
    const t = e.target
    const blank = t === stage || (t.classList && t.classList.contains('nb-svg'))
    if (!blank) return
    panDragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: panRef.current.x, py: panRef.current.y }
    if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId)
  }

  function movePan(e) {
    const d = panDragRef.current
    if (!d || d.id !== e.pointerId) return
    panRef.current = { x: d.px + (e.clientX - d.sx), y: d.py + (e.clientY - d.sy) }
    viewRef.current.apply?.()
  }

  function endPan(e) {
    const d = panDragRef.current
    if (!d) return
    panDragRef.current = null
    const stage = stageRef.current
    if (stage && stage.releasePointerCapture) {
      try { stage.releasePointerCapture(e.pointerId) } catch { /* 已释放 */ }
    }
  }

  useEffect(() => {
    const stage = stageRef.current
    const world = worldRef.current
    if (!stage || !world) return undefined

    const applyView = () => {
      const v = viewRef.current
      if (!world || !v.sw) return
      const k = v.k
      const cwv = v.cw * k
      const chv = v.ch * k
      const baseX = (v.sw - cwv) / 2 - v.x0 * k
      const baseY = (v.sh - chv) / 2 - v.y0 * k
      const slackX = Math.max(0, (cwv - v.sw) / 2 + 8)
      const slackY = Math.max(0, (chv - v.sh) / 2 + 8)
      const p = panRef.current
      p.x = Math.max(-slackX, Math.min(slackX, p.x))
      p.y = Math.max(-slackY, Math.min(slackY, p.y))
      world.style.transformOrigin = '0 0'
      world.style.transform = `translate3d(${baseX + p.x}px,${baseY + p.y}px,0) scale(${k})`
    }
    viewRef.current.apply = applyView

    const layout = () => {
      const sr = stage.getBoundingClientRect()
      if (!sr.width || !sr.height) return
      const rot = document.documentElement.classList.contains('force-landscape')
      const sw = rot ? sr.height : sr.width
      const sh = rot ? sr.width : sr.height
      const prev = world.style.transform
      world.style.transform = 'none'
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const el of world.querySelectorAll('*')) {
        if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue
        const r = el.getBoundingClientRect()
        if (r.width < 6 || r.height < 6) continue
        const b = rot
          ? { x: r.top - sr.top, y: sr.right - r.right, w: r.height, h: r.width }
          : { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height }
        x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y)
        x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h)
      }
      world.style.transform = prev
      if (!Number.isFinite(x0)) return
      const cw = Math.max(1, x1 - x0)
      const ch = Math.max(1, y1 - y0)
      const phone = typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(max-height: 560px), (max-width: 700px)').matches
        : false
      const kFit = Math.min(1, (sw - 24) / cw, (sh - 18) / ch)
      const k = Math.max(kFit, phone ? 0.5 : 0)
      const prevV = viewRef.current
      if (Math.abs(prevV.cw - cw) > 1 || Math.abs(prevV.ch - ch) > 1 || Math.abs(prevV.sw - sw) > 1 || Math.abs(prevV.sh - sh) > 1) {
        panRef.current = { x: 0, y: 0 }
      }
      viewRef.current = { sw, sh, cw, ch, k, x0, y0, apply: applyView }
      fitRef.current = k
      applyView()
    }
    layout()
    let settle = 0
    const relayoutSoon = () => {
      clearTimeout(settle)
      settle = setTimeout(layout, 120)
    }
    const timers = [260, 900, 1800, 3000, 4500].map(t => setTimeout(layout, t))
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(relayoutSoon) : null
    if (ro) ro.observe(stage)
    const onImgLoad = (e) => { if (e.target && e.target.tagName === 'IMG') relayoutSoon() }
    stage.addEventListener('load', onImgLoad, true)
    const onPointerUp = () => relayoutSoon()
    stage.addEventListener('pointerup', onPointerUp)
    window.addEventListener('resize', relayoutSoon)
    window.addEventListener('orientationchange', relayoutSoon)
    return () => {
      timers.forEach(clearTimeout)
      clearTimeout(settle)
      if (ro) ro.disconnect()
      stage.removeEventListener('load', onImgLoad, true)
      stage.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('resize', relayoutSoon)
      window.removeEventListener('orientationchange', relayoutSoon)
    }
  }, [installed, measure, cardboard])

  function beginDrag(e, id, opts = {}) {
    if (e.button !== undefined && e.button !== 0) return
    e.stopPropagation()
    const start = offsetsRef.current[id] || { x: 0, y: 0 }
    const sx = e.clientX
    const sy = e.clientY
    const vertical = !!opts.vertical
    const minX = opts.minX ?? -1e4
    const maxX = opts.maxX ?? 1e4
    const minY = opts.minY ?? -1e4
    const maxY = opts.maxY ?? 1e4
    let moved = false
    setDraggingId(id)
    const move = ev => {
      const unit = SCALE * (fitRef.current || 1)
      const dx = (ev.clientX - sx) / unit
      const dy = (ev.clientY - sy) / unit
      if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 4) moved = true
      const nx = vertical ? start.x : Math.max(minX, Math.min(maxX, start.x + dx))
      const ny = Math.max(minY, Math.min(maxY, start.y + dy))
      offsetsRef.current = { ...offsetsRef.current, [id]: { x: nx, y: ny } }
      setOffsets(offsetsRef.current)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (moved) suppressClickRef.current = Date.now() + 260
      setDraggingId(null)
      if (moved && id === 'beaker') {
        const cur = offsetsRef.current.beaker || { x: 0, y: 0 }
        if (Math.abs(cur.x) < 48 && Math.abs(cur.y) < 72) {
          offsetsRef.current = { ...offsetsRef.current, beaker: { x: 0, y: 0 } }
          setOffsets(offsetsRef.current)
          showToast('烧杯已吸附到石棉网上')
        } else {
          showToast('烧杯离开了石棉网，停止升温')
        }
      }
      if (moved && id === 'lamp') {
        const cur = offsetsRef.current.lamp || { x: 0, y: 0 }
        if (Math.abs(cur.x) < 48 && Math.abs(cur.y) < 72) {
          offsetsRef.current = { ...offsetsRef.current, lamp: { x: 0, y: 0 } }
          setOffsets(offsetsRef.current)
          showToast('酒精灯已吸附到支架底座')
        } else {
          showToast('酒精灯离开了烧杯下方，停止升温')
        }
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const offOf = id => offsets[id] || { x: 0, y: 0 }

  function showToast(msg) {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2200)
  }

  function clearRun() {
    swBaseRef.current = 0
    lastRecordRef.current = { water: 0, oil: 0 }
    setSw({ t: 0, running: false })
    setBank(bank0())
  }

  function resetAll() {
    clearTimeout(strikeTimer.current)
    clearTimeout(matchBurnTimer.current)
    setHeating(false)
    litRef.current = false
    setLit(false)
    lampStateRef.current = 'capped'
    setLampState('capped')
    setMatchLit(false)
    setStriking(false)
    setLiquid('water')
    setMeasure('thermometer')
    setCardboard(false)
    setInstalled({ burner: false, beaker: false, measure: false })
    clearRun()
    setTableOpen(false)
    offsetsRef.current = {}
    setOffsets({})
    setDraggingId(null)
  }

  useEffect(() => {
    document.addEventListener('nb-heat-reset', resetAll)
    return () => {
      document.removeEventListener('nb-heat-reset', resetAll)
      clearTimeout(toastTimer.current)
      clearTimeout(strikeTimer.current)
      clearTimeout(matchBurnTimer.current)
    }
  }, [])

  /* 加热物理：水升到 100 ℃ 后温度不变（沸腾平台），液面气泡由 CSS 动画表现 */
  useEffect(() => {
    if (!heating) return undefined
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const dt = Math.max(0, Math.min(0.5, (now - last) / 1000))
      last = now
      const lid = cardboard ? 1.12 : 1
      const b = offsetsRef.current.beaker || { x: 0, y: 0 }
      const l = offsetsRef.current.lamp || { x: 0, y: 0 }
      const placed = Math.abs(b.x) < 52 && Math.abs(b.y) < 76 && Math.abs(l.x) < 52 && Math.abs(l.y) < 90
      if (!litRef.current || !placed) return
      const cap = liquid === 'water' ? 96 : 150
      const rate = 100 / ((liquid === 'water' ? 4200 : 2100) * 0.1)
      setBank(prev => {
        const cur = prev[liquid]
        return {
          ...prev,
          [liquid]: {
            ...cur,
            temp: Math.min(cap, cur.temp + rate * lid * dt),
            hT: cur.hT + dt,
          },
        }
      })
    }, 100)
    return () => clearInterval(id)
  }, [heating, cardboard, liquid])

  /* 秒表：wall clock 读数 + 整秒走针声 */
  useEffect(() => {
    if (!sw.running) return undefined
    const startedAt = performance.now() - swBaseRef.current * 1000
    const id = setInterval(() => {
      const t = +((performance.now() - startedAt) / 1000).toFixed(1)
      setSw(prev => ({ ...prev, t }))
    }, 100)
    let tickTimer = 0
    const scheduleTick = () => {
      const elapsed = (performance.now() - startedAt) / 1000
      const next = Math.ceil(elapsed + 0.001)
      const delay = Math.max(0, startedAt + next * 1000 - performance.now())
      tickTimer = setTimeout(() => {
        playStopwatchTick(next % 5 === 0, next % 2 === 0)
        scheduleTick()
      }, delay)
    }
    scheduleTick()
    return () => {
      clearInterval(id)
      clearTimeout(tickTimer)
    }
  }, [sw.running])

  /* 每种液体按各自的加热累计时间，每满 5 s 自动记一行 */
  useEffect(() => {
    if (!heating || !sw.running) return
    const due = Math.floor(hT / 5)
    if (due >= 1 && due > lastRecordRef.current[liquid]) {
      lastRecordRef.current = { ...lastRecordRef.current, [liquid]: due }
      setBank(prev => ({
        ...prev,
        [liquid]: {
          ...prev[liquid],
          recs: [...prev[liquid].recs, { t: due * 5, temp: prev[liquid].temp }],
        },
      }))
    }
  }, [hT, sw.running, heating, liquid, temp])

  function selectCard(id) {
    if (id === 'water' || id === 'oil') {
      if (!installed.beaker) setInstalled(prev => ({ ...prev, beaker: true }))
      setHeating(false)
      setLiquid(id)
      /* 只换加热对象：两种液体的温度和加热累计时间都留着，回来接着测 */
      swBaseRef.current = 0
      setSw({ t: 0, running: false })
      const t0 = bank[id].temp
      const seen = bank[id].recs.length > 0 || t0 > 20.01
      showToast(id === 'water'
        ? `倒入 100 g 水（${t0.toFixed(1)} ℃）${seen ? '，接着上次的数据' : ''}`
        : `换成 100 g 食用油（${t0.toFixed(1)} ℃）${seen ? '，接着上次的数据' : ''}`)
      return
    }
    if (id === 'thermometer' || id === 'sensor') {
      setMeasure(id)
      if (!installed.measure) setInstalled(prev => ({ ...prev, measure: true }))
      showToast(id === 'thermometer' ? '玻璃温度计已插进烧杯' : '已换成温度传感器')
      return
    }
    if (id === 'cardboard') {
      setCardboard(v => !v)
      showToast(cardboard ? '已取走带孔硬纸板' : '已盖上带孔硬纸板')
      return
    }
    if (id === 'burner') {
      if (!installed.burner) {
        setInstalled(prev => ({ ...prev, burner: true }))
        showToast('酒精灯已放到支架底座中央')
        return
      }
      tapLamp()
      return
    }
    if (id === 'match') {
      if (Date.now() < suppressClickRef.current) return
      strikeMatch()
    }
  }

  function strikeMatch() {
    if (!installed.burner) {
      showToast('请先把酒精灯安装到底座中央')
      return
    }
    if (matchLit) {
      showToast('火柴正在燃烧，点击酒精灯去点燃灯芯')
      return
    }
    if (striking) return
    setStriking(true)
    strikeTimer.current = setTimeout(() => {
      setStriking(false)
      setMatchLit(true)
      showToast('火柴已划燃，点击酒精灯点燃灯芯')
      clearTimeout(matchBurnTimer.current)
      matchBurnTimer.current = setTimeout(() => {
        setMatchLit(false)
        if (!litRef.current) showToast('火柴已燃尽，请重新划一根火柴')
      }, 14000)
    }, 520)
  }

  function tapLamp() {
    if (Date.now() < suppressClickRef.current) return
    if (!installed.burner) {
      showToast('请先安装酒精灯')
      return
    }
    const state = lampStateRef.current
    if (state === 'capped') {
      lampStateRef.current = 'open'
      setLampState('open')
      showToast('已取下灯帽，点击灯芯点燃')
      return
    }
    if (state === 'lit') {
      lampStateRef.current = 'capped'
      setLampState('capped')
      litRef.current = false
      setLit(false)
      setHeating(false)
      setSw(prev => ({ ...prev, running: false }))
      showToast('用灯帽盖灭酒精灯')
      return
    }
    if (!matchLit) {
      showToast('请先把火柴划燃，再点酒精灯')
      return
    }
    lampStateRef.current = 'lit'
    setLampState('lit')
    litRef.current = true
    setLit(true)
    setMatchLit(false)
    clearTimeout(matchBurnTimer.current)
    showToast('酒精灯已点燃，可以开始加热')
  }

  function toggleHeating() {
    if (!installed.burner || !installed.beaker || !installed.measure) {
      showToast('请先装好酒精灯、烧杯和温度计')
      return
    }
    if (!lit) {
      showToast('请先划燃火柴点燃酒精灯')
      return
    }
    const next = !heating
    setHeating(next)
    if (next) swBaseRef.current = sw.t
    setSw(prev => ({ ...prev, running: next }))
  }

  function toggleStopwatch() {
    if (Date.now() < suppressClickRef.current) return
    primeStopwatchAudio()
    playStopwatchTick(true)
    if (!sw.running) swBaseRef.current = sw.t
    setSw(prev => ({ ...prev, running: !prev.running }))
    showToast(sw.running ? '秒表已停止计时' : '秒表开始计时')
  }

  function manualRecord() {
    const t = +hT.toFixed(1)
    setBank(prev => {
      const cur = prev[liquid]
      const row = { t, temp: cur.temp }
      const recs = [...cur.recs]
      const last = recs[recs.length - 1]
      if (last && Math.abs(last.t - t) < 0.2) recs[recs.length - 1] = row
      else recs.push(row)
      return { ...prev, [liquid]: { ...cur, recs } }
    })
    showToast('已记录当前温度')
  }

  const boiling = temp >= BOIL_T - 0.3
  const warm = temp >= 55
  const bubbleCount = liquid === 'oil' ? 0 : boiling ? 15 : warm ? 7 : 0

  return (
    <div className="nb-lab">
      <div className="nb-topbar">
        <div className="nb-title">探究不同物质吸热能力</div>
        <button className="nb-table-button" onClick={() => setTableOpen(v => !v)}>▦ Table</button>
      </div>

      {curveOpen && <HeatCurves bank={bank} liquid={liquid} heating={heating} />}

      <div
        className="nb-stage"
        ref={stageRef}
        onPointerDown={beginPan}
        onPointerMove={movePan}
        onPointerUp={endPan}
        onPointerCancel={endPan}
      >
        <div className="nb-svg" ref={worldRef}>
          <WorldItem
            x={RIG_X - 560}
            y={-111}
            zIndex={1}
            dataItem="timer"
            off={offOf('timer')}
            onPointerDown={e => beginDrag(e, 'timer', { minX: -300, maxX: 980, minY: -300, maxY: 320 })}
            className={`nb-draggable${draggingId === 'timer' ? ' is-dragging' : ''}`}
            title="拖动秒表"
          >
            <NbConfRenderer conf={timerConf} atlas="ComTimerNew" hiddenNodes={HIDDEN_TIMER} />
            <div className="nb-timer-hands">
              <div className="nb-timer-hand-sec" style={{ transform: `rotate(${((sw.t % 60) * 6).toFixed(2)}deg)` }} />
              <div className="nb-timer-hand-min" style={{ transform: `rotate(${(((sw.t / 60) % 15) * 24).toFixed(2)}deg)` }} />
            </div>
            <div
              className="nb-timer-hit"
              onClick={toggleStopwatch}
              title={sw.running ? '点击停止计时' : '点击开始计时'}
            />
            <div className="nb-digital-time"><span>{sw.t.toFixed(1)}</span> s</div>
          </WorldItem>

          <WorldItem
            x={RIG_X + 330}
            y={250}
            zIndex={10}
            dataItem="match"
            off={offOf('match')}
            onPointerDown={e => beginDrag(e, 'match', { minX: -700, maxX: 760, minY: -430, maxY: 300 })}
            className={`nb-match-box nb-draggable${installed.burner ? ' is-ready' : ''} ${striking ? ' is-striking' : ''} ${matchLit ? ' is-lit' : ''}${draggingId === 'match' ? ' is-dragging' : ''}`}
            title="拖动火柴盒"
          >
            <button type="button" onClick={() => selectCard('match')} aria-label="划火柴">
              <span className="nb-match-flame" />
              <NbConfRenderer conf={matchConf} atlas="Match" />
            </button>
          </WorldItem>

          {/* 铁架台（含立杆） */}
          <WorldItem
            x={RIG_X}
            y={-111}
            zIndex={3}
            dataItem="stand"
            off={offOf('rig')}
            className={draggingId === 'rig' ? 'is-dragging' : ''}
          >
            <div className="nb-vertical-rod" />
            <div className="nb-stand-renderer">
              <NbConfRenderer conf={standConf} atlas="Brandreth_table_B" hiddenNodes={HIDDEN_STAND} />
            </div>
            <div
              className="nb-stand-grab nb-grab-rod"
              onPointerDown={e => beginDrag(e, 'rig', { minX: -430, maxX: 430, minY: -120, maxY: 260 })}
              title="拖动铁架台（整套器材一起移动）"
            />
            <div
              className="nb-stand-grab nb-grab-base"
              onPointerDown={e => beginDrag(e, 'rig', { minX: -430, maxX: 430, minY: -120, maxY: 260 })}
              title="拖动铁架台（整套器材一起移动）"
            />
          </WorldItem>

          <WorldItem x={RIG_X} y={-6} zIndex={4} dataItem="gauze" off={offOf('rig')}>
            <NbConfRenderer conf={gauzeConf} atlas="Gauze_with_asbestos" />
          </WorldItem>

          {/* 酒精灯 */}
          <WorldItem
            x={RIG_X}
            y={129}
            zIndex={5}
            dataItem="burner"
            off={{ x: offOf('rig').x + offOf('lamp').x, y: offOf('rig').y + offOf('lamp').y }}
            onPointerDown={installed.burner
              ? e => beginDrag(e, 'lamp', { minX: -320, maxX: 320, minY: -150, maxY: 230 })
              : null}
            className={`nb-draggable${draggingId === 'lamp' ? ' is-dragging' : ''}`}
            title={installed.burner ? '拖动酒精灯（拖离烧杯下方即停止传热）' : ''}
          >
            {!installed.burner && <div className="nb-burner-target"><span>酒精灯</span></div>}
            {installed.burner && (
              <>
                <div className="nb-burner-visual">
                  <NbConfRenderer conf={burnerConf} atlas="Bunsen" />
                  <div className={`nb-burner-gap${lampState !== 'capped' ? ' is-open' : ''}`}>
                    <NbConfRenderer conf={burnerGapConf} atlas="BunsenGap" />
                  </div>
                  {lit && <div className="nb-flame" />}
                </div>
                <button
                  type="button"
                  className={`nb-lamp-hit${lit ? ' is-lit' : ''}`}
                  onClick={tapLamp}
                  aria-label="酒精灯"
                  title={lit ? '点击用灯帽盖灭' : '点击点燃灯芯'}
                />
              </>
            )}
          </WorldItem>

          {/* 烧杯（水） */}
          <WorldItem
            x={RIG_X}
            y={-94}
            zIndex={6}
            dataItem="water"
            off={{ x: offOf('rig').x + offOf('beaker').x, y: offOf('rig').y + offOf('beaker').y }}
            onPointerDown={installed.beaker
              ? e => beginDrag(e, 'beaker', { minX: -320, maxX: 320, minY: -150, maxY: 230 })
              : null}
            className={`nb-draggable${draggingId === 'beaker' ? ' is-dragging' : ''}`}
            title={installed.beaker ? '拖动烧杯（拖离石棉网即停止升温）' : ''}
          >
            {!installed.beaker && <div className="nb-beaker-target"><span>烧杯</span></div>}
            {installed.beaker && (
              <>
                <NbConfRenderer conf={waterConf} atlas="Cold_water" hiddenNodes={HIDDEN_WATER} />
                <div className={`nb-water-fill${warm ? ' is-hot' : ''}${liquid === 'oil' ? ' is-oil' : ''}`}>
                  {bubbleCount > 0 && (
                    <span className={`nb-bubble-layer${boiling ? ' is-boil' : ''}`} aria-hidden="true">
                      {Array.from({ length: bubbleCount }).map((_, i) => (
                        <i
                          key={i}
                          style={{
                            left: `${7 + ((i * 47) % 86)}%`,
                            animationDelay: `${((i * 0.27) % 1.2).toFixed(2)}s`,
                            animationDuration: `${(boiling ? 0.95 : 1.7) + (i % 3) * 0.18}s`,
                            width: boiling ? 6 + (i % 4) * 3 : 3 + (i % 2) * 2,
                            height: boiling ? 6 + (i % 4) * 3 : 3 + (i % 2) * 2,
                          }}
                        />
                      ))}
                    </span>
                  )}
                </div>
                {cardboard && (
                  <div className="nb-board-wrap">
                    <NbConfRenderer conf={boardConf} atlas="BoardWithHole" hiddenNodes={HIDDEN_BOARD} />
                  </div>
                )}
              </>
            )}
          </WorldItem>

          {/* 读数镜头 / 温度传感器 */}
          {installed.measure && measure === 'thermometer' && (
            <WorldItem x={RIG_X} y={-94} zIndex={8} dataItem="lens" off={offOf('rig')} className="nb-rig">
              <ThermometerLens temp={temp} />
            </WorldItem>
          )}
          {installed.measure && measure === 'sensor' && (
            <WorldItem x={RIG_X} y={-94} zIndex={8} dataItem="sensor" off={offOf('rig')} className="nb-rig">
              <div className="nb-lens nb-digital-lens">
                <strong>{temp.toFixed(1)}</strong><span>℃</span>
              </div>
              <div className="nb-sensor-conf">
                <NbConfRenderer conf={sensorConf} atlas="SensorTemperature" />
              </div>
            </WorldItem>
          )}

          {/* 温度计：顶部十字夹夹住，管身垂进烧杯 */}
          {installed.measure && measure === 'thermometer' && (
            <WorldItem x={RIG_X} y={THERMO_TOP} zIndex={9} dataItem="clamp" off={offOf('rig')}>
              <ThermoClamp />
            </WorldItem>
          )}
          {installed.measure && measure === 'thermometer' && (
            <WorldItem
              x={RIG_X}
              y={THERMO_TOP}
              zIndex={10}
              dataItem="thermo"
              off={{ x: offOf('rig').x, y: offOf('rig').y + offOf('probe').y }}
            >
              <HangingThermometer
                temp={temp}
                dragging={draggingId === 'probe'}
                onPointerDown={e => beginDrag(e, 'probe', { vertical: true, minY: -70, maxY: 96 })}
              />
            </WorldItem>
          )}

          {installed.beaker && (
            <WorldItem x={RIG_X} y={-330} zIndex={11} off={offOf('rig')} className="nb-rig">
              <div className="nb-boil-tag">{liquid === 'water' ? '烧杯中：水 100 g' : '烧杯中：食用油 100 g'}</div>
            </WorldItem>
          )}
        </div>
      </div>

      <div className="nb-toolbar">
        <div className="nb-tool-left">
          <span className="nb-tool-name">热学</span>
          <span className="nb-tool-hint">选液体 → 划火柴点灯 → 开始加热；两种液体各 100 g，加热同样时间比升高的温度</span>
        </div>
        <div className="nb-tool-actions">
          <button className="nb-action" onClick={toggleHeating}>{heating ? '暂停加热' : '开始加热'}</button>
          <button className="nb-action" onClick={manualRecord}>记录一次</button>
          <button className="nb-action" onClick={() => setCurveOpen(v => !v)}>{curveOpen ? '收起曲线' : '看曲线'}</button>
        </div>
      </div>

      <div className="nb-palette">
        {cards.map(card => (
          <button key={card.id} className="nb-card" onClick={() => selectCard(card.id)}>
            {card.icon ? <img src={card.icon} alt="" draggable={false} /> : <i className="nb-card-beaker" style={{ '--liq': card.tone }} />}
            <span>{card.name}</span>
          </button>
        ))}
      </div>

      {toast && <div className="nb-toast">{toast}</div>}

      {tableOpen && (
        <div className="nb-table-modal">
          <div className="nb-table-head">
            <strong>实验数据记录表</strong>
            <button onClick={() => setTableOpen(false)}>×</button>
          </div>
          <table>
            <thead>
              <tr><th>加热时间 / s</th><th>液体</th><th>温度 / ℃</th><th>升高 / ℃</th></tr>
            </thead>
            <tbody>
              {records.length === 0 && <tr><td colSpan={4}>暂无记录，开始加热后每 5 秒自动记录</td></tr>}
              {records.map((r, i) => (
                <tr key={`${r.t}-${i}`}>
                  <td>{Number(r.t).toFixed(1)}</td>
                  <td>{r.liq === 'oil' ? '食用油' : '水'}</td>
                  <td>{r.temp.toFixed(1)}</td>
                  <td>{(r.temp - 20).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <style>{`
.nb-lab { position: relative; width: 100%; height: 100%; min-height: 0; overflow: hidden; background: #33373b; color: #e8e8e8; font-family: Arial, "Microsoft YaHei", sans-serif; }
.nb-topbar { position: absolute; left: 0; right: 0; top: 0; height: 42px; display: flex; align-items: center; justify-content: center; z-index: 20; }
.nb-title { font-size: 18px; font-weight: 600; letter-spacing: .5px; }
.nb-table-button { position: absolute; right: 18px; top: 8px; border: 1px solid #777; background: #4a4e52; color: #fff; border-radius: 3px; padding: 4px 10px; cursor: pointer; }
.nb-stage { position: absolute; left: 0; right: 190px; top: 42px; bottom: 58px; overflow: hidden; user-select: none; -webkit-user-select: none; }
.nb-stage img { -webkit-user-drag: none; user-select: none; pointer-events: none; }
.nb-svg { position: absolute; inset: 0; }
.nb-world-item { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.nb-rig, .nb-rig * { pointer-events: none; }
.nb-match-box button { position: absolute; left: -86px; top: -74px; width: 172px; height: 148px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.nb-match-box button::after { content: ''; position: absolute; inset: 6px; border-radius: 8px; background: radial-gradient(ellipse 60% 58% at 50% 50%, rgba(255,225,150,.10), rgba(255,225,150,0) 70%); opacity: 0; transition: opacity .15s; }
.nb-match-box button:hover::after { opacity: 1; }
.nb-match-box button:hover { filter: brightness(1.18); }
.nb-match-box .nb-conf-renderer > .nb-conf-node:first-child { z-index: 4; }
.nb-match-flame { display: none; position: absolute; left: 14px; top: -21px; width: 27px; height: 40px; background: radial-gradient(ellipse 50% 40% at 50% 74%, #fffdf0 0 30%, rgba(255,232,140,.92) 56%, rgba(255,170,50,.4) 82%, rgba(255,150,30,0) 90%), linear-gradient(to top, #ffa721 0%, #ff9414 45%, #ffc257 74%, rgba(255,215,125,.5) 100%); border-radius: 50% 50% 44% 44% / 62% 62% 38% 38%; transform-origin: 50% 100%; z-index: 7; pointer-events: none; filter: drop-shadow(0 0 4px rgba(255,150,40,.5)); }
.nb-match-box.is-lit .nb-match-flame { display: block; animation: nbFlicker .3s infinite alternate; }
.nb-match-box.is-striking .nb-match-flame { display: block; animation: nbMatchFlame .52s ease-out both; }
.nb-match-box.is-striking img[data-node-path="0.0.0"] { animation: nbMatchStrike .52s ease-in-out; }
@keyframes nbMatchStrike { 0% { left: 0; top: 0; } 45% { left: -18px; top: -16px; } 100% { left: 0; top: 0; } }
@keyframes nbMatchFlame { 0%, 52% { opacity: 0; transform: scale(.15); } 70% { opacity: 1; transform: scale(1.06); } 100% { opacity: 1; transform: scale(1); } }
.nb-vertical-rod { position: absolute; left: -103px; top: -340px; width: 14px; height: 569px; border-radius: 3px; background: linear-gradient(90deg, #5d6268 0%, #e8ecef 42%, #9ca2a8 72%, #555a60 100%); box-shadow: 0 0 3px rgba(0,0,0,.45); }
.nb-stand-renderer { filter: drop-shadow(0 0 2px rgba(255,255,255,.35)); }
.nb-burner-target, .nb-beaker-target, .nb-measure-target { position: absolute; border: 2px dashed rgba(255,205,90,.82); background: rgba(255,205,90,.08); border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #ffd87a; font-size: 12px; }
.nb-lens { position: absolute; border-radius: 50%; background: #fff; border: 2px solid #85858c; box-shadow: inset 0 0 14px rgba(0,0,0,.08), 0 2px 10px rgba(0,0,0,.25); overflow: hidden; }
.nb-temp-lens, .nb-digital-lens { width: 230px; height: 230px; left: 148px; top: -256px; transform: scale(.8); transform-origin: 50% 50%; }
.nb-digital-lens { display: flex; align-items: baseline; justify-content: center; gap: 4px; color: #20242a; }
.nb-digital-lens strong { font-size: 42px; }
.nb-digital-lens span { font-size: 18px; }
.nb-lens-scale { position: absolute; left: 50%; top: 18px; bottom: 18px; width: 76px; transform: translateX(-50%); }
.nb-lens-scale > span { position: absolute; left: 0; width: 100%; padding-left: 20px; color: #333; font-size: 13px; line-height: 1; }
.nb-lens-scale > span i { position: absolute; left: 0; top: 6px; width: 13px; border-top: 1px solid #333; }
.nb-lens-red { position: absolute; left: 50%; bottom: 13px; width: 6px; background: #e63946; transform: translateX(-50%); }
.nb-lens-mark { position: absolute; left: -6px; right: -6px; border-top: 1.5px solid rgba(198,40,40,.9); }
.nb-lens-read { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-size: 21px; font-weight: 700; color: #c62828; }
.nb-lens-bulb { position: absolute; left: 50%; bottom: 0; width: 18px; height: 18px; border-radius: 50%; background: #e63946; transform: translateX(-50%); }
.nb-hang-thermometer { position: absolute; left: -14px; top: 0; width: 28px; height: 388px; cursor: ns-resize; }
.nb-hang-thermometer:hover .nb-hang-glass { border-color: rgba(210,235,250,.95); box-shadow: inset 0 0 5px rgba(255,255,255,.7), 0 0 6px rgba(140,200,240,.55); }
.nb-hang-hook { position: absolute; left: 50%; top: -8px; width: 15px; height: 20px; margin-left: -7.5px; border: 2.5px solid #ccd5db; border-radius: 50% / 60%; box-shadow: inset 0 0 2px rgba(255,255,255,.9), 0 1px 2px rgba(0,0,0,.45); }
.nb-hang-glass { position: absolute; left: 0; right: 0; top: 8px; bottom: 0; border: 1px solid rgba(150,170,185,.82); border-radius: 9px 9px 10px 10px / 14px 14px 12px 12px; background: linear-gradient(90deg, rgba(255,255,255,.26), rgba(232,244,250,.14) 46%, rgba(255,255,255,.3)); box-shadow: inset 0 0 5px rgba(255,255,255,.55), 0 0 4px rgba(0,0,0,.35); }
.nb-hang-tick { position: absolute; right: 2px; width: 6px; height: 1px; background: rgba(40,46,52,.66); }
.nb-hang-tick.is-major { width: 11px; height: 1.4px; background: rgba(28,33,38,.92); }
.nb-hang-num { position: absolute; left: 1.5px; width: 12px; font-size: 7.5px; line-height: 8px; text-align: left; color: #23282d; font-weight: 600; letter-spacing: -.2px; }
.nb-hang-red { position: absolute; left: 50%; bottom: 16px; width: 5px; border-radius: 2px; background: linear-gradient(180deg, #ff5c4c, #cf1616); transform: translateX(-50%); z-index: 2; }
.nb-hang-bulb { position: absolute; left: 50%; bottom: 2px; width: 16px; height: 18px; border-radius: 50%; transform: translateX(-50%); background: radial-gradient(circle at 35% 32%, #ff8080, #c81d1d 78%); z-index: 2; }
.nb-hang-clampwrap { position: absolute; left: 0; top: 0; width: 10px; height: 24px; }
.nb-hang-clampbody { position: absolute; left: -122px; top: -13px; width: 30px; height: 30px; border-radius: 5px; background: linear-gradient(160deg, #3b4045, #14171a 70%); box-shadow: 0 2px 4px rgba(0,0,0,.5); }
.nb-hang-clampbar { position: absolute; left: -96px; top: 0; width: 96px; height: 5px; border-radius: 3px; background: linear-gradient(180deg, #eef2f5, #aeb6bc 45%, #6a7177); box-shadow: 0 1px 2px rgba(0,0,0,.5); }
.nb-hang-clampring { position: absolute; left: -16px; top: -7px; width: 32px; height: 26px; border: 4.5px solid #1e2226; border-radius: 50%; transform: rotate(-8deg); box-shadow: 0 1px 3px rgba(0,0,0,.55); }
.nb-draggable { cursor: grab; }
.nb-draggable.is-dragging, .nb-world-item.is-dragging { cursor: grabbing; }
.nb-draggable.is-dragging { filter: drop-shadow(0 6px 10px rgba(0,0,0,.45)); }
.nb-stand-grab { position: absolute; cursor: grab; z-index: 2; }
.nb-grab-rod { left: -108px; top: -345px; width: 26px; height: 575px; }
.nb-grab-base { left: -200px; top: 18px; width: 240px; height: 132px; }
.nb-timer-hit { position: absolute; left: -168px; top: -300px; width: 336px; height: 392px; border-radius: 50%; cursor: pointer; z-index: 5; }
.nb-timer-hands { position: absolute; left: 0; top: 20px; width: 0; height: 0; z-index: 4; pointer-events: none; }
.nb-timer-hand-sec { position: absolute; left: -2px; top: -132px; width: 4px; height: 148px; transform-origin: 50% 132px; border-radius: 2px; background: linear-gradient(180deg, #ef4433 0 88%, #b81c10 100%); box-shadow: 0 0 2px rgba(0,0,0,.45); }
.nb-timer-hand-min { position: absolute; left: -1.5px; top: -81px; width: 3px; height: 30px; transform-origin: 50% 26px; border-radius: 1.5px; background: linear-gradient(180deg, #e8483a, #a8170d); }
.nb-timer-hands::after { content: ''; position: absolute; left: -4px; top: -4px; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #6e747a, #23272b); }
.nb-burner-target { left: -76px; top: -104px; width: 152px; height: 180px; }
.nb-beaker-target { left: -65px; top: -112px; width: 130px; height: 200px; }
.nb-water-fill { position: absolute; left: -63px; top: -40px; width: 126px; height: 120px; border-radius: 6px 6px 30px 30px; overflow: hidden;
  background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(90deg, rgba(255,255,255,.34) 0 3px, rgba(255,255,255,0) 9px 88%, rgba(255,255,255,.26) 96%),
    linear-gradient(180deg, rgba(206,224,232,.20) 0%, rgba(178,204,216,.26) 48%, rgba(150,182,198,.30) 100%); }
.nb-water-fill::before { content: ''; position: absolute; left: -4%; top: -3px; width: 108%; height: 9px; border-radius: 50%; background: radial-gradient(ellipse at 50% 60%, rgba(255,255,255,.78), rgba(214,234,242,.40) 55%, rgba(214,234,242,0) 78%); }
.nb-water-fill::after { content: ''; position: absolute; left: 12px; top: 14px; width: 12px; height: 52px; border-radius: 50%; background: linear-gradient(180deg, rgba(255,255,255,.50), rgba(255,255,255,.04)); filter: blur(1px); }
.nb-card-beaker { display: block; width: 44px; height: 50px; margin: 2px auto 3px; border: 2.5px solid rgba(226,236,242,.9); border-radius: 4px 4px 10px 10px; background: linear-gradient(180deg, rgba(255,255,255,.10) 0 42%, var(--liq) 42% 100%); box-shadow: inset 0 0 6px rgba(255,255,255,.28); }
.nb-water-fill.is-oil { background: linear-gradient(180deg, rgba(255,246,220,.94) 0%, rgba(238,186,74,.95) 100%); }
.nb-water-fill.is-hot { background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(90deg, rgba(255,255,255,.32) 0 3px, rgba(255,255,255,0) 9px 88%, rgba(255,255,255,.24) 96%),
    linear-gradient(180deg, rgba(228,220,206,.20) 0%, rgba(206,196,180,.26) 48%, rgba(184,172,156,.30) 100%); }
/* 水里的气泡：沸腾前小而少、沸腾时多而大 */
.nb-bubble-layer { position: absolute; left: 6px; right: 6px; top: 8px; bottom: 10px; overflow: hidden; pointer-events: none; }
.nb-bubble-layer i { position: absolute; bottom: 2px; border-radius: 50%; background: rgba(255,255,255,.9); border: 1.2px solid rgba(96,150,185,.85); box-shadow: inset 0 0 3px rgba(255,255,255,1), 0 0 3px rgba(255,255,255,.6); animation: nbBubbleUp linear infinite; }
@keyframes nbBubbleUp { 0% { transform: translateY(0) scale(.6); opacity: .15; } 45% { opacity: .85; } 100% { transform: translateY(-104px) scale(1.35); opacity: 0; } }
.nb-board-wrap { position: absolute; left: -4px; top: -116px; }
.nb-lamp-hit { position: absolute; left: -84px; top: -105px; width: 168px; height: 182px; padding: 0; border: 0; border-radius: 12px; background: transparent; z-index: 15; cursor: pointer; }
.nb-burner-visual { position: absolute; left: 0; top: 0; transform: scale(1.2); transform-origin: 0px 67px; z-index: 12; }
.nb-lamp-hit:hover { background: radial-gradient(ellipse 45% 40% at 50% 45%, rgba(255,214,120,.14), rgba(255,214,120,0) 72%); }
.nb-lamp-hit.is-lit { background: transparent; }
.nb-flame { position: absolute; left: -16px; top: -87px; width: 32px; height: 46px; background: radial-gradient(ellipse 50% 38% at 50% 76%, #fffdf0 0 30%, rgba(255,230,132,.94) 56%, rgba(255,172,52,.42) 82%, rgba(255,150,30,0) 90%), linear-gradient(to top, #ffab26 0%, #ff9616 42%, #ffc45a 72%, rgba(255,214,120,.55) 100%); border-radius: 50% 50% 44% 44% / 62% 62% 38% 38%; transform-origin: 50% 100%; z-index: 13; animation: nbFlicker .35s infinite alternate; }
.nb-burner-gap { position: absolute; left: 0; top: 0; transform: translate(0px, -34px); transition: transform .32s cubic-bezier(.34,1.3,.64,1); z-index: 12; }
.nb-burner-gap.is-open { transform: translate(-116px, 26px); }
.nb-boil-tag { transform: translate(-236px, -4px); white-space: nowrap; background: rgba(255,152,0,.92); color: #fff; border-radius: 999px; padding: 4px 12px; font-size: 13px; font-weight: 700; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
@keyframes nbFlicker { from { transform: scale(.96) rotate(-2deg); } to { transform: scale(1.05) rotate(2deg); } }
.nb-sensor-conf { position: absolute; left: 300px; top: -120px; transform: scale(.72); transform-origin: 0 0; }
.nb-toolbar { position: absolute; left: 0; right: 190px; bottom: 0; height: 58px; background: #2b2e31; border-top: 1px solid #222; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; z-index: 18; }
.nb-tool-left { display: flex; gap: 14px; align-items: center; color: #ccc; font-size: 13px; }
.nb-tool-name { font-weight: 700; }
.nb-tool-hint { color: #9aa0a6; font-size: 12px; }
.nb-tool-actions { display: flex; gap: 10px; }
.nb-action { background: #454a50; border: 1px solid #666; color: #fff; border-radius: 3px; padding: 6px 12px; cursor: pointer; }
.nb-action:hover { background: #555b62; }
.nb-palette { position: absolute; right: 0; top: 42px; bottom: 0; width: 190px; background: #2f3336; border-left: 1px solid #222; padding: 10px 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; overflow-y: auto; z-index: 19; }
.nb-card { position: relative; min-height: 92px; border: 1px solid #555; background: #404448; border-radius: 4px; color: #ddd; padding: 6px 4px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.nb-card:hover { border-color: #999; background: #484d52; }
.nb-card img { width: 52px; height: 52px; object-fit: contain; }
.nb-card span:last-child { font-size: 10px; line-height: 1.15; text-align: center; }
.nb-digital-time { position: absolute; left: -212px; top: -206px; min-width: 84px; padding: 3px 9px; border: 1px solid #7f878e; border-radius: 3px; background: rgba(26,30,34,.94); color: #fdfdfd; font-size: 17px; font-weight: 700; text-align: center; letter-spacing: .5px; box-shadow: 0 2px 6px rgba(0,0,0,.45); z-index: 6; }
.nb-digital-time::after { content: ''; position: absolute; right: 6px; top: 100%; width: 1.5px; height: 30px; background: linear-gradient(180deg, rgba(226,196,120,.9), rgba(226,196,120,.2)); }
.nb-digital-time span { color: #fff; }
.nb-toast { position: absolute; left: 50%; bottom: 76px; transform: translateX(-50%); background: rgba(20,20,20,.88); border: 1px solid #777; padding: 8px 16px; border-radius: 4px; z-index: 40; font-size: 14px; }
.nb-table-modal { position: absolute; left: 220px; top: 90px; width: 520px; background: #3b3f43; border: 1px solid #777; border-radius: 6px; z-index: 50; box-shadow: 0 12px 36px rgba(0,0,0,.45); }
.nb-table-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid #555; }
.nb-table-head button { background: transparent; border: 0; color: #ddd; font-size: 22px; cursor: pointer; }
.nb-table-modal table { width: 100%; border-collapse: collapse; font-size: 13px; }
.nb-table-modal th, .nb-table-modal td { border: 1px solid #555; padding: 8px; text-align: center; }
.nb-curve { position: absolute; left: 12px; bottom: 68px; width: 262px; padding: 8px 8px 6px; background: rgba(28,32,36,.94); border: 1px solid #5a6066; border-radius: 8px; box-shadow: 0 8px 22px rgba(0,0,0,.38); z-index: 21; }
.nb-curve-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 11px; color: #cfd6dc; margin-bottom: 4px; }
.nb-curve-legend { display: flex; align-items: center; gap: 3px; font-size: 10px; color: #b7c0c7; white-space: nowrap; }
.nb-curve-legend i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
.nb-curve-svg { display: block; width: 100%; height: auto; }
.nb-curve-foot { margin-top: 2px; font-size: 10px; color: #8f9aa3; }
@media (max-width: 1280px) { .nb-stage, .nb-toolbar { right: 160px; } .nb-palette { width: 160px; } .nb-card img { width: 44px; height: 44px; } }
@media (max-width: 1024px) { .nb-stage, .nb-toolbar { right: 132px; } .nb-palette { width: 132px; padding: 8px 5px; grid-template-columns: 1fr 1fr; gap: 5px; } .nb-card { min-height: 78px; padding: 4px; } .nb-card img { width: 36px; height: 36px; } .nb-card span:last-child { font-size: 9px; } .nb-sensor-conf { left: 250px; transform: scale(.58); } .nb-burner-gap.is-open { transform: translate(-96px, 26px); } }
@media (max-height: 560px), (max-width: 700px) {
  .nb-lab { min-height: 0; height: 100%; }
  .nb-topbar { height: 32px; }
  .nb-title { display: none; }
  .nb-table-button { top: 3px; right: 8px; padding: 2px 8px; font-size: 11px; }
  .nb-stage { top: 0; bottom: 0; right: 116px; touch-action: none; }
  .nb-topbar { background: linear-gradient(rgba(51,55,59,.92), rgba(51,55,59,0)); pointer-events: none; }
  .nb-topbar .nb-table-button { pointer-events: auto; }
  .nb-toolbar { background: linear-gradient(rgba(43,46,49,0), rgba(43,46,49,.92)); border-top: 0; }
  .nb-toolbar { right: 116px; height: 44px; padding: 0 8px; }
  .nb-tool-left { display: none; }
  .nb-tool-actions { width: 100%; justify-content: center; gap: 8px; }
  .nb-action { padding: 5px 12px; font-size: 12px; }
  .nb-palette { top: 32px; width: 116px; padding: 6px 4px 44px; gap: 3px; }
  .nb-card { min-height: 50px; padding: 2px 1px; }
  .nb-card img { width: 24px; height: 24px; }
  .nb-card span:last-child { font-size: 8px; }
  .nb-toast { bottom: 50px; font-size: 12px; padding: 6px 12px; }
  .nb-table-modal { left: 8px; right: 8px; width: auto; top: 40px; }
  .nb-table-head { padding: 8px 12px; }
  .nb-table-modal th, .nb-table-modal td { padding: 5px; font-size: 12px; }
  .nb-curve { left: auto; right: 122px; top: auto; bottom: 46px; width: 152px; padding: 4px 6px 3px; }
  .nb-curve-head { font-size: 9px; margin-bottom: 1px; justify-content: flex-end; }
  .nb-curve-head > span:first-child { display: none; }
  .nb-curve-svg text { display: none; }
  .nb-curve-foot { display: none; }
  .nb-curve-head { font-size: 9px; margin-bottom: 2px; }
  .nb-curve-legend { font-size: 9px; gap: 2px; }
  .nb-curve-foot { display: none; }
}
`}</style>
    </div>
  )
}
