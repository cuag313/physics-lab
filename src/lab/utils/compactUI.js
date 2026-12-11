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

const QUERY = '(pointer: coarse), (max-width: 820px), (max-height: 560px)'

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
