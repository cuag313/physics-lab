// scripts/check-objective.mjs
// 校验：catalog 每条 objective 存在且 <=20 字符；description 长度提示；
// 知识栏 ** 配对检查（只扫描 jsx/js 字符串字面量，排除注释与幂运算符 **）。
//
// 用法：node scripts/check-objective.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, extname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXPERIMENT_CATALOG } from '../src/lab/scenes/catalog.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const MAX_CHARS = 20 // 默认口径：字符数（汉字/字母/数字/标点均计 1）
const STRICT_LETTER_WIDTH = false // 置 true 时按“字母宽度”判定（汉字/全角≈2，ASCII≈1）

const charLen = (s) => [...String(s ?? '')].length
const letterWidth = (s) =>
  [...String(s ?? '')].reduce((n, ch) => {
    if (/[A-Za-z0-9]/.test(ch)) return n + 1
    if (/\s/.test(ch)) return n + 0.5
    return n + 2 // 汉字、全角标点等
  }, 0)

let fail = 0
let missing = 0
let withObjective = 0
const missingList = []

for (const e of EXPERIMENT_CATALOG) {
  const obj = e.objective
  if (!obj) {
    missing++
    missingList.push(`${e.key}（长 ${charLen(e.description)} 字）`)
    continue
  }
  withObjective++
  if (String(obj) !== String(obj).trim()) {
    fail++
    console.error(`[首尾空白] ${e.key}：「${obj}」`)
  }
  const c = charLen(obj)
  const w = letterWidth(obj)
  const over = STRICT_LETTER_WIDTH ? w > MAX_CHARS : c > MAX_CHARS
  if (over) {
    fail++
    console.error(`[超长] ${e.key}：${c} 字符 / 宽度 ${w} ——「${obj}」`)
  }
}

console.log(`catalog：共 ${EXPERIMENT_CATALOG.length} 项，已有 objective ${withObjective} 项，缺 ${missing} 项（回退 description）`)
if (missingList.length) {
  console.log(`  前几项缺口：${missingList.slice(0, 6).join('、')}${missingList.length > 6 ? ` … 等 ${missingList.length} 项` : ''}`)
}

// 取出的字符串字面量：{ quote, text, line }
// 模板字符串里的 ${...} 表达式按代码处理（去掉），避免把幂运算当加粗标记。
function extractStringLiterals(src) {
  const out = []
  const n = src.length
  let i = 0
  let line = 1
  const adv = (k) => {
    for (let t = 0; t < k && i < n; t++) {
      if (src[i] === '\n') line++
      i++
    }
  }
  while (i < n) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === '/' && next === '/') {
      while (i < n && src[i] !== '\n') i++
      continue
    }
    if (ch === '/' && next === '*') {
      adv(2)
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) adv(1)
      adv(2)
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      const startLine = line
      let j = i + 1
      let buf = ''
      while (j < n) {
        const c = src[j]
        if (c === '\\') {
          buf += src.slice(j, j + 2)
          j += 2
          continue
        }
        if (c === quote) break
        if (quote !== '`' && c === '\n') break // 未闭合的普通字符串
        buf += c
        j++
      }
      const text = quote === '`' ? buf.replace(/\$\{[^}]*\}/g, '${}') : buf
      out.push({ quote, text, line: startLine })
      adv(j - i + 1)
      continue
    }
    adv(1)
  }
  return out
}

function walk(dir, list = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, list)
    else if (extname(p) === '.jsx') list.push(p)
  }
  return list
}

let literalWithBold = 0
for (const p of walk(join(ROOT, 'src/lab/scenes'))) {
  const src = readFileSync(p, 'utf8')
  const rel = relative(ROOT, p)
  for (const lit of extractStringLiterals(src)) {
    // 跳过 import.meta.glob 之类的路径通配串（含 /**/ 或 /**）
    if (/(^|\/)\*\*(\/|$)/.test(lit.text)) continue
    const marks = lit.text.match(/\*\*/g) || []
    if (marks.length === 0) continue
    literalWithBold++
    if (marks.length % 2 !== 0) {
      fail++
      console.error(`[星号未配对] ${rel}:${lit.line}：字符串内出现 ${marks.length} 个 ** ——「${lit.text.slice(0, 48)}…」`)
    }
  }
}

// catalog 的 objective 里也不应出现裸 ** 或未闭合标记
for (const e of EXPERIMENT_CATALOG) {
  if (e.objective && e.objective.includes('**')) {
    fail++
    console.error(`[objective 含 **] ${e.key}：「${e.objective}」`)
  }
}

console.log(`含加粗标记的字符串字面量：${literalWithBold} 处`)
console.log(fail === 0 ? '✅ objective 与加粗标记校验通过' : `❌ 发现 ${fail} 个问题`)
process.exit(fail === 0 ? 0 : 1)