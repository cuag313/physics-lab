/**
 * 秒表走针音效：Web Audio 合成一声短促的机械"嗒"，
 * 不加载音频文件，也不依赖 useAudio（那是给连续音/波形用的）。
 */
let ctx = null

function ensureCtx() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

/** 手机上必须在用户手势里把 AudioContext 唤醒，否则前几秒全是哑的 */
export function primeStopwatchAudio() {
  const ac = ensureCtx()
  if (ac && ac.state === 'suspended') ac.resume()
}

let noiseBuf = null

/** 10ms 的衰减白噪声：真实机械表的"哒"就是这个质感，方波听上去像电子滴滴声 */
function getNoise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf
  const len = Math.max(1, Math.floor(ac.sampleRate * 0.09))
  const buf = ac.createBuffer(1, len, ac.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i += 1) {
    const k = 1 - i / len
    d[i] = (Math.random() * 2 - 1) * k * k * k * k * k
  }
  noiseBuf = buf
  return buf
}

/** accent=true 起表/停表更亮一声；tock=true 是"嘀—嗒"里的低一声 */
export function playStopwatchTick(accent = false, tock = false) {
  try {
    const ac = ensureCtx()
    if (!ac) return
    if (ac.state === 'suspended') ac.resume()
    const t = ac.currentTime + 0.002

    /* 1) 金属咔哒：窄带噪声脉冲 */
    const src = ac.createBufferSource()
    src.buffer = getNoise(ac)
    const bp = ac.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = accent ? 3600 : (tock ? 1750 : 2500)
    bp.Q.value = tock ? 6 : 4
    const hp = ac.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 700
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : (tock ? 0.3 : 0.38), t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(ac.destination)
    src.start(t)
    src.stop(t + 0.09)

    /* 2) 表壳木质共鸣：给"哒"加一点身体感 */
    const osc = ac.createOscillator()
    const og = ac.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(tock ? 520 : 660, t)
    osc.frequency.exponentialRampToValueAtTime(tock ? 300 : 380, t + 0.02)
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(accent ? 0.2 : 0.13, t + 0.004)
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    osc.connect(og); og.connect(ac.destination)
    osc.start(t)
    osc.stop(t + 0.06)
  } catch (_e) {
    /* 浏览器不支持或被策略拦截时静默失败，不影响实验本身 */
  }
}
