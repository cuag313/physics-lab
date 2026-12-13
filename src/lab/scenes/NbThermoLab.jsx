import { useEffect, useRef, useState } from 'react'
import NbConfRenderer from './NbConfRenderer'
import { playStopwatchTick, primeStopwatchAudio } from '../audio/stopwatchTick'

import standConf from '../../assets/nb/conf/Brandreth_table_B_conf.json'
import waterConf from '../../assets/nb/conf/Cold_water_conf.json'
import timerConf from '../../assets/nb/conf/ComTimerNew_conf.json'
import sensorConf from '../../assets/nb/conf/SensorTemperature_conf.json'

import iconCold from '../../assets/nb/icon256/4/Cold_water.png'
import iconHot from '../../assets/nb/icon256/4/Hot_water.png'
import iconThermometer from '../../assets/nb/icon256/4/Thermometer.png'
import sensorIcon from '../../assets/nb/frames/SensorTemperature/SensorTemperature_温度传感器a.png.png'

/**
 * NbThermoLab — 「用常见温度计测量温度」自己动手
 *
 * 器材沿用熔化/沸腾那套 NB 原站素材：铁架台 + 烧杯（冷水/温水/热水）+ 顶部十字夹夹住的玻璃温度计 + 秒表。
 * 学习点：玻璃泡要全部浸入、不能碰杯壁和杯底，示数稳定后再读数。
 * 温度计可以上下拖（改浸入深度）、左右拖（会碰到杯壁），位置不对时读数按实际物理情形偏移。
 */

const HIDDEN_STAND = ['3.0', '1.1', '1.2', 'shang', 'xia']
const HIDDEN_WATER = ['sanMC']
const HIDDEN_TIMER = ['0.0', 'tline', 'miao', 'fen']

const PHONE = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(max-height: 560px), (max-width: 700px)').matches
  : false
const SCALE = PHONE ? 0.6 : 0.86
const WORLD_X = x => (x + 1600) * SCALE
const WORLD_Y = y => (y + 600) * SCALE

const RIG_X = -1080
const THERMO_TOP = -220
const ROOM_T = 22

const cards = [
  { id: 'cold', name: '冷水', icon: iconCold },
  { id: 'warm', name: '温水', icon: iconHot },
  { id: 'hot', name: '热水', icon: iconHot },
  { id: 'thermometer', name: '玻璃温度计', icon: iconThermometer },
  { id: 'sensor', name: '温度传感器', icon: sensorIcon },
]

const clamp = v => Math.max(-10, Math.min(110, v))

/* 悬挂玻璃温度计：-10~110 ℃，分度值 1 ℃ */
const THERMO_H = 300
const T_BOT = 26
const T_TOP = 36
const T_SPAN = THERMO_H - T_BOT - T_TOP
const tickY = v => T_BOT + ((v + 10) / 120) * T_SPAN

function HangingThermometer({ temp, dragging, onPointerDown, dim }) {
  const level = clamp(temp)
  const y = tickY(level)
  return (
    <div
      className={`nb-hang-thermometer${dragging ? ' is-dragging' : ''}${dim ? ' is-dim' : ''}`}
      style={{ height: THERMO_H }}
      onPointerDown={onPointerDown}
      title="拖动温度计：上下改变浸入深度，左右会碰到杯壁"
    >
      <div className="nb-hang-hook" />
      <div className="nb-hang-glass">
        {Array.from({ length: 61 }, (_, i) => -10 + i * 2).map(v => (
          <div
            key={v}
            className={`nb-hang-tick${v % 10 === 0 ? ' is-major' : ''}`}
            style={{ bottom: tickY(v) }}
          />
        ))}
        {[-10, 0, 20, 40, 60, 80, 100, 110].map(v => (
          <div key={`n${v}`} className="nb-hang-num" style={{ bottom: tickY(v) - 4 }}>{v}</div>
        ))}
        <div className="nb-hang-red" style={{ height: Math.max(4, y - 16) }} />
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

/* 读数放大镜：像透过放大镜看液柱上表面，1 小格 = 1 ℃，只给刻度不给数字 */
function ReadingLens({ level }) {
  const SZ = 200
  const cx = 86
  const cy = SZ / 2
  const px = 8.4
  const v = clamp(level)
  const lo = Math.max(-10, Math.ceil(v - 8))
  const hi = Math.min(110, Math.floor(v + 8))
  const ticks = []
  for (let t = lo; t <= hi; t++) ticks.push(t)
  return (
    <svg viewBox={`0 0 ${SZ} ${SZ}`} width={SZ} height={SZ} role="img" aria-label="读数放大镜">
      <defs>
        <clipPath id="nb-lens-clip"><circle cx={SZ / 2} cy={SZ / 2} r={SZ / 2 - 4} /></clipPath>
      </defs>
      <circle cx={SZ / 2} cy={SZ / 2} r={SZ / 2 - 4} fill="#ffffff" />
      <g clipPath="url(#nb-lens-clip)">
        {ticks.map(t => {
          const y = cy - (t - v) * px
          const major = t % 5 === 0
          return (
            <g key={t}>
              <line
                x1={cx}
                x2={cx + (major ? 19 : 10)}
                y1={y}
                y2={y}
                stroke="#2f2a26"
                strokeWidth={major ? 1.4 : 0.85}
              />
              {major && (
                <text x={cx + 21} y={y + 3.2} fontSize="11" fontWeight="600" fill="#2f2a26">{t}</text>
              )}
            </g>
          )
        })}
        <rect x={cx - 7} y={cy} width={5.2} height={SZ} fill="#e23b34" />
        <line x1={cx - 20} y1={cy} x2={cx + 30} y2={cy} stroke="#c62828" strokeWidth="1.1" strokeDasharray="3.5 2.5" />
        <text x={cx - 18} y={cy - 6} fontSize="8" fill="#c62828">液面</text>
      </g>
      <circle cx={SZ / 2} cy={SZ / 2} r={SZ / 2 - 4} fill="none" stroke="#7d8790" strokeWidth="4.5" />
      <circle cx={SZ / 2} cy={SZ / 2} r={SZ / 2 - 9} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" />
    </svg>
  )
}

function WorldItem({
  x, y, zIndex = 1, children, className = '', off = null, onPointerDown = null, title = '', dataItem = '',
}) {
  const ox = off ? off.x : 0
  const oy = off ? off.y : 0
  return (
    <div
      className={`nb-world-item ${className}`}
      style={{ transform: `translate(${WORLD_X(x + ox)}px, ${WORLD_Y(y + oy)}px) scale(${SCALE})`, zIndex }}
      data-item={dataItem || undefined}
      onPointerDown={onPointerDown || undefined}
      title={title}
    >
      {children}
    </div>
  )
}

export default function NbThermoLab() {
  const [waterTemp, setWaterTemp] = useState(46)
  const [waterName, setWaterName] = useState('温水')
  const [reading, setReading] = useState(ROOM_T)
  const [measure, setMeasure] = useState('thermometer')
  const [guess, setGuess] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [records, setRecords] = useState([])
  const [sw, setSw] = useState({ t: 0, running: false })
  const [toast, setToast] = useState('')
  const [placed, setPlaced] = useState(false)

  const [offsets, setOffsets] = useState({ probe: { x: 0, y: 0 } })
  const offsetsRef = useRef({ probe: { x: 0, y: 0 } })
  const [draggingId, setDraggingId] = useState(null)
  const toastTimer = useRef(null)
  const settleStart = useRef(0)

  const stageRef = useRef(null)
  const worldRef = useRef(null)
  const fitRef = useRef(1)
  const viewRef = useRef({ sw: 0, sh: 0, cw: 0, ch: 0, k: 1, x0: 0, y0: 0 })
  const panRef = useRef({ x: 0, y: 0 })
  const panDragRef = useRef(null)

  const probe = offsets.probe || { x: 0, y: 0 }
  /* 位置判定：左右偏得多 = 碰杯壁；太深 = 碰杯底；抬得太高 = 玻璃泡露出水面 */
  const placement = (() => {
    if (!placed) return 'out'
    if (Math.abs(probe.x) > 46) return 'wall'
    if (probe.y > 20) return 'bottom'
    if (probe.y < -95) return 'air'
    return 'ok'
  })()

  const target = !placed
    ? ROOM_T
    : placement === 'ok'
      ? waterTemp
      : placement === 'wall'
        ? waterTemp - 2.5
        : placement === 'bottom'
          ? waterTemp + 3
          : ROOM_T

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
    window.addEventListener('resize', relayoutSoon)
    window.addEventListener('orientationchange', relayoutSoon)
    return () => {
      timers.forEach(clearTimeout)
      clearTimeout(settle)
      if (ro) ro.disconnect()
      stage.removeEventListener('load', onImgLoad, true)
      window.removeEventListener('resize', relayoutSoon)
      window.removeEventListener('orientationchange', relayoutSoon)
    }
  }, [placed, measure])

  function beginDrag(e, id, opts = {}) {
    if (e.button !== undefined && e.button !== 0) return
    e.stopPropagation()
    const start = offsetsRef.current[id] || { x: 0, y: 0 }
    const sx = e.clientX
    const sy = e.clientY
    let moved = false
    setDraggingId(id)
    const move = ev => {
      const unit = SCALE * (fitRef.current || 1)
      const dx = (ev.clientX - sx) / unit
      const dy = (ev.clientY - sy) / unit
      if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 4) moved = true
      const nx = Math.max(-110, Math.min(110, start.x + dx))
      const ny = Math.max(-118, Math.min(34, start.y + dy))
      offsetsRef.current = { ...offsetsRef.current, [id]: { x: nx, y: ny } }
      setOffsets(offsetsRef.current)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDraggingId(null)
      if (!moved) return
      const cur = offsetsRef.current.probe || { x: 0, y: 0 }
      if (placementOf(cur) === 'wall') showToast('玻璃泡碰到杯壁了，读数会偏低')
      else if (placementOf(cur) === 'bottom') showToast('玻璃泡碰到杯底了，读数会偏高')
      else if (placementOf(cur) === 'air') showToast('玻璃泡离开水面了，读到的是空气温度')
      else showToast('位置正确：玻璃泡全部浸入水中，没碰壁也没碰底')
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  function placementOf(o) {
    if (!placed) return 'out'
    if (Math.abs(o.x) > 46) return 'wall'
    if (o.y > 20) return 'bottom'
    if (o.y < -95) return 'air'
    return 'ok'
  }

  function showToast(msg) {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2400)
  }

  /* 示数：液体热胀冷缩有滞后，向目标温度指数逼近 */
  useEffect(() => {
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.4, (now - last) / 1000)
      last = now
      setReading(prev => {
        const diff = target - prev
        if (Math.abs(diff) < 0.05) return target
        return prev + diff * Math.min(1, 1.1 * dt)
      })
    }, 100)
    return () => clearInterval(id)
  }, [target])

  /* 秒表 */
  useEffect(() => {
    if (!sw.running) return undefined
    const startedAt = performance.now() - sw.t * 1000
    const id = setInterval(() => {
      setSw(prev => ({ ...prev, t: +((performance.now() - startedAt) / 1000).toFixed(1) }))
    }, 100)
    let tick = 0
    const sched = () => {
      const el = (performance.now() - startedAt) / 1000
      const next = Math.ceil(el + 0.001)
      tick = setTimeout(() => {
        playStopwatchTick(next % 5 === 0, next % 2 === 0)
        sched()
      }, Math.max(0, startedAt + next * 1000 - performance.now()))
    }
    sched()
    return () => { clearInterval(id); clearTimeout(tick) }
  }, [sw.running])

  useEffect(() => {
    document.addEventListener('nb-thermo-reset', resetAll)
    return () => {
      document.removeEventListener('nb-thermo-reset', resetAll)
      clearTimeout(toastTimer.current)
    }
  }, [])

  function resetAll() {
    setPlaced(false)
    setWaterTemp(46)
    setWaterName('温水')
    setReading(ROOM_T)
    setMeasure('thermometer')
    setGuess('')
    setFeedback(null)
    setRecords([])
    setSw({ t: 0, running: false })
    offsetsRef.current = { probe: { x: 0, y: 0 } }
    setOffsets({ probe: { x: 0, y: 0 } })
  }

  function toggleStopwatch() {
    primeStopwatchAudio()
    playStopwatchTick(true)
    setSw(prev => ({ ...prev, running: !prev.running }))
  }

  function pickWater(kind) {
    const value = kind === 'cold' ? 18 : kind === 'warm' ? 46 : 74
    setWaterTemp(value)
    setWaterName(kind === 'cold' ? '冷水' : kind === 'warm' ? '温水' : '热水')
    setPlaced(true)
    setFeedback(null)
    showToast(`已换上${kind === 'cold' ? '冷' : kind === 'warm' ? '温' : '热'}水，把温度计浸入水中测量`)
  }

  function selectCard(id) {
    if (id === 'cold' || id === 'warm' || id === 'hot') { pickWater(id); return }
    if (id === 'thermometer' || id === 'sensor') {
      setMeasure(id)
      showToast(id === 'thermometer' ? '已换成玻璃温度计' : '已换成温度传感器')
      return
    }
  }

  function submit() {
    const n = Number(guess)
    if (!placed) { setFeedback({ ok: false, msg: '先把烧杯放上铁架台，把温度计浸入水里再读。' }); return }
    if (placement !== 'ok') {
      setFeedback({ ok: false, msg: '位置不对：玻璃泡要全部浸入水中，不碰杯壁也不碰杯底。' })
      return
    }
    if (guess === '' || Number.isNaN(n)) { setFeedback({ ok: false, msg: '请先输入你读到的温度。' }); return }
    const diff = Math.abs(n - waterTemp)
    const ok = diff <= 1.5
    setFeedback({
      ok,
      msg: ok
        ? `✅ 读得准：这杯水实际 ${waterTemp.toFixed(0)} ℃。`
        : `❌ 再读一次：你的读数 ${n} ℃，实际 ${waterTemp.toFixed(0)} ℃。分度值 1 ℃，视线与液柱上表面相平。`,
    })
    setRecords(prev => [...prev, { id: prev.length + 1, name: waterName, read: n, real: waterTemp, ok }])
    if (ok) setGuess('')
  }

  const placedOk = placement === 'ok'
  const shownTemp = measure === 'thermometer' ? reading : reading
  const [lensOn, setLensOn] = useState(true)

  return (
    <div className="nb-lab">
      <div className="nb-topbar">
        <div className="nb-title">用常见温度计测量温度</div>
        <button className="nb-table-button" onClick={toggleStopwatch}>{sw.running ? '⏸ 停表' : '⏱ 计时'}</button>
      </div>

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
            onPointerDown={e => e.stopPropagation()}
          >
            <NbConfRenderer conf={timerConf} atlas="ComTimerNew" hiddenNodes={HIDDEN_TIMER} />
            <div className="nb-timer-hands">
              <div className="nb-timer-hand-sec" style={{ transform: `rotate(${((sw.t % 60) * 6).toFixed(2)}deg)` }} />
            </div>
            <button
              type="button"
              className="nb-timer-hit"
              onClick={toggleStopwatch}
              aria-label="秒表"
              title={sw.running ? '点击停止计时' : '点击开始计时'}
            />
            <div className="nb-digital-time"><span>{sw.t.toFixed(1)}</span> s</div>
          </WorldItem>

          <WorldItem x={RIG_X} y={-111} zIndex={3} dataItem="stand">
            <div className="nb-vertical-rod" />
            <div className="nb-stand-renderer">
              <NbConfRenderer conf={standConf} atlas="Brandreth_table_B" hiddenNodes={HIDDEN_STAND} />
            </div>
          </WorldItem>

          <WorldItem x={RIG_X} y={25} zIndex={6} dataItem="water">
            {!placed && <div className="nb-beaker-target"><span>点“冷水/温水/热水”放烧杯</span></div>}
            {placed && (
              <>
                <NbConfRenderer conf={waterConf} atlas="Cold_water" hiddenNodes={HIDDEN_WATER} />
                <div className={`nb-water-fill${waterTemp > 55 ? ' is-hot' : ''}`} />
              </>
            )}
          </WorldItem>

          {placed && measure === 'thermometer' && (
            <WorldItem
              x={RIG_X}
              y={THERMO_TOP}
              zIndex={9}
              dataItem="thermo"
              off={{ x: probe.x, y: probe.y }}
            >
              <ThermoClamp />
              <HangingThermometer
                temp={shownTemp}
                dragging={draggingId === 'probe'}
                onPointerDown={e => beginDrag(e, 'probe')}
                dim={!placedOk}
              />
            </WorldItem>
          )}

          {placed && measure === 'thermometer' && lensOn && (
            <WorldItem x={RIG_X} y={THERMO_TOP} zIndex={10} className="nb-rig">
              <div className="nb-readlens">
                <ReadingLens level={reading} />
                <span className="nb-readlens-tag">读数放大镜 · 1 小格 1 ℃</span>
              </div>
            </WorldItem>
          )}

          {placed && measure === 'sensor' && (
            <WorldItem x={RIG_X} y={25} zIndex={8} dataItem="sensor" className="nb-rig">
              <div className="nb-lens nb-digital-lens">
                <strong>{reading.toFixed(1)}</strong><span>℃</span>
              </div>
              <div className="nb-sensor-conf">
                <NbConfRenderer conf={sensorConf} atlas="SensorTemperature" />
              </div>
            </WorldItem>
          )}

          {placed && (
            <WorldItem x={RIG_X} y={-292} zIndex={11} className="nb-rig">
              <div className={`nb-place-tag is-${placement}`}>
                {placement === 'ok' ? '✅ 玻璃泡全部浸入，不碰壁不碰底'
                  : placement === 'wall' ? '⚠ 碰到杯壁了'
                    : placement === 'bottom' ? '⚠ 碰到杯底了' : '⚠ 玻璃泡露出水面'}
              </div>
            </WorldItem>
          )}
        </div>
      </div>

      <div className="nb-readbar">
        <span className="nb-readbar-label">读出温度</span>
        <input
          className="nb-readbar-input"
          type="number"
          step="1"
          value={guess}
          onChange={e => setGuess(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit() }}
          placeholder={placedOk ? '液柱上表面对着哪条刻度？' : '先放对位置'}
        />
        <span className="nb-readbar-unit">℃</span>
        <button className="nb-action" onClick={submit}>提交读数</button>
        <button className="nb-action" onClick={() => setFeedback({ ok: true, msg: '分度值 1 ℃，先看液柱上表面与哪条刻度线相平，再估读。' })}>看提示</button>
        {feedback && (
          <span className={`nb-readbar-fb${feedback.ok ? ' is-ok' : ' is-bad'}`}>{feedback.msg}</span>
        )}
      </div>

      <div className="nb-toolbar">
        <div className="nb-tool-left">
          <span className="nb-tool-name">热学</span>
          <span className="nb-tool-hint">选一杯水 → 拖动温度计调整位置 → 示数稳定后读数</span>
        </div>
        <div className="nb-tool-actions">
          <button className="nb-action" onClick={() => setLensOn(v => !v)}>{lensOn ? '🔍 关放大镜' : '🔍 开放大镜'}</button>
          <span className="nb-tool-stat">已记录 {records.length} 次{records.length ? ` · 正确 ${records.filter(r => r.ok).length} 次` : ''}</span>
        </div>
      </div>

      <div className="nb-palette">
        {cards.map(card => (
          <button key={card.id} className="nb-card" onClick={() => selectCard(card.id)}>
            <img src={card.icon} alt="" draggable={false} />
            <span>{card.name}</span>
          </button>
        ))}
      </div>

      {toast && <div className="nb-toast">{toast}</div>}

      <style>{`
.nb-lab { position: relative; width: 100%; height: 100%; min-height: 0; overflow: hidden; background: #33373b; color: #e8e8e8; font-family: Arial, "Microsoft YaHei", sans-serif; }
.nb-topbar { position: absolute; left: 0; right: 0; top: 0; height: 42px; display: flex; align-items: center; justify-content: center; z-index: 20; }
.nb-title { font-size: 18px; font-weight: 600; letter-spacing: .5px; }
.nb-table-button { position: absolute; right: 18px; top: 8px; border: 1px solid #777; background: #4a4e52; color: #fff; border-radius: 3px; padding: 4px 10px; cursor: pointer; }
.nb-stage { position: absolute; left: 0; right: 190px; top: 42px; bottom: 102px; overflow: hidden; user-select: none; -webkit-user-select: none; }
.nb-stage img { -webkit-user-drag: none; user-select: none; pointer-events: none; }
.nb-svg { position: absolute; inset: 0; }
.nb-world-item { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.nb-rig, .nb-rig * { pointer-events: none; }
.nb-vertical-rod { position: absolute; left: -103px; top: -340px; width: 14px; height: 569px; border-radius: 3px; background: linear-gradient(90deg, #5d6268 0%, #e8ecef 42%, #9ca2a8 72%, #555a60 100%); box-shadow: 0 0 3px rgba(0,0,0,.45); }
.nb-stand-renderer { filter: drop-shadow(0 0 2px rgba(255,255,255,.35)); }
.nb-beaker-target { position: absolute; left: -65px; top: -112px; width: 150px; height: 200px; border: 2px dashed rgba(255,205,90,.82); background: rgba(255,205,90,.08); border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #ffd87a; font-size: 12px; padding: 6px; text-align: center; }
.nb-water-fill { position: absolute; left: -63px; top: -40px; width: 126px; height: 120px; border-radius: 6px 6px 30px 30px; overflow: hidden;
  background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(90deg, rgba(255,255,255,.34) 0 3px, rgba(255,255,255,0) 9px 88%, rgba(255,255,255,.26) 96%),
    linear-gradient(180deg, rgba(206,224,232,.20) 0%, rgba(178,204,216,.26) 48%, rgba(150,182,198,.30) 100%); }
.nb-water-fill::before { content: ''; position: absolute; left: -4%; top: -3px; width: 108%; height: 9px; border-radius: 50%; background: radial-gradient(ellipse at 50% 60%, rgba(255,255,255,.78), rgba(214,234,242,.40) 55%, rgba(214,234,242,0) 78%); }
.nb-water-fill.is-hot { background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(90deg, rgba(255,255,255,.32) 0 3px, rgba(255,255,255,0) 9px 88%, rgba(255,255,255,.24) 96%),
    linear-gradient(180deg, rgba(228,220,206,.20) 0%, rgba(206,196,180,.26) 48%, rgba(184,172,156,.30) 100%); }
.nb-hang-thermometer { position: absolute; left: -14px; top: 0; width: 28px; height: 388px; cursor: grab; }
.nb-hang-thermometer.is-dim .nb-hang-red { opacity: .55; }
.nb-hang-thermometer:hover .nb-hang-glass { border-color: rgba(210,235,250,.95); box-shadow: inset 0 0 5px rgba(255,255,255,.7), 0 0 6px rgba(140,200,240,.55); }
.nb-hang-hook { position: absolute; left: 50%; top: -8px; width: 15px; height: 20px; margin-left: -7.5px; border: 2.5px solid #ccd5db; border-radius: 50% / 60%; box-shadow: inset 0 0 2px rgba(255,255,255,.9), 0 1px 2px rgba(0,0,0,.45); }
.nb-hang-glass { position: absolute; left: 0; right: 0; top: 8px; bottom: 0; border: 1px solid rgba(150,170,185,.82); border-radius: 9px 9px 10px 10px / 14px 14px 12px 12px; background: linear-gradient(90deg, rgba(255,255,255,.26), rgba(232,244,250,.14) 46%, rgba(255,255,255,.3)); box-shadow: inset 0 0 5px rgba(255,255,255,.55), 0 0 4px rgba(0,0,0,.35); }
.nb-hang-tick { position: absolute; right: 2px; width: 6px; height: 1px; background: rgba(40,46,52,.66); }
.nb-hang-tick.is-major { width: 11px; height: 1.4px; background: rgba(28,33,38,.92); }
.nb-hang-num { position: absolute; left: 1.5px; width: 12px; font-size: 7.5px; line-height: 8px; text-align: left; color: #23282d; font-weight: 600; letter-spacing: -.2px; }
.nb-hang-red { position: absolute; left: 50%; bottom: 18px; width: 5px; border-radius: 2px; background: linear-gradient(180deg, #ff5c4c, #cf1616); transform: translateX(-50%); z-index: 2; }
.nb-hang-bulb { position: absolute; left: 50%; bottom: 2px; width: 16px; height: 18px; border-radius: 50%; transform: translateX(-50%); background: radial-gradient(circle at 35% 32%, #ff8080, #c81d1d 78%); z-index: 2; }
.nb-hang-clampwrap { position: absolute; left: 0; top: 0; width: 10px; height: 24px; }
.nb-hang-clampbody { position: absolute; left: -122px; top: -13px; width: 30px; height: 30px; border-radius: 5px; background: linear-gradient(160deg, #3b4045, #14171a 70%); box-shadow: 0 2px 4px rgba(0,0,0,.5); }
.nb-hang-clampbar { position: absolute; left: -96px; top: 0; width: 96px; height: 5px; border-radius: 3px; background: linear-gradient(180deg, #eef2f5, #aeb6bc 45%, #6a7177); box-shadow: 0 1px 2px rgba(0,0,0,.5); }
.nb-hang-clampring { position: absolute; left: -16px; top: -7px; width: 32px; height: 26px; border: 4.5px solid #1e2226; border-radius: 50%; transform: rotate(-8deg); box-shadow: 0 1px 3px rgba(0,0,0,.55); }
.nb-timer-hit { position: absolute; left: -168px; top: -300px; width: 336px; height: 392px; border: 0; padding: 0; border-radius: 50%; background: transparent; cursor: pointer; z-index: 5; }
.nb-timer-hit:hover { background: radial-gradient(ellipse 46% 42% at 50% 50%, rgba(255,236,190,.10), rgba(255,236,190,0) 72%); }
.nb-readlens { position: absolute; left: 124px; top: -116px; width: 200px; height: 200px; border-radius: 50%; filter: drop-shadow(0 8px 20px rgba(0,0,0,.5)); }
.nb-readlens-tag { position: absolute; left: 50%; top: 100%; transform: translate(-50%, -6px); white-space: nowrap; font-size: 11px; color: #e8eef2; background: rgba(24,27,30,.72); border: 1px solid rgba(140,150,158,.5); padding: 2px 9px; border-radius: 999px; }
.nb-timer-hands { position: absolute; left: 0; top: 20px; width: 0; height: 0; z-index: 4; pointer-events: none; }.nb-timer-hand-sec { position: absolute; left: -2px; top: -132px; width: 4px; height: 148px; transform-origin: 50% 132px; border-radius: 2px; background: linear-gradient(180deg, #ef4433 0 88%, #b81c10 100%); box-shadow: 0 0 2px rgba(0,0,0,.45); }
.nb-timer-hands::after { content: ''; position: absolute; left: -4px; top: -4px; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #6e747a, #23272b); }
.nb-digital-time { position: absolute; left: -212px; top: -206px; min-width: 84px; padding: 3px 9px; border: 1px solid #7f878e; border-radius: 3px; background: rgba(26,30,34,.94); color: #fdfdfd; font-size: 17px; font-weight: 700; text-align: center; box-shadow: 0 2px 6px rgba(0,0,0,.45); z-index: 6; }
.nb-digital-time span { color: #fff; }
.nb-lens { position: absolute; border-radius: 50%; background: #fff; border: 2px solid #85858c; box-shadow: inset 0 0 14px rgba(0,0,0,.08), 0 2px 10px rgba(0,0,0,.25); overflow: hidden; }
.nb-digital-lens { width: 230px; height: 230px; left: 148px; top: -256px; transform: scale(.8); transform-origin: 50% 50%; display: flex; align-items: baseline; justify-content: center; gap: 4px; color: #20242a; }
.nb-digital-lens strong { font-size: 42px; }
.nb-digital-lens span { font-size: 18px; }
.nb-sensor-conf { position: absolute; left: 300px; top: -120px; transform: scale(.72); transform-origin: 0 0; }
.nb-place-tag { transform: translate(-262px, 0); white-space: nowrap; padding: 4px 12px; border-radius: 999px; font-size: 13px; font-weight: 700; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
.nb-place-tag.is-ok { background: rgba(56,142,60,.94); color: #fff; }
.nb-place-tag.is-wall, .nb-place-tag.is-bottom, .nb-place-tag.is-air { background: rgba(230,120,20,.94); color: #fff; }
.nb-readbar { position: absolute; left: 0; right: 190px; bottom: 58px; height: 44px; background: #26292c; border-top: 1px solid #1b1d1f; display: flex; align-items: center; gap: 8px; padding: 0 14px; z-index: 17; }
.nb-readbar-label { font-size: 13px; color: #cfd4d8; }
.nb-readbar-input { width: 150px; border: 1px solid #6d757c; background: #1d2023; color: #fff; border-radius: 3px; padding: 5px 8px; font-size: 14px; outline: none; }
.nb-readbar-unit { color: #cfd4d8; font-size: 13px; }
.nb-readbar-fb { font-size: 12px; padding: 3px 8px; border-radius: 3px; max-width: 46%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nb-readbar-fb.is-ok { background: rgba(56,142,60,.22); color: #b7e4b9; }
.nb-readbar-fb.is-bad { background: rgba(198,40,40,.22); color: #ffc9c9; }
.nb-toolbar { position: absolute; left: 0; right: 190px; bottom: 0; height: 58px; background: #2b2e31; border-top: 1px solid #222; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; z-index: 18; }
.nb-tool-left { display: flex; gap: 14px; align-items: center; color: #ccc; font-size: 13px; }
.nb-tool-name { font-weight: 700; }
.nb-tool-hint { color: #9aa0a6; font-size: 12px; }
.nb-tool-stat { color: #b8bfc4; font-size: 12px; }
.nb-tool-actions { display: flex; gap: 10px; align-items: center; }
.nb-action { background: #454a50; border: 1px solid #666; color: #fff; border-radius: 3px; padding: 6px 12px; cursor: pointer; }
.nb-action:hover { background: #555b62; }
.nb-palette { position: absolute; right: 0; top: 42px; bottom: 0; width: 190px; background: #2f3336; border-left: 1px solid #222; padding: 10px 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; overflow-y: auto; z-index: 19; align-content: start; }
.nb-card { position: relative; min-height: 92px; border: 1px solid #555; background: #404448; border-radius: 4px; color: #ddd; padding: 6px 4px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.nb-card:hover { border-color: #999; background: #484d52; }
.nb-card img { width: 52px; height: 52px; object-fit: contain; }
.nb-card span:last-child { font-size: 10px; line-height: 1.15; text-align: center; }
.nb-toast { position: absolute; left: 50%; bottom: 122px; transform: translateX(-50%); background: rgba(20,20,20,.9); border: 1px solid #777; padding: 8px 16px; border-radius: 4px; z-index: 40; font-size: 14px; }
@media (max-width: 1280px) { .nb-stage, .nb-toolbar, .nb-readbar { right: 160px; } .nb-palette { width: 160px; } .nb-card img { width: 44px; height: 44px; } }
@media (max-width: 1024px) { .nb-stage, .nb-toolbar, .nb-readbar { right: 132px; } .nb-palette { width: 132px; padding: 8px 5px; gap: 5px; } .nb-card { min-height: 78px; padding: 4px; } .nb-card img { width: 36px; height: 36px; } .nb-card span:last-child { font-size: 9px; } }
@media (max-height: 560px), (max-width: 700px) {
  .nb-lab { min-height: 0; height: 100%; }
  .nb-topbar { height: 30px; background: linear-gradient(rgba(51,55,59,.92), rgba(51,55,59,0)); }
  .nb-title { display: none; }
  .nb-table-button { top: 2px; right: 6px; padding: 2px 8px; font-size: 11px; }
  .nb-stage { top: 0; bottom: 84px; right: 112px; touch-action: none; }
  .nb-readbar { bottom: 40px; right: 112px; height: 44px; padding: 0 6px; gap: 5px; }
  .nb-readbar-label, .nb-readbar-fb { display: none; }
  .nb-readbar-input { width: 96px; font-size: 12px; padding: 3px 5px; }
  .nb-action { padding: 4px 8px; font-size: 11px; }
  .nb-toolbar { right: 112px; height: 40px; padding: 0 6px; }
  .nb-tool-left { display: none; }
  .nb-tool-stat { font-size: 11px; }
  .nb-palette { top: 30px; width: 112px; padding: 4px 3px 40px; gap: 3px; }
  .nb-card { min-height: 46px; padding: 2px 1px; }
  .nb-card img { width: 22px; height: 22px; }
  .nb-card span:last-child { font-size: 8px; }
  .nb-toast { bottom: 96px; font-size: 12px; padding: 5px 10px; }
}
`}</style>
    </div>
  )
}
