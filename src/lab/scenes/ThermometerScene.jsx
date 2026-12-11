import { useMemo, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { THERMAL_LESSONS } from './thermalLessons'

const LAB_MIN = -10
const LAB_MAX = 110
const BODY_MIN = 35
const BODY_MAX = 42

/** 实验室温度计：-10~110 ℃，分度值 1 ℃ */
function LabThermometer({ value, showValue = true }) {
  const top = 24
  const height = 258
  const yFor = (v) => top + ((LAB_MAX - v) / (LAB_MAX - LAB_MIN)) * height
  const ticks = []
  for (let v = LAB_MIN; v <= LAB_MAX; v += 10) ticks.push(v)

  return (
    <svg viewBox="0 0 210 350" style={styles.thermoSvg} role="img" aria-label={`实验室温度计读数 ${value} 摄氏度`}>
      <rect x="86" y={top} width="16" height={height} rx="8" fill="#fff" stroke="#90A4AE" strokeWidth="2" />
      <circle cx="94" cy="300" r="19" fill="#fff" stroke="#90A4AE" strokeWidth="2" />
      <rect x="90" y={yFor(value)} width="8" height={300 - yFor(value)} rx="4" fill="#E53935" />
      <circle cx="94" cy="300" r="14" fill="#E53935" />
      {ticks.map((v) => {
        const y = yFor(v)
        const major = v % 20 === 0
        return (
          <g key={v}>
            <line x1={major ? 58 : 68} y1={y} x2="86" y2={y} stroke="#546E7A" strokeWidth={major ? 1.6 : 1} />
            {major && (
              <text x="52" y={y + 4} textAnchor="end" fontSize="12" fill="#455A64">{v}</text>
            )}
          </g>
        )
      })}
      <text x="112" y={top + 16} fontSize="11" fill="#78909C">℃</text>
      {showValue && (
        <text x="150" y="40" fontSize="18" fontWeight="700" fill="#C62828">{value.toFixed(1)} ℃</text>
      )}
    </svg>
  )
}

/** 体温计：35~42 ℃，分度值 0.1 ℃，带缩口 */
function BodyThermometer({ value }) {
  const top = 24
  const height = 258
  const yFor = (v) => top + ((BODY_MAX - v) / (BODY_MAX - BODY_MIN)) * height
  const ticks = []
  for (let v = 35; v <= 42; v += 0.5) ticks.push(v)

  return (
    <svg viewBox="0 0 230 350" style={styles.thermoSvg} role="img" aria-label={`体温计读数 ${value} 摄氏度`}>
      <rect x="86" y={top} width="14" height={height} rx="7" fill="#fff" stroke="#90A4AE" strokeWidth="2" />
      <circle cx="93" cy="300" r="17" fill="#fff" stroke="#90A4AE" strokeWidth="2" />
      <rect x="90" y={yFor(value)} width="6" height={300 - yFor(value)} rx="3" fill="#E53935" />
      <circle cx="93" cy="300" r="12" fill="#E53935" />
      <path d="M78 252 Q86 258 86 266" fill="none" stroke="#7B1FA2" strokeWidth="1.5" strokeDasharray="3 3" />
      <text x="8" y="262" fontSize="11" fill="#7B1FA2">缩口</text>
      {ticks.map((v) => {
        const y = yFor(v)
        const major = Math.abs(v - Math.round(v)) < 0.01
        return (
          <g key={v}>
            <line x1={major ? 60 : 70} y1={y} x2="86" y2={y} stroke="#546E7A" strokeWidth={major ? 1.6 : 1} />
            {major && <text x="54" y={y + 4} textAnchor="end" fontSize="12" fill="#455A64">{v}</text>}
          </g>
        )
      })}
      <text x="112" y={top + 16} fontSize="11" fill="#78909C">℃</text>
      <text x="150" y="40" fontSize="18" fontWeight="700" fill="#C62828">{value.toFixed(1)} ℃</text>
    </svg>
  )
}

function WaterCup({ label, color, level = 0.72 }) {
  return (
    <div style={styles.cupWrap}>
      <svg viewBox="0 0 130 130" style={{ width: 108, height: 108 }}>
        <path d="M22 18 H108 L101 116 Q100 122 94 122 H36 Q30 122 29 116 Z" fill="rgba(255,255,255,0.35)" stroke="#90A4AE" strokeWidth="2" />
        <path d={`M27 ${122 - 86 * level} H103 L99 116 Q98 120 94 120 H36 Q32 120 31 116 Z`} fill={color} opacity="0.65" />
        <ellipse cx="65" cy="18" rx="43" ry="6" fill="none" stroke="#B0BEC5" />
      </svg>
      <div style={styles.cupLabel}>{label}</div>
    </div>
  )
}

export default function ThermometerScene() {
  const [tab, setTab] = useState(1)
  const [mode, setMode] = useState('lab')
  const [labValue, setLabValue] = useState(20)
  const [bodyValue, setBodyValue] = useState(36.8)
  const [shaken, setShaken] = useState(false)

  const [target, setTarget] = useState(() => 24 + Math.floor(Math.random() * 56))
  const [guess, setGuess] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [records, setRecords] = useState([])

  const rangeText = mode === 'lab' ? '-10 ℃ ~ 110 ℃' : '35 ℃ ~ 42 ℃'
  const divisionText = mode === 'lab' ? '1 ℃' : '0.1 ℃'
  const readText = mode === 'lab' ? labValue.toFixed(1) : bodyValue.toFixed(1)

  const correctCount = useMemo(() => records.filter(r => r.ok).length, [records])

  const chooseWater = (value) => {
    setMode('lab')
    setLabValue(value)
  }

  const shake = () => {
    setMode('body')
    setShaken(true)
    setBodyValue(35)
  }

  const measureBody = () => {
    setMode('body')
    setShaken(false)
    setBodyValue(36.8)
  }

  const submitGuess = () => {
    const n = Number(guess)
    if (guess === '' || Number.isNaN(n)) {
      setFeedback({ ok: false, message: '请先输入你读到的温度。' })
      return
    }
    const diff = Math.abs(n - target)
    const ok = diff <= 1
    setFeedback({
      ok,
      message: ok
        ? `✅ 读数正确（实际 ${target} ℃，允许 ±1 ℃ 的估读误差）。`
        : `❌ 再仔细看看：你的读数 ${n} ℃，实际 ${target} ℃。注意视线与液柱上表面相平。`,
    })
    setRecords(prev => [...prev, { id: prev.length + 1, target, guess: n, ok }])
    if (ok) setGuess('')
  }

  const nextWater = () => {
    setTarget(24 + Math.floor(Math.random() * 56))
    setGuess('')
    setFeedback(null)
  }

  const reset = () => {
    setTarget(24 + Math.floor(Math.random() * 56))
    setGuess('')
    setFeedback(null)
    setRecords([])
    setLabValue(20)
    setBodyValue(36.8)
    setShaken(false)
    setMode('lab')
  }

  return (
    <SceneShell
      title="用常见温度计测量温度"
      tab={tab}
      onTabChange={setTab}
      onReset={reset}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
      lesson={tab === 1 ? THERMAL_LESSONS.thermometer : null}
    >
      {tab === 1 ? (
        <div style={styles.page}>
          <div style={styles.demoLeft}>
            <div style={styles.modeRow}>
              <button type="button" style={mode === 'lab' ? styles.modeOn : styles.modeBtn} onClick={() => setMode('lab')}>实验室温度计</button>
              <button type="button" style={mode === 'body' ? styles.modeOn : styles.modeBtn} onClick={() => setMode('body')}>体温计</button>
            </div>

            <div style={styles.apparatus}>
              <WaterCup
                label={mode === 'lab' ? `${labValue} ℃ 的水` : '人体腋下'}
                color={mode === 'lab' ? '#64B5F6' : '#FFCCBC'}
              />
              <div style={styles.thermoBox}>
                {mode === 'lab'
                  ? <LabThermometer value={labValue} />
                  : <BodyThermometer value={bodyValue} />}
              </div>
            </div>

            <div style={styles.actionRow}>
              {mode === 'lab' ? (
                <>
                  <button type="button" style={styles.actionBtn} onClick={() => chooseWater(20)}>冷水 20 ℃</button>
                  <button type="button" style={styles.actionBtn} onClick={() => chooseWater(45)}>温水 45 ℃</button>
                  <button type="button" style={styles.actionBtn} onClick={() => chooseWater(60)}>热水 60 ℃</button>
                </>
              ) : (
                <>
                  <button type="button" style={styles.actionBtn} onClick={shake}>使用前甩一甩</button>
                  <button type="button" style={styles.actionBtn} onClick={measureBody}>放入腋下测量</button>
                </>
              )}
            </div>
            {mode === 'body' && (
              <div style={styles.tipLine}>
                {shaken ? '已甩到 35 ℃ 以下，可以开始测量。' : '体温计有缩口，可以离开人体读数。'}
              </div>
            )}
          </div>

          <div className="scene-side" style={styles.demoRight}>
            <div style={styles.readCard}>
              <div style={styles.cardTitle}>读数信息</div>
              <div style={styles.infoRow}><span>量程</span><b>{rangeText}</b></div>
              <div style={styles.infoRow}><span>分度值</span><b>{divisionText}</b></div>
              <div style={styles.infoRow}><span>当前读数</span><b style={{ color: '#C62828' }}>{readText} ℃</b></div>
            </div>

            <div style={styles.noteCard}>
              <div style={styles.cardTitle}>操作要点</div>
              <ol style={styles.ol}>
                <li>先观察量程和分度值，被测温度不能超过量程。</li>
                <li>温度计玻璃泡全部浸入液体，不碰容器壁和容器底。</li>
                <li>示数稳定后读数，视线与液柱上表面相平。</li>
                <li>实验室温度计不能离开液体读数；体温计可以离体读数。</li>
                <li>体温计使用前要甩到 35 ℃ 以下。</li>
              </ol>
            </div>

            <div style={styles.noteCard}>
              <div style={styles.cardTitle}>为什么这样读？</div>
              <p style={styles.p}>液体温度计利用液体热胀冷缩工作。玻璃泡浸入液体后，液体受热膨胀，液柱上升；温度越高，液柱越高。读数的关键是“泡全浸、不碰壁、稳后读、视线平”。</p>
            </div>
          </div>
        </div>
      ) : (
        <div style={styles.page}>
          <div style={styles.demoLeft}>
            <div style={styles.practiceHead}>
              <div>
                <div style={styles.practiceTitle}>读数练习：这杯水的温度是多少？</div>
                <div style={styles.practiceSub}>温度计已浸入水中，示数已稳定。读出温度并填入下方。</div>
              </div>
              <button type="button" style={styles.actionBtn} onClick={nextWater}>换一杯水</button>
            </div>
            <div style={styles.apparatus}>
              <WaterCup label="待测温水" color="#4FC3F7" />
              <div style={styles.thermoBox}>
                <LabThermometer value={target} showValue={false} />
              </div>
            </div>
            <div style={styles.guessRow}>
              <input
                style={styles.input}
                type="number"
                step="1"
                placeholder="输入读数"
                value={guess}
                onChange={e => setGuess(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submitGuess() }}
              />
              <span style={styles.unit}>℃</span>
              <button type="button" style={styles.submitBtn} onClick={submitGuess}>提交读数</button>
              <button type="button" style={styles.actionBtn} onClick={() => setFeedback({ ok: true, message: `提示：分度值是 1 ℃，液柱上表面对着哪条刻度？` })}>看提示</button>
            </div>
            {feedback && (
              <div style={{ ...styles.feedback, background: feedback.ok ? '#E8F5E9' : '#FFEBEE', color: feedback.ok ? '#1B5E20' : '#B71C1C' }}>
                {feedback.message}
              </div>
            )}
          </div>

          <div className="scene-side" style={styles.demoRight}>
            <div style={styles.readCard}>
              <div style={styles.cardTitle}>读数记录</div>
              <div style={styles.infoRow}><span>练习次数</span><b>{records.length}</b></div>
              <div style={styles.infoRow}><span>正确次数</span><b style={{ color: '#2E7D32' }}>{correctCount}</b></div>
              <div style={styles.infoRow}><span>误差要求</span><b>±1 ℃</b></div>
            </div>

            <div style={styles.tableCard}>
              <div style={styles.cardTitle}>数据表</div>
              {records.length === 0 ? (
                <p style={styles.empty}>还没有记录。读出温度并提交后，记录会出现在这里。</p>
              ) : (
                <table style={styles.table}>
                  <thead>
                    <tr><th style={styles.th}>#</th><th style={styles.th}>实际/℃</th><th style={styles.th}>你的读数/℃</th><th style={styles.th}>结果</th></tr>
                  </thead>
                  <tbody>
                    {records.map(r => (
                      <tr key={r.id}>
                        <td style={styles.td}>{r.id}</td>
                        <td style={styles.td}>{r.target}</td>
                        <td style={styles.td}>{r.guess}</td>
                        <td style={{ ...styles.td, color: r.ok ? '#2E7D32' : '#C62828' }}>{r.ok ? '正确' : '再读一次'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={styles.noteCard}>
              <div style={styles.cardTitle}>读数方法</div>
              <p style={styles.p}>先看量程和分度值，再让视线与液柱上表面相平。若液面在两刻度之间，按分度值估读；本实验分度值为 1 ℃，允许 ±1 ℃ 的估读误差。</p>
            </div>
          </div>
        </div>
      )}
    </SceneShell>
  )
}

const styles = {
  page: {
    display: 'flex',
    width: '100%',
    height: '100%',
    minHeight: 0,
    background: '#F4F7FB',
    overflow: 'auto',
    gap: 10,
    padding: 10,
    boxSizing: 'border-box',
    alignItems: 'stretch',
  },
  demoLeft: { flex: '1 1 52%', minWidth: 320, display: 'flex', flexDirection: 'column', gap: 8 },
  demoRight: { flex: '1 1 40%', minWidth: 300, display: 'flex', flexDirection: 'column', gap: 8 },
  modeRow: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  modeBtn: { border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 6, padding: '6px 12px', fontSize: 12, cursor: 'pointer' },
  modeOn: { border: '1px solid #1E88E5', background: '#1E88E5', color: '#fff', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
  apparatus: { flex: 1, minHeight: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: '#fff', border: '1px solid #E0E7EF', borderRadius: 10 },
  cupWrap: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 },
  cupLabel: { fontSize: 11, color: '#546E7A' },
  thermoBox: { width: 220, maxWidth: '45%', height: 320 },
  thermoSvg: { width: '100%', height: '100%' },
  actionRow: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  actionBtn: { border: '1px solid #B0BEC5', background: '#fff', color: '#37474F', borderRadius: 6, padding: '6px 12px', fontSize: 12, cursor: 'pointer' },
  submitBtn: { border: '1px solid #2E7D32', background: '#2E7D32', color: '#fff', borderRadius: 6, padding: '6px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
  tipLine: { fontSize: 12, color: '#7B1FA2', background: '#F3E5F5', borderRadius: 6, padding: '6px 10px' },
  readCard: { background: '#fff', border: '1px solid #E0E7EF', borderRadius: 10, padding: '8px 12px' },
  noteCard: { background: '#fff', border: '1px solid #E0E7EF', borderRadius: 10, padding: '8px 12px' },
  tableCard: { background: '#fff', border: '1px solid #E0E7EF', borderRadius: 10, padding: '8px 12px', flex: 1, minHeight: 140, overflow: 'auto' },
  cardTitle: { fontSize: 12, fontWeight: 700, color: '#37474F', marginBottom: 6 },
  infoRow: { display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, color: '#607D8B', padding: '3px 0', borderBottom: '1px dashed #ECEFF1' },
  ol: { margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.7, color: '#455A64' },
  p: { margin: 0, fontSize: 12, lineHeight: 1.65, color: '#455A64' },
  practiceHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  practiceTitle: { fontSize: 14, fontWeight: 700, color: '#1A237E' },
  practiceSub: { fontSize: 12, color: '#607D8B', marginTop: 3 },
  guessRow: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  input: { width: 110, border: '1px solid #90A4AE', borderRadius: 6, padding: '7px 8px', fontSize: 14, outline: 'none' },
  unit: { fontSize: 13, color: '#546E7A' },
  feedback: { borderRadius: 6, padding: '8px 10px', fontSize: 12, lineHeight: 1.5 },
  empty: { margin: 0, fontSize: 12, color: '#90A4AE' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 11 },
  th: { textAlign: 'left', padding: '5px 4px', color: '#546E7A', borderBottom: '1px solid #CFD8DC', background: '#F5F7FA' },
  td: { padding: '5px 4px', color: '#37474F', borderBottom: '1px solid #ECEFF1' },
}

