import { useCallback, useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI.js'

/**
 * 手机端「把实验场景撑大/捏小」。
 *
 * 三件事，别的什么都不做：
 *  1. 只缩放「场景画布」本身（canvas / svg / 器材层），页头、工具栏、器材库、药丸按钮全都不动；
 *  2. 缩小时以「器材实际占的那块」为中心，所以能一眼看到整个电路；
 *  3. 给一颗「⤢ 全览」一键把整张电路缩进屏内，再给「×·复位」回到 1:1 恢复操作。
 *
 * 为什么非 1:1 时画布只读：104 个场景里只有一部分用 getBoundingClientRect 的正确比例
 * 换算坐标，其余直接 clientX - rect.left，缩放态下拖拽会偏。所以缩放时画布层
 * pointer-events:none，点复位回到 1:1 再动手。
 *
 * 坐标一律走「layout 偏移」（offsetLeft/offsetTop 链），不碰 client rect ——
 * 强制横屏时整棵树被 rotate(90deg)，client 坐标的 x/y 是对调的，用 rect 算必错。
 *
 * 桌面/平板（useCompactUI 为 false）不加这一层，DOM 结构完全不变。
 */

const MIN_S = 0.25
const MAX_S = 4
const EPS = 0.02

/**
 * 手机横屏（compact）时把全局的「⤢ 全览」浮钮与双指提示条藏起来（只对声明它的场景生效）：
 * 这些场景画布本来就整屏 / Tab2 自带滚动，全览钮只会压住侧栏脚注或右侧器材栏下端。
 * 给 documentElement 挂 `mz-no-fit` 类，CSS 在 index.css；卸载或退出 compact 时摘掉，
 * 桌面/平板（compact=false）DOM 与样式完全不变。放大后的「x.x×·复位」按钮不受影响。
 */
export function useHideMobileFit(enabled) {
  useEffect(() => {
    if (!enabled) return undefined
    const root = document.documentElement
    root.classList.add('mz-no-fit')
    return () => root.classList.remove('mz-no-fit')
  }, [enabled])
}
/* 双指落点在这类元素上时不抢手势，交给场景自己处理（拖器材/点接线柱）。
   注意别用 [class*="comp"] —— 会连 .esb-root.compact 一起命中，导致整页都抢不到手势 */
const INTERACTIVE = '.esb-comp,.esvg-comp,button,[role="button"],input,textarea,select'

const VIEWPORT_SELECTORS = [
  '.esvg-canvas',
  '.cse-stage',
  '.csx-stage',
  '.esb-canvas',
  '.scene-canvas',
  '.scene-stage',
  '.esvg-stage',
].join(',')
/* 器材层：这些容器的子元素就是一件件器材，用来算"电路实际占多大" */
const PART_LAYERS = '.esvg-partlayer,.esvg-parts,.esb-parts,.scene-parts'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const rotated = () => document.documentElement.classList.contains('force-landscape')

/** 把元素的实际屏幕矩形换算成 host 内容坐标（强制横屏时整棵树转了 90°，
 *  content 的 x 轴对应屏幕 +y，y 轴对应屏幕 -x），这样 CSS 位移/平移也能算进去 */
function boxOf(el, hr) {
  const r = el.getBoundingClientRect()
  if (rotated()) {
    return { x: r.top - hr.top, y: hr.right - r.right, w: r.height, h: r.width }
  }
  return { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height }
}

function unionBox(els, hr) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  els.forEach((el) => {
    const b = boxOf(el, hr)
    if (b.w < 8 || b.h < 8) return
    x0 = Math.min(x0, b.x)
    y0 = Math.min(y0, b.y)
    x1 = Math.max(x1, b.x + b.w)
    y1 = Math.max(y1, b.y + b.h)
  })
  if (!Number.isFinite(x0)) return null
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** 找「场景画布」+「电路实际占的框」 */
function pickScene(host) {
  if (!host) return null
  const hostArea = Math.max(1, host.clientWidth * host.clientHeight)
  const areaOf = (el) => Math.max(1, el.offsetWidth * el.offsetHeight)
  let best = null
  let bestArea = 0
  ;[...host.querySelectorAll(VIEWPORT_SELECTORS)].forEach((el) => {
    const a = areaOf(el)
    if (a < hostArea * 0.12) return
    if (a > bestArea) { bestArea = a; best = el }
  })
  if (!best) {
    ;[...host.querySelectorAll('canvas, svg')].forEach((el) => {
      const a = areaOf(el)
      if (a < hostArea * 0.12) return
      if (a > bestArea) { bestArea = a; best = el }
    })
  }
  if (!best) {
    /* 纯 DOM 场景（温度计这类）没有 canvas：退回整块场景内容，别退化成缩整页 */
    const kids = [...host.children].filter((el) => !el.classList.contains('mz-tools') && !el.classList.contains('mz-hint'))
    if (!kids.length) return null
    best = kids.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a), kids[0])
    if (areaOf(best) < hostArea * 0.4) return null
    /* 再往下一层：跳过场景自带的标题/切换条，只留内容区 */
    const inner = [...best.children].filter((el) => areaOf(el) >= areaOf(best) * 0.35)
    if (inner.length) best = inner.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a), inner[0])
  }
  const hr = host.getBoundingClientRect()
  const layer = best.querySelector(PART_LAYERS)
  const parts = layer ? [...layer.children] : []
  const content = (parts.length && unionBox(parts, hr)) || boxOf(best, hr)
  return { el: best, content }
}

export default function MobileZoom({ children }) {
  const compact = useCompactUI()
  if (!compact) return children
  return <ZoomHost>{children}</ZoomHost>
}

function ZoomHost({ children }) {
  const hostRef = useRef(null)
  const targetRef = useRef(null)
  const baseRef = useRef(null) // { ex, ey, content:{x,y,w,h}, fit }
  const [view, setView] = useState({ s: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  const gestureRef = useRef(null)
  const [moving, setMoving] = useState(false)
  const [, bump] = useState(0)
  const [hint, setHint] = useState(() => {
    try {
      if (sessionStorage.getItem('mz-hint-shown') === '1') return false
      sessionStorage.setItem('mz-hint-shown', '1')
    } catch (e) { /* 隐私模式 */ }
    return true
  })

  useEffect(() => {
    if (!hint) return undefined
    const t = setTimeout(() => setHint(false), 3600)
    return () => clearTimeout(t)
  }, [hint])

  const commit = useCallback((next) => {
    viewRef.current = next
    setView(next)
  }, [])

  const measure = useCallback(() => {
    const host = hostRef.current
    const el = targetRef.current
    if (!host || !el) { baseRef.current = null; return }
    const hr = host.getBoundingClientRect()
    const o = boxOf(el, hr)
    const content = pickScene(host)?.content ?? o
    /* 0.82 是留白系数：器材 bbox 不含导线弧度与发光范围，直接贴边会溢出 */
    const fit = clamp(Math.min(host.clientWidth / Math.max(1, content.w), host.clientHeight / Math.max(1, content.h)) * 0.72, MIN_S, 1)
    baseRef.current = { ex: o.x, ey: o.y, content, fit }
  }, [])

  /** 以「电路实际占的框」为中心：s<=1 时居中，s>1 时夹在画布内 */
  const bounds = useCallback((s, x, y) => {
    const host = hostRef.current
    const base = baseRef.current
    const hw = host?.clientWidth || 0
    const hh = host?.clientHeight || 0
    if (!base) return { x, y }
    const { ex, ey, content: c } = base
    if (s <= 1 + EPS) {
      return {
        x: hw / 2 - ex - (c.x + c.w / 2 - ex) * s,
        y: hh / 2 - ey - (c.y + c.h / 2 - ey) * s,
      }
    }
    return {
      x: clamp(x, hw - ex - (c.x + c.w - ex) * s, -ex - (c.x - ex) * s),
      y: clamp(y, hh - ey - (c.y + c.h - ey) * s, -ey - (c.y - ey) * s),
    }
  }, [])

  const apply = useCallback((s, x, y, animate) => {
    const el = targetRef.current
    if (!el) return
    el.style.transformOrigin = '0 0'
    el.style.willChange = 'transform'
    el.style.transition = animate ? 'transform .18s ease-out' : 'none'
    el.style.transform = s === 1 && !x && !y
      ? ''
      : `translate3d(${x}px,${y}px,0) scale(${s})`
    el.classList.toggle('mz-target-zoomed', Math.abs(s - 1) > EPS)
  }, [])

  const reset = useCallback(() => {
    gestureRef.current = null
    setMoving(false)
    commit({ s: 1, x: 0, y: 0 })
  }, [commit])

  /** 一键全览：把整张电路缩进屏内 */
  const fitAll = useCallback(() => {
    measure()
    const base = baseRef.current
    if (!base) return
    const s = base.fit
    const b = bounds(s, 0, 0)
    gestureRef.current = null
    setMoving(false)
    commit({ s, x: b.x, y: b.y })
  }, [bounds, commit, measure])

  /* 找目标 + 场景切换后重找（React 会整棵替换场景子树） */
  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const sync = () => {
      const picked = pickScene(host)
      const next = picked?.el ?? null
      if (next === targetRef.current) { measure(); return }
      const old = targetRef.current
      if (old) {
        old.style.transform = ''
        old.style.transition = ''
        old.style.willChange = ''
        old.style.transformOrigin = ''
        old.classList.remove('mz-target-zoomed')
      }
      targetRef.current = next
      measure()
      commit({ s: 1, x: 0, y: 0 })
      bump((n) => n + 1)
    }
    sync()
    const mo = new MutationObserver(sync)
    mo.observe(host, { childList: true, subtree: true })
    const iv = setInterval(sync, 1500)
    return () => {
      mo.disconnect()
      clearInterval(iv)
    }
  }, [commit, measure])

  useEffect(() => {
    apply(view.s, view.x, view.y, !moving)
  }, [view, moving, apply])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined

    const onStart = (e) => {
      setHint(false)
      const v = viewRef.current
      if (e.touches.length === 2) {
        if (Math.abs(v.s - 1) < 0.01) {
          const t0 = e.touches[0]
          const el = document.elementFromPoint(t0.clientX, t0.clientY)
          if (el && el.closest(INTERACTIVE)) { gestureRef.current = null; return }
        }
        const a = e.touches[0]
        const b = e.touches[1]
        gestureRef.current = { kind: 'pinch', d0: Math.max(1, dist(a, b)), s0: v.s, x0: v.x, y0: v.y }
        setMoving(true)
      } else if (e.touches.length === 1 && Math.abs(v.s - 1) > EPS) {
        const t0 = e.touches[0]
        gestureRef.current = { kind: 'pan', from: { x: t0.clientX, y: t0.clientY }, x0: v.x, y0: v.y }
        setMoving(true)
      } else {
        gestureRef.current = null
      }
    }

    const onMove = (e) => {
      const g = gestureRef.current
      if (!g) return
      e.preventDefault()
      if (g.kind === 'pinch') {
        if (e.touches.length < 2) return
        const a = e.touches[0]
        const b = e.touches[1]
        const s = clamp((g.s0 * dist(a, b)) / g.d0, MIN_S, MAX_S)
        const b2 = bounds(s, g.x0, g.y0)
        commit({ s, x: b2.x, y: b2.y })
      } else {
        if (e.touches.length !== 1) return
        const t0 = e.touches[0]
        const ddx = t0.clientX - g.from.x
        const ddy = t0.clientY - g.from.y
        /* 强制横屏时屏幕轴与内容轴差 90°，平移方向要换轴，否则手指往右画布往下 */
        const dx = rotated() ? ddy : ddx
        const dy = rotated() ? -ddx : ddy
        const b2 = bounds(viewRef.current.s, g.x0 + dx, g.y0 + dy)
        commit({ s: viewRef.current.s, x: b2.x, y: b2.y })
      }
    }

    const onEnd = (e) => {
      const g = gestureRef.current
      if (!g) return
      if (e.touches.length >= 2) return
      gestureRef.current = null
      setMoving(false)
      if (Math.abs(viewRef.current.s - 1) < EPS) commit({ s: 1, x: 0, y: 0 })
    }

    host.addEventListener('touchstart', onStart, { passive: true })
    host.addEventListener('touchmove', onMove, { passive: false })
    host.addEventListener('touchend', onEnd, { passive: true })
    host.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      host.removeEventListener('touchstart', onStart)
      host.removeEventListener('touchmove', onMove)
      host.removeEventListener('touchend', onEnd)
      host.removeEventListener('touchcancel', onEnd)
    }
  }, [bounds, commit])

  // 舞台尺寸变了（转屏/地址栏收放）要把旧位移夹回合法范围
  useEffect(() => {
    const onResize = () => {
      measure()
      const v = viewRef.current
      if (Math.abs(v.s - 1) < EPS) return
      const b = bounds(v.s, v.x, v.y)
      commit({ s: v.s, x: b.x, y: b.y })
    }
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
    }
  }, [bounds, commit, measure])

  const zoomed = Math.abs(view.s - 1) > EPS

  return (
    <div ref={hostRef} className="mz-host">
      {children}
      <div className="mz-tools">
        <button type="button" className="mz-btn mz-fit" onClick={fitAll} title="把整张场景缩进屏内">⤢ 全览</button>
        {zoomed && (
          <button type="button" className="mz-btn" onClick={reset} title="回到 1:1，恢复操作">
            {view.s.toFixed(1)}× · 复位
          </button>
        )}
      </div>
      {!zoomed && hint && <span className="mz-hint">双指开合只缩放场景，右下「全览」看整张图</span>}
    </div>
  )
}






