const fs = require('fs')
const s = fs.readFileSync('src/lab/scenes/FaradayLawScene.jsx', 'utf8')
let line = 1
const stack = []
let inStr = null
let inBlockComment = false
let inLineComment = false
for (let i = 0; i < s.length; i++) {
  const c = s[i]
  const n = s[i + 1]
  if (c === '\n') { line++; inLineComment = false; continue }
  if (inLineComment) continue
  if (inBlockComment) { if (c === '*' && n === '/') { inBlockComment = false; i++ } continue }
  if (inStr) { if (c === '\\') { i++; continue } if (c === inStr) inStr = null; continue }
  if (c === '/' && n === '/') { inLineComment = true; i++; continue }
  if (c === '/' && n === '*') { inBlockComment = true; i++; continue }
  if (c === '"' || c === "'" || c === '`') { inStr = c; continue }
  if (c === '{' || c === '(' || c === '[') stack.push({ c, line })
  if (c === '}' || c === ')' || c === ']') {
    const top = stack.pop()
    const pair = { '}': '{', ')': '(', ']': '[' }[c]
    if (!top || top.c !== pair) {
      console.log('MISMATCH at line', line, 'got', c, 'expected close of', top && top.c, 'opened at line', top && top.line)
      process.exit(0)
    }
  }
}
console.log('unclosed:', stack.map((x) => x.c + '@' + x.line).join(' | ') || 'none')
