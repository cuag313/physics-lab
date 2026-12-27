/**
 * 手机强制横屏下「纵向可滚动容器」的手势修正。
 *
 * 问题：#root 被 rotate(90deg) 后，容器内容轴仍然沿页面本地 y（视觉上的左右），
 * 手指竖着划根本不动；就算横着划，方向也和「手指往哪推内容就往哪走」相反，
 * 用户会觉得「器材栏 / 右侧参数栏滚不动、滚不到底」。
 *
 * 做法：只在 force-landscape 下，接管这些容器的单指拖动：
 *  - 认主方向（设备 dx 或 dy 谁大用谁），两种手势都能滚；
 *  - 统一按「拖内容」的方向算：手指上推 / 左推 = 看到下面，和刷列表一致；
 *  - 手指落在横向滚动条（步骤条之类）上时不接管，交给浏览器原生横滑。
 * 桌面/平板没有 force-landscape，完全不生效。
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

/** 路径上是否有「真能横着滚」的容器（步骤条、标签条）：有的话横滑交给它自己
 *  - 排除纵向滚动容器自己（它常有几像素的横向溢出，不算横向滚动条）
 *  - 阈值放到 16px，避免把 nowrap 文案的微溢出当成横向列表 */
function hasHSscroller(el, scroller) {
  let node = el
  let depth = 0
  while (node && node !== document.body && depth < 6) {
    if (node !== scroller && node.scrollWidth > node.clientWidth + 16) {
      const ox = getComputedStyle(node).overflowX
      if (ox === 'auto' || ox === 'scroll') return true
    }
    node = node.parentElement
    depth += 1
  }
  return false
}

const SLOP = 6

export function installRotatedScroll() {
  if (typeof window === 'undefined') return
  if (window.__mzRotatedScroll) return
  window.__mzRotatedScroll = true

  let active = null

  const onStart = (e) => {
    if (!isForced()) return
    if (e.touches.length !== 1) { active = null; return }
    if (e.target && e.target.closest && e.target.closest('canvas')) { active = null; return }
    if (e.target && e.target.closest && e.target.closest('input[type="range"]')) { active = null; return }
    const scroller = findScroller(e.target)
    if (!scroller) { active = null; return }
    const t = e.touches[0]
    active = {
      scroller,
      x: t.clientX,
      y: t.clientY,
      top: scroller.scrollTop,
      axis: null,
      hOk: !hasHSscroller(e.target, scroller),
    }
  }

  const onMove = (e) => {
    if (!isForced() || !active) return
    if (e.touches.length !== 1) return
    const t = e.touches[0]
    const s = active.scroller
    const dx = t.clientX - active.x
    const dy = t.clientY - active.y
    if (!active.axis) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
      const useX = Math.abs(dx) >= Math.abs(dy)
      /* 横滑但落点本身有横向滚动条（步骤条之类）：交回浏览器，别抢 */
      if (useX && !active.hOk) { active = null; return }
      active.axis = useX ? 'x' : 'y'
    }
    const delta = active.axis === 'x' ? dx : dy
    // 拖内容：手指上推 / 左推，都是往下翻
    const next = active.top - delta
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