/**
 * timbreTone.js — 「音色与波形」音效发生器（WebAudio，懒惰创建）
 *
 * API：
 *   unlock()                              —— 在用户手势里调用，创建/恢复 AudioContext
 *   play(id, { dur, delay, level })       —— 播放一种音色（sine/square/triangle/sawtooth），
 *                                            440 Hz 标准音 A4，类型用 WebAudio 内置振荡器（带限，避免刺耳混叠）；
 *                                            增益按 soundTimbreModel.playGainOf(id) 做等响度均衡，
 *                                            让四种音色输出有效值相同，听感响度大致相同。
 *   tick(level, { delay })                —— 界面轻提示音
 *   stop()                                —— 立即停止所有正在发声的节点
 *   close()                               —— 释放 AudioContext
 *
 * 说明：频率为真实 440 Hz（不慢放）；电平仅作课堂演示，受设备喇叭与音量影响。
 */

import { BASE_FREQ, playGainOf } from './soundTimbreModel'

const OSC_TYPE = {
  sine: 'sine',
  square: 'square',
  triangle: 'triangle',
  sawtooth: 'sawtooth',
}

export function createTimbreTone() {
  let ctx = null
  let master = null
  const live = new Set()

  function ensure() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.95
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

  /** 播放一种音色：440 Hz，等响度均衡后的增益，平滑起落防咔哒 */
  function play(id, { dur = 1.25, delay = 0, level = 1 } = {}) {
    const c = ensure()
    if (!c) return
    const type = OSC_TYPE[id] || 'sine'
    const t0 = c.currentTime + Math.max(0, delay)
    const d = Math.max(0.12, dur)
    const lv = playGainOf(id) * Math.max(0.05, Math.min(1, level))

    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(BASE_FREQ, t0)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.02)
    g.gain.setValueAtTime(lv, t0 + Math.max(0.03, d - 0.08))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    o.connect(g)
    g.connect(master)
    o.start(t0)
    o.stop(t0 + d + 0.03)
    track(o)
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

  return { unlock, play, tick, stop, close }
}