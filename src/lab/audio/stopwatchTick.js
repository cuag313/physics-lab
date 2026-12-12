/**
 * 秒表走针声：直接用 NB 物理实验里的秒表"哒"声（public/sounds/nb-tick.mp3，
 * 取自 NB 安装目录 nbData 里的 156ms 短脉冲，已裁掉前导静音并归一化）。
 * 拿不到音频时用噪声音符合成兜底，绝不影响实验本身。
 */
let ctx = null
let buffer = null
let loading = false
let failed = false

function ensureCtx() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function sampleUrl() {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/'
  return `${base}sounds/nb-tick.mp3`
}

function loadSample(ac) {
  if (buffer || loading || failed) return
  loading = true
  fetch(sampleUrl())
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no file'))))
    .then((ab) => ac.decodeAudioData(ab))
    .then((buf) => { buffer = buf })
    .catch(() => { failed = true })
    .finally(() => { loading = false })
}

/** 手机上必须在用户手势里把 AudioContext 唤醒并预载采样，否则前几秒是哑的 */
export function primeStopwatchAudio() {
  const ac = ensureCtx()
  if (ac) loadSample(ac)
}

function synthTick(ac, accent, tock) {
  const t = ac.currentTime + 0.002
  const len = Math.max(1, Math.floor(ac.sampleRate * 0.06))
  const nb = ac.createBuffer(1, len, ac.sampleRate)
  const d = nb.getChannelData(0)
  for (let i = 0; i < len; i += 1) {
    const k = 1 - i / len
    d[i] = (Math.random() * 2 - 1) * k * k * k * k * k
  }
  const src = ac.createBufferSource()
  src.buffer = nb
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = accent ? 3600 : (tock ? 1750 : 2500)
  bp.Q.value = tock ? 6 : 4
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(accent ? 0.5 : (tock ? 0.3 : 0.38), t + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
  src.connect(bp); bp.connect(g); g.connect(ac.destination)
  src.start(t)
  src.stop(t + 0.07)
}

/** accent=true 起表/停表更响一声；tock=true 是"嘀—嗒"里的低一声 */
export function playStopwatchTick(accent = false, tock = false) {
  try {
    const ac = ensureCtx()
    if (!ac) return
    loadSample(ac)
    if (buffer) {
      const src = ac.createBufferSource()
      src.buffer = buffer
      /* 同一段采样做微小的变速，才有"嘀—嗒"的高低之分，又不是电子音 */
      src.playbackRate.value = tock ? 0.9 : 1.03
      const g = ac.createGain()
      g.gain.value = accent ? 0.95 : 0.62
      src.connect(g)
      g.connect(ac.destination)
      src.start()
      return
    }
    synthTick(ac, accent, tock)
  } catch (_e) {
    /* 浏览器不支持或被策略拦截时静默失败，不影响实验本身 */
  }
}
