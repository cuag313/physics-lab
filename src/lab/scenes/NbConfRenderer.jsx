import { memo } from 'react'

const frameUrls = import.meta.glob('../../assets/nb/frames/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

function sanitize(name) {
  return name.replace(/[\\/:*?"<>| ]/g, '_')
}

function resolveFrame(atlas, libName) {
  const fileName = `${atlas}/${atlas}_${sanitize(libName)}.png`
  const direct = `/src/assets/nb/frames/${fileName}`
  if (frameUrls[direct]) return frameUrls[direct]
  const key = Object.keys(frameUrls).find(k => k.endsWith(fileName))
  return key ? frameUrls[key] : null
}

function transformOf(node) {
  const x = node.x ?? 0
  const y = node.y ?? 0
  const r = node.r ? `${node.r}rad` : '0rad'
  const sx = node.sx ?? 1
  const sy = node.sy ?? 1
  return `translate(${x}px, ${y}px) rotate(${r}) scale(${sx}, ${sy})`
}

function renderNode(node, key, atlas, selectedMovies, hiddenNodes, path = '') {
  if (node.name && hiddenNodes.includes(node.name)) return null
  const nodePath = path ? `${path}.${key}` : key
  if (hiddenNodes.includes(nodePath)) return null
  if (node.type === 'bitmap') {
    const src = resolveFrame(atlas, node.libName)
    if (!src) return null
    return (
      <img
        key={nodePath}
        src={src}
        alt=""
        className="nb-conf-bitmap"
        data-node-path={nodePath}
        style={{ transform: transformOf(node), opacity: node.a ?? 1 }}
        draggable={false}
      />
    )
  }

  if (node.type === 'nbMovie') {
    const frameKeys = Object.keys(node).filter(k => /^\d+$/.test(k))
    const selected = selectedMovies[node.name || nodePath] || frameKeys[0]
    const frame = node[selected] || node[frameKeys[0]]
    if (!frame) return null
    return (
      <div
        key={nodePath}
        className="nb-conf-node"
        data-node-path={nodePath}
        style={{ transform: transformOf(node), opacity: node.a ?? 1 }}
      >
        {Object.keys(frame).filter(k => /^\d+$/.test(k)).map((childKey, _i) =>
          renderNode(frame[childKey], childKey, atlas, selectedMovies, hiddenNodes, `${nodePath}.${selected}`)
        )}
      </div>
    )
  }

  if (node.type === 'shape' || node.type === 'text') return null

  const childKeys = Object.keys(node).filter(k => /^\d+$/.test(k))
  return (
    <div
      key={nodePath}
      className="nb-conf-node"
      data-node-path={nodePath}
      style={{ transform: transformOf(node), opacity: node.a ?? 1 }}
    >
      {childKeys.map(childKey => renderNode(node[childKey], childKey, atlas, selectedMovies, hiddenNodes, nodePath))}
    </div>
  )
}

function NbConfRenderer({ conf, atlas, selectedMovies = {}, hiddenNodes = [], className = '', style }) {
  return (
    <>
      <style>{`
.nb-conf-renderer { position: absolute; left: 0; top: 0; transform-origin: 0 0; pointer-events: none; }
.nb-conf-node { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.nb-conf-bitmap { position: absolute; left: 0; top: 0; transform-origin: 0 0; user-select: none; }
`}</style>
      <div className={`nb-conf-renderer ${className}`} style={style}>
        {Object.keys(conf).filter(k => /^\d+$/.test(k)).map(key =>
          renderNode(conf[key], key, atlas, selectedMovies, hiddenNodes)
        )}
      </div>
    </>
  )
}

// memo：父级以 10 Hz 刷新温度时，静态器材（铁架台/石棉网/酒精灯/火柴盒）不该跟着重渲染
export default memo(NbConfRenderer)
