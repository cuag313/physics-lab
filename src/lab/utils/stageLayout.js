/**
 * 旋转舞台下的布局尺寸判定（Tab1 右侧知识栏在手机上的并排/堆叠依据）。
 *
 * 背景：竖持手机进实验时整页被加 html.force-landscape 并 rotate(90deg)，
 * 舞台实际是「竖屏可视高 × 竖屏可视宽」（如 844×390）。此时 window.innerWidth/Height
 * 仍是竖屏值（390×844），直接比较会把横屏舞台误判为「竖屏」→ 场景把右侧栏折到画布
 * 下方（demoPane 38vh 直接占满 390px 高的舞台），右侧知识栏被挤出可视区，手机上看不到。
 *
 * 口径：
 *  - 舞台尺寸：force-landscape 时宽高互换（优先取 visualViewport 实测值）；
 *  - compact：舞台短边 ≤ 560 或舞台宽 ≤ 900（手机真横屏 / 强制横屏 / 竖屏都命中，桌面不命中）；
 *  - portrait：只有「未被强制旋转、且舞台真的竖着」才上下堆叠；
 *    强制横屏下舞台是横的 → portrait = false → 右侧栏走 compact 并排，
 *    在竖持手机上看位于物理屏底部，与 Tab2 的右栏一致。
 */
import { useEffect, useState } from 'react'

export function readStageLayout() {
  if (typeof window === 'undefined') return { compact: false, portrait: false }
  const forced = typeof document !== 'undefined'
    && document.documentElement.classList.contains('force-landscape')
  const vv = window.visualViewport
  const vw = Math.round((vv && vv.width) || window.innerWidth || 0)
  const vh = Math.round((vv && vv.height) || window.innerHeight || 0)
  const w = forced ? vh : vw
  const h = forced ? vw : vh
  const compact = Math.min(w, h) <= 560 || w <= 900
  const portrait = !forced && w <= 900 && h > w
  return { compact, portrait }
}

export function useStageLayout() {
  const [layout, setLayout] = useState(readStageLayout)
  useEffect(() => {
    const sync = () => setLayout(readStageLayout())
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    window.visualViewport?.addEventListener('resize', sync)
    // force-landscape 由 index.html 在 resize 之后写入，补一帧 + 120ms 再读一次
    const raf = requestAnimationFrame(sync)
    const timer = setTimeout(sync, 120)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
      window.visualViewport?.removeEventListener('resize', sync)
    }
  }, [])
  return layout
}