import io, re, os

src_path = r'D:\PythonProject\physics-lab\audit\wf\generator.js'
out_path = r'D:\PythonProject\physics-lab\src\lab\scenes\wf\generator.js'
os.makedirs(os.path.dirname(out_path), exist_ok=True)

s = io.open(src_path, encoding='latin-1').read()
s = s.replace('document.addEventListener("DOMContentLoaded",start,false);', '')

head = '''/*!
 * Generator —— 原始实现：Walter Fendt, www.walter-fendt.de (1998 / 2015)
 * 原脚本 generator.js 的授权声明（须原样保留）：
 *   "Dieses Programm darf - auch in veränderter Form - für nicht-kommerzielle
 *    Zwecke verwendet und weitergegeben werden, solange dieser Hinweis nicht
 *    entfernt wird."
 * 本文件仅做最小改动：去掉 DOM 事件绑定与 start()，改为导出 createGenerator()，
 * 由 React 画布以 600x400 的离屏画布逐帧驱动。
 */
export default function createGenerator() {
  var symbolTime = 't'
  var symbolVoltage = 'V'
  var symbolResistor = 'R'
  var i, j, n, s1

'''

tail = '''
  /* ─────── 适配层（新增，其余均为原始代码） ─────── */
  function setup (cv, k) {
    canvas = cv
    ctx = cv.getContext('2d')
    width = 600
    height = 400
    ctx.setTransform(k || 1, 0, 0, k || 1, 0, 0)
    genDC = false
    nPer = 5
    t = 0
    t0 = new Date()
    on = false
    alpha = 0
    cosAlpha = 1
    sinAlpha = 0
    vArrows = bArrows = iArrows = true
    direction = 1
    omega = PI2 / 10
    calcCoeff()
    initPolygons()
    calcEllipse()
    cb1 = { checked: true }
    cb2 = { checked: true }
    cb3 = { checked: true }
    rb1 = { checked: true }
    rb2 = { checked: false }
    paint()
  }

  function setAlpha (a) {
    alpha = ((a % PI2) + PI2) % PI2
    cosAlpha = Math.cos(alpha)
    sinAlpha = Math.sin(alpha)
  }

  return {
    setup: setup,
    paint: paint,
    setAlpha: setAlpha,
    setTime: function (v) { t = v },
    setOmega: function (w) { omega = w },
    setDC: function (v) { genDC = !!v },
    setDirection: function (v) { direction = v < 0 ? -1 : 1 },
    setArrows: function (a, b, c) {
      vArrows = !!a; bArrows = !!b; iArrows = !!c
      if (cb1) { cb1.checked = !!a; cb2.checked = !!b; cb3.checked = !!c }
    },
    state: function () {
      return {
        alpha: alpha, t: t, omega: omega, direction: direction,
        dc: genDC, current: current,
        v: vArrows, b: bArrows, i: iArrows,
      }
    },
  }
}
'''

body = s.rstrip() + '\n'
io.open(out_path, 'w', encoding='utf-8', newline='\n').write(head + body + tail)
print('written', out_path, len((head + body + tail).splitlines()), 'lines')
