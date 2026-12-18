/**
 * stringTone.js — 「弦振动与驻波」音效发生器（WebAudio，懒惰创建）
 *
 * API：
 *   unlock()                         —— 用户手势里调用，创建/恢复 AudioContext
 *   hold(freq, level)                —— 持续发声（模拟弦被驱动器持续激发）：基频 + 2 次泛音（少量），
 *                                      频率/音量平滑跟随（L 或 T 变化时音调连续变化）；level = 0 即静音
 *   stopHold()                       —— 停止持续发声
 *   tone(freq, level, { dur, delay })—— 短纯音（提示 / 音叉）
 *   tick(level)                      —— 轻提示音
 *   stop()                           —— 停掉所有一次性声音与持续音
 *   close()                          —— 释放 AudioContext
 *
 * 说明：频率参数为真实数值（Hz），不做慢放或变调；音量仅作示意，不代表真实声压级。
 * 声音是教学示意（弦受迫振动发声近似为基频为主的复合音），不是严格录音。
 */

export function createStringTone() {
  let ctx = null
  let master = null
  let hold = null // { osc, osc2, g2, gain }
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

  function ensureHold(c) {
    if (hold) return hold
    const gain = c.createGain()
    gain.gain.value = 0.0001
    gain.connect(master)
    const osc = c.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 220
    const g1 = c.createGain()
    g1.gain.value = 1
    osc.connect(g1)
    g1.connect(gain)
    const osc2 = c.createOscillator()
    osc2.type = 'sine'
    osc2.frequency.value = 440
    const g2 = c.createGain()
    g2.gain.value = 0.22 // 少量 2 次泛音，听感更像“弦音”
    osc2.connect(g2)
    g2.connect(gain)
    osc.start()
    osc2.start()
    hold = { osc, osc2, g2, gain }
    return hold
  }

  /** 持续发声：freq（Hz），level ∈ [0,1]（0 静音） */
  function holdTone(freq, level) {
    const c = ensure()
    if (!c) return
    const h = ensureHold(c)
    const now = c.currentTime
    const f = Math.max(30, Math.min(6000, freq || 220))
    const lv = Math.max(0, Math.min(1, level || 0))
    h.osc.frequency.setTargetAtTime(f, now, 0.035)
    h.osc2.frequency.setTargetAtTime(Math.min(12000, f * 2), now, 0.035)
    h.gain.gain.setTargetAtTime(Math.max(0.0001, lv * 0.16), now, 0.035)
  }

  function stopHold() {
    if (!hold || !ctx) return
    hold.gain.gain.cancelScheduledValues(ctx.currentTime)
    hold.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03)
  }

  function tone(freq = 440, level = 0.5, { dur = 0.8, delay = 0, type = 'sine' } = {}) {
    const c = ensure()
    if (!c) return
    const f = Math.max(30, Math.min(12000, freq))
    const t0 = c.currentTime + Math.max(0, delay)
    const d = Math.max(0.08, dur)
    const lv = Math.max(0.001, Math.min(1, level)) * 0.38
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.025)
    g.gain.setValueAtTime(lv, t0 + Math.max(0.03, d - 0.1))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    g.connect(master)
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t0)
    o.connect(g)
    o.start(t0)
    o.stop(t0 + d + 0.04)
    track(o)
  }

  function tick(level = 0.4) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(1320, t0)
    o.frequency.exponentialRampToValueAtTime(880, t0 + 0.05)
    const g = c.createGain()
    const lv = Math.max(0, Math.min(1, level)) * 0.24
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
    stopHold()
  }

  function close() {
    stop()
    if (hold) {
      try { hold.osc.stop() } catch { /* ignore */ }
      try { hold.osc2.stop() } catch { /* ignore */ }
      hold = null
    }
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, hold: holdTone, stopHold, tone, tick, stop, close }
}