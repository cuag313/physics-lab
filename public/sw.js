/**
 * 物理仿真实验室 · 离线与回访加速（Service Worker）
 *
 * 为什么需要它：站点托管在 GitHub Pages（境外），国内手机首屏经常卡在
 * 「正在下载实验资源」。哈希资源一旦下载过就不会再变，缓存住之后
 * 第二次进同一次实验基本不需要等网络。
 *
 * 策略：
 *  - 页面导航：网络优先，超时/失败回落本构建的缓存；带 ?fresh= 时强制走网络
 *  - /assets/*：缓存优先（文件名带内容 hash，永不改变）
 *  - 同源图片 / 模型 / 音频：先给缓存，后台悄悄更新（stale-while-revalidate）
 *  - 其它请求（跨域、非 GET）一律直接走网络，不做干预
 *
 * ⚠️ 关于「旧缓存」白屏：
 *   index.html 引用的是带 hash 的包名，部署后旧包会被删掉。若页面拿到的是
 *   上一次部署的 index.html，就会去请求已经不存在的 index-XXXX.js → 整页白屏。
 *   所以 SHELL 缓存必须按构建号分开：BUILD 由构建脚本写入（见 vite.config.js），
 *   每次部署值都不同 → 浏览器判定 sw.js 变了 → 新 SW 激活 → 删掉所有旧 SHELL。
 */

const BUILD = '__BUILD_ID__'
const SHELL = `lab-shell-${BUILD}`
const ASSET = 'lab-asset-v1'
const MEDIA = 'lab-media-v1'

/** 部署目录：sw.js 就放在 public 根，作用域即 /physics-lab/ */
const SCOPE = new URL('./', self.location).pathname
const SHELL_URLS = [SCOPE, `${SCOPE}index.html`]

/** 超过这个大小的资源不缓存，避免把手机存储塞满（3D 模型可能很大） */
const MAX_BYTES = 8 * 1024 * 1024

/** 导航等网络的上限：国内 3G/弱网下 3.5 s 太紧，容易落回过期缓存 */
const NAV_TIMEOUT = 6000

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL)
    await Promise.all(SHELL_URLS.map(url =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter(key => {
        if (key === SHELL || key === ASSET || key === MEDIA) return false
        // 只清理本站自己的缓存，别碰别的站点/别的应用
        return key.startsWith('lab-shell-') || key.startsWith('lab-asset-') || key.startsWith('lab-media-')
      })
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

/** 网络优先，超时回落本构建缓存；?fresh= 时强制绕过一切缓存 */
async function navigationResponse(request, url) {
  if (url.searchParams.has('fresh')) {
    try {
      return await fetch(request, { cache: 'no-store' })
    } catch (e) {
      return offlinePage()
    }
  }

  const cache = await caches.open(SHELL)
  const cached = await cache.match(SCOPE) || await cache.match(`${SCOPE}index.html`)
  try {
    const fresh = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NAV_TIMEOUT)),
    ])
    if (fresh && fresh.ok) cache.put(SCOPE, fresh.clone()).catch(() => {})
    return fresh
  } catch (e) {
    if (cached) return cached
    try { return await fetch(request) } catch (err) { return offlinePage() }
  }
}

function offlinePage() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>暂时离线</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;'
    + 'font:15px/1.8 -apple-system,BlinkMacSystemFont,\'PingFang SC\',\'Microsoft YaHei\',sans-serif;'
    + 'color:#334155;background:#f8fafc;text-align:center;padding:24px">'
    + '<div><p style="font-size:17px;font-weight:700;color:#0f172a;margin:0 0 8px">网络没连上</p>'
    + '<p style="margin:0 0 16px;color:#64748b">连上网络后再打开，之前看过的实验仍然能离线用</p>'
    + '<button onclick="location.replace(location.pathname+\'?fresh=\'+Date.now())" '
    + 'style="border:none;border-radius:999px;padding:11px 26px;background:#2563eb;color:#fff;'
    + 'font-size:15px;font-weight:700;font-family:inherit">重新加载</button></div>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  )
}

/** 缓存优先：哈希资源命中就直接回，没有就下载并存一份 */
async function assetResponse(request) {
  const cache = await caches.open(ASSET)
  const hit = await cache.match(request)
  if (hit) return hit
  const fresh = await fetch(request)
  const size = Number(fresh.headers.get('content-length') || 0)
  if (fresh.ok && (!size || size < MAX_BYTES)) cache.put(request, fresh.clone()).catch(() => {})
  return fresh
}

/** 先给缓存，后台更新：图片、模型、音频这类「可能换但不必立刻换」的资源 */
async function mediaResponse(request) {
  const cache = await caches.open(MEDIA)
  const hit = await cache.match(request)
  const network = fetch(request).then(res => {
    const size = Number(res.headers.get('content-length') || 0)
    if (res.ok && (!size || size < MAX_BYTES)) cache.put(request, res.clone()).catch(() => {})
    return res
  }).catch(() => null)
  return hit || (await network) || Response.error()
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(SCOPE)) return

  if (request.mode === 'navigate') {
    event.respondWith(navigationResponse(request, url))
    return
  }

  const path = url.pathname
  if (path.startsWith(`${SCOPE}assets/`)) {
    event.respondWith(assetResponse(request))
    return
  }

  if (/\.(png|jpe?g|webp|svg|gif|glb|gltf|mp3|wav|m4a|ogg|woff2?|ttf)$/i.test(path)) {
    event.respondWith(mediaResponse(request))
  }
})

/** 页面可以发消息要求「清掉本站所有缓存」（兜底用） */
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'purge-cache') {
    event.waitUntil((async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter(k => k.startsWith('lab-')).map(k => caches.delete(k)))
    })())
  }
})