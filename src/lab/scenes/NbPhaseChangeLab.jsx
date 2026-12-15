import { Fragment, useEffect, useRef, useState } from 'react'
import NbConfRenderer from './NbConfRenderer'

import standConf from '../../assets/nb/conf/Brandreth_table_B_conf.json'
import burnerConf from '../../assets/nb/conf/Bunsena6f0c02e1c824dbaf0f2953e82bd02c2_conf.json'
import burnerGapConf from '../../assets/nb/conf/BunsenGap_conf.json'
import gauzeConf from '../../assets/nb/conf/Gauze_with_asbestos_conf.json'
import waterConf from '../../assets/nb/conf/Cold_water_conf.json'
import matchConf from '../../assets/nb/conf/Match_conf.json'
import { drawIodineHammer } from './phaseChangeRig'

/**
 * 物态变化 · 自己动手：碘的升华和凝华（水浴法）
 *
 * 器材全部走 NB 实物素材（与「探究不同物质吸热能力」同一套 WorldItem 坐标），
 * 两台铁架台：左边热水浴（酒精灯加热，封顶 96 ℃），右边冰水浴（0 ℃）。
 * 碘锤在两只烧杯之间搬动：
 *   热水浴 96 ℃ ＜ 碘熔点 113.7 ℃ → 碘只能升华，管内紫色蒸气越来越浓；
 *   冰水浴 0 ℃ → 蒸气直接凝华，内壁长出针状晶体。
 */

/* 手机舞台只有两百来像素高，用更小的世界比例 */
const PHONE = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(max-height: 560px), (max-width: 700px)').matches
  : false
const SCALE = PHONE ? 0.6 : 0.86
const WORLD_X = x => (x + 1600) * SCALE
const WORLD_Y = y => (y + 600) * SCALE

const HIDDEN_STAND = ['3.0', '1.1', '1.2', 'shang', 'xia']
const HIDDEN_WATER = ['sanMC']

/* NB 器材同一套纵向坐标（量自 NbHeatLab）：立杆、石棉网、酒精灯、烧杯、温度计顶 */
const RIG_X = -2480
const DX = [0, 960]
const STAND_Y = -111
const GAUZE_Y = -6
const BURNER_Y = 129
const BEAKER_Y = -94
const THERMO_TOP = -412
const THERMO_H = 388
const THERMO_SCALE_BOTTOM = 24
const THERMO_SCALE_TOP = 34
const THERMO_SCALE_H = THERMO_H - THERMO_SCALE_BOTTOM - THERMO_SCALE_TOP
const THERMO_TICKS = Array.from({ length: 51 }, (_, i) => i * 2)
const THERMO_NUMS = [-20, 0, 20, 40, 60, 80]
const T_MIN = -20
const T_MAX = 100

const ROOM_T = 24
const BATH_T = 96

const clampT = v => Math.max(T_MIN, Math.min(T_MAX, v))

function HangingThermometer({ temp }) {
  const level = (clampT(temp) - T_MIN) / (T_MAX - T_MIN)
  const yOf = v => THERMO_SCALE_BOTTOM + ((v - T_MIN) / (T_MAX - T_MIN)) * THERMO_SCALE_H
  return (
    <div className="nb-hang-thermometer" title={`${temp.toFixed(0)} ℃`}>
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
          <div key={`n${v}`} className="nb-hang-num" style={{ bottom: yOf(v) - 4 }}>{v}</div>
        ))}
        <div className="nb-hang-red" style={{ height: Math.max(0, level * THERMO_SCALE_H) }} />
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

function WorldItem({ x, y, zIndex = 1, children, className = '', title = '' }) {
  return (
    <div
      className={`nb-world-item ${className}`}
      style={{ transform: `translate(${WORLD_X(x)}px, ${WORLD_Y(y)}px) scale(${SCALE})`, zIndex }}
      title={title}
    >
      {children}
    </div>
  )
}

/* 碘锤：NB 素材库里没有碘锤贴图（frames 只有 12 套），所以按 1:1 实物（总长 80 mm、
   球头 Ø20×32、柄 Ø7×48）用玻璃画法现画，尺寸对着烧杯的贴图校准：
   烧杯贴图 159 单位 ≈ Ø70 mm → 20 mm 球头 ≈ 45 单位、80 mm 全长 ≈ 180 单位，
   所以取 42×168 单位（与烧杯 188 单位高相比 0.89，实物 80/95 = 0.84，误差 5% 内）。 */
const HAMMER_Q = 1.3125             // 局部 1 单位 = 1.3125 NB 单位
const HAMMER_W = 32 * HAMMER_Q       // 42 单位 ≈ 20 mm
const HAMMER_H = 128 * HAMMER_Q      // 168 单位 ≈ 80 mm
const HAMMER_HEAD_BOTTOM = 74        // 球头落在烧杯内底（水面 y = -40）
const HAMMER_TOP = HAMMER_HEAD_BOTTOM - 153.6 * HAMMER_Q
const HAMMER_DX = -14                // 碘锤偏左放，温度计靠右壁，两者不重叠
const THERMO_DX = 34

function IodineHammerCanvas({ vapor, crystals }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)
    const s = 3 * HAMMER_Q
    ctx.setTransform(s, 0, 0, s, 16 * s, 102.4 * s)
    drawIodineHammer(ctx, { vapor, crystals, solid: 1, clock: 0, stemUp: true })
  }, [vapor, crystals])
  return (
    <div className="nb-iodine-box" style={{ width: `${HAMMER_W}px`, height: `${HAMMER_H}px`, marginLeft: `${-HAMMER_W / 2}px` }}>
      <canvas
        ref={ref}
        width={Math.round(HAMMER_W * 3)}
        height={Math.round(HAMMER_H * 3)}
        className="nb-iodine-canvas"
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  )
}

export default function NbPhaseChangeLab() {
  const stageRef = useRef(null)
  const worldRef = useRef(null)
  const fitRef = useRef(1)
  const viewRef = useRef({ sw: 0, sh: 0, cw: 0, ch: 0, k: 1, x0: 0, y0: 0 })
  const panRef = useRef({ x: 0, y: 0 })
  const panDragRef = useRef(null)

  const [lit, setLit] = useState(false)
  const [bathT, setBathT] = useState(ROOM_T)
  const [inBath, setInBath] = useState(true)
  const [move, setMove] = useState(0)
  const moveRef = useRef(0)
  const [vapor, setVapor] = useState(0)
  const [crystals, setCrystals] = useState(0)
  const [toast, setToast] = useState('')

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

  /* 世界层按子节点实际包围盒等比塞进舞台（与 NbHeatLab 同算法） */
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
    const onImgLoad = e => { if (e.target && e.target.tagName === 'IMG') relayoutSoon() }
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
  }, [])

  /* 水浴升降温：点火 96 ℃ 封顶（水沸点），熄火回落到室温 */
  useEffect(() => {
    const id = setInterval(() => {
      setBathT(t => {
        const target = lit ? BATH_T : ROOM_T
        const step = (lit ? 46 : 22) * 0.1
        if (Math.abs(t - target) < 0.2) return target
        return t + Math.sign(target - t) * Math.min(Math.abs(target - t), step)
      })
    }, 100)
    return () => clearInterval(id)
  }, [lit])

  /* 搬动碘锤的过渡动画（必须收敛到目标值，否则每 60 ms 一次重渲染会把下面的计时器饿死） */
  useEffect(() => {
    const id = setInterval(() => {
      setMove(m => {
        const target = inBath ? 0 : 1
        if (m === target) return m
        const next = m + Math.sign(target - m) * 0.06
        return Math.abs(next - target) < 0.06 ? target : next
      })
    }, 60)
    return () => clearInterval(id)
  }, [inBath])

  useEffect(() => {
    moveRef.current = move
  }, [move])

  /* 升华 / 凝华 */
  useEffect(() => {
    const id = setInterval(() => {
      const m = moveRef.current
      const settled = Math.abs(m - (inBath ? 0 : 1)) < 0.05
      setVapor(v => {
        const hot = inBath && settled && bathT >= 70
        if (hot) return Math.min(1, v + 0.013)
        return Math.max(0, v - 0.02)
      })
      setCrystals(c => {
        if (!inBath && settled) return Math.min(1, c + 0.016)
        if (inBath) return 0
        return c
      })
    }, 100)
    return () => clearInterval(id)
  }, [inBath, bathT])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(id)
  }, [toast])

  const lift = Math.sin(Math.PI * Math.min(1, Math.max(0, move))) * 300

  const hint = !inBath
    ? (crystals > 0.25 ? '碘锤在冰水里：紫色蒸气直接凝华成针状晶体（放热）' : '碘锤已放进冰水浴，蒸气正在凝华')
    : (bathT >= 70
      ? '水浴 96 ℃ 还熔不了碘（熔点 113.7 ℃）：只能升华，管内紫色蒸气变浓'
      : '点燃酒精灯，水浴升到 70 ℃ 以上才明显看到碘升华')

  return (
    <div className="nb-lab nb-phase">
      <style>{`.nb-lab { position: relative; width: 100%; height: 100%; min-height: 0; overflow: hidden; background: #33373b; color: #e8e8e8; font-family: Arial, "Microsoft YaHei", sans-serif; }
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
    linear-gradient(180deg, rgba(120,196,232,.34) 0%, rgba(96,176,220,.40) 48%, rgba(72,158,208,.46) 100%); }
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
/* ===== 物态变化 · 碘的升华和凝华 ===== */
.nb-phase .nb-palette { align-content: start; }
.nb-iodine { pointer-events: none; }
.nb-iodine-canvas { display: block; filter: drop-shadow(0 0 1px rgba(226,244,255,.45)); }
.nb-water-fill.is-ice { background:
    linear-gradient(180deg, rgba(255,255,255,.55) 0 2px, rgba(255,255,255,.20) 2px 7px, rgba(255,255,255,0) 8px),
    linear-gradient(180deg, rgba(212,236,248,.24) 0%, rgba(176,214,234,.28) 48%, rgba(142,192,218,.32) 100%); }
.nb-ice-layer { position: absolute; inset: 0; pointer-events: none; }
.nb-ice-layer i { position: absolute; width: 22px; height: 16px; border-radius: 3px; background: linear-gradient(150deg, rgba(255,255,255,.95), rgba(214,240,252,.85) 55%, rgba(178,218,238,.9)); box-shadow: 0 0 0 1px rgba(255,255,255,.6), 0 2px 4px rgba(30,70,100,.25); transform: rotate(-8deg); }
.nb-ice-layer i:nth-child(2) { transform: rotate(12deg) scale(.9); }
.nb-ice-layer i:nth-child(3) { transform: rotate(-16deg) scale(.82); }
.nb-read { min-height: 0; height: 66px; justify-content: center; cursor: default; }
.nb-read:hover { border-color: #555; background: #404448; }
.nb-read-key { font-size: 11px; color: #b9c0c6; letter-spacing: .5px; }
.nb-read-val { font-size: 15px; font-weight: 700; color: #fff; }
.nb-note { min-height: 0; cursor: default; grid-column: span 2; }
.nb-note:hover { border-color: #555; background: #404448; }
.nb-note span { font-size: 10px; line-height: 1.4; color: #cfd5da; text-align: left; }
`}</style>

      <div className="nb-topbar">
        <div className="nb-title">碘的升华和凝华（水浴法）</div>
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
          {DX.map((dx, i) => (
            <Fragment key={`rig${i}`}>
              <WorldItem x={RIG_X + dx} y={STAND_Y} zIndex={3}>
                <div className="nb-vertical-rod" />
                <div className="nb-stand-renderer">
                  <NbConfRenderer conf={standConf} atlas="Brandreth_table_B" hiddenNodes={HIDDEN_STAND} />
                </div>
              </WorldItem>

              <WorldItem x={RIG_X + dx} y={GAUZE_Y} zIndex={4}>
                <NbConfRenderer conf={gauzeConf} atlas="Gauze_with_asbestos" />
              </WorldItem>

              <WorldItem x={RIG_X + dx} y={BURNER_Y} zIndex={5} title={i === 0 ? '点燃/熄灭酒精灯' : '冰水浴不加热'}>
                <div className="nb-burner-visual">
                  <NbConfRenderer conf={burnerConf} atlas="Bunsen" />
                  <div className={`nb-burner-gap${i === 0 && lit ? ' is-open' : ''}`}>
                    <NbConfRenderer conf={burnerGapConf} atlas="BunsenGap" />
                  </div>
                  {i === 0 && lit && <div className="nb-flame" />}
                </div>
                {i === 0 && (
                  <button
                    type="button"
                    className={`nb-lamp-hit${lit ? ' is-lit' : ''}`}
                    onClick={() => { setLit(v => !v); setToast(lit ? '用灯帽盖灭酒精灯' : '点燃酒精灯，水浴开始升温') }}
                    aria-label="酒精灯"
                  />
                )}
              </WorldItem>

              <WorldItem x={RIG_X + dx} y={BEAKER_Y} zIndex={6}>
                <NbConfRenderer conf={waterConf} atlas="Cold_water" hiddenNodes={HIDDEN_WATER} />
                <div className={`nb-water-fill${i === 0 && bathT >= 55 ? ' is-hot' : ''}${i === 1 ? ' is-ice' : ''}`}>
                  {i === 1 && (
                    <span className="nb-ice-layer" aria-hidden="true">
                      <i style={{ left: '10%', top: '16%' }} />
                      <i style={{ left: '46%', top: '42%' }} />
                      <i style={{ left: '24%', top: '60%' }} />
                    </span>
                  )}
                </div>
              </WorldItem>

              <WorldItem x={RIG_X + dx + THERMO_DX} y={THERMO_TOP} zIndex={9}>
                <ThermoClamp />
              </WorldItem>
              <WorldItem x={RIG_X + dx + THERMO_DX} y={THERMO_TOP} zIndex={10}>
                <HangingThermometer temp={i === 0 ? bathT : 0} />
              </WorldItem>

              <WorldItem x={RIG_X + dx} y={-330} zIndex={11}>
                <div className="nb-boil-tag">{i === 0 ? '热水浴 96 ℃' : '冰水浴 0 ℃'}</div>
              </WorldItem>
            </Fragment>
          ))}

          <WorldItem x={RIG_X + 430} y={225} zIndex={7} title="火柴">
            <NbConfRenderer conf={matchConf} atlas="Match" />
          </WorldItem>

          <WorldItem
            x={(RIG_X + DX[0] + HAMMER_DX) + (DX[1] - DX[0]) * move}
            y={BEAKER_Y + HAMMER_TOP - lift}
            zIndex={12}
            className="nb-iodine"
            title="碘锤（总长 80 mm，球头泡在水浴里）"
          >
            <IodineHammerCanvas vapor={vapor} crystals={crystals} />
          </WorldItem>
        </div>
      </div>

      <div className="nb-toolbar">
        <div className="nb-tool-left">
          <span className="nb-tool-name">热学</span>
          <span className="nb-tool-hint">{hint}</span>
        </div>
        <div className="nb-tool-actions">
          <button className="nb-action" onClick={() => { setInBath(v => !v); setToast(inBath ? '把碘锤移到右边的冰水浴' : '把碘锤放回左边的热水浴') }}>
            {inBath ? '放进冰水浴' : '放回热水浴'}
          </button>
          <button className="nb-action" onClick={() => { setLit(false); setInBath(true); setMove(0); setBathT(ROOM_T); setVapor(0); setCrystals(0); setToast('重新做一遍') }}>
            重新做一遍
          </button>
        </div>
      </div>

      <div className="nb-palette">
        <div className="nb-card nb-read">
          <span className="nb-read-key">热水浴</span>
          <span className="nb-read-val">{bathT.toFixed(0)} ℃</span>
        </div>
        <div className="nb-card nb-read">
          <span className="nb-read-key">冰水浴</span>
          <span className="nb-read-val">0 ℃</span>
        </div>
        <div className="nb-card nb-read">
          <span className="nb-read-key">碘蒸气</span>
          <span className="nb-read-val">{Math.round(vapor * 100)}%</span>
        </div>
        <div className="nb-card nb-read">
          <span className="nb-read-key">内壁晶体</span>
          <span className="nb-read-val">{Math.round(crystals * 100)}%</span>
        </div>
        <div className="nb-card nb-note">
          <span>水浴 96 ℃ ＜ 碘熔点 113.7 ℃：碘熔不了，只升华（吸热）。</span>
        </div>
        <div className="nb-card nb-note">
          <span>放进冰水：蒸气直接变回针状晶体，凝华（放热）。</span>
        </div>
      </div>

      {toast && <div className="nb-toast">{toast}</div>}
    </div>
  )
}