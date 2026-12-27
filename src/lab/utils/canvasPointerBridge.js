/**
 * 手机强制横屏下 canvas 场景的「坐标桥」。
 *
 * 背景：强制横屏靠 #root transform:rotate(90deg) 实现，于是
 *   ① canvas.getBoundingClientRect() 返回旋转后的包围盒（宽高互换），
 *      场景里 const W = rect.width 拿到的其实是高度 → 画面空白/错位；
 *   ② 全站 canvas 场景只监听 onMouseDown/Move/Up，手机没有 mousemove，拖不动；
 *   ③ 浏览器把触摸补成的鼠标事件坐标是旋转坐标，clientX - rect.left 全错。
 *
 * 这里一次性兜住三件事（只在 force-landscape 时生效，桌面/平板完全不受影响）：
 *   A. canvas 的 getBoundingClientRect 改成「未旋转尺寸 + 原 left/top」；
 *   B. 触摸翻译成坐标已校正的合成鼠标事件，让 clientX - rect.left 恰好等于本地坐标；
 *   C. 掐掉浏览器自己补的那些错误鼠标事件，并给 canvas 加 touch-action:none。
 */

const isForced = () => typeof document !== 'undefined'
  && document.documentElement.classList.contains('force-landscape')

// 模块加载时就抓住原生实现，避免被自己的补丁覆盖
const NATIVE_RECT = typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement.prototype.getBoundingClientRect : null
let synthDepth = 0
let active = null
let lastTouchAt = 0

export function installCanvasPointerBridge() {
  if (typeof window === 'undefined') return
  if (window.__mzCanvasBridge) return
  window.__mzCanvasBridge = true

  const origRect = NATIVE_RECT

  /** 未旋转的真实矩形（旋转后 rect.width 其实是元素高度） */
  const realRect = (el) => {
    const r = origRect.call(el)
    const forced = isForced()
    return { left: r.left, top: r.top, w: forced ? r.height : r.width, h: forced ? r.width : r.height }
  }

  HTMLCanvasElement.prototype.getBoundingClientRect = function patchedRect() {
    const r = origRect.call(this)
    if (!isForced()) return r
    const w = this.clientWidth || r.height
    const h = this.clientHeight || r.width
    return new DOMRect(r.left, r.top, w, h)
  }

  /** 屏幕点 → canvas 本地坐标（未旋转坐标系） */
  const localOf = (canvas, cx, cy) => {
    const r = realRect(canvas)
    if (!isForced()) return { x: cx - r.left, y: cy - r.top }
    return { x: cy - r.top, y: r.h - (cx - r.left) }
  }

  const fire = (canvas, type, t) => {
    const { x, y } = localOf(canvas, t.clientX, t.clientY)
    const ev = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      view: window,
      button: 0,
      buttons: type === 'mouseup' || type === 'click' ? 0 : 1,
      // clientX/clientY 保持真实的屏幕坐标：场景侧有的用 offsetX（eventToCanvas），
      // 有的用 canvasLocal/mapClientToCanvas 做逆变换，只有真实屏幕坐标才两边都对。
      clientX: t.clientX,
      clientY: t.clientY,
    })
    try {
      Object.defineProperty(ev, 'offsetX', { value: x })
      Object.defineProperty(ev, 'offsetY', { value: y })
    } catch (err) { /* 忽略 */ }

    synthDepth += 1
    try { canvas.dispatchEvent(ev) } finally { synthDepth -= 1 }
  }

  const asCanvas = (target) => (target && target.closest ? target.closest('canvas') : null)

  // C：拦掉浏览器按旋转坐标补出来的鼠标事件，避免和合成事件打架
  const killNative = (e) => {
    if (!isForced() || synthDepth > 0) return
    // 只拦「触摸补出来的」鼠标事件，真鼠标放行
    const fromTouch = (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)
      || Date.now() - lastTouchAt < 600
    if (!fromTouch) return
    if (asCanvas(e.target)) {
      e.stopImmediatePropagation()
      e.preventDefault()
    }
  }
  ;['mousedown', 'mousemove', 'mouseup', 'click'].forEach((type) => {
    document.addEventListener(type, killNative, { capture: true })
  })

  const onTouchStart = (e) => {
    if (!isForced()) return
    if (e.touches.length !== 1) { active = null; return }
    const canvas = asCanvas(e.target)
    if (!canvas) return
    active = canvas
    lastTouchAt = Date.now()
    canvas.style.touchAction = 'none'
    e.preventDefault()
    fire(canvas, 'mousedown', e.touches[0])
  }

  const onTouchMove = (e) => {
    if (!isForced() || !active) return
    lastTouchAt = Date.now()
    if (e.touches.length !== 1) return
    e.preventDefault()
    fire(active, 'mousemove', e.touches[0])
  }

  const onTouchEnd = (e) => {
    if (!isForced() || !active) return
    const canvas = active
    active = null
    const t = e.changedTouches && e.changedTouches[0]
    if (!t) return
    e.preventDefault()
    fire(canvas, 'mouseup', t)
    fire(canvas, 'click', t)
  }

  document.addEventListener('touchstart', onTouchStart, { capture: true, passive: false })
  document.addEventListener('touchmove', onTouchMove, { capture: true, passive: false })
  document.addEventListener('touchend', onTouchEnd, { capture: true, passive: false })
  document.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: false })

  window.addEventListener('resize', () => { if (!isForced()) active = null })
}







