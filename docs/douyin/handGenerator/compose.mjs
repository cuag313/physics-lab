/**
 * 第 01 期手摇发电机 · 竖屏成片合成（草稿版）
 * 输入：.douyin-tmp/handGenerator/frames 截帧 + .douyin-tmp/tts/cXX.wav SAPI 配音
 * 输出：docs/douyin/handGenerator/成片/01-手摇发电机-配音字幕草稿.mp4（1080×1920 30fps + AAC）
 * 跑：node .douyin-tmp/compose.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const ROOT = process.cwd()
const TMP = path.join(ROOT, '.douyin-tmp')
const FRAMES = path.join(TMP, 'handGenerator', 'frames')
const TTS = path.join(TMP, 'tts')
const WORK = path.join(TMP, 'compose')
fs.rmSync(WORK, { recursive: true, force: true })
fs.mkdirSync(path.join(WORK, 'txt'), { recursive: true })
const OUTDIR = path.join(ROOT, 'docs', 'douyin', 'handGenerator', '成片')
fs.mkdirSync(OUTDIR, { recursive: true })
const OUT = path.join(OUTDIR, '01-手摇发电机-配音字幕草稿.mp4')

const W = 1080, H = 1920, VY = 548, VH = 608, FR = 8.54
/* 录屏整帧 1920×1080 裁出左侧实验画布区（去掉右侧六栏文字，手机上看才够大）；1355:762 正好 16:9 */
const CANVAS = '1355:762:0:84'
const FONT_B = "C\\:/Windows/Fonts/msyhbd.ttc"
const FONT_R = "C\\:/Windows/Fonts/msyh.ttc"
const C = { bg: '0x0a1122', amber: '0xffb300', cyan: '0x38bdf8', white: '0xf8fafc', green: '0x34d399', panel: '0x101d34', muted: '0x94a3b8', navy: '0x0b1526' }

const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { encoding: 'utf8' })
  if (r.status !== 0) { console.error(r.stderr); throw new Error('ffmpeg failed') }
}

/* ---------------- 配音与时间轴 ---------------- */
const LEAD = 0.3, GAP = 0.18, TAIL = 0.35
const probe = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim())

// 每镜：cues[ {wav, sub} ]，时间按 wav 实测时长累加
const SHOTS = [
  { id: '01-hook', cues: [ { wav: 'c01', sub: '摇得越快，灯泡越亮？' }, { wav: 'c02', sub: '指针为什么左右摆？' } ], build: buildShot1 },
  { id: '02-speed', cues: [ { wav: 'c03', sub: '2圈→4圈→6圈' }, { wav: 'c04', sub: '越摇越亮' } ], build: buildShot2 },
  { id: '03-ac', cues: [ { wav: 'c05', sub: '指针不往一边偏' }, { wav: 'c06', sub: '围着 0 左右摆' } ], build: buildShot3 },
  { id: '04-struct', cues: [ { wav: 'c07', sub: '线圈夹在 N、S 磁极之间' }, { wav: 'c08', sub: '线圈每转过半圈' }, { wav: 'c09', sub: '电流方向反向一次' }, { wav: 'c10', sub: '这就是交流电' } ], build: buildShot4 },
  { id: '05-led', cues: [ { wav: 'c11', sub: '交流：两只LED交替亮' }, { wav: 'c12', sub: '换直流款→只剩一只亮' } ], build: buildShot5 },
  { id: '06-conclusion', cues: [ { wav: 'c13', sub: '换向器：只改方向，不增能量' }, { wav: 'c14', sub: '转速越大，电动势越大' } ], build: buildShot6 },
  { id: '07-end', cues: [ { wav: 'c15', sub: '这是仿真实验' }, { wav: 'c16', sub: '搜「手摇发电机」自己摇一遍' } ], build: buildShot7 },
]

let gt = 0
const audioPlacements = []   // {wav, at}
for (const sh of SHOTS) {
  let t = LEAD
  sh.cueTimes = []
  for (const c of sh.cues) {
    const d = probe(path.join(TTS, c.wav + '.wav'))
    c.dur = d
    c.start = t; c.end = t + d
    sh.cueTimes.push([t, t + d + 0.05, c.sub])
    audioPlacements.push({ wav: c.wav, at: gt + t })
    t += d + GAP
  }
  /* 个别镜画面需要比口播多停一会儿（如 ③ 转速要留时间给 6 r/s 亮出来） */
  const HOLD = { '02-speed': 1.2 }
  sh.dur = +(t - GAP + TAIL + (HOLD[sh.id] || 0)).toFixed(2)
  sh.gstart = +gt.toFixed(2)
  gt += sh.dur
}
const TOTAL = +gt.toFixed(2)
console.log('时间轴：', SHOTS.map((s) => `${s.id}=${s.gstart}+${s.dur}s`).join(' | '), 'TOTAL', TOTAL)

/* ---------------- 画面算子 ---------------- */
let textSeq = 0
const textOps = []
const boxOps = []

function T(ops, o) {
  const id = ++textSeq
  const f = path.join(WORK, 'txt', `t${String(id).padStart(3, '0')}.txt`)
  fs.writeFileSync(f, o.t, 'utf8')
  const [a, b] = o.en || [0, 1e9]
  const font = o.r ? FONT_R : FONT_B
  const x = o.x !== undefined ? o.x : '(w-text_w)/2'
  const color = o.color || C.white
  const alpha = o.alpha !== undefined ? o.alpha : 1
  const fx = [
    `fontfile='${font}'`, `textfile='${f.replace(/\\/g, '/').replace(':', '\\:')}'`, 'expansion=none',
    `fontsize=${o.size}`, `fontcolor=${color}@${alpha}`, `x=${x}`, `y=${o.y}`,
    o.box ? `box=1:boxcolor=${C.navy}@0.88:boxborderw=${o.pad || 24}` : '',
    o.border ? `borderw=${o.border.w || 3}:bordercolor=${o.border.c || 'black'}@${o.border.a || 0.8}` : '',
    `enable='between(t,${a},${b})'`,
  ].filter(Boolean).join(':')
  ops.push(`drawtext=${fx}`)
}
function B(ops, o) {
  const [a, b] = o.en || [0, 1e9]
  ops.push(`drawbox=x=${o.x}:y=${o.y}:w=${o.w}:h=${o.h}:color=${o.c}@${o.a !== undefined ? o.a : 1}:t=${o.t || 'fill'}:enable='between(t,${a},${b})'`)
}

function commonTop(ops) {
  T(ops, { t: '一个实验看懂物理 · 01 手摇发电机', size: 34, y: 62, alpha: 0.72 })
  B(ops, { x: 500, y: 122, w: 80, h: 5, c: C.amber, a: 0.9 })
  B(ops, { x: 884, y: 58, w: 156, h: 52, c: C.amber, a: 0.16 })
  B(ops, { x: 884, y: 58, w: 156, h: 52, c: C.amber, a: 0.8, t: 2 })
  T(ops, { t: '仿真实验', size: 30, y: 68, color: C.amber, x: 902 })
}
function subs(ops, sh, y = 1630, size = 62) {
  for (const [a, b, s] of sh.cueTimes) T(ops, { t: s, size, y, box: true, pad: 26, en: [a, b] })
}
function videoFrameLines(ops, a, b) {
  B(ops, { x: 0, y: VY - 3, w: W, h: 4, c: C.amber, a: 0.6, en: [a, b] })
  B(ops, { x: 0, y: VY + VH - 1, w: W, h: 4, c: C.amber, a: 0.6, en: [a, b] })
}

/* ---------------- 各镜 ---------------- */
function buildShot1(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur, tB = 2.9
  ops.clips = [
    { type: 'seq', start: 200, n: 59, crop: '480:270:425:505', dur: tB, t0: 0 },
    { type: 'seq', start: 92, n: 35, crop: '480:270:425:505', dur: d - tB, t0: tB },
  ]
  videoFrameLines(ops, 0, d)
  T(ops, { t: '摇得越快，灯越亮？', size: 84, y: 178, color: C.amber, en: [0, tB] })
  T(ops, { t: '指针为什么左右摆？', size: 88, y: 176, color: C.white, en: [tB, d] })
  T(ops, { t: '灵敏电流计 · 中央零点 · 满偏 150 mA', size: 38, y: 1196, color: C.cyan, alpha: 0.95, en: [tB, d] })
  T(ops, { t: '同一台手摇发电机，换一种接法看电流', size: 38, y: 1196, color: C.cyan, alpha: 0.95, en: [0, tB] })
  subs(ops, sh, 1470, 66)
  return ops
}

function buildShot2(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur
  /* 原始段 0→6 r/s 爬坡太慢（6 r/s 只在末 1 s），拆成 2 / 4 / 6 r/s 三段各停一会儿 */
  ops.clips = [
    { type: 'seq', start: 188, n: 14, dur: 2.0, t0: 0, crop: CANVAS },
    { type: 'seq', start: 214, n: 13, dur: 2.2, t0: 2.0, crop: CANVAS },
    { type: 'seq', start: 240, n: 8, dur: d - 4.2, t0: 4.2, crop: CANVAS },
  ]
  videoFrameLines(ops, 0, d)
  T(ops, { t: '2圈 → 4圈 → 6圈', size: 92, y: 168, color: C.amber })
  T(ops, { t: '越摇越亮', size: 88, y: 286, color: C.white })
  const chips = [
    ['2 r/s', '2.0 V · 41 mW', 0.3],
    ['4 r/s', '4.0 V · 166 mW', 2.0],
    ['6 r/s', '6.0 V · 373 mW', 4.2],
  ]
  chips.forEach(([a, b, t0], i) => {
    const x = 56 + i * 326
    B(ops, { x, y: 1200, w: 316, h: 118, c: C.panel, a: 0.95, en: [t0, d] })
    B(ops, { x, y: 1200, w: 316, h: 118, c: i === 2 ? C.amber : C.cyan, a: 0.85, t: 2, en: [t0, d] })
    T(ops, { t: a, size: 40, y: 1214, color: C.amber, x: `${x}+(316-text_w)/2`, en: [t0, d] })
    T(ops, { t: b, size: 38, y: 1266, color: C.white, x: `${x}+(316-text_w)/2`, en: [t0, d] })
  })
  T(ops, { t: 'Em = n × 1.0 V　6 r/s 平均 373 mW ≈ 半亮（额定 750 mW）', size: 34, y: 1346, color: C.cyan, en: [4.2, d] })
  subs(ops, sh, 1470, 66)
  return ops
}

function buildShot3(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur
  ops.clips = [{ type: 'seq', start: 85, n: 66, dur: d, t0: 0, crop: CANVAS }]
  videoFrameLines(ops, 0, d)
  T(ops, { t: '指针不往一边偏', size: 82, y: 170, color: C.white })
  T(ops, { t: '围着 0 左右摆', size: 90, y: 278, color: C.cyan })
  B(ops, { x: 90, y: 1210, w: 900, h: 104, c: C.panel, a: 0.95, en: [0.5, d] })
  B(ops, { x: 90, y: 1210, w: 900, h: 104, c: C.amber, a: 0.85, t: 2, en: [0.5, d] })
  T(ops, { t: 'n = 3 r/s　·　f = 2n = 6 Hz', size: 50, y: 1230, color: C.amber, en: [0.5, d] })
  T(ops, { t: '线圈每秒反向 12 次 → 指针围着 0 左右摆', size: 42, y: 1340, color: C.white, alpha: 0.95, en: [0.5, d] })
  subs(ops, sh, 1470, 66)
  return ops
}

function buildShot4(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur
  ops.clips = [{ type: 'seq', start: 1, n: 71, dur: d, t0: 0, crop: CANVAS }]
  videoFrameLines(ops, 0, d)
  const c = sh.cueTimes
  T(ops, { t: '线圈夹在 N、S 磁极之间', size: 74, y: 172, color: C.white, en: [0, c[1][0]] })
  T(ops, { t: '每转过半圈', size: 84, y: 172, color: C.white, en: [c[1][0], c[3][0]] })
  T(ops, { t: '电流方向反向一次', size: 84, y: 276, color: C.amber, en: [c[1][0], c[3][0]] })
  T(ops, { t: '这就是交流电', size: 100, y: 220, color: C.cyan, en: [c[3][0], d] })
  T(ops, { t: '线圈每转半圈，切割磁感线的方向就反过来', size: 36, y: 380, color: C.white, alpha: 0.85, en: [c[1][0], c[3][0]] })
  T(ops, { t: '交流电 = 电流方向周期性改变', size: 46, y: 350, color: C.white, alpha: 0.95, en: [c[3][0], d] })
  B(ops, { x: 140, y: 1205, w: 800, h: 92, c: C.panel, a: 0.92, en: [0.3, d] })
  B(ops, { x: 140, y: 1205, w: 800, h: 92, c: C.cyan, a: 0.7, t: 2, en: [0.3, d] })
  T(ops, { t: '线圈夹在 N、S 两极间　·　每半圈反向一次', size: 42, y: 1226, color: C.cyan, en: [0.3, d] })
  subs(ops, sh, 1470, 62)
  return ops
}

function buildShot5(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur, tSw = 5.0
  ops.clips = [
    { type: 'seq', start: 272, n: 34, crop: '400:225:480:560', dur: tSw, t0: 0 },
    { type: 'still', frame: 315, crop: '400:225:480:560', dur: 2.0, t0: tSw },
    { type: 'seq', start: 308, n: 22, crop: '400:225:480:560', dur: d - tSw - 2.0, t0: tSw + 2.0 },
  ]
  videoFrameLines(ops, 0, d)
  T(ops, { t: '两只方向相反的 LED', size: 76, y: 170, color: C.white })
  T(ops, { t: '交流：红绿交替亮', size: 62, y: 282, color: C.cyan, en: [0, tSw] })
  T(ops, { t: '直流：只剩一只亮', size: 62, y: 282, color: C.amber, en: [tSw, d] })
  B(ops, { x: 70, y: 1200, w: 940, h: 92, c: C.panel, a: 0.95, en: [0.4, d] })
  B(ops, { x: 70, y: 1200, w: 940, h: 92, c: C.cyan, a: 0.85, t: 2, en: [0.4, tSw] })
  B(ops, { x: 70, y: 1200, w: 940, h: 92, c: C.amber, a: 0.85, t: 2, en: [tSw, d] })
  T(ops, { t: '交流：A、B 各导通 50%（交替亮）', size: 46, y: 1222, color: C.cyan, en: [0.4, tSw] })
  T(ops, { t: '换向器：只有 A 导通，占空比 100%', size: 46, y: 1222, color: C.amber, en: [tSw, d] })
  T(ops, { t: '换向器只改方向，不增加能量（整流后为脉动直流）', size: 36, y: 1312, color: C.white, alpha: 0.9, en: [tSw, d] })
  T(ops, { t: 'LED 方向相反：同一时刻只有一个方向能导通', size: 36, y: 1312, color: C.white, alpha: 0.9, en: [0.4, tSw] })
  subs(ops, sh, 1470, 62)
  return ops
}

function buildShot6(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur
  ops.clips = [
    { type: 'still', frame: 225, crop: '480:270:425:505', bw: 640, bh: 360, x: 220, y: 1010, dur: d, t0: 0.4 },
  ]
  T(ops, { t: '记住三件事', size: 92, y: 150, color: C.amber })
  const cards = [
    [300, C.cyan, '① 每半圈反向一次 = 交流电', '线圈每转半圈，电流方向就反向一次', C.cyan],
    [530, C.amber, '② 换向器：只改方向，不增能量', '整流后是脉动直流，平均功率不变', C.amber],
    [760, C.green, '③ Em = n × 1.0 V，转速越大灯越亮', 'P ∝ n²（4 r/s 功率是 2 r/s 的 4 倍）', C.green],
  ]
  cards.forEach(([y, col, a, b, c2], i) => {
    const t0 = 0.4 + i * 0.35
    B(ops, { x: 70, y, w: 940, h: 200, c: C.panel, a: 0.95, en: [t0, d] })
    B(ops, { x: 70, y, w: 940, h: 200, c: col, a: 0.85, t: 3, en: [t0, d] })
    T(ops, { t: a, size: i === 2 ? 50 : 56, y: y + 38, color: C.white, en: [t0, d] })
    T(ops, { t: b, size: 38, y: y + 122, color: c2, alpha: 0.95, en: [t0, d] })
  })
  B(ops, { x: 216, y: 1006, w: 648, h: 368, c: C.cyan, a: 0.7, t: 3, en: [0.4, d] })
  T(ops, { t: '6 r/s 平均功率 373 mW ≈ 额定 750 mW 的一半（半亮，不是满亮）', size: 32, y: 1392, color: C.muted, en: [0.4, d] })
  subs(ops, sh, 1490, 60)
  T(ops, { t: '这是仿真实验，数值按站点模型算出', size: 34, y: 1800, color: C.white, alpha: 0.6 })
  return ops
}

function buildShot7(sh) {
  const ops = []
  commonTop(ops)
  const d = sh.dur
  /* Tab2 录屏是未装配的空白台面，不适合当片尾；整镜改为模糊实拍底 + 引导卡 */
  ops.clips = [{ type: 'still', frame: 400, cover: true, dur: d, t0: 0 }]
  const e = [0.2, d]
  T(ops, { t: '你也可以自己动手搭一遍', size: 48, y: 322, color: C.amber, en: e })
  T(ops, { t: 'physics-lab', size: 120, y: 420, color: C.cyan, en: e })
  T(ops, { t: '物理仿真实验室', size: 58, y: 596, en: e })
  B(ops, { x: 460, y: 706, w: 160, h: 6, c: C.amber, a: 0.9, en: e })
  T(ops, { t: '搜「手摇发电机」', size: 90, y: 776, color: C.amber, en: e })
  T(ops, { t: '自己摇一遍', size: 78, y: 930, en: e })
  T(ops, { t: '电脑 / 手机浏览器打开，一百多个可动手实验', size: 40, y: 1076, color: C.cyan, alpha: 0.92, en: e })
  B(ops, { x: 290, y: 1190, w: 500, h: 96, c: C.amber, a: 0.16, en: e })
  B(ops, { x: 290, y: 1190, w: 500, h: 96, c: C.amber, a: 0.9, t: 3, en: e })
  T(ops, { t: '评论区置顶有入口', size: 46, y: 1212, color: C.white, en: e })
  T(ops, { t: '这是仿真实验，数值按站点模型算出', size: 34, y: 1800, color: C.white, alpha: 0.65, en: e })
  subs(ops, sh, 1470, 64)
  return ops
}

/* ---------------- 逐镜渲染 ---------------- */
const shotFiles = []
for (const sh of SHOTS) {
  const ops = sh.build(sh)
  const args = ['-f', 'lavfi', '-t', String(sh.dur), '-i', `color=c=${C.bg}:s=${W}x${H}:r=30`]
  const parts = []
  let last = '0:v'
  ;(ops.clips || []).forEach((c, idx) => {
    const inp = idx + 1
    const dw = c.bw || W, dh = c.bh || VH, dx = c.x || 0, dy = c.y !== undefined ? c.y : VY
    let v
    if (c.type === 'seq') {
      args.push('-framerate', String(FR), '-start_number', String(c.start), '-i', path.join(FRAMES, `f_%05d.jpg`))
      const factor = (c.dur * FR) / c.n
      v = `[${inp}:v]trim=end_frame=${c.n},setpts=PTS-STARTPTS,${c.crop ? `crop=${c.crop},` : ''}scale=${dw}:${dh}:flags=lanczos,setpts=PTS*${factor.toFixed(5)},fps=30,trim=duration=${c.dur.toFixed(3)},setpts=PTS-STARTPTS[c${idx}]`
    } else {
      args.push('-loop', '1', '-framerate', '30', '-t', String(c.dur + 0.2), '-i', path.join(FRAMES, `f_${String(c.frame).padStart(5, '0')}.jpg`))
      if (c.cover) {
        v = `[${inp}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=18:5,colorchannelmixer=rr=0.34:gg=0.34:bb=0.38,fps=30,trim=duration=${c.dur.toFixed(3)},setpts=PTS-STARTPTS[c${idx}]`
      } else {
        v = `[${inp}:v]${c.crop ? `crop=${c.crop},` : ''}scale=${dw}:${dh}:flags=lanczos,fps=30,trim=duration=${c.dur.toFixed(3)},setpts=PTS-STARTPTS[c${idx}]`
      }
    }
    parts.push(v)
    const next = `o${idx}`
    parts.push(`[${last}][c${idx}]overlay=${dx}:${dy}:enable='between(t,${c.t0.toFixed(3)},${(c.t0 + c.dur).toFixed(3)})'[${next}]`)
    last = next
  })
  const gfx = ops.filter((x) => typeof x === 'string')
  parts.push(`[${last}]${gfx.join(',')}[vout]`)
  const fscript = path.join(WORK, `${sh.id}.txt`)
  fs.writeFileSync(fscript, parts.join(';\n'), 'utf8')
  const out = path.join(WORK, `${sh.id}.mp4`)
  ff([...args, '-filter_complex_script', fscript, '-map', '[vout]', '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-t', String(sh.dur), out])
  shotFiles.push(out)
  console.log('✓ 渲染', sh.id, sh.dur + 's')
}

/* ---------------- 拼接 + 混音 ---------------- */
const list = path.join(WORK, 'list.txt')
fs.writeFileSync(list, shotFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf8')
const silent = path.join(WORK, 'video.mp4')
ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent])

const aArgs = []
const afilt = []
audioPlacements.forEach((p, i) => {
  aArgs.push('-i', path.join(TTS, p.wav + '.wav'))
  const ms = Math.round(p.at * 1000)
  afilt.push(`[${i}:a]aresample=44100,adelay=${ms}:all=1[a${i}]`)
})
const amixIns = audioPlacements.map((_, i) => `[a${i}]`).join('')
afilt.push(`${amixIns}amix=inputs=${audioPlacements.length}:normalize=0:dropout_transition=0,apad,atrim=duration=${TOTAL},loudnorm=I=-16:TP=-1.5:LRA=11[aout]`)
const aScript = path.join(WORK, 'audio.txt')
fs.writeFileSync(aScript, afilt.join(';\n'), 'utf8')
ff([...aArgs, '-filter_complex_script', aScript, '-map', '[aout]', '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', path.join(WORK, 'audio.wav')])

ff(['-i', silent, '-i', path.join(WORK, 'audio.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', String(TOTAL), OUT])
console.log('✓ 成片 →', OUT, `(总时长 ${TOTAL}s)`)