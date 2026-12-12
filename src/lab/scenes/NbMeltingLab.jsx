import { useEffect, useMemo, useRef, useState } from 'react'
import NbConfRenderer from './NbConfRenderer'
import { playStopwatchTick, primeStopwatchAudio } from '../audio/stopwatchTick'

import standConf from '../../assets/nb/conf/Brandreth_table_B_conf.json'
import burnerConf from '../../assets/nb/conf/Bunsena6f0c02e1c824dbaf0f2953e82bd02c2_conf.json'
import burnerGapConf from '../../assets/nb/conf/BunsenGap_conf.json'
import gauzeConf from '../../assets/nb/conf/Gauze_with_asbestos_conf.json'
import waterConf from '../../assets/nb/conf/Cold_water_conf.json'
import paraffinConf from '../../assets/nb/conf/Paraffin_conf.json'
import waveConf from '../../assets/nb/conf/WaveWithBarda23c71b8dc0a45c3f5a57ae6c64aafa_conf.json'
import boardConf from '../../assets/nb/conf/BoardWithHole_conf.json'
import dishConf from '../../assets/nb/conf/CombustionDish_conf.json'
import timerConf from '../../assets/nb/conf/ComTimerNew_conf.json'
import matchConf from '../../assets/nb/conf/Match_conf.json'
import sensorConf from '../../assets/nb/conf/SensorTemperature_conf.json'

import iconCold from '../../assets/nb/icon256/4/Cold_water.png'
import iconHot from '../../assets/nb/icon256/4/Hot_water.png'
import iconThermometer from '../../assets/nb/icon256/4/Thermometer.png'
import iconMatch from '../../assets/nb/icon256/4/Match.png'
import iconDish from '../../assets/nb/icon256/4/CombustionDish.png'
import sensorIcon from '../../assets/nb/frames/SensorTemperature/SensorTemperature_温度传感器a.png.png'
import boardIcon from '../../assets/nb/frames/BoardWithHole/BoardWithHole_前.png.png'
import burnerIcon from '../../assets/nb/frames/Bunsen/Bunsen_酒精灯.png.png'
import paraffinParticles from '../../assets/nb/frames/Paraffin/Paraffin_Bitmap_61.png'
import waveParticles from '../../assets/nb/frames/WaveWithBar/WaveWithBar_Bitmap_61.png'
import sampleTube from '../../assets/nb/frames/Paraffin/Paraffin_试管_qc.png.png'

const SCALE = 0.62
const WORLD_X = x => (x + 1600) * SCALE
const WORLD_Y = y => (y + 600) * SCALE

const emptyInstall = () => ({
  burner: [false, false],
  beaker: [false, false],
  measure: [false, false],
})

const initialSim = {
  t: 0,
  bathP: 20,
  bathW: 20,
  paraffin: 20,
  wave: 20,
  waveMelt: 0,
}

// 器材卡：名称统一走中文，NB 原站的英文名与 VIP 角标不再透出给学生
const cards = [
  { id: 'cold', name: '冷水烧杯', icon: iconCold },
  { id: 'hot', name: '热水烧杯', icon: iconHot },
  { id: 'thermometer', name: '玻璃温度计', icon: iconThermometer },
  { id: 'sensor', name: '温度传感器', icon: sensorIcon },
  { id: 'cardboard', name: '带孔硬纸板', icon: boardIcon },
  { id: 'dish', name: '燃烧皿', icon: iconDish },
  { id: 'burner', name: '酒精灯', icon: burnerIcon },
  { id: 'match', name: '火柴', icon: iconMatch },
]

// 隐藏节点数组提到模块作用域：每次渲染新建数组会让 NbConfRenderer 的 memo 失效
const HIDDEN_STAND = ['3.0', '1.1', '1.2', 'shang'] // shang = 素材自带的顶部横杆，改为自绘（横杆末端一个铁环吊温度计）
const HIDDEN_WATER = ['sanMC']
const HIDDEN_SAMPLE = ['tes', 'thermometer', 'zoom', 'zoom2', 'bg2']
const HIDDEN_MEASURE = [...HIDDEN_SAMPLE, 'alphaSP']
// 秒表自带的引线节点（原站在左上方，我们的秒表贴着舞台左缘，会画出屏）
const HIDDEN_TIMER = ['0.0', 'tline', 'miao', 'fen'] // 0.1 秒针 / 0.4 分针改用自绘指针，才能真转

const rigs = [
  {
    key: 'paraffin',
    label: '石蜡',
    stand: -1080,
    burner: -1079,
    gauze: -1080,
    water: -1080,
    sample: -901,
    conf: paraffinConf,
    atlas: 'Paraffin',
  },
  {
    key: 'wave',
    label: '海波',
    stand: -529,
    burner: -528,
    gauze: -529,
    water: -529,
    sample: -349,
    conf: waveConf,
    atlas: 'WaveWithBar',
  },
]

// 温度计刻度固定 0~100 ℃，读数由红色液柱和指针给出，避免刻度整组跳动
const LENS_TICKS = [0, 20, 40, 60, 80, 100]

function clamp100(value) {
  return Math.max(0, Math.min(100, value))
}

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

function SampleLens({ kind, temp, melt }) {
  const waveMelted = kind === 'wave' && melt >= 18
  const paraffinMelted = kind === 'paraffin' && temp >= 70
  const melting = kind === 'wave' ? melt > 0 && melt < 18 : temp >= 40
  return (
    <div className="nb-lens nb-sample-lens">
      <img className="nb-lens-tube" src={sampleTube} alt="" />
      {!waveMelted && !paraffinMelted && (
        <img
          className={`nb-lens-particles ${kind} ${melting ? 'is-melting' : ''}`}
          src={kind === 'wave' ? waveParticles : paraffinParticles}
          alt=""
        />
      )}
      {(waveMelted || paraffinMelted) && <div className="nb-lens-liquid" />}
    </div>
  )
}

/* 温度计照 NB：被顶部十字夹夹住、垂直悬垂，管身垂进试管；拖动只改浸入深度，夹子不动 */
const THERMO_TOP = -412 // 顶部夹持点（世界 y）
const THERMO_H = 388 // 管身总高
const THERMO_SCALE_BOTTOM = 24 // 0℃ 距管底
const THERMO_SCALE_TOP = 34 // 100℃ 距管顶
const THERMO_SCALE_H = THERMO_H - THERMO_SCALE_BOTTOM - THERMO_SCALE_TOP

const THERMO_TICKS = Array.from({ length: 51 }, (_, i) => i * 2) // 0,2,…,100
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

/* 顶部十字夹：横杆末端一个黑铁环，温度计顶端的挂钩就吊在环里（夹子固定，管子上下滑） */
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

export default function NbMeltingLab() {
  const [heating, setHeating] = useState(false)
  const [lit, setLit] = useState([false, false])
  const [lampState, setLampState] = useState(['capped', 'capped'])
  const lampStateRef = useRef(['capped', 'capped'])
  const [matchLit, setMatchLit] = useState(false)
  const [striking, setStriking] = useState(false)
  const [beakerTemp, setBeakerTemp] = useState([20, 20])
  const [measure, setMeasure] = useState('thermometer')
  const [cardboard, setCardboard] = useState(false)
  const [burningDish, setBurningDish] = useState(false)
  const [installed, setInstalled] = useState(emptyInstall)
  const [sim, setSim] = useState(initialSim)
  const [sw, setSw] = useState({ t: 0, running: false })
  const [records, setRecords] = useState([])
  const [tableOpen, setTableOpen] = useState(false)
  const [toast, setToast] = useState('')
  const lastRecordRef = useRef(0)
  const toastTimer = useRef(null)
  const strikeTimer = useRef(null)
  const matchBurnTimer = useRef(null)
  const litRef = useRef([false, false])
  const lastTickRef = useRef(-1)
  const swBaseRef = useRef(0) // 秒表起表时的读数（秒），用于 wall clock 续算

  // ── 场景内拖动：铁架台整套、秒表、火柴盒、燃烧皿、温度计浸入深度 ──
  const [offsets, setOffsets] = useState({})
  const [draggingId, setDraggingId] = useState(null)
  const offsetsRef = useRef({})
  const suppressClickRef = useRef(0)

  // ── 舞台自适应：手机横屏时舞台只有 200 多高，整套装置按原尺寸画会只剩局部，
  //    这里量出装置实际占的框，等比缩进舞台并居中；桌面高度足够时 k=1 完全不变 ──
  const stageRef = useRef(null)
  const worldRef = useRef(null)
  const fitRef = useRef(1)
  const viewRef = useRef({ sw: 0, sh: 0, cw: 0, ch: 0, k: 1, x0: 0, y0: 0 })
  const panRef = useRef({ x: 0, y: 0 })
  const panDragRef = useRef(null)

  /* 手机：按住舞台空白处拖动查看整个装置（缩放兜底到 0.5 后装置会比舞台大） */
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
      try { stage.releasePointerCapture(e.pointerId) } catch { /* 已经释放过 */ }
    }
  }

  useEffect(() => {
    const stage = stageRef.current
    const world = worldRef.current
    if (!stage || !world) return undefined

    /* 手机上舞台只有两百来像素高，整幅装置等比塞进去会把器材缩成蚂蚁（酒精灯只剩二十几像素）。
       所以手机端保留一个最小缩放，装不下时按住空白处平移查看；桌面端仍然纯粹按 fit。 */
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
      /* 世界层里的器材都是绝对定位，外层容器本身是 0×0，只能量它们的子节点 */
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
      /* 手机端兜底缩放：宁可让装置超出去、靠平移看，也不把器材缩到认不出 */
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
    /* 器材位图是后加载的，加载完尺寸才准；手机上网络慢，位图可能一两秒后才到，
       量早了会把包围盒算小 → 秒表/灯帽这类边上的器材被裁到舞台外面。 */
    let settle = 0
    const relayoutSoon = () => {
      clearTimeout(settle)
      settle = setTimeout(layout, 120)
    }
    const timers = [260, 900, 1800, 3000, 4500].map(t => setTimeout(layout, t))
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(relayoutSoon) : null
    if (ro) ro.observe(stage)
    /* 阶段内 <img> 加载完成事件不冒泡，只能靠捕获阶段接住 */
    const onImgLoad = (e) => { if (e.target && e.target.tagName === 'IMG') relayoutSoon() }
    stage.addEventListener('load', onImgLoad, true)
    /* 器材被拖到新位置后包围盒也变了，拖完重新量一次 */
    const onPointerUp = () => relayoutSoon()
    stage.addEventListener('pointerup', onPointerUp)
    window.addEventListener('resize', relayoutSoon)
    window.addEventListener('orientationchange', relayoutSoon)
    window.addEventListener('load', relayoutSoon)
    return () => {
      timers.forEach(clearTimeout)
      clearTimeout(settle)
      if (ro) ro.disconnect()
      stage.removeEventListener('load', onImgLoad, true)
      stage.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('resize', relayoutSoon)
      window.removeEventListener('orientationchange', relayoutSoon)
      window.removeEventListener('load', relayoutSoon)
    }
  }, [installed, measure, cardboard, burningDish])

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
      // 拖动结束后立刻松手不算点击，避免"拖火柴盒顺手划了一根"
      if (moved) suppressClickRef.current = Date.now() + 260
      setDraggingId(null)
      // 烧杯／酒精灯靠近原位时自动吸附回支架
      if (moved && (id.startsWith('beaker:') || id.startsWith('lamp:'))) {
        const cur = offsetsRef.current[id] || { x: 0, y: 0 }
        if (Math.abs(cur.x) < 48 && Math.abs(cur.y) < 72) {
          offsetsRef.current = { ...offsetsRef.current, [id]: { x: 0, y: 0 } }
          setOffsets(offsetsRef.current)
          showToast(id.startsWith('beaker:') ? '烧杯已吸附到石棉网上' : '酒精灯已吸附到支架底座')
        } else {
          showToast(id.startsWith('beaker:') ? '烧杯离开了石棉网，这台水浴暂停升温' : '酒精灯离开了烧杯下方，这台水浴暂停升温')
        }
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const offOf = id => offsets[id] || { x: 0, y: 0 }
  const rigOff = key => offOf(`rig:${key}`)
  const probeOff = key => offOf(`probe:${key}`)
  const beakerOff = key => offOf(`beaker:${key}`)
  const lampOff = key => offOf(`lamp:${key}`)

  function showToast(msg) {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2200)
  }

  /* 停火：加热与秒表必须一起停，否则「温度不涨了但表还在跑」，数据表时间就和实验对不上 */
  function stopHeating() {
    setHeating(false)
    setSw(prev => ({ ...prev, running: false }))
  }

  /* 清零：换水、重置都走这里，保证秒表读数、自动记录计数、表数据一起归零 */
  function clearRun() {
    swBaseRef.current = 0
    lastTickRef.current = -1
    lastRecordRef.current = 0
    setSw({ t: 0, running: false })
    setRecords([])
  }

  function resetAll() {
    clearTimeout(strikeTimer.current)
    clearTimeout(matchBurnTimer.current)
    setHeating(false)
    litRef.current = [false, false]
    setLit([false, false])
    lampStateRef.current = ['capped', 'capped']
    setLampState(['capped', 'capped'])
    setMatchLit(false)
    setStriking(false)
    setBeakerTemp([20, 20])
    setMeasure('thermometer')
    setCardboard(false)
    setBurningDish(false)
    setInstalled(emptyInstall())
    setSim(initialSim)
    clearRun()
    setTableOpen(false)
    offsetsRef.current = {}
    setOffsets({})
    setDraggingId(null)
  }

  useEffect(() => {
    document.addEventListener('nb-melting-reset', resetAll)
    return () => {
      document.removeEventListener('nb-melting-reset', resetAll)
      clearTimeout(strikeTimer.current)
      clearTimeout(matchBurnTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!heating) return undefined
    let last = performance.now()
    const timer = setInterval(() => {
      /* 用真实经过时间算 dt：定时器被节流时不会再越走越慢 */
      const now = performance.now()
      const dt = Math.max(0, Math.min(0.5, (now - last) / 1000))
      last = now
      const lid = cardboard ? 1.12 : 1
      // 器材被拖离工位就不传热（NB 的物理：烧杯不在石棉网上、或酒精灯不在烧杯下方）
      const placed = key => {
        const b = offsetsRef.current[`beaker:${key}`] || { x: 0, y: 0 }
        const l = offsetsRef.current[`lamp:${key}`] || { x: 0, y: 0 }
        return Math.abs(b.x) < 52 && Math.abs(b.y) < 76 && Math.abs(l.x) < 52 && Math.abs(l.y) < 90
      }
      setSim(prev => {
        const next = { ...prev }
        next.t = +(prev.t + dt).toFixed(1)
        if (lit[0] && placed('paraffin')) {
          next.bathP = Math.min(100, prev.bathP + 1.45 * lid * dt)
          // 水浴→试管的传热按指数趋近，时间常数约 5 s；原来 0.095/0.1s 相当于 0.5 s 就烧到熔点
          next.paraffin = Math.min(prev.paraffin + (next.bathP - prev.paraffin) * 0.02 * lid, next.bathP)
        }
        if (lit[1] && placed('wave')) {
          next.bathW = Math.min(100, prev.bathW + 1.45 * lid * dt)
          if (prev.wave < 48) {
            next.wave = prev.wave + (next.bathW - prev.wave) * 0.02 * lid
          } else if (prev.waveMelt < 18) {
            next.wave = 48
            next.waveMelt = prev.waveMelt + dt
          } else {
            next.wave = prev.wave + (next.bathW - prev.wave) * 0.018 * lid
          }
          next.wave = Math.min(next.wave, next.bathW)
        }
        return next
      })
    }, 100)
    return () => clearInterval(timer)
  }, [heating, cardboard, lit])

  // 秒表自己走针：点表冠开始/停止；开始加热时自动起表，暂停加热自动停表
  // 用 wall clock 算读数，避免 interval 被渲染拖慢后时间越走越少
  useEffect(() => {
    if (!sw.running) return undefined
    const startedAt = performance.now() - swBaseRef.current * 1000
    const id = setInterval(() => {
      const t = +((performance.now() - startedAt) / 1000).toFixed(1)
      setSw(prev => ({ ...prev, t }))
    }, 100)
    /* 走针声单独按「整秒」对齐排程，不再跟着 100ms 的显示定时器抖；
       奇偶秒高低相间，才像秒表的"嘀—嗒" */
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

  useEffect(() => {
    if (!heating || !sw.running) return
    /* 表里的时间一律取秒表读数（学生看到的那只表），每满 5 s 自动记一行 */
    const due = Math.floor(sw.t / 5)
    if (due >= 1 && due > lastRecordRef.current) {
      lastRecordRef.current = due
      setRecords(prev => [...prev, { t: due * 5, paraffin: sim.paraffin, wave: sim.wave }])
    }
  }, [sw.t, sw.running, heating, sim.paraffin, sim.wave])

  function selectCard(id) {
    if (id === 'cold' || id === 'hot') {
      const waterTemp = id === 'hot' ? 80 : 20
      const waterLabel = id === 'hot' ? '热水' : '冷水'
      const beakerIndex = installed.beaker.findIndex(value => !value)
      stopHeating()
      /* 换水＝重新起一轮：秒表与数据表一起归零，单只换水和整套换水行为一致 */
      clearRun()
      if (beakerIndex >= 0) {
        setInstalled(prev => ({
          ...prev,
          beaker: prev.beaker.map((value, index) => (index === beakerIndex ? true : value)),
        }))
        setBeakerTemp(prev => prev.map((value, index) => (index === beakerIndex ? waterTemp : value)))
        setSim(prev => ({
          ...prev,
          [beakerIndex === 0 ? 'bathP' : 'bathW']: waterTemp,
          [beakerIndex === 0 ? 'paraffin' : 'wave']: waterTemp,
        }))
        showToast(`${beakerIndex + 1}号烧杯已放上石棉网，水温 ${waterTemp} ℃，计时与数据表已清零`)
      } else {
        // 两只烧杯都在位：这次点击是"整套换水"，水温必须真的改变，数据从头记
        setBeakerTemp([waterTemp, waterTemp])
        setSim({ ...initialSim, bathP: waterTemp, bathW: waterTemp, paraffin: waterTemp, wave: waterTemp })
        showToast(`两套烧杯已换成${waterLabel}（${waterTemp} ℃），计时与数据表已清零`)
      }
      return
    }
    if (id === 'thermometer' || id === 'sensor') {
      const measureIndex = installed.measure.findIndex(value => !value)
      setMeasure(id)
      if (measureIndex >= 0) {
        setInstalled(prev => ({
          ...prev,
          measure: prev.measure.map((value, index) => (index === measureIndex ? true : value)),
        }))
        showToast(`${measureIndex + 1}号${id === 'thermometer' ? '玻璃温度计' : '温度传感器'}已插入试管`)
      } else {
        showToast(id === 'thermometer' ? '两套测量工具已切换为玻璃温度计' : '两套测量工具已切换为温度传感器')
      }
      return
    }
    if (id === 'cardboard') {
      setCardboard(v => !v)
      showToast(cardboard ? '已取走带孔硬纸板' : '已盖上带孔硬纸板')
      return
    }
    if (id === 'dish') {
      setBurningDish(v => !v)
      showToast(burningDish ? '已收起燃烧皿' : '已放入燃烧皿')
      return
    }
    if (id === 'burner') {
      const burnerIndex = installed.burner.findIndex(value => !value)
      if (burnerIndex < 0) {
        showToast('两台酒精灯均已安装')
        return
      }
      setInstalled(prev => ({
        ...prev,
        burner: prev.burner.map((value, index) => (index === burnerIndex ? true : value)),
      }))
      showToast(`${burnerIndex + 1}号酒精灯已放到支架底座中央`)
      return
    }
    if (id === 'match') {
      if (Date.now() < suppressClickRef.current) return
      strikeMatch()
    }
  }

  function strikeMatch() {
    if (!installed.burner.every(Boolean)) {
      showToast('请先将两台酒精灯安装到底座中央')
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
        if (!litRef.current.some(Boolean)) showToast('火柴已燃尽，请重新划一根火柴')
      }, 14000)
    }, 520)
  }

  function tapLamp(index) {
    if (Date.now() < suppressClickRef.current) return
    if (!installed.burner[index]) {
      showToast(`请先安装${index + 1}号酒精灯`)
      return
    }
    // 真实操作顺序：取灯帽 → 点燃灯芯 → 用灯帽盖灭
    const state = lampStateRef.current[index]
    if (state === 'capped') {
      const next = lampStateRef.current.map((v, i) => (i === index ? 'open' : v))
      lampStateRef.current = next
      setLampState(next)
      showToast(`已取下${index + 1}号酒精灯灯帽，点击灯芯点燃`)
      return
    }
    if (state === 'lit') {
      const next = lampStateRef.current.map((v, i) => (i === index ? 'capped' : v))
      lampStateRef.current = next
      setLampState(next)
      litRef.current = next.map(v => v === 'lit')
      setLit(litRef.current)
      /* 一盏不剩就同时停表和停火，别让表空跑 */
      if (!litRef.current.some(Boolean)) stopHeating()
      showToast(`用灯帽盖灭${index + 1}号酒精灯`)
      return
    }
    // open：需要燃着的火柴
    if (!matchLit) {
      showToast('请先把火柴划燃，再点酒精灯')
      return
    }
    const next = lampStateRef.current.map((v, i) => (i === index ? 'lit' : v))
    lampStateRef.current = next
    setLampState(next)
    litRef.current = next.map(v => v === 'lit')
    setLit(litRef.current)
    if (litRef.current.every(Boolean)) {
      setMatchLit(false)
      clearTimeout(matchBurnTimer.current)
      showToast('两台酒精灯都已点燃，可以开始加热')
    } else {
      showToast(`${index + 1}号酒精灯已点燃`)
    }
  }

  const allInstalled = Object.values(installed).every(part => part.every(Boolean))

  function toggleHeating() {
    if (!allInstalled) {
      showToast('请先完成两台酒精灯、两套烧杯和两支温度计的搭建')
      return
    }
    if (!lit.some(Boolean)) {
      showToast('请先划燃火柴点燃酒精灯')
      return
    }
    const next = !heating
    setHeating(next)
    if (next) {
      swBaseRef.current = sw.t
      lastTickRef.current = Math.floor(sw.t + 1e-6)
    }
    setSw(prev => ({ ...prev, running: next }))
  }

  // 秒表：点一下开始，再点一下停止（对应 NB 里按表冠计时）
  function toggleStopwatch() {
    if (Date.now() < suppressClickRef.current) return
    primeStopwatchAudio() // 在用户手势里唤醒音频，手机才不会前几秒哑掉
    playStopwatchTick(true)
    if (!sw.running) {
      swBaseRef.current = sw.t
      lastTickRef.current = Math.floor(sw.t + 1e-6)
    }
    setSw(prev => ({ ...prev, running: !prev.running }))
    showToast(sw.running ? '秒表已停止计时' : '秒表开始计时')
  }

  function manualRecord() {
    const t = +sw.t.toFixed(1)
    setRecords(prev => {
      const row = { t, paraffin: sim.paraffin, wave: sim.wave }
      const last = prev[prev.length - 1]
      /* 同一时刻连点两次不写重复行，只更新最后一行读数 */
      if (last && Math.abs(last.t - t) < 0.2) return [...prev.slice(0, -1), row]
      return [...prev, row]
    })
    showToast('已记录当前温度')
  }

  const paraffinFrame = Math.min(25, Math.max(0, Math.floor((sim.paraffin - 20) / 2.5)))
  const waveFrame = sim.waveMelt >= 18 ? 26 : Math.min(25, Math.floor((sim.waveMelt / 18) * 25))
  const sampleMovies = useMemo(() => ({
    paraffin: { pao: String(paraffinFrame) },
    wave: { pao: String(waveFrame) },
  }), [paraffinFrame, waveFrame])

  return (
    <div className="nb-lab">
      <div className="nb-topbar">
        <div className="nb-title">研究固体熔化时温度的变化规律</div>
        <button className="nb-table-button" onClick={() => setTableOpen(v => !v)}>▦ Table</button>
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
            x={-1344}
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
              title={sw.running ? '点击停止计时（按住可拖动）' : '点击开始计时（按住可拖动）'}
            />
            <div className="nb-digital-time"><span>{sw.t.toFixed(1)}</span> s</div>
          </WorldItem>

          <WorldItem
            x={-850}
            y={250}
            zIndex={10}
            dataItem="match"
            off={offOf('match')}
            onPointerDown={e => beginDrag(e, 'match', { minX: -700, maxX: 760, minY: -430, maxY: 300 })}
            className={`nb-match-box nb-draggable${installed.burner.every(Boolean) ? ' is-ready' : ''} ${striking ? ' is-striking' : ''} ${matchLit ? ' is-lit' : ''}${draggingId === 'match' ? ' is-dragging' : ''}`}
            title="拖动火柴盒"
          >
            <button type="button" onClick={() => selectCard('match')} aria-label="划火柴">
              <span className="nb-match-flame" />
              <NbConfRenderer conf={matchConf} atlas="Match" />
            </button>
          </WorldItem>

          {rigs.map(rig => (
            <WorldItem
              key={`stand-${rig.key}`}
              x={rig.stand}
              y={-111}
              zIndex={3}
              dataItem={`stand:${rig.key}`}
              off={rigOff(rig.key)}
              className={draggingId === `rig:${rig.key}` ? 'is-dragging' : ''}
            >
              <div className="nb-vertical-rod" />
              <div className="nb-stand-renderer">
                <NbConfRenderer conf={standConf} atlas="Brandreth_table_B" hiddenNodes={HIDDEN_STAND} />
              </div>
              {/* 拖动把手：立杆与底座（NB 里就是抓着铁架台挪位置） */}
              <div
                className="nb-stand-grab nb-grab-rod"
                onPointerDown={e => beginDrag(e, `rig:${rig.key}`, { minX: -430, maxX: 430, minY: -120, maxY: 260 })}
                title="拖动铁架台（整套器材一起移动）"
              />
              <div
                className="nb-stand-grab nb-grab-base"
                onPointerDown={e => beginDrag(e, `rig:${rig.key}`, { minX: -430, maxX: 430, minY: -120, maxY: 260 })}
              />
            </WorldItem>
          ))}

          {rigs.map(rig => (
            <WorldItem key={`gauze-${rig.key}`} x={rig.gauze} y={4} zIndex={4} dataItem={`gauze:${rig.key}`} off={rigOff(rig.key)}>
              <NbConfRenderer conf={gauzeConf} atlas="Gauze_with_asbestos" />
            </WorldItem>
          ))}

          {rigs.map((rig, rigIndex) => (
            <WorldItem
              key={`burner-${rig.key}`}
              x={rig.stand}
              y={129}
              zIndex={5}
              dataItem={`burner:${rig.key}`}
              off={{ x: rigOff(rig.key).x + lampOff(rig.key).x, y: rigOff(rig.key).y + lampOff(rig.key).y }}
              onPointerDown={installed.burner[rigIndex]
                ? e => beginDrag(e, `lamp:${rig.key}`, { minX: -320, maxX: 320, minY: -150, maxY: 230 })
                : null}
              className={`nb-draggable${draggingId === `lamp:${rig.key}` ? ' is-dragging' : ''}`}
              title={installed.burner[rigIndex] ? '拖动酒精灯（拖离烧杯下方即停止传热）' : ''}
            >
              {!installed.burner[rigIndex] && <div className="nb-burner-target"><span>{rigIndex + 1}号酒精灯</span></div>}
              {installed.burner[rigIndex] && (
                <>
                  {/* 素材里酒精灯只有 135px，按世界坐标缩完只剩三十几像素，手机上几乎看不见；
                      这里以「灯底」为原点整体放大，和烧杯/铁架台的比例才对得上 */}
                  <div className="nb-burner-visual">
                    <NbConfRenderer conf={burnerConf} atlas="Bunsen" />
                    <div className={`nb-burner-gap${lampState[rigIndex] !== 'capped' ? ' is-open' : ''}`}>
                      <NbConfRenderer conf={burnerGapConf} atlas="BunsenGap" />
                    </div>
                    {lit[rigIndex] && <div className="nb-flame" />}
                  </div>
                  <button
                    type="button"
                    className={`nb-lamp-hit${lit[rigIndex] ? ' is-lit' : ''}`}
                    onClick={() => tapLamp(rigIndex)}
                    aria-label={`${rigIndex + 1}号酒精灯`}
                    title={lit[rigIndex] ? '点击用灯帽盖灭' : '点击点燃灯芯'}
                  />
                </>
              )}
            </WorldItem>
          ))}

          {rigs.map((rig, rigIndex) => (
            <WorldItem
              key={`water-${rig.key}`}
              x={rig.stand}
              y={-84}
              zIndex={6}
              dataItem={`water:${rig.key}`}
              off={{ x: rigOff(rig.key).x + beakerOff(rig.key).x, y: rigOff(rig.key).y + beakerOff(rig.key).y }}
              onPointerDown={installed.beaker[rigIndex]
                ? e => beginDrag(e, `beaker:${rig.key}`, { minX: -320, maxX: 320, minY: -150, maxY: 230 })
                : null}
              className={`nb-draggable${draggingId === `beaker:${rig.key}` ? ' is-dragging' : ''}`}
              title={installed.beaker[rigIndex] ? '拖动烧杯（拖离石棉网即停止升温）' : ''}
            >
              {!installed.beaker[rigIndex] && <div className="nb-beaker-target"><span>{rigIndex + 1}号烧杯</span></div>}
              {installed.beaker[rigIndex] && (
                <>
                  <NbConfRenderer conf={waterConf} atlas="Cold_water" hiddenNodes={HIDDEN_WATER} />
                  <div className={`nb-water-fill${beakerTemp[rigIndex] >= 60 ? ' is-hot' : ''}`} />
                  {cardboard && (
                    <div className="nb-board-wrap">
                      <NbConfRenderer conf={boardConf} atlas="BoardWithHole" />
                    </div>
                  )}
                </>
              )}
            </WorldItem>
          ))}

          {rigs.map((rig, rigIndex) => installed.beaker[rigIndex] && (
            <WorldItem
              key={`sample-${rig.key}`}
              x={rig.stand}
              y={-84}
              zIndex={8}
              dataItem={`sample:${rig.key}`}
              className="nb-rig"
              dataTemp={rig.key === 'paraffin' ? sim.paraffin.toFixed(1) : sim.wave.toFixed(1)}
              off={rigOff(rig.key)}
              title="试管夹在十字夹上，随铁架台一起移动"
            >
              <span className="nb-rig-label">{rig.label}</span>
              {!installed.measure[rigIndex] && <div className="nb-measure-target"><span>{rigIndex + 1}号温度计</span></div>}
              {installed.measure[rigIndex] && measure === 'thermometer' && (
                <ThermometerLens temp={rig.key === 'paraffin' ? sim.paraffin : sim.wave} />
              )}
              {installed.measure[rigIndex] && measure === 'sensor' && (
                <div className="nb-lens nb-digital-lens">
                  <strong>{(rig.key === 'paraffin' ? sim.paraffin : sim.wave).toFixed(1)}</strong>
                  <span>℃</span>
                </div>
              )}
              {installed.measure[rigIndex] && (
                <SampleLens
                  kind={rig.key}
                  temp={rig.key === 'paraffin' ? sim.paraffin : sim.wave}
                  melt={sim.waveMelt}
                />
              )}
              <NbConfRenderer
                conf={rig.conf}
                atlas={rig.atlas}
                hiddenNodes={HIDDEN_MEASURE}
                selectedMovies={rig.key === 'paraffin' ? sampleMovies.paraffin : sampleMovies.wave}
                className="nb-main-sample-conf"
              />
              {measure === 'sensor' && (
                <div className="nb-sensor-conf">
                  <NbConfRenderer conf={sensorConf} atlas="SensorTemperature" />
                </div>
              )}
            </WorldItem>
          ))}

          {/* 温度计：照 NB 由顶部十字夹夹住、垂直悬垂进试管，可上下拖调整浸入深度 */}
          {rigs.map((rig, rigIndex) => installed.measure[rigIndex] && measure === 'thermometer' && (
            <WorldItem
              key={`clamp-${rig.key}`}
              x={rig.stand}
              y={THERMO_TOP}
              zIndex={9}
              dataItem={`clamp:${rig.key}`}
              off={rigOff(rig.key)}
            >
              <ThermoClamp />
            </WorldItem>
          ))}
          {rigs.map((rig, rigIndex) => installed.measure[rigIndex] && measure === 'thermometer' && (
            <WorldItem
              key={`thermo-${rig.key}`}
              x={rig.stand}
              y={THERMO_TOP}
              zIndex={10}
              dataItem={`thermo:${rig.key}`}
              off={{ x: rigOff(rig.key).x, y: rigOff(rig.key).y + probeOff(rig.key).y }}
            >
              <HangingThermometer
                temp={rig.key === 'paraffin' ? sim.paraffin : sim.wave}
                dragging={draggingId === `probe:${rig.key}`}
                onPointerDown={e => beginDrag(e, `probe:${rig.key}`, { vertical: true, minY: -70, maxY: 96 })}
              />
            </WorldItem>
          ))}

          {burningDish && (
            <WorldItem
              x={-760}
              y={-20}
              zIndex={7}
              dataItem="dish"
              off={offOf('dish')}
              onPointerDown={e => beginDrag(e, 'dish', { minX: -700, maxX: 700, minY: -420, maxY: 300 })}
              className={`nb-draggable${draggingId === 'dish' ? ' is-dragging' : ''}`}
              title="拖动燃烧皿"
            >
              <NbConfRenderer conf={dishConf} atlas="CombustionDish" />
              <div className="nb-dish-hit" />
            </WorldItem>
          )}
        </div>
      </div>

      <div className="nb-toolbar">
        <div className="nb-tool-left">
          <span className="nb-tool-name">热学</span>
          <span className="nb-tool-hint">划火柴 → 点酒精灯 → 开始加热；重置请用顶部按钮</span>
        </div>
        <div className="nb-tool-actions">
          <button className="nb-action" onClick={toggleHeating}>{heating ? '暂停加热' : '开始加热'}</button>
          <button className="nb-action" onClick={manualRecord}>记录一次</button>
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

      {tableOpen && (
        <div className="nb-table-modal">
          <div className="nb-table-head">
            <strong>实验数据记录表</strong>
            <button onClick={() => setTableOpen(false)}>×</button>
          </div>
          <table>
            <thead>
              <tr><th>时间 / s</th><th>石蜡温度 / ℃</th><th>海波温度 / ℃</th></tr>
            </thead>
            <tbody>
              {records.length === 0 && <tr><td colSpan={3}>暂无记录，开始加热后每 5 秒自动记录</td></tr>}
              {records.map((r, i) => (
                <tr key={`${r.t}-${i}`}>
                  <td>{Number(r.t).toFixed(1)}</td>
                  <td>{r.paraffin.toFixed(1)}</td>
                  <td>{r.wave.toFixed(1)}</td>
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
/* 试管/样品层只是展示：指针事件透下去，抓杯身不会再拖走整套铁架台 */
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
/* 镜头往右让开试管/烧杯，整体缩到 8 成，避免大白圆盘糊住器材 */
.nb-temp-lens, .nb-digital-lens { width: 230px; height: 230px; left: 148px; top: -256px; transform: scale(.8); transform-origin: 50% 50%; }
.nb-sample-lens { width: 205px; height: 205px; left: 176px; top: 110px; transform: scale(.74); transform-origin: 50% 50%; }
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
.nb-lens-tube { position: absolute; left: 50%; top: 24px; height: 150px; transform: translateX(-50%); }
.nb-lens-particles { position: absolute; left: 50%; bottom: 34px; width: 74px; height: 84px; object-fit: contain; transform: translateX(-50%); }
.nb-lens-particles.wave { filter: drop-shadow(0 0 2px rgba(80,80,80,.65)); }
.nb-lens-particles.is-melting { opacity: .72; transform: translateX(-50%) scale(.92); }
.nb-lens-liquid { position: absolute; left: 50%; bottom: 32px; width: 58px; height: 72px; transform: translateX(-50%); background: rgba(180,210,235,.55); border: 1px solid rgba(100,140,170,.5); border-radius: 20px 20px 30px 30px; }
.nb-main-sample-conf .nb-conf-node[data-node-path="5.1"] { top: -92px !important; }
/* 悬挂式温度计：玻璃管 + 固定刻度 + 红色液柱，顶端被十字夹夹住 */
.nb-hang-thermometer { position: absolute; left: -14px; top: 0; width: 28px; height: 388px; cursor: ns-resize; }
.nb-hang-thermometer:hover .nb-hang-glass { border-color: rgba(210,235,250,.95); box-shadow: inset 0 0 5px rgba(255,255,255,.7), 0 0 6px rgba(140,200,240,.55); }
.nb-hang-hook { position: absolute; left: 50%; top: -8px; width: 15px; height: 20px; margin-left: -7.5px; border: 2.5px solid #ccd5db; border-radius: 50% / 60%; box-shadow: inset 0 0 2px rgba(255,255,255,.9), 0 1px 2px rgba(0,0,0,.45); }
.nb-hang-glass { position: absolute; left: 0; right: 0; top: 8px; bottom: 0; border: 1px solid rgba(150,170,185,.82); border-radius: 9px 9px 10px 10px / 14px 14px 12px 12px; background: linear-gradient(90deg, rgba(255,255,255,.26), rgba(232,244,250,.14) 46%, rgba(255,255,255,.3)); box-shadow: inset 0 0 5px rgba(255,255,255,.55), 0 0 4px rgba(0,0,0,.35); }
/* 刻度：0–100，细刻度每 2℃、主刻度每 10℃ 加长加深，每 20℃ 标数字（NB 同款排布） */
.nb-hang-tick { position: absolute; right: 2px; width: 6px; height: 1px; background: rgba(40,46,52,.66); }
.nb-hang-tick.is-major { width: 11px; height: 1.4px; background: rgba(28,33,38,.92); }
.nb-hang-num { position: absolute; left: 1.5px; width: 12px; font-size: 7.5px; line-height: 8px; text-align: left; color: #23282d; font-weight: 600; letter-spacing: -.2px; }
.nb-hang-red { position: absolute; left: 50%; bottom: 16px; width: 5px; border-radius: 2px; background: linear-gradient(180deg, #ff5c4c, #cf1616); transform: translateX(-50%); z-index: 2; }
.nb-hang-bulb { position: absolute; left: 50%; bottom: 2px; width: 16px; height: 18px; border-radius: 50%; transform: translateX(-50%); background: radial-gradient(circle at 35% 32%, #ff8080, #c81d1d 78%); z-index: 2; }
/* 顶部十字夹（固定，不随温度计滑动）：夹体 + 横杆 + 末端黑铁环 */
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
/* 秒表表盘的可拖区（秒表本体是 pointer-events:none 的位图） */
.nb-timer-hit { position: absolute; left: -168px; top: -300px; width: 336px; height: 392px; border-radius: 50%; cursor: pointer; z-index: 5; }
/* 秒表自绘指针：表盘圆心 (0,20) r≈150，小表盘圆心 (0,-55) */
.nb-timer-hands { position: absolute; left: 0; top: 20px; width: 0; height: 0; z-index: 4; pointer-events: none; }
.nb-timer-hand-sec { position: absolute; left: -2px; top: -132px; width: 4px; height: 148px; transform-origin: 50% 132px; border-radius: 2px; background: linear-gradient(180deg, #ef4433 0 88%, #b81c10 100%); box-shadow: 0 0 2px rgba(0,0,0,.45); }
.nb-timer-hand-min { position: absolute; left: -1.5px; top: -81px; width: 3px; height: 30px; transform-origin: 50% 26px; border-radius: 1.5px; background: linear-gradient(180deg, #e8483a, #a8170d); }
.nb-timer-hands::after { content: ''; position: absolute; left: -4px; top: -4px; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #6e747a, #23272b); }
.nb-dish-hit { position: absolute; left: -70px; top: -74px; width: 140px; height: 96px; cursor: grab; z-index: 2; }
.nb-world-item.is-dragging .nb-timer-hit, .nb-world-item.is-dragging .nb-stand-grab { cursor: grabbing; }
.nb-burner-target { left: -76px; top: -104px; width: 152px; height: 180px; }
.nb-beaker-target { left: -65px; top: -112px; width: 130px; height: 200px; }
.nb-measure-target { left: -14px; top: -180px; width: 28px; height: 200px; writing-mode: vertical-rl; }
.nb-rig-label { position: absolute; left: -80px; top: 286px; font-size: 14px; opacity: .8; letter-spacing: 2px; }
.nb-water-fill { position: absolute; left: -63px; top: -40px; width: 126px; height: 120px; border-radius: 6px 6px 30px 30px; overflow: hidden;
  background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(90deg, rgba(255,255,255,.34) 0 3px, rgba(255,255,255,0) 9px 88%, rgba(255,255,255,.26) 96%),
    linear-gradient(180deg, rgba(206,224,232,.20) 0%, rgba(178,204,216,.26) 48%, rgba(150,182,198,.30) 100%); }
.nb-water-fill::before { content: ''; position: absolute; left: -4%; top: -3px; width: 108%; height: 9px; border-radius: 50%; background: radial-gradient(ellipse at 50% 60%, rgba(255,255,255,.78), rgba(214,234,242,.40) 55%, rgba(214,234,242,0) 78%); }
.nb-water-fill::after { content: ''; position: absolute; left: 12px; top: 14px; width: 12px; height: 52px; border-radius: 50%; background: linear-gradient(180deg, rgba(255,255,255,.50), rgba(255,255,255,.04)); filter: blur(1px); }
.nb-water-fill.is-hot { background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(90deg, rgba(255,255,255,.32) 0 3px, rgba(255,255,255,0) 9px 88%, rgba(255,255,255,.24) 96%),
    linear-gradient(180deg, rgba(228,220,206,.20) 0%, rgba(206,196,180,.26) 48%, rgba(184,172,156,.30) 100%); }
.nb-board-wrap { position: absolute; left: -70px; top: -118px; }
.nb-lamp-hit { position: absolute; left: -84px; top: -105px; width: 168px; height: 182px; padding: 0; border: 0; border-radius: 12px; background: transparent; z-index: 15; cursor: pointer; }
/* 酒精灯素材只有 135px，按世界坐标缩完只剩三十几像素；以灯底为原点放大 2.3 倍 */
.nb-burner-visual { position: absolute; left: 0; top: 0; transform: scale(1.2); transform-origin: 0px 67px; z-index: 12; }
.nb-lamp-hit:hover { background: radial-gradient(ellipse 45% 40% at 50% 45%, rgba(255,214,120,.14), rgba(255,214,120,0) 72%); }
.nb-lamp-hit.is-lit { background: transparent; }
.nb-flame { position: absolute; left: -16px; top: -120px; width: 32px; height: 52px; background: radial-gradient(ellipse 50% 38% at 50% 76%, #fffdf0 0 30%, rgba(255,230,132,.94) 56%, rgba(255,172,52,.42) 82%, rgba(255,150,30,0) 90%), linear-gradient(to top, #ffab26 0%, #ff9616 42%, #ffc45a 72%, rgba(255,214,120,.55) 100%); border-radius: 50% 50% 44% 44% / 62% 62% 38% 38%; transform-origin: 50% 100%; filter: drop-shadow(0 0 6px rgba(255,160,45,.5)); z-index: 13; animation: nbFlicker .35s infinite alternate; }
.nb-burner-gap { position: absolute; left: 0; top: 0; transition: transform .32s cubic-bezier(.34,1.3,.64,1); z-index: 12; }
.nb-burner-gap.is-open { transform: translate(-116px, 26px); }
@keyframes nbFlicker { from { transform: scale(.96) rotate(-2deg); } to { transform: scale(1.05) rotate(2deg); } }
.nb-sensor-conf { position: absolute; left: 300px; top: -120px; transform: scale(.72); transform-origin: 0 0; }
.nb-sensor-probe { position: absolute; left: 40px; top: -120px; width: 120px; }
.nb-sensor-probe img { width: 100%; }
.nb-toolbar { position: absolute; left: 0; right: 190px; bottom: 0; height: 58px; background: #2b2e31; border-top: 1px solid #222; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; z-index: 18; }
.nb-tool-left { display: flex; gap: 14px; align-items: center; color: #ccc; font-size: 13px; }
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
@media (max-width: 1280px) { .nb-stage, .nb-toolbar { right: 160px; } .nb-palette { width: 160px; } .nb-card img { width: 44px; height: 44px; } }
@media (max-width: 1024px) { .nb-stage, .nb-toolbar { right: 132px; } .nb-palette { width: 132px; padding: 8px 5px; grid-template-columns: 1fr 1fr; gap: 5px; } .nb-card { min-height: 78px; padding: 4px; } .nb-card img { width: 36px; height: 36px; } .nb-card span:last-child { font-size: 9px; } .nb-sensor-conf { left: 250px; transform: scale(.58); } .nb-burner-gap.is-open { transform: translate(-96px, 26px); } }
/* 手机（真横屏 844×390 / 竖持强制横屏）：把整个实验压进可用高度，器材库与工具栏收窄，
   舞台里的装置由 layout() 等比缩放居中 */
@media (max-height: 560px), (max-width: 700px) {
  .nb-lab { min-height: 0; height: 100%; }
  .nb-topbar { height: 32px; }
  .nb-title { display: none; }
  .nb-table-button { top: 3px; right: 8px; padding: 2px 8px; font-size: 11px; }
  /* 手机上舞台吃满整块区域（标题栏、工具栏浮在上层），把可用高度从 211px 提到 287px */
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
}
`}</style>
    </div>
  )
}



