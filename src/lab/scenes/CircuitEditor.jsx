/**
 * CircuitEditor.jsx — 电路图编辑器（手画原理图 → 一键生成实物接线）
 *
 * 交互：
 *   左侧点符号 → 画布点一下放置（10 单位吸附）
 *   选择工具拖动元件；「连线」工具点两个接线柱成线
 *   选中元件/导线后按 Delete 删除；右侧面板改电压/阻值/量程
 *   点「生成实物接线」→ schematicToCircuit() → 场景按拓扑自动摆放器材、连线
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Glyph, SYM_PORTS, portPoint, routePts, pathFromPoints } from './CircuitDiagram.jsx'
import { SCHEMA_PALETTE, SCHEMA_SPEC, EDITOR_W, EDITOR_H, schematicToCircuit, sampleAmmeterPractice } from './circuitSchematic.js'

const U = 60
const GRID = 20

const CSS = `
.cse-overlay{position:fixed;inset:0;z-index:80;background:rgba(8,15,30,.55);backdrop-filter:blur(3px);
  display:flex;align-items:center;justify-content:center;padding:18px}
.cse{width:min(1280px,96vw);height:min(820px,94vh);display:flex;flex-direction:column;overflow:hidden;
  background:#f8fafc;border-radius:16px;box-shadow:0 30px 80px rgba(2,6,23,.5);
  font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif;color:#1f2937}
.cse-head{flex:0 0 58px;display:flex;align-items:center;justify-content:space-between;padding:0 18px;
  background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0}
.cse-title{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600}
.cse-title .tag{margin-left:6px;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:600;
  color:#7dd3fc;background:rgba(56,189,248,.16);border:1px solid rgba(56,189,248,.35)}
.cse-head .ops{display:flex;gap:8px;align-items:center}
.cse-btn{padding:7px 12px;border-radius:9px;border:1px solid rgba(148,163,184,.4);cursor:pointer;
  background:rgba(148,163,184,.14);color:#e2e8f0;font-size:12.5px;font-family:inherit;transition:.15s}
.cse-btn:hover{background:rgba(148,163,184,.28)}
.cse-btn.on{background:linear-gradient(180deg,#38bdf8,#0ea5e9);border-color:#38bdf8;color:#04263a;font-weight:700}
.cse-btn.primary{background:linear-gradient(180deg,#34d399,#10b981);border-color:#34d399;color:#052e21;font-weight:700}
.cse-btn.ghost{background:transparent}
.cse-body{flex:1;display:flex;min-height:0}
.cse-pal{width:168px;flex:0 0 168px;background:#fff;border-right:1px solid #e2e8f0;padding:10px 9px;overflow:auto}
.cse-pal h4{margin:8px 4px 6px;font-size:10.5px;letter-spacing:1px;color:#94a3b8;font-weight:600}
.cse-pal h4:first-child{margin-top:0}
.cse-pitem{display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:6px;border-radius:9px;
  border:1px solid #e2e8f0;background:#f8fafc;cursor:pointer;font-size:12px;color:#334155;transition:.13s}
.cse-pitem:hover{border-color:#93c5fd;background:#eff6ff}
.cse-pitem.on{border-color:#0ea5e9;background:#e0f2fe;box-shadow:0 0 0 2px rgba(14,165,233,.18)}
.cse-pitem svg{width:46px;height:30px;flex:0 0 46px}
.cse-stage{flex:1;position:relative;background:#f1f5f9;min-width:0}
.cse-svg{width:100%;height:100%;display:block;touch-action:none;cursor:default}
.cse-svg.tool-wire{cursor:crosshair}
.cse-svg.tool-place{cursor:copy}
.cse-svg.tool-del{cursor:not-allowed}
.cse-hint{position:absolute;left:14px;bottom:12px;padding:6px 10px;border-radius:8px;font-size:11.5px;
  color:#475569;background:rgba(255,255,255,.9);border:1px solid #e2e8f0;box-shadow:0 3px 10px rgba(15,23,42,.06);pointer-events:none}
.cse-msg{position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:7px 14px;border-radius:9px;
  font-size:12.5px;background:#0f172a;color:#e2e8f0;box-shadow:0 8px 24px rgba(2,6,23,.3);pointer-events:none}
.cse-msg.bad{background:#7f1d1d;color:#fecaca}
.cse-side{width:196px;flex:0 0 196px;background:#fff;border-left:1px solid #e2e8f0;padding:12px;overflow:auto}
.cse-side h4{font-size:11px;letter-spacing:1px;color:#94a3b8;margin-bottom:10px}
.cse-empty{font-size:12px;line-height:1.7;color:#94a3b8}
.cse-row{margin-bottom:12px}
.cse-row label{display:block;font-size:11.5px;color:#64748b;margin-bottom:6px}
.cse-opts{display:flex;flex-wrap:wrap;gap:6px}
.cse-opt{padding:5px 9px;border-radius:7px;border:1px solid #dbe3ec;background:#f8fafc;font-size:11.5px;
  color:#334155;cursor:pointer;font-family:inherit}
.cse-opt.on{border-color:#0ea5e9;background:#e0f2fe;color:#075985;font-weight:700}
.cse-del{width:100%;margin-top:6px;padding:7px;border-radius:8px;border:1px solid #fecaca;background:#fef2f2;
  color:#b91c1c;font-size:12px;cursor:pointer;font-family:inherit}
.cse-del:hover{background:#fee2e2}
.cse-stat{display:flex;justify-content:space-between;font-size:12px;color:#475569;padding:6px 0;border-top:1px dashed #e2e8f0}
.cse-stat b{color:#0f172a}
`

let seq = 1
const nid = () => seq++

export default function CircuitEditor({ open, onClose, onBuild }) {
  const [comps, setComps] = useState([])
  const [wires, setWires] = useState([])
  const [tool, setTool] = useState('select')
  const [armed, setArmed] = useState(null)
  const [sel, setSel] = useState(null)
  const [pending, setPending] = useState(null)
  const [tip, setTip] = useState(null)
  const [msg, setMsg] = useState('')
  const svgRef = useRef(null)
  const dragRef = useRef(null)
  const [, force] = useState(0)

  // 每次打开重置编号，避免跨会话 id 冲突
  useEffect(() => { if (open) { seq = 1; setMsg('') } }, [open])

  const byId = useCallback((id) => comps.find((c) => c.id === id), [comps])

  const toPoint = (e) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const m = svg.getScreenCTM()
    const p = m ? pt.matrixTransform(m.inverse()) : pt
    return { x: p.x, y: p.y }
  }
  const snap = (v) => Math.round(v / GRID) * GRID

  const selectTool = (t) => {
    setTool(t); setArmed(null); setPending(null); setTip(null)
  }

  const addComp = (kind, x, y) => {
    const c = { id: nid(), kind, x: snap(x), y: snap(y) }
    if (kind === 'battery') c.voltage = 3
    if (kind === 'resistor') c.ohm = 5
    if (kind === 'ammeter') c.range = '3'
    if (kind === 'voltmeter') c.range = '3'
    if (kind === 'rheostat') c.rmax = 20
    if (kind === 'switch') c.closed = true
    setComps((cs) => cs.concat(c))
    setSel({ kind: 'comp', id: c.id })
    setArmed(null)
    setTool('select')
    setMsg('')
  }

  const delSel = () => {
    if (!sel) return
    if (sel.kind === 'comp') {
      setComps((cs) => cs.filter((c) => c.id !== sel.id))
      setWires((ws) => ws.filter((w) => w.a.c !== sel.id && w.b.c !== sel.id))
    } else {
      setWires((ws) => ws.filter((w) => w.id !== sel.id))
    }
    setSel(null); setMsg('')
  }

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delSel() }
      if (e.key === 'Escape') { setPending(null); setTip(null); setArmed(null); setTool('select'); setMsg('') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* 拖动 / 拉线 */
  const onMove = (e) => {
    const d = dragRef.current
    if (d) {
      const p = toPoint(e)
      setComps((cs) => cs.map((c) => (c.id === d.id
        ? { ...c, x: snap(Math.max(40, Math.min(EDITOR_W - 40, p.x - d.ox))), y: snap(Math.max(40, Math.min(EDITOR_H - 40, p.y - d.oy))) }
        : c)))
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) d.moved = true
      return
    }
    if (pending) setTip(toPoint(e))
  }
  const onUp = () => {
    const d = dragRef.current
    dragRef.current = null
    if (d && !d.moved) setSel({ kind: 'comp', id: d.id })
    force((n) => n + 1)
  }
  useEffect(() => {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp) }
  })

  const onCompDown = (e, c) => {
    e.stopPropagation()
    if (tool === 'del') { delSelId(c.id); return }
    const p = toPoint(e)
    dragRef.current = { id: c.id, ox: p.x - c.x, oy: p.y - c.y, sx: e.clientX, sy: e.clientY, moved: false }
    setSel({ kind: 'comp', id: c.id })
  }

  const delSelId = (id) => {
    setComps((cs) => cs.filter((c) => c.id !== id))
    setWires((ws) => ws.filter((w) => w.a.c !== id && w.b.c !== id))
    setSel(null)
  }

  const onPort = (e, c, port) => {
    e.stopPropagation()
    if (tool === 'del') return
    if (!pending) {
      setPending({ c: c.id, p: port })
      setTip(toPoint(e))
      setTool('wire')
      return
    }
    if (pending.c === c.id) {
      if (pending.p === port) { setPending(null); setTip(null); return }
      // 同一元件两个柱：允许（例如滑变的两个下柱），但电池两极直连视为短路，仍由求解器提示
    }
    const a = { c: pending.c, p: pending.p }
    const b = { c: c.id, p: port }
    setWires((ws) => {
      if (ws.some((w) => (w.a.c === a.c && w.a.p === a.p && w.b.c === b.c && w.b.p === b.p)
        || (w.a.c === b.c && w.a.p === b.p && w.b.c === a.c && w.b.p === a.p))) return ws
      return ws.concat({ id: nid(), a, b })
    })
    setPending(null); setTip(null); setTool('select')
    setMsg('')
  }

  const onCanvasDown = (e) => {
    if (e.target !== svgRef.current && e.target.dataset?.grid === undefined) return
    const p = toPoint(e)
    if (armed) { addComp(armed, p.x, p.y); return }
    if (pending) { setPending(null); setTip(null); setTool('select'); return }
    setSel(null)
  }

  const loadSample = () => {
    const s = sampleAmmeterPractice()
    seq = 1
    setComps(s.comps.map((c) => ({ ...c, id: nid() })))
    // 重新映射示例连线 id
    const map = new Map()
    s.comps.forEach((c, i) => map.set(c.id, i + 1))
    setWires(s.wires.map((w) => ({
      id: nid(),
      a: { c: map.get(w.a.c), p: w.a.p },
      b: { c: map.get(w.b.c), p: w.b.p },
    })))
    setSel(null); setPending(null); setTool('select'); setMsg('示例已载入：S2 并在灯两端，闭合可演示局部短路')
  }

  const clearAll = () => {
    setComps([]); setWires([]); setSel(null); setPending(null); setTool('select'); setMsg('')
  }

  const build = () => {
    if (!comps.length) { setMsg('画布还是空的：先从左侧放几个器材'); return }
    if (!comps.some((c) => c.kind === 'battery')) { setMsg('缺少电源：至少放一个电池盒'); return }
    const wired = new Set()
    for (const w of wires) { wired.add(w.a.c); wired.add(w.b.c) }
    const loose = comps.filter((c) => !wired.has(c.id))
    if (loose.length) { setMsg(`还有 ${loose.length} 件器材没接线，先接上再生成`); return }
    const out = schematicToCircuit(comps, wires)
    if (!out.wires.length) { setMsg('还没有接线：用「连线」工具把接线柱连起来'); return }
    // 把「手画的原图」一并交给场景：搭好后右下角仍显示这张图，可导出 SVG
    const idx = new Map(comps.map((c, i) => [c.id, i]))
    const base = { battery: 'E', switch: 'S', switch2: 'S', bulb: 'L', ammeter: 'A', voltmeter: 'V', resistor: 'R', rheostat: 'R', motor: 'M', diode: 'VD', fuse: 'FU', resBox: 'R', galvanometer: 'G' }
    const diagram = {
      viewBox: [0, 0, EDITOR_W, EDITOR_H],
      comps: comps.map((c) => ({
        kind: c.kind, x: c.x, y: c.y, rot: 0,
        label: c.label || base[c.kind] || '',
        closed: c.closed !== false,
      })),
      wires: wires.map((w) => ({ a: idx.get(w.a.c), b: idx.get(w.b.c), pa: w.a.p, pb: w.b.p })),
    }
    onBuild({ ...out, diagram })
    onClose()
  }

  const routeBox = useMemo(() => {
    if (!comps.length) return null
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const c of comps) {
      x0 = Math.min(x0, c.x - U); y0 = Math.min(y0, c.y - U)
      x1 = Math.max(x1, c.x + U); y1 = Math.max(y1, c.y + U)
    }
    return { x0, y0, x1, y1 }
  }, [comps])

  const wirePaths = useMemo(() => {
    const out = []
    for (const w of wires) {
      const a = comps.find((c) => c.id === w.a.c)
      const b = comps.find((c) => c.id === w.b.c)
      if (!a || !b) continue
      const pa = portPoint(a, w.a.p, U)
      const pb = portPoint(b, w.b.p, U)
      out.push({ id: w.id, d: pathFromPoints(routePts(pa, pb, U * 0.42, routeBox), 11) })
    }
    return out
  }, [wires, comps, routeBox])

  if (!open) return null

  const selectedComp = sel && sel.kind === 'comp' ? byId(sel.id) : null

  const setProp = (k, v) => {
    if (!selectedComp) return
    setComps((cs) => cs.map((c) => (c.id === selectedComp.id ? { ...c, [k]: v } : c)))
  }

  const preview = (() => {
    if (!pending || !tip) return null
    const c = byId(pending.c)
    if (!c) return null
    const pa = portPoint(c, pending.p, U)
    const pb = { x: tip.x, y: tip.y, dx: 0, dy: 0 }
    return pathFromPoints(routePts(pa, pb, U * 0.42, routeBox), 11)
  })()

  return (
    <div className="cse-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="cse" role="dialog" aria-label="电路图编辑器">
        <header className="cse-head">
          <div className="cse-title">
            ✏️ 电路图编辑器
            <span className="tag">手画原理图 → 实物接线</span>
          </div>
          <div className="ops">
            <button type="button" className={`cse-btn${tool === 'select' && !armed ? ' on' : ''}`} onClick={() => selectTool('select')}>↖ 选择</button>
            <button type="button" className={`cse-btn${tool === 'wire' ? ' on' : ''}`} onClick={() => selectTool('wire')}>／ 连线</button>
            <button type="button" className={`cse-btn${tool === 'del' ? ' on' : ''}`} onClick={() => selectTool('del')}>✕ 删除</button>
            <button type="button" className="cse-btn ghost" onClick={loadSample}>示例</button>
            <button type="button" className="cse-btn ghost" onClick={clearAll}>清空</button>
            <button type="button" className="cse-btn primary" onClick={build}>⚡ 生成实物接线</button>
            <button type="button" className="cse-btn ghost" onClick={onClose}>×</button>
          </div>
        </header>

        <div className="cse-body">
          <aside className="cse-pal">
            {SCHEMA_PALETTE.map((row, i) => (
              <div key={i}>
                <h4>{['电源与开关', '电阻与仪表', '其他器材'][i]}</h4>
                {row.map((kind) => (
                  <button type="button" key={kind} className={`cse-pitem${armed === kind ? ' on' : ''}`}
                    onClick={() => { setArmed(kind); setTool('place'); setPending(null); setMsg(`已选「${SCHEMA_SPEC[kind].label}」，点画布放置`) }}>
                    <svg viewBox="-1.25 -1.05 2.5 2.1"><Glyph kind={kind} /></svg>
                    <span>{SCHEMA_SPEC[kind].label}</span>
                  </button>
                ))}
              </div>
            ))}
          </aside>

          <main className="cse-stage">
            <svg ref={svgRef} className={`cse-svg tool-${armed ? 'place' : tool}`}
              viewBox={`0 0 ${EDITOR_W} ${EDITOR_H}`} onPointerDown={onCanvasDown}>
              <defs>
                <pattern id="cse-grid" width={GRID * 2} height={GRID * 2} patternUnits="userSpaceOnUse">
                  <path d={`M${GRID * 2} 0H0V${GRID * 2}`} fill="none" stroke="#dbe7f3" strokeWidth="1" />
                </pattern>
              </defs>
              <rect data-grid="1" x="0" y="0" width={EDITOR_W} height={EDITOR_H} fill="#fbfdff" />
              <rect data-grid="1" x="0" y="0" width={EDITOR_W} height={EDITOR_H} fill="url(#cse-grid)" />

              {wirePaths.map((w) => (
                <g key={w.id}>
                  <path d={w.d} fill="none" stroke="transparent" strokeWidth="16" style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                    onPointerDown={(e) => { e.stopPropagation(); setSel({ kind: 'wire', id: w.id }) }} />
                  <path d={w.d} fill="none"
                    stroke={sel && sel.kind === 'wire' && sel.id === w.id ? '#e11d48' : '#334155'}
                    strokeWidth={sel && sel.kind === 'wire' && sel.id === w.id ? 5 : 3.4}
                    strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ))}

              {preview ? <path d={preview} fill="none" stroke="#0ea5e9" strokeWidth="3" strokeDasharray="7 6" /> : null}

              {comps.map((c) => {
                const isSel = sel && sel.kind === 'comp' && sel.id === c.id
                const ports = SYM_PORTS[c.kind] || []
                return (
                  <g key={c.id}>
                    {isSel ? <rect x={c.x - U - 12} y={c.y - U - 12} width={U * 2 + 24} height={U * 2 + 24} rx="10"
                      fill="rgba(14,165,233,.06)" stroke="#0ea5e9" strokeDasharray="6 5" strokeWidth="1.6" /> : null}
                    <g transform={`translate(${c.x} ${c.y}) scale(${U})`} style={{ cursor: tool === 'del' ? 'not-allowed' : 'grab' }}
                      onPointerDown={(e) => onCompDown(e, c)}>
                      <Glyph kind={c.kind} closed={c.closed} />
                    </g>
                    <text x={c.x} y={c.y - U - 18} textAnchor="middle" fontSize="15" fontWeight="600" fill="#475569"
                      style={{ pointerEvents: 'none' }}>{c.label || SCHEMA_SPEC[c.kind].label}</text>
                    {ports.map((p) => {
                      const pp = portPoint(c, p[0], U)
                      const active = pending && pending.c === c.id && pending.p === p[0]
                      return (
                        <circle key={p[0]} cx={pp.x} cy={pp.y} r={active ? 9 : 6.5}
                          fill={active ? '#0ea5e9' : '#fff'} stroke="#0ea5e9" strokeWidth="2.4"
                          style={{ cursor: 'crosshair' }}
                          onPointerDown={(e) => onPort(e, c, p[0])} />
                      )
                    })}
                  </g>
                )
              })}
            </svg>
            {msg ? <div className={`cse-msg${/缺少|还没|空|没接/.test(msg) ? ' bad' : ''}`}>{msg}</div> : null}
            <div className="cse-hint">点左侧符号 → 点画布放置；「连线」点两个圆点；Delete 删除选中</div>
          </main>

          <aside className="cse-side">
            <h4>器 材 属 性</h4>
            {!selectedComp ? <div className="cse-empty">选中一件器材，可改电压 / 阻值 / 量程。<br /><br />生成后可继续在实验台上拖线、换器材。</div> : (
              <>
                <div className="cse-row">
                  <label>器材</label>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{SCHEMA_SPEC[selectedComp.kind].label}</div>
                </div>
                {selectedComp.kind === 'battery' && (
                  <div className="cse-row"><label>电源电压</label><div className="cse-opts">
                    {[1.5, 3, 4.5, 6].map((v) => (
                      <button type="button" key={v} className={`cse-opt${Number(selectedComp.voltage) === v ? ' on' : ''}`}
                        onClick={() => setProp('voltage', v)}>{v} V</button>
                    ))}
                  </div></div>
                )}
                {selectedComp.kind === 'resistor' && (
                  <div className="cse-row"><label>阻值</label><div className="cse-opts">
                    {[5, 10, 15].map((v) => (
                      <button type="button" key={v} className={`cse-opt${Number(selectedComp.ohm) === v ? ' on' : ''}`}
                        onClick={() => setProp('ohm', v)}>{v} Ω</button>
                    ))}
                  </div></div>
                )}
                {selectedComp.kind === 'ammeter' && (
                  <div className="cse-row"><label>量程</label><div className="cse-opts">
                    {['0.6', '3'].map((v) => (
                      <button type="button" key={v} className={`cse-opt${String(selectedComp.range) === v ? ' on' : ''}`}
                        onClick={() => setProp('range', v)}>{v} A</button>
                    ))}
                  </div></div>
                )}
                {selectedComp.kind === 'voltmeter' && (
                  <div className="cse-row"><label>量程</label><div className="cse-opts">
                    {['3', '15'].map((v) => (
                      <button type="button" key={v} className={`cse-opt${String(selectedComp.range) === v ? ' on' : ''}`}
                        onClick={() => setProp('range', v)}>{v} V</button>
                    ))}
                  </div></div>
                )}
                {selectedComp.kind === 'rheostat' && (
                  <div className="cse-row"><label>最大阻值</label><div className="cse-opts">
                    {[10, 20, 50].map((v) => (
                      <button type="button" key={v} className={`cse-opt${Number(selectedComp.rmax) === v ? ' on' : ''}`}
                        onClick={() => setProp('rmax', v)}>{v} Ω</button>
                    ))}
                  </div></div>
                )}
                {selectedComp.kind === 'switch' && (
                  <div className="cse-row"><label>搭建时状态</label><div className="cse-opts">
                    <button type="button" className={`cse-opt${selectedComp.closed !== false ? ' on' : ''}`} onClick={() => setProp('closed', true)}>闭合</button>
                    <button type="button" className={`cse-opt${selectedComp.closed === false ? ' on' : ''}`} onClick={() => setProp('closed', false)}>断开</button>
                  </div></div>
                )}
                <button type="button" className="cse-del" onClick={delSel}>删除这件器材</button>
              </>
            )}
            <div style={{ marginTop: 18 }}>
              <div className="cse-stat"><span>器材</span><b>{comps.length}</b></div>
              <div className="cse-stat"><span>导线</span><b>{wires.length}</b></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
