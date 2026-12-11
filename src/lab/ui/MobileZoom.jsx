import { useCallback, useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI.js'

/**
 * 手机端「把场景撑大/捏小」：双指缩放 + 放大后单指平移 + 一键复位。
 *
 * 为什么做成「只读放大镜」而不是直接缩放舞台：
 * 104 个场景里只有一部分用 getBoundingClientRect 的正确比例换算坐标，其余直接
 * clientX - rect.left。真对整块做 transform: scale，缩放态下所有拖拽都会偏。
 * 所以放大时把场景层设成 pointer-events:none（纯看），要动手点「复位」回到 1:1，
 * 坐标和手势全部回到原样 —— 每个平面场景都能放大看细节，又不会拖坏任何一个场景。
 *
 * 桌面/平板不加这一层（useCompactUI 为 false 时直接透传 children），DOM 结构都不变。
 */

const MIN_S = 0.35
const MAX_S = 4
const EPS = 0.02
/* 双指落点在这类元素上时不抢手势，交给场景自己处理（拖器材/点接线柱）。
   注意别用 [class*="comp"] —— 会连 .esb-root.compact 一起命中，导致整页都抢不到手势 */
const INTERACTIVE = '.esb-comp,.esvg-comp,button,[role="button"],input,textarea,select'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const mid = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })

export default function MobileZoom({ children }) {
  const compact = useCompactUI()
  if (!compact) return children
  return <ZoomHost>{children}</ZoomHost>
}

function ZoomHost({ children }) {
  const hostRef = useRef(null)
  const [view, setView] = useState({ s: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  const gestureRef = useRef(null)
  const [moving, setMoving] = useState(false)
  /* 「双指可放大」只在本次会话第一次进实验时提一句，之后不再打扰 */
  const [hint, setHint] = useState(() => {
    try {
      if (sessionStorage.getItem('mz-hint-shown') === '1') return false
      sessionStorage.setItem('mz-hint-shown', '1')
    } catch (e) { /* 隐私模式 */ }
    return true
  })

  // 提示条只露一会儿，别一直压在场景上（用户反馈的「字幕叠加」）
  useEffect(() => {
    if (!hint) return undefined
    const t = setTimeout(() => setHint(false), 3600)
    return () => clearTimeout(t)
  }, [hint])

  const commit = useCallback((next) => {
    viewRef.current = next
    setView(next)
  }, [])

  const bounds = useCallback((s, x, y) => {
    const host = hostRef.current
    const w = host?.clientWidth || 0
    const h = host?.clientHeight || 0
    /* 缩到 1:1 以下就是"看全场景"：直接居中，不再跟手平移（否则会拖出画面外） */
    if (s < 1 - EPS) return { x: (w - w * s) / 2, y: (h - h * s) / 2 }
    return {
      x: clamp(x, w - w * s, 0),
      y: clamp(y, h - h * s, 0),
    }
  }, [])

  const reset = useCallback(() => {
    gestureRef.current = null
    setMoving(false)
    commit({ s: 1, x: 0, y: 0 })
  }, [commit])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined

    const onStart = (e) => {
      setHint(false)
      const v = viewRef.current
      if (e.touches.length === 2) {
        // 非 1:1：任何位置都能继续缩放；1:1：别从器材/按钮上抢走手势
        if (Math.abs(v.s - 1) < 0.01) {
          const t0 = e.touches[0]
          const el = document.elementFromPoint(t0.clientX, t0.clientY)
          if (el && el.closest(INTERACTIVE)) { gestureRef.current = null; return }
        }
        // 注意：e.touches 是 TouchList，不能数组解构，只能按下标取
        const a = e.touches[0]
        const b = e.touches[1]
        gestureRef.current = {
          kind: 'pinch',
          d0: Math.max(1, dist(a, b)),
          mid0: mid(a, b),
          s0: v.s,
          x0: v.x,
          y0: v.y,
        }
        setMoving(true)
      } else if (e.touches.length === 1 && Math.abs(v.s - 1) > EPS && v.s >= 1) {
        const t0 = e.touches[0]
        gestureRef.current = {
          kind: 'pan',
          from: { x: t0.clientX, y: t0.clientY },
          x0: v.x,
          y0: v.y,
        }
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
        const m = mid(a, b)
        // 让「起手时指下的那个内容点」始终跟着两指中心走
        const cx = (g.mid0.x - g.x0) / g.s0
        const cy = (g.mid0.y - g.y0) / g.s0
        const x = m.x - cx * s
        const y = m.y - cy * s
        const b2 = bounds(s, x, y)
        commit({ s, x: b2.x, y: b2.y })
      } else {
        if (e.touches.length !== 1) return
        const t0 = e.touches[0]
        const b2 = bounds(viewRef.current.s, g.x0 + (t0.clientX - g.from.x), g.y0 + (t0.clientY - g.from.y))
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
  }, [bounds, commit])

  const zoomed = Math.abs(view.s - 1) > EPS

  return (
    <div ref={hostRef} className={`mz-host${zoomed ? ' zoomed' : ''}`}>
      <div
        className="mz-layer"
        style={{
          transform: `translate3d(${view.x}px,${view.y}px,0) scale(${view.s})`,
          transition: moving ? 'none' : 'transform .18s ease-out',
        }}
      >
        {children}
      </div>
      {zoomed && (
        <button type="button" className="mz-reset" onClick={reset} title="回到 1:1，恢复操作">
          {view.s.toFixed(1)}× · 复位
        </button>
      )}
      {!zoomed && hint && <span className="mz-hint">双指开合：放大看细节 / 缩小看全场景</span>}
    </div>
  )
}



