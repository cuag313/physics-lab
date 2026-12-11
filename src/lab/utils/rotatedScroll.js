/**
 * 手机强制横屏下「纵向可滚动容器」的手势修正。
 *
 * 问题：#root 被 rotate(90deg) 后，凡是 overflow-y:auto 的侧栏/器材栏，
 * 内容轴仍然沿页面本地 y（即视觉上的水平方向），手指竖着划根本不动，
 * 用户会感觉「器材栏滚不动」。
 *
 * 做法：只在 force-landscape 下，接管这些容器的单指拖动，
 * 把「沿容器内容轴」的位移直接映射成 scrollTop。桌面/平板不生效。
 */

const isForced = () => typeof document !== 'undefined'
  && document.documentElement.classList.contains('force-landscape')

/** 找最近的纵向可滚动祖先（排除 canvas 自身） */
function findScroller(el) {
  let node = el
  let depth = 0
  while (node && node !== document.body && depth < 6) {
    if (node.scrollHeight > node.clientHeight + 4) {
      const oy = getComputedStyle(node).overflowY
      if (oy === 'auto' || oy === 'scroll') return node
    }
    node = node.parentElement
    depth += 1
  }
  return null
}

export function installRotatedScroll() {
  if (typeof window === 'undefined') return
  if (window.__mzRotatedScroll) return
  window.__mzRotatedScroll = true

  let active = null

  const onStart = (e) => {
    if (!isForced()) return
    if (e.touches.length !== 1) { active = null; return }
    if (e.target && e.target.closest && e.target.closest('canvas')) { active = null; return }
    const scroller = findScroller(e.target)
    if (!scroller) { active = null; return }
    const t = e.touches[0]
    active = { scroller, x: t.clientX, y: t.clientY, top: scroller.scrollTop }
    scroller.style.touchAction = 'none'
  }

  const onMove = (e) => {
    if (!isForced() || !active) return
    if (e.touches.length !== 1) return
    const t = e.touches[0]
    const s = active.scroller
    // 旋转 90° 后：内容 y 轴 = 视觉 -x 轴；手指左滑（dx<0）= 往下翻
    const delta = t.clientX - active.x
    const next = active.top + delta
    if (s.scrollTop !== next) {
      s.scrollTop = next
      e.preventDefault()
    }
  }

  const onEnd = () => { active = null }

  document.addEventListener('touchstart', onStart, { capture: true, passive: true })
  document.addEventListener('touchmove', onMove, { capture: true, passive: false })
  document.addEventListener('touchend', onEnd, { capture: true, passive: true })
  document.addEventListener('touchcancel', onEnd, { capture: true, passive: true })
}
