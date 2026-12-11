/**
 * HandsOnGuide — Tab2「自己动手」任务条
 *
 * 明确告诉学生要拖哪些器材、按什么顺序搭建、观察什么，
 * 避免进入 Tab2 后只看到一块空白画布。
 */
export default function HandsOnGuide({ task, apparatus, tips }) {
  return (
    <div style={styles.wrap}>
      <span style={styles.badge}>🧩 动手任务</span>
      <span style={styles.task}>{task}</span>
      {apparatus && <span style={styles.meta}><b>建议器材：</b>{apparatus}</span>}
      {tips && <span style={styles.meta}><b>提示：</b>{tips}</span>}
    </div>
  )
}

const styles = {
  wrap: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    padding: '5px 10px',
    background: '#FFF8E1',
    borderBottom: '1px solid #FFE0B2',
    fontSize: 11,
    color: '#5D4037',
  },
  badge: {
    fontWeight: 700,
    color: '#E65100',
    background: '#FFE0B2',
    borderRadius: 4,
    padding: '2px 6px',
    whiteSpace: 'nowrap',
  },
  task: { color: '#4E342E', fontWeight: 600 },
  meta: { color: '#6D4C41' },
}
