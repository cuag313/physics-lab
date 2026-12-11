/**
 * 手机/小屏判定：决定哪些"浮层信息卡"（实验记录、电路图对照、图例…）默认折叠。
 *
 * 判据三条，命中任意一条就算紧凑界面：
 *  1. pointer: coarse —— 手指操作的手机/平板；
 *  2. 视口窄于 820px —— 手机强制横屏时 #root 是 844×390，CSS 视口仍是 390×844；
 *  3. 视口矮于 560px —— 手机真横屏 844×390，也放不下桌面那张 430px 宽的信息卡。
 *
 * 注意：这里的尺寸取的是 window.innerWidth/innerHeight（不是 #root 的旋转盒），
 * 所以强制横屏、真横屏两种姿态都能命中。
 */
import { useEffect, useState } from 'react'

/**
 * 手机判定：决定"手机专用改造"（浮层折叠、双指缩放等）是否生效。
 *
 * 只有手指操作 + 小视口才算手机：
 *  - 竖持手机：视口宽 390~430（即使整页被 rotate 成横屏，CSS 视口宽度仍是竖屏宽）；
 *  - 真横屏手机：视口高 390~430。
 * 平板（1024×768）、笔记本、台式机都不会命中，保证大屏显示一点不受影响。
 */
const QUERY = '(pointer: coarse) and (max-width: 700px), (pointer: coarse) and (max-height: 560px)'

export function isCompactUI() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(QUERY).matches
}

/** React 版：姿态变化（旋转/分屏/进全屏）时自动重新判定 */
export function useCompactUI() {
  const [compact, setCompact] = useState(isCompactUI)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia(QUERY)
    const sync = () => setCompact(isCompactUI())
    mq.addEventListener?.('change', sync)
    window.addEventListener('orientationchange', sync)
    window.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('resize', sync)
    return () => {
      mq.removeEventListener?.('change', sync)
      window.removeEventListener('orientationchange', sync)
      window.removeEventListener('resize', sync)
      window.visualViewport?.removeEventListener('resize', sync)
    }
  }, [])
  return compact
}
