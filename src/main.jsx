import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// ===== 触摸桥接：让 canvas 的 mousedown/move/up 在手机上可用 =====
// 注意：touchend 时 e.touches 为空，必须用 changedTouches；
// 不要全局 preventDefault，否则目录无法滚动、按钮点击会被吞掉。
;(function () {
  const TYPE_MAP = {
    touchstart: 'mousedown',
    touchmove: 'mousemove',
    touchend: 'mouseup',
    touchcancel: 'mouseup',
  }

  function firstTouch(e) {
    return (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
  }

  function isCanvasTarget(target) {
    if (!target || !target.closest) return false
    return !!target.closest('canvas')
  }

  function touchToMouse(e) {
    const t = firstTouch(e)
    if (!t) return

    const type = TYPE_MAP[e.type]
    if (!type) return

    const mouseEvent = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: t.clientX,
      clientY: t.clientY,
      button: 0,
      buttons: type === 'mouseup' ? 0 : 1,
    })
    e.target.dispatchEvent(mouseEvent)

    // 只在 canvas 交互时阻止默认滚动，目录页保留系统滚动
    if (isCanvasTarget(e.target) && e.type !== 'touchend' && e.type !== 'touchcancel') {
      e.preventDefault()
    }
  }

  document.addEventListener('touchstart', touchToMouse, { passive: false })
  document.addEventListener('touchmove', touchToMouse, { passive: false })
  document.addEventListener('touchend', touchToMouse, { passive: false })
  document.addEventListener('touchcancel', touchToMouse, { passive: false })
})()

// ===== 离线缓存：站点在境外，国内手机首屏常卡在「正在下载实验资源」 =====
// 哈希资源下载一次就缓存，第二次进同一个实验基本不走网络。
// 只在生产构建注册；dev 下注册会把热更新缓存住，反而添乱。
;(function registerOfflineCache() {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return
  window.addEventListener('load', function () {
    var base = import.meta.env.BASE_URL || './'
    // updateViaCache:'none' 让 sw.js 本身也绕过 HTTP 缓存（GitHub Pages 给 html/js 10 分钟缓存）
    navigator.serviceWorker.register(base + 'sw.js', { scope: base, updateViaCache: 'none' })
      .then(function (reg) {
        if (reg && reg.update) reg.update().catch(function () {})
      })
      .catch(function () {
        /* 注册失败不影响实验本身，静默即可 */
      })
  })

  // 新 SW 接管后自动刷新一次，把页面切到新版本（10 秒内只刷一次，避免来回抖）
  var reloadedAt = 0
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (Date.now() - reloadedAt < 10000) return
    reloadedAt = Date.now()
    var root = document.getElementById('root')
    if (root && root.childElementCount) location.reload()
  })
})()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
