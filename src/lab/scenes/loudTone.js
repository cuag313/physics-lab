/**
 * loudTone.js — 「响度与振幅」音效发生器（WebAudio，懒惰创建）
 *
 * API：
 *   unlock()                                 —— 在用户手势里调用，创建/恢复 AudioContext
 *   tone(freq, level, { dur, delay })        —— 演示纯音（正弦 + 少量三角波），固定频率、不同电平 → 听响度变化
 *   fork(level, { delay })                   —— 敲击音叉（440 Hz 基频 + 2.76f、5.4f 泛音 + 敲击瞬态，指数衰减）
 *   tick(level, { delay })                   —— 界面轻提示音
 *   stop()                                   —— 立即停止所有正在发声的节点
 *   close()                                  —— 释放 AudioContext
 *
 * 说明：电平仅用于课堂演示（受设备音量/喇叭限制，不代表真实声压级 dB）；
 * 为了忠实还原“轻敲轻、重敲响”的对比，本模块不接压缩器，直接用增益控制电平；
 * 频率始终是真实频率（440 Hz 等），不做慢放。
 */

export function createLoudTone() {
  let ctx = null
  let master = null
  const live = new Set()

  function ensure() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.9
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  }

  function track(...srcs) {
    for (const s of srcs) {
      live.add(s)
      s.onended = () => live.delete(s)
    }
  }

  function unlock() {
    ensure()
  }

  /** 演示纯音：固定频率、按 level 改变响度（平滑起落防咔哒） */
  function tone(freq = 440, level = 0.5, { dur = 0.9, delay = 0 } = {}) {
    const c = ensure()
    if (!c) return
    const f = Math.max(20, Math.min(16000, freq))
    const t0 = c.currentTime + Math.max(0, delay)
    const d = Math.max(0.08, dur)
    const lv = Math.max(0.001, Math.min(1, level)) * 0.42

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.025)
    g.gain.setValueAtTime(lv, t0 + Math.max(0.03, d - 0.1))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    g.connect(master)

    const o1 = c.createOscillator()
    o1.type = 'sine'
    o1.frequency.setValueAtTime(f, t0)
    const g1 = c.createGain()
    g1.gain.value = 1
    o1.connect(g1)
    g1.connect(g)

    /* 少量三角波泛音（0.16）让手机小喇叭也能听出响度差异 */
    const o2 = c.createOscillator()
    o2.type = 'triangle'
    o2.frequency.setValueAtTime(f, t0)
    const g2 = c.createGain()
    g2.gain.value = 0.16
    o2.connect(g2)
    g2.connect(g)

    for (const o of [o1, o2]) {
      o.start(t0)
      o.stop(t0 + d + 0.04)
    }
    track(o1, o2)
  }

  /** 敲击音叉：440 Hz 基频 + 2.76f / 5.4f 泛音（自由-自由杆振动模态），起音“叮”后指数衰减；delay 用于等敲击锤挥到叉臂 */
  function fork(level = 0.6, { delay = 0 } = {}) {
    const c = ensure()
    if (!c) return
    const f = 440
    const t0 = c.currentTime + Math.max(0, delay)
    const dur = 1.9
    const lv = Math.max(0.012, Math.min(1, level)) * 0.55

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, lv * 0.55), t0 + 0.35)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    g.connect(master)

    const parts = [[1, 1], [2.756, 0.34], [5.404, 0.16]]
    const oscs = []
    for (const [ratio, w] of parts) {
      const o = c.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f * ratio, t0)
      const gp = c.createGain()
      gp.gain.value = w
      o.connect(gp)
      gp.connect(g)
      o.start(t0)
      o.stop(t0 + dur + 0.05)
      oscs.push(o)
    }

    /* 敲击瞬态：极短的敲击“嗒”声 */
    let noise = null
    try {
      const len = Math.floor(c.sampleRate * 0.02)
      const buf = c.createBuffer(1, len, c.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
      noise = c.createBufferSource()
      noise.buffer = buf
      const bp = c.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 2800
      bp.Q.value = 1.2
      const gn = c.createGain()
      gn.gain.setValueAtTime(Math.max(0.004, lv * 0.7), t0)
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.02)
      noise.connect(bp)
      bp.connect(gn)
      gn.connect(master)
    } catch {
      noise = null
    }
    if (noise) {
      noise.start(t0)
      noise.stop(t0 + 0.03)
      track(noise)
    }
    track(...oscs)
  }

  /** 轻提示音（无音高的短促“嗒”） */
  function tick(level = 0.4, { delay = 0 } = {}) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime + Math.max(0, delay)
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(1320, t0)
    o.frequency.exponentialRampToValueAtTime(880, t0 + 0.05)
    const g = c.createGain()
    const lv = Math.max(0, Math.min(1, level)) * 0.25
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07)
    o.connect(g)
    g.connect(master)
    o.start(t0)
    o.stop(t0 + 0.1)
    track(o)
  }

  function stop() {
    for (const src of live) {
      try { src.stop() } catch { /* 已结束 */ }
    }
    live.clear()
  }

  function close() {
    stop()
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, tone, fork, tick, stop, close }
}