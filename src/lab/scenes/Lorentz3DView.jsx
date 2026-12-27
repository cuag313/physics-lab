/**
 * Lorentz3DView — 「洛伦兹力演示仪」3D 器材查看窗口
 *
 * 造型照抖音「高中 3D 物理模型 · 洛伦兹力」教学模型重做：
 *   · 两片平行铜色励磁环（亥姆霍兹），中轴相连，深色控制箱托在下面
 *   · 玻璃泡夹在两环之间，泡内一支水平电子枪，泡外一圈量角刻度环
 *   · 泡内成排黄色磁感线箭头，随「磁场方向（里 / 外）」翻头
 *   · 控制箱面板：偏转板电压、加速极电压、励磁电流三只旋钮，极性开关，
 *     「偏转」「励磁」两只拨动开关，红色电源翘板，绿色电源指示灯
 *
 * 物理口径（src/lab/physics/lorentz.js）：
 *   电子自右向左射入，B 垂直纸面向里 ⊗ → 洛伦兹力向上 → 轨迹是圆，圆心在入射点正上方
 *   θ = 速度与 B 的夹角：θ=90° 圆周；θ=0° 沿轴直线；0<θ<90° 等距螺旋（螺距 h = v∥T）
 *   B 反向 → 绕行方向反向（半径不变）
 *   U↑ → v↑ → r↑；I↑ → B↑ → r↓；r = mv⊥/(qB)，T = 2πm/(qB)，B = 1.5 mT × I（特斯拉计实测）
 *
 * 1 场景单位 = 1 cm。环 R16.4；泡 r10.4、泡心 y29.5；箱 42×10×24。
 */

import { useMemo, useRef, useState, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, ContactShadows, RoundedBox, Edges } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { beamPhysicsT, B_PER_A, I_ON, PLATE, plateDeflect, integrateBeam } from '../physics/lorentz'

/* ── 关键尺寸（cm） ─────────────────────────────────────── */
const G = {
  base: { w: 46, h: 18, d: 26 },
  ringR: 17, // 环架中心半径
  ringBand: 2.4, // 环架径向宽（实物是窄带，不是胖环）
  ringThick: 2.9, // 环架轴向厚
  bubbleR: 12,
  bubbleY: 46, // 环心 = 泡心
  gunX: 1.4,
  gunY: 43.4, // 枪口（入射点）
  yokeTop: 29, // 托架顶（环底）
}
const HOME = { cam: [58, 44, 98], look: [0, 31, 0] }
// 看螺旋要用侧视：视线沿 −x，屏幕横轴就是 z 轴，等距螺旋才铺开成弹簧
const SIDE = { cam: [74, 52, 84], look: [0, 36, 0] }
// 看电场偏转要正面平视：偏转板压成两条平行线，束在板间走抛物线才看得清
const EVIEW = { cam: [10, 44, 112], look: [0, 31, 0] }

/* 常驻部件按钮：不依赖三维射线命中，点一下就选中并推近 */
const PART_NAV = [
  ['gun', '电子枪'],
  ['bubble', '玻璃泡'],
  ['plates', '偏转极板'],
  ['coil', '环架线圈'],
  ['knobUd', '偏转极电压'],
  ['knobU', '加速极电压'],
  ['knobI', '励磁电流'],
  ['pol', '极性开关'],
  ['dirSw', '励磁方向'],
  ['power', '电源'],
  ['base', '控制箱'],
]

const PART_INFO = {
  base: {
    t: 'J2433-1 控制箱',
    d: '深灰金属箱。面板从左到右：偏转极电压、加速极电压、励磁电流三只黑胶木旋钮，左边是偏转极电压方向开关，右边是「顺时 / 断路 / 逆时」励磁方向开关和红色电源翘板。',
    cam: [30, 22, 54], look: [0, 9, 11],
  },
  knobUd: {
    t: '偏转极电压旋钮（0–300 V）',
    d: '给枪口前方那对上下偏转板加压。板间场强 E = Ud/d，U 越大电子在板间偏得越多：板内类平抛，出板后沿出射方向直线走。右侧「偏转极电压」滑块与它同步；不演示电场时归零（这一路断路）。',
    cam: [-13.2, 14, 34], look: [-13.2, 7.6, 13],
  },
  knobU: {
    t: '加速极电压旋钮（0–250 V）',
    d: '决定电子从枪口出来时的速度 v：v = √(2eU/m)。电压越大，同样磁场下圆环越大。实机常用 100–200 V，束最清楚。',
    cam: [-4.6, 14, 34], look: [-4.6, 7.6, 13],
  },
  knobI: {
    t: '励磁电流旋钮（0–2.5 A）',
    d: '旋钮外圈是 0 / 0.6 / 1.2 / 1.8 / 2.5 A 刻度。I 越大，环架里的 B 越强：B = 1.5 mT × I（0.4 A→0.6 mT、0.8 A→1.2 mT、1.2 A→1.8 mT，特斯拉计实测），圆环收得越小。',
    cam: [4.0, 14, 34], look: [4.0, 7.6, 13],
  },
  pol: {
    t: '偏转极电压方向开关（上正 / 断路 / 下正）',
    d: '三档跷跷板，换偏转板两极的接线：上正 → 板间电场向下，电子带负电受力向上，束往上偏；下正 → 电场向上，电子受力向下，偏转整个翻过来；中间「断路」→ 没有电场，束走直线。点一下开关循环换档，右侧面板也有同样三档。',
    cam: [-20, 14, 34], look: [-20, 7.6, 13],
  },
  dirSw: {
    t: '励磁方向开关（顺时 / 断路 / 逆时）',
    d: '三档拨动：向上「顺时」，中间「断路」，向下「逆时」。顺时针电流按右手螺旋定则产生的 B 垂直纸面向里（⊗）；扳到「逆时」电流反向，B 变成向外（⊙）。上方绿灯是「顺时」指示，下方橙灯是「逆时」指示，环架上的小灯同步亮。点这个开关就能换向。',
    cam: [13.4, 16, 38], look: [11.4, 7.4, 13],
  },
  coil: {
    t: '环架线圈（励磁绕组）',
    d: '米黄色胶木大环，铜线绕在环里，整只环架由白色托架夹住，玻璃泡就嵌在环心。通电后环内产生近似匀强的磁场，电子就在这片场里走圆或螺旋。',
    cam: [48, 54, 62], look: [0, 46, 0],
  },
  bubble: {
    t: '玻璃泡（充稀薄气体）',
    d: '抽真空后充一点稀薄气体。电子穿过时把气体分子撞激发，气体发绿光，径迹就被「画」成一条亮线。你看到的不是电子本身，是它走过的路；泡上方那道弧形白盘是量角刻度，红针读数。',
    cam: [2, 50, 60], look: [0, 46, 0],
  },
  plates: {
    t: '上下偏转板（偏转极电压 0–300 V）',
    d: '枪口前方一对上下平行的金属极板，间距 d = 3 cm、长 2.9 cm。上板接正时电场向下，电子带负电被向上推，束在板间走类平抛（y = ½at²），出板后沿出射方向直线走；电压越大偏得越多，加速极电压太低时束会直接打在板上。极板与 E、F 箭头只在加了偏转电压时显示，与本场景的 ⊗/⊙ 磁符号同一套教学叠加。',
    cam: [-4, 48, 42], look: [-0.6, 43.4, 6],
  },
  gun: {
    t: '电子枪（泡底竖直插入）',
    d: '阴极灯丝烧热出电子，经栅极、加速极拉出，从泡心偏下的小枪口向左射出。枪口那点橙红光就是灯丝和出射处。没加场时它在泡里走一条直线。',
    cam: [20, 46, 42], look: [2, 40, 0],
  },
  power: {
    t: '电源开关（红色翘板）',
    d: '整机总电源。打开后要预热一会儿阴极才发得出电子（画面里按 2 s 预热代替）。实验结束先归零旋钮，再断总电源。',
    cam: [24, 14, 34], look: [18.4, 7.4, 13],
  },
}

/* ── 纹理 ───────────────────────────────────────────────── */
function makeTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  draw(g, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function namePlateTex() {
  return makeTex(1400, 210, (g, w, h) => {
    g.fillStyle = '#F6F4EA'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(0,0,0,0.3)'
    g.lineWidth = 6
    g.strokeRect(4, 4, w - 8, h - 8)
    g.fillStyle = '#14181C'
    g.font = '800 96px "Microsoft YaHei", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('J2433-1 型  洛伦兹力演示器', w / 2, h / 2 - 8)
    g.fillStyle = '#4a565e'
    g.font = '600 46px "Microsoft YaHei", sans-serif'
    g.fillText('杭州久良科技发展有限公司', w / 2, h - 42)
  })
}

/** 旋钮外圈刻度盘：环形刻度 + 数字 */
function dialTex(items, startDeg, sweepDeg) {
  return makeTex(1024, 1024, (g, w, h) => {
    const cx = w / 2
    const cy = h / 2
    g.clearRect(0, 0, w, h)
    const rIn = 372
    const rOut = 480
    g.strokeStyle = 'rgba(225,235,242,0.55)'
    g.lineWidth = 6
    g.beginPath()
    g.arc(cx, cy, rIn, 0, Math.PI * 2)
    g.stroke()
    for (let i = 0; i < items.length; i += 1) {
      const a = ((startDeg - (sweepDeg * i) / (items.length - 1)) * Math.PI) / 180
      const x1 = cx + Math.cos(a) * rIn
      const y1 = cy + Math.sin(a) * rIn
      const x2 = cx + Math.cos(a) * rOut
      const y2 = cy + Math.sin(a) * rOut
      g.strokeStyle = 'rgba(235,242,247,0.9)'
      g.lineWidth = 10
      g.beginPath()
      g.moveTo(x1, y1)
      g.lineTo(x2, y2)
      g.stroke()
      const tx = cx + Math.cos(a) * 300
      const ty = cy + Math.sin(a) * 300
      g.fillStyle = '#EEF4F8'
      g.font = '700 68px "Microsoft YaHei", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(items[i], tx, ty)
    }
  })
}

/** 光柱边缘柔化用的渐变 */
function softAlphaTex() {
  return makeTex(8, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, 'rgba(255,255,255,0)')
    grd.addColorStop(0.32, 'rgba(255,255,255,0.85)')
    grd.addColorStop(0.5, 'rgba(255,255,255,1)')
    grd.addColorStop(0.68, 'rgba(255,255,255,0.85)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
  })
}

/* ── 玻璃壳：只在轮廓发亮的 Fresnel 材质 ────────────────── */
const FRESNEL_VERT = `
varying vec3 vN;
varying vec3 vP;
void main() {
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`
const FRESNEL_FRAG = `
uniform vec3 uColor;
uniform float uPower;
uniform float uStrength;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 V = normalize(-vP);
  float f = pow(1.0 - abs(dot(normalize(vN), V)), uPower);
  gl_FragColor = vec4(uColor, f * uStrength);
}
`
function GlassShell({ r, y = 0, seg = 48, color = '#cfeeff', strength = 0.6, power = 2.4 }) {
  return (
    <mesh position={[0, y, 0]} renderOrder={7}>
      <sphereGeometry args={[r, seg, Math.round(seg * 0.75)]} />
      <shaderMaterial
        vertexShader={FRESNEL_VERT}
        fragmentShader={FRESNEL_FRAG}
        uniforms={{
          uColor: { value: new THREE.Color(color) },
          uPower: { value: power },
          uStrength: { value: strength },
        }}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

/* ── 可点部件 ───────────────────────────────────────────── */
/* hit：透明放大的命中盒 [x,y,z,w,h,d]，让面板上的小旋钮也好点；
   mk ：选中时的青色指示环 [x,y,z,r] */
function Part({ id, children, onPick, onFocus, onActivate, selected, hit, mk }) {
  const lastTap = useRef(0)
  const click = (e) => {
    if (e.stopPropagation) e.stopPropagation()
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    onPick(id)
    if (onActivate) onActivate()
    if (now - lastTap.current < 340) onFocus(id)
    lastTap.current = now
  }
  return (
    <group
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = 'auto' }}
      onClick={click}
    >
      {children}
      {hit && (
        <mesh position={[hit[0], hit[1], hit[2]]} onClick={click}>
          <boxGeometry args={[hit[3], hit[4], hit[5]]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {selected && mk && (
        <mesh position={[mk[0], mk[1], mk[2]]} renderOrder={9}>
          <torusGeometry args={[mk[3], 0.16, 8, 44]} />
          <meshBasicMaterial color="#6fe4ff" toneMapped={false} transparent opacity={0.95} />
        </mesh>
      )}
      {selected && mk && (
        <mesh position={[mk[0], mk[1], mk[2]]} renderOrder={10}>
          <torusGeometry args={[mk[3] + 0.55, 0.08, 8, 44]} />
          <meshBasicMaterial color="#6fe4ff" toneMapped={false} transparent opacity={0.45} />
        </mesh>
      )}
    </group>
  )
}

/* ── 控制箱 ─────────────────────────────────────────────── */
function ControlBox({ Ud, U, I, pol, _eOn, bOn, closed, dir, onDirToggle, onPolToggle, sel, onPick, onFocus }) {
  const plate = useMemo(namePlateTex, [])
  const dialUd = useMemo(() => dialTex(['0', '60', '120', '180', '240', '300'], -225, 270), [])
  const dialU = useMemo(() => dialTex(['0', '50', '100', '150', '200', '250'], -225, 270), [])
  const dialI = useMemo(() => dialTex(['0', '0.6', '1.2', '1.8', '2.5'], -225, 270), [])

  return (
    <Part id="base" onPick={onPick} onFocus={onFocus}>
      <RoundedBox
        args={[G.base.w, G.base.h, G.base.d]}
        radius={0.9}
        smoothness={4}
        position={[0, G.base.h / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#2F363D" metalness={0.42} roughness={0.52} />
      </RoundedBox>
      {/* 顶面深灰 + 散热槽 */}
      <RoundedBox args={[G.base.w - 0.6, 0.45, G.base.d - 0.6]} radius={0.12} smoothness={3} position={[0, G.base.h - 0.05, 0]}>
        <meshStandardMaterial color="#252B31" metalness={0.45} roughness={0.5} />
      </RoundedBox>
      {[-1.6, -0.8, 0, 0.8, 1.6].map((z) => (
        <mesh key={z} position={[0, G.base.h + 0.2, z]}>
          <boxGeometry args={[G.base.w - 6, 0.07, 0.16]} />
          <meshStandardMaterial color="#171C21" roughness={0.7} />
        </mesh>
      ))}

      {/* 前脸（墨绿灰面板，实机是深灰偏绿的搪瓷面） */}
      <mesh position={[0, G.base.h / 2, G.base.d / 2 + 0.08]}>
        <planeGeometry args={[G.base.w - 1.4, G.base.h - 0.8]} />
        <meshStandardMaterial color="#4B5450" roughness={0.66} metalness={0.22} />
      </mesh>
      {/* 面板分区竖线 */}
      {[-17.6, -9.4, -0.6].map((x) => (
        <mesh key={x} position={[x, 6.6, G.base.d / 2 + 0.12]}>
          <planeGeometry args={[0.09, 12.4]} />
          <meshBasicMaterial color="#CFD6D2" transparent opacity={0.5} />
        </mesh>
      ))}

      {/* 型号铭牌：贴在面板上方（照实物那条白底黑字说明） */}
      <mesh position={[0, 15.9, G.base.d / 2 + 0.16]}>
        <planeGeometry args={[21, 3.0]} />
        <meshBasicMaterial map={plate} toneMapped={false} />
      </mesh>

      {/* 偏转板电压旋钮（0–300 V） */}
      <Part id="knobUd" selected={sel === 'knobUd'} hit={[-13.2, 7.6, G.base.d / 2 + 0.9, 6.6, 7.0, 3.2]} mk={[-13.2, 7.6, G.base.d / 2 + 1.1, 3.5]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={-13.2} text="偏转极电压" />
        <Dial x={-13.2} y={7.6} map={dialUd} />
        <Knob x={-13.2} y={7.6} rot={(-315 - 270 * Math.min(1, Ud / 300)) * Math.PI / 180} />
      </Part>

      {/* 加速极电压旋钮 */}
      <Part id="knobU" selected={sel === 'knobU'} hit={[-4.6, 7.6, G.base.d / 2 + 0.9, 6.6, 7.0, 3.2]} mk={[-4.6, 7.6, G.base.d / 2 + 1.1, 3.5]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={-4.6} text="加速极电压" />
        <Dial x={-4.6} y={7.6} map={dialU} />
        <Knob x={-4.6} y={7.6} rot={(-315 - 270 * Math.min(1, U / 250)) * Math.PI / 180} />
      </Part>

      {/* 励磁电流旋钮（0–2.5 A） */}
      <Part id="knobI" selected={sel === 'knobI'} hit={[4.0, 7.6, G.base.d / 2 + 0.9, 6.6, 7.0, 3.2]} mk={[4.0, 7.6, G.base.d / 2 + 1.1, 3.5]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={4.0} text="励磁电流" />
        <Dial x={4.0} y={7.6} map={dialI} />
        <Knob x={4.0} y={7.6} rot={(-315 - 270 * Math.min(1, I / 2.5)) * Math.PI / 180} />
      </Part>

      {/* 偏转板电压方向开关：上正 / 断路 / 下正（三档跷跷板，点一下换一档） */}
      <Part id="pol" selected={sel === 'pol'} hit={[-20.0, 7.6, G.base.d / 2 + 0.9, 3.8, 7.0, 3.2]} mk={[-20.0, 7.6, G.base.d / 2 + 1.1, 1.9]} onPick={onPick} onFocus={onFocus} onActivate={onPolToggle}>
        <mesh position={[-20.0, 7.6, G.base.d / 2 + 0.3]}>
          <boxGeometry args={[2.6, 7.6, 0.9]} />
          <meshStandardMaterial color="#2B3238" roughness={0.65} metalness={0.28} />
        </mesh>
        {/* 三档小字位（上正 / 断路 / 下正）用三颗暗点示意 */}
        {[1, 0, -1].map((v) => (
          <mesh key={v} position={[-20.0, 7.6 + v * 2.7, G.base.d / 2 + 0.8]}>
            <circleGeometry args={[0.3, 12]} />
            <meshBasicMaterial color={pol === v ? '#E8E3D2' : '#4A5054'} toneMapped={false} />
          </mesh>
        ))}
        {/* 白色拨块 */}
        <mesh position={[-20.0, 7.6 + pol * 2.7, G.base.d / 2 + 0.95]}>
          <boxGeometry args={[1.5, 1.5, 0.5]} />
          <meshStandardMaterial color="#DCE2E7" metalness={0.5} roughness={0.38} />
        </mesh>
      </Part>

      {/* 励磁方向开关：顺时 / 断路 / 逆时（实机三档拨动） */}
      <LabelBar x={11.4} text="顺时 断路 逆时" />
      <group
        position={[11.4, 7.4, G.base.d / 2 + 0.25]}
        onClick={(e) => { if (e.stopPropagation) e.stopPropagation(); onDirToggle(); onPick('dirSw') }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = 'auto' }}
      >
        <mesh>
          <boxGeometry args={[3.4, 6.0, 0.7]} />
          <meshStandardMaterial color="#1F262C" roughness={0.6} metalness={0.3} />
        </mesh>
        {[{ y: 1.75, on: dir === 'in', c: '#4BE58C' }, { y: -1.75, on: dir === 'out', c: '#FFA23A' }].map((o) => (
          <mesh key={o.y} position={[0, o.y, 0.42]}>
            <circleGeometry args={[0.4, 14]} />
            <meshBasicMaterial color={o.on && bOn ? o.c : '#2B343B'} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, dir === 'in' ? 0.62 : -0.62, 0.5]} rotation={[dir === 'in' ? 0.3 : -0.3, 0, 0]}>
          <boxGeometry args={[1.9, 1.3, 0.44]} />
          <meshStandardMaterial color="#D8DEE4" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* 放大命中盒：embed 模式下没有右侧按钮列，只能靠点它换向 */}
        <mesh position={[0, 0, 0.9]}>
          <boxGeometry args={[5.4, 8.0, 3.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* 红色电源翘板 + 旁边的电源指示 */}
      <Part id="power" selected={sel === 'power'} hit={[18.4, 7.0, G.base.d / 2 + 0.8, 4.0, 5.4, 3.0]} mk={[18.4, 7.0, G.base.d / 2 + 1.0, 2.3]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={18.4} text="电源" />
        <mesh position={[18.4, 7.0, G.base.d / 2 + 0.2]}>
          <boxGeometry args={[3.0, 4.2, 0.7]} />
          <meshStandardMaterial color="#1a1f24" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position={[18.4, closed ? 7.9 : 6.1, G.base.d / 2 + 0.62]} rotation={[closed ? 0.28 : -0.28, 0, 0]}>
          <boxGeometry args={[2.3, 3.2, 0.5]} />
          <meshStandardMaterial
            color="#c0392b"
            emissive={closed ? '#ff3b2f' : '#000000'}
            emissiveIntensity={closed ? 0.7 : 0}
            metalness={0.35}
            roughness={0.45}
          />
        </mesh>
      </Part>
    </Part>
  )
}

/** 旋钮上方的白色标识条（实物面板的白底黑字贴条） */
function LabelBar({ x, text = '电压', y = 13.2, z = 0 }) {
  const map = useMemo(() => labelTex(text), [text])
  return (
    <mesh position={[x, y, G.base.d / 2 + 0.14 + z]}>
      <planeGeometry args={[6.5, 1.35]} />
      <meshBasicMaterial map={map} transparent toneMapped={false} />
    </mesh>
  )
}

/** 白底黑字的小贴条纹理：字号按贴条宽度自适应，保证字占满整条 */
function labelTex(text) {
  return makeTex(768, 160, (g, w, h) => {
    g.fillStyle = '#FAF8F0'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(0,0,0,0.3)'
    g.lineWidth = 5
    g.strokeRect(3, 3, w - 6, h - 6)
    g.fillStyle = '#0E1216'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    let fs = 118
    g.font = `800 ${fs}px "Microsoft YaHei", sans-serif`
    while (g.measureText(text).width > w * 0.88 && fs > 20) {
      fs -= 4
      g.font = `800 ${fs}px "Microsoft YaHei", sans-serif`
    }
    g.fillText(text, w / 2, h / 2 + 3)
  })
}

function Dial({ x, y, map }) {
  if (!map) {
    return (
      <mesh position={[x, y, G.base.d / 2 + 0.13]}>
        <circleGeometry args={[3.6, 40]} />
        <meshStandardMaterial color="#1b2126" roughness={0.65} metalness={0.2} />
      </mesh>
    )
  }
  return (
    <mesh position={[x, y, G.base.d / 2 + 0.13]}>
      <circleGeometry args={[3.85, 56]} />
      <meshBasicMaterial map={map} transparent toneMapped={false} />
    </mesh>
  )
}

function Knob({ x, y, small, rot = 0 }) {
  const r = small ? 1.7 : 2.5
  return (
    <group position={[x, y, G.base.d / 2 + 0.2]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[r, r, 1.2, 32]} />
        <meshStandardMaterial color="#c8d0d7" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.66]}>
        <cylinderGeometry args={[r * 0.78, r * 0.88, 0.45, 32]} />
        <meshStandardMaterial color="#232a31" roughness={0.62} metalness={0.2} />
      </mesh>
      <group rotation={[0, 0, rot]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.95]}>
          <cylinderGeometry args={[0.28, 0.28, 0.8, 12]} />
          <meshStandardMaterial color="#eef2f6" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, r * 0.62, 0.9]}>
          <boxGeometry args={[0.24, r * 0.62, 0.16]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.3} />
        </mesh>
      </group>
    </group>
  )
}

/* ── 环架：一只米黄大环（线圈绕在架上）+ 白色托架 + 左右连接臂 ──
   照 J2433-1 实机：环架截面近方形，泡就嵌在环心里，环底坐在托座上 */
function FrameRing({ powered, dir, sel, onPick, onFocus }) {
  const band = useMemo(() => {
    const r0 = G.ringR - G.ringBand / 2
    const r1 = G.ringR + G.ringBand / 2
    const h = G.ringThick / 2
    return new THREE.LatheGeometry([
      new THREE.Vector2(r0, -h), new THREE.Vector2(r1, -h),
      new THREE.Vector2(r1, h), new THREE.Vector2(r0, h),
      new THREE.Vector2(r0, -h),
    ], 120)
  }, [])
  useEffect(() => () => band.dispose(), [band])

  const ivory = '#DCC79A'
  return (
    <Part id="coil" selected={sel === 'coil'} mk={[0, G.bubbleY, 0, G.ringR]} onPick={onPick} onFocus={onFocus}>
      {/* 米黄胶木环架本体 */}
      <group position={[0, G.bubbleY, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh geometry={band} castShadow>
          <meshStandardMaterial
            color={ivory}
            metalness={0.06}
            roughness={0.72}
            emissive="#6b4a12"
            emissiveIntensity={powered ? 0.1 : 0.02}
          />
        </mesh>
        {/* 环架表面的绕线槽（实机线圈绕在环内，外面只能看到两道浅槽） */}
        {[-1, 1].map((s) => (
          <mesh key={`wire${s}`} position={[0, s * (G.ringThick / 2 + 0.02), 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[G.ringR, 0.22, 6, 96]} />
            <meshStandardMaterial color="#C4AE7C" metalness={0.25} roughness={0.72} />
          </mesh>
        ))}
      </group>
      {/* 左右白色托板：从箱顶竖起来，到环赤道下方就收住（照实物，是薄钢板不是方块） */}
      {[-1, 1].map((s) => (
        <group key={`clamp${s}`} position={[s * (G.ringR + 0.5), 0, 0]}>
          <mesh position={[0, (G.base.h + G.bubbleY - 7) / 2, 0]} castShadow>
            <boxGeometry args={[1.2, G.bubbleY - 7 - G.base.h, 7.6]} />
            <meshStandardMaterial color="#EFEBDA" metalness={0.15} roughness={0.55} />
          </mesh>
          {/* 顶端抱环的小夹块 */}
          <mesh position={[0, G.bubbleY - 7, 0]} castShadow>
            <boxGeometry args={[2.4, 2.2, 8.6]} />
            <meshStandardMaterial color="#F7F4E8" metalness={0.12} roughness={0.5} />
          </mesh>
          {/* 两颗固定螺栓 */}
          {[-2.4, 2.4].map((zz) => (
            <mesh key={`b${zz}`} position={[-s * 0.9, G.bubbleY - 7, zz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.4, 0.4, 0.55, 12]} />
              <meshStandardMaterial color="#DFE3E6" metalness={0.8} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}
      {/* 底部一个窄托块：环底落在箱顶中央的小座上 */}
      <mesh position={[0, G.base.h + 3.4, 0]} castShadow>
        <boxGeometry args={[4.6, 6.8, 7.2]} />
        <meshStandardMaterial color="#EFEBDA" metalness={0.12} roughness={0.58} />
      </mesh>
      {/* 托架底板：左右两块，中间给泡底灯座留孔 */}
      {[-1, 1].map((s) => (
        <mesh key={`plate${s}`} position={[s * 5.6, G.base.h + 0.9, 0]} castShadow>
          <boxGeometry args={[8.4, 1.8, 12.4]} />
          <meshStandardMaterial color="#F2EFE2" metalness={0.1} roughness={0.62} />
        </mesh>
      ))}
      {/* 托架底板上的红色指示灯（实机左前方那颗） */}
      <mesh position={[-11.6, G.base.h + 4.2, 6.6]}>
        <circleGeometry args={[0.62, 16]} />
        <meshBasicMaterial color={powered ? '#FF7A5C' : '#5a3a34'} toneMapped={false} />
      </mesh>
      {/* 环上的方向灯：顺时（左，绿）/ 逆时（右，橙） */}
      {[
        { deg: 145, on: dir === 'in', c: '#4BE58C' },
        { deg: 35, on: dir === 'out', c: '#FFA23A' },
      ].map((o) => {
        const a = (o.deg * Math.PI) / 180
        const rr = G.ringR + 0.3
        const pos = [Math.cos(a) * rr, G.bubbleY + Math.sin(a) * rr, 2.2]
        return (
          <group key={`dir${o.deg}`} position={pos}>
            <mesh>
              <sphereGeometry args={[0.66, 16, 12]} />
              <meshBasicMaterial color={powered && o.on ? o.c : '#8b8574'} toneMapped={false} />
            </mesh>
            <mesh>
              <torusGeometry args={[0.72, 0.14, 8, 18]} />
              <meshStandardMaterial color="#6B6A62" metalness={0.6} roughness={0.4} />
            </mesh>
          </group>
        )
      })}
    </Part>
  )
}

/* ── 物理标注层：把 B、v、F、r 四样关系直接叠在泡里（教学叠加，实机看不到） ── */
function Tag({ text, pos, color = '#ffffff', size = 2.6 }) {
  const map = useMemo(() => makeTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    g.fillStyle = color
    g.font = '700 100px "Microsoft YaHei", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, w / 2, h / 2 + 4)
  }), [text, color])
  return (
    <sprite position={pos} scale={[size, size, 1]}>
      <spriteMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  )
}

function ArrowX({ x, y, len, color, flip = -1, z = 0 }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[flip * len / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, len, 8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[flip * len, 0, 0]} rotation={[0, 0, flip > 0 ? -Math.PI / 2 : Math.PI / 2]}>
        <coneGeometry args={[0.42, 1.2, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  )
}

function ArrowY({ x, y, len, color, flip = 1, z = 0 }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, flip * len / 2, 0]}>
        <cylinderGeometry args={[0.1, 0.1, len, 8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[0, flip * len, 0]} rotation={[0, 0, flip > 0 ? 0 : Math.PI]}>
        <coneGeometry args={[0.42, 1.2, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* B 的符号阵：向里 ⊗ / 向外 ⊙ */
function BSymbols({ dir }) {
  const map = useMemo(() => makeTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    g.strokeStyle = '#8FD8FF'
    g.fillStyle = '#8FD8FF'
    g.lineWidth = 8
    g.beginPath()
    g.arc(w / 2, h / 2, 44, 0, Math.PI * 2)
    g.stroke()
    if (dir === 'in') {
      g.beginPath()
      g.moveTo(w / 2 - 27, h / 2 - 27); g.lineTo(w / 2 + 27, h / 2 + 27)
      g.moveTo(w / 2 + 27, h / 2 - 27); g.lineTo(w / 2 - 27, h / 2 + 27)
      g.stroke()
    } else {
      g.beginPath()
      g.arc(w / 2, h / 2, 11, 0, Math.PI * 2)
      g.fill()
    }
  }), [dir])
  const cells = []
  for (const gx of [-6.4, 0, 6.4]) for (const gy of [-5.4, 0, 5.4]) cells.push([gx, gy])
  return (
    <group>
      {cells.map(([gx, gy]) => (
        <sprite key={`${gx}_${gy}`} position={[gx, G.bubbleY + gy, 2.6]} scale={[2.1, 2.1, 1]}>
          <spriteMaterial map={map} transparent opacity={0.62} depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </group>
  )
}

function PhysicsLayer({ st }) {
  const live = !!st.closed && (st.warm ?? 0) >= 1 && st.U >= 60
  if (!live) return null
  const x0 = G.gunX
  const y0 = G.gunY
  const sz = st.dir === 'out' ? 1 : -1
  const hasB = st.I > I_ON
  const th = st.theta ?? 90
  const p = beamPhysicsT(st.U, st.I, th)
  const r = Math.min(Math.max(p.rCm, 0.8), 26)
  const cy = y0 - sz * r

  return (
    <group>
      {/* 速度 v：从枪口水平射出 */}
      <ArrowX x={x0} y={y0} len={6.4} color="#FFD24A" flip={-1} z={0.2} />
      <Tag text="v" pos={[x0 - 7.6, y0 + 1.5, 0.4]} color="#FFD24A" size={2.4} />

      {hasB && <BSymbols dir={st.dir} />}

      {hasB && p.kind !== 'line' && (
        <>
          {/* 洛伦兹力 F：竖直指向圆心（v 向左、B 向里，电子负电 → F 向上） */}
          <ArrowY x={x0 - 1.8} y={y0} len={Math.min(4.6, r * 0.86)} color="#FF6B6B" flip={-sz} z={0.2} />
          <Tag text="F" pos={[x0 - 3.4, y0 - sz * (Math.min(4.6, r * 0.86) * 0.55), 0.4]} color="#FF6B6B" size={2.2} />
          {/* 半径 r：圆心 → 出射点（这一条是竖直的） */}
          <mesh position={[x0, (y0 + cy) / 2, 0.15]}>
            <boxGeometry args={[0.16, r, 0.16]} />
            <meshBasicMaterial color="#9FE8FF" transparent opacity={0.85} toneMapped={false} />
          </mesh>
          <Tag text="r" pos={[x0 + 1.7, (y0 + cy) / 2, 0.4]} color="#9FE8FF" size={2.2} />
        </>
      )}
    </group>
  )
}

/* ── 玻璃泡 + 泡底玻璃接管 + 黑胶木灯座 + 竖直插入的电子枪 ── */
function Bubble({ firing, sel, onPick, onFocus }) {
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.14,
    roughness: 0.03,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.1,
    depthWrite: false,
  }), [])
  const neckTop = G.bubbleY - G.bubbleR + 0.6

  return (
    <group>
      <Part id="bubble" selected={sel === 'bubble'} mk={[0, G.bubbleY, 0, G.bubbleR]} onPick={onPick} onFocus={onFocus}>
        <mesh position={[0, G.bubbleY, 0]} material={glass} renderOrder={6}>
          <sphereGeometry args={[G.bubbleR, 48, 36]} />
        </mesh>
        {/* 轮廓高光：球壳边缘一圈亮，中心几乎透明 */}
        <GlassShell r={G.bubbleR + 0.05} y={G.bubbleY} color="#e2f6ff" strength={1.05} power={3.0} />
        {/* 稀薄气体（绿色辉光的底子） */}
        <mesh position={[0, G.bubbleY, 0]}>
          <sphereGeometry args={[G.bubbleR - 0.4, 32, 24]} />
          <meshBasicMaterial color="#3EDFFF" transparent opacity={0.05} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        {/* 泡底玻璃筒（粗），下段插入黑胶木座 */}
        <mesh position={[0, (neckTop + 23.6) / 2, 0]} material={glass} renderOrder={5}>
          <cylinderGeometry args={[3.9, 4.1, neckTop - 23.6 + 1.0, 30, 1, true]} />
        </mesh>
        {/* 筒口的红色胶环 */}
        <mesh position={[0, 24.0, 0]}>
          <torusGeometry args={[4.0, 0.42, 10, 32]} />
          <meshStandardMaterial color="#9E2B22" roughness={0.55} metalness={0.15} />
        </mesh>
        {/* 黑色胶木灯座（矮粗，坐在托架底板上） */}
        <mesh position={[0, (23.6 + G.base.h) / 2, 0]} castShadow>
          <cylinderGeometry args={[3.5, 3.8, 23.6 - G.base.h, 32]} />
          <meshStandardMaterial color="#17181A" metalness={0.3} roughness={0.58} />
        </mesh>
        {[22.0, 19.6].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <torusGeometry args={[3.62, 0.2, 8, 32]} />
            <meshStandardMaterial color="#2B2C2F" metalness={0.5} roughness={0.45} />
          </mesh>
        ))}
        {/* 泡内玻璃芯柱：一圈云母片 + 引线 */}
        <mesh position={[0, 36.4, 0]}>
          <cylinderGeometry args={[3.1, 3.4, 0.5, 24]} />
          <meshStandardMaterial color="#B9C2C4" metalness={0.35} roughness={0.5} transparent opacity={0.55} />
        </mesh>
        {[0, 60, 120, 180, 240, 300].map((deg) => {
          const a = (deg * Math.PI) / 180
          return (
            <mesh key={deg} position={[Math.cos(a) * 2.3, 38.2, Math.sin(a) * 2.3]}>
              <cylinderGeometry args={[0.11, 0.11, 3.4, 6]} />
              <meshStandardMaterial color="#8E9A9E" metalness={0.85} roughness={0.3} />
            </mesh>
          )
        })}
      </Part>

      <Part id="gun" selected={sel === 'gun'} hit={[G.gunX - 1.4, G.gunY, 0, 5.2, 9.0, 4.6]} mk={[G.gunX - 2.4, G.gunY - 3, 0, 4.2]} onPick={onPick} onFocus={onFocus}>
        <Gun firing={firing} />
      </Part>
    </group>
  )
}

function Gun({ firing }) {
  const y = G.gunY
  const tip = G.gunX
  return (
    <group>
      {/* 竖直枪管：从泡底穿入，一直到枪口高度 */}
      <mesh position={[tip + 1.2, (30.8 + y + 0.6) / 2, 0]} castShadow>
        <cylinderGeometry args={[1.15, 1.25, y + 0.6 - 30.8, 20]} />
        <meshStandardMaterial color="#b9c6ce" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* 三个金属电极环（阴极 / 栅极 / 阳极） */}
      {[35.0, 38.4, 41.2].map((yy, i) => (
        <mesh key={yy} position={[tip + 1.2, yy, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.42, 0.22, 10, 24]} />
          <meshStandardMaterial color={i === 0 ? '#B9A98A' : '#96A0A6'} metalness={0.86} roughness={0.32} />
        </mesh>
      ))}
      {/* 枪口弯头：朝 -x 的发射面 */}
      <mesh position={[tip + 0.55, y + 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.5, 1.5, 1.5, 20]} />
        <meshStandardMaterial color="#2c353d" metalness={0.6} roughness={0.42} />
      </mesh>
      <mesh position={[tip - 0.28, y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.05, 1.05, 0.18, 20]} />
        <meshStandardMaterial color="#3a444b" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* 发射极橙红光斑（实机那个亮点） */}
      {firing && (
        <>
          <mesh position={[tip - 0.5, y, 0]}>
            <sphereGeometry args={[0.62, 16, 12]} />
            <meshBasicMaterial color="#FFB36B" transparent opacity={0.95} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={[tip - 0.9, y, 0]}>
            <sphereGeometry args={[1.25, 16, 12]} />
            <meshBasicMaterial color="#FF7A3C" transparent opacity={0.28} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </>
      )}
    </group>
  )
}

/* ── 上下偏转板 + 板间 E 矢量（只在加了偏转电压时显示，与 ⊗/⊙ 同属教学叠加） ── */
function DeflectPlates({ pol, sel, onPick, onFocus }) {
  const y0 = G.gunY
  const cx = (PLATE.xLeft + PLATE.xRight) / 2
  const eDown = pol > 0 // 上板为正 → E 向下
  const mat = { color: '#93AEBD', metalness: 0.6, roughness: 0.4, transparent: true, opacity: 0.62, depthWrite: false }
  return (
    <Part id="plates" selected={sel === 'plates'} mk={[cx, y0, 0, 2.4]} onPick={onPick} onFocus={onFocus}>
      {[1, -1].map((s) => (
        <mesh key={s} position={[cx, y0 + s * PLATE.halfGap, 0]} renderOrder={3}>
          <boxGeometry args={[PLATE.len, 0.3, 3.4]} />
          <meshStandardMaterial {...mat} />
          <Edges color="#CFE8F5" threshold={15} />
        </mesh>
      ))}
      {/* 极板极性：上正时上板 +，下板 −（标在远离枪口的左端，免得压在束上） */}
      <Tag text={pol > 0 ? '+' : '−'} pos={[cx - PLATE.len / 2 - 0.35, y0 + PLATE.halfGap + 0.35, 1.2]} color="#FF8A7A" size={1.7} />
      <Tag text={pol > 0 ? '−' : '+'} pos={[cx - PLATE.len / 2 - 0.35, y0 - PLATE.halfGap - 0.35, 1.2]} color="#8FD8FF" size={1.7} />
      {/* 板间电场线：E = Ud/d，从正板指向负板 */}
      {[-1.1, 0, 1.1].map((dx) => (
        <ArrowY key={dx} x={cx + dx} y={y0 + (eDown ? 1.2 : -1.2)} len={2.4} color="#7FD1FF" flip={eDown ? -1 : 1} z={-0.2} />
      ))}
      <Tag text="E" pos={[cx + 1.75, y0 - 1.9, 1.2]} color="#7FD1FF" size={2.0} />
      {/* 电子受力 F = qE，与 E 反向（红箭头，位置压在枪口前方） */}
      <ArrowY x={0.55} y={y0} len={1.25} color="#FF6B6B" flip={eDown ? 1 : -1} z={0.8} />
    </Part>
  )
}

/* ── 电子束：无场直线；θ⊥ 圆周；斜射螺旋；B 反向则绕行反向 ── */
// 轨迹允许活动的球域：泡内壁往里 0.6 cm
const GLASS_IN = (G.bubbleR - 0.6) ** 2

/**
 * 轨迹穿出泡壁那一刻的壁上交点（二分到球面）。
 * a 必须在内、b 必须在外，返回交点与球面法线，用来在壁上贴亮点。
 */
function wallCross(a, b) {
  const f = (x, y, z) => x * x + (y - G.bubbleY) ** 2 + z * z
  let lo = 0
  let hi = 1
  for (let i = 0; i < 26; i += 1) {
    const m = (lo + hi) / 2
    if (f(a.x + (b.x - a.x) * m, a.y + (b.y - a.y) * m, a.z + (b.z - a.z) * m) <= GLASS_IN) lo = m
    else hi = m
  }
  const x = a.x + (b.x - a.x) * lo
  const y = a.y + (b.y - a.y) * lo
  const z = a.z + (b.z - a.z) * lo
  const n = new THREE.Vector3(x, y - G.bubbleY, z).normalize()
  return { p: new THREE.Vector3(x, y, z), n }
}

function beamPoints(st) {
  const y0 = G.gunY
  const x0 = G.gunX
  const pts = []
  const sz = st.dir === 'out' ? 1 : -1 // B 沿 +z（向外）还是 −z（向里）
  const on = !!st.closed && (st.warm ?? 1) >= 1 && st.U >= 60
  if (!on) return { pts, escaped: false, hit: 'none', wall: null }
  const lim = GLASS_IN
  const inside = (x, y, z) => x * x + (y - G.bubbleY) ** 2 + z * z <= lim

  const th = st.theta ?? 90
  const Ud = Math.max(0, st.Ud ?? 0)
  const pol = st.pol ?? 1
  const hasE = Ud > 0 && pol !== 0

  // ① 偏转极板（纯电场，或电场 + 磁场同时作用）：数值积分，E 只在板间，B 全场
  if (hasE) {
    const sl = plateDeflect(st.U, Ud, pol)
    const { pts: raw, hit } = integrateBeam({
      start: { x: x0, y: y0, z: 0 },
      v0: sl.v0,
      thetaDeg: th,
      B: st.I > I_ON ? B_PER_A * st.I : 0,
      dir: st.dir,
      Edown: sl.E * 100, // V/m，向下为正
      zone: { x0: PLATE.xLeft, x1: PLATE.xRight, halfGap: PLATE.halfGap },
      stop: (p) => !inside(p.x, p.y, p.z),
    })
    // 撞泡壁：把末点挪到球面上，亮点才贴得住壁
    const wall = hit === 'wall' && raw.length > 1 ? wallCross(raw[raw.length - 2], raw[raw.length - 1]) : null
    if (wall) raw[raw.length - 1] = { x: wall.p.x, y: wall.p.y, z: wall.p.z }
    return { pts: raw.map((p) => new THREE.Vector3(p.x, p.y, p.z)), escaped: hit === 'wall', hit, wall }
  }

  // ② 没加励磁：枪口方向一条直线（打到对面泡壁就是亮点）
  if (!(st.I > 0.05)) {
    let prev = null
    let wall = null
    for (let x = x0; x > -G.bubbleR; x -= 0.4) {
      if (!inside(x, y0, 0)) {
        wall = prev ? wallCross(prev, { x, y: y0, z: 0 }) : null
        if (wall) pts.push(wall.p)
        return { pts, escaped: true, hit: 'wall', wall }
      }
      prev = { x, y: y0, z: 0 }
      pts.push(new THREE.Vector3(x, y0, 0))
    }
    return { pts, escaped: false, hit: 'none', wall: null }
  }

  const { rCm, hCm, kind } = beamPhysicsT(st.U, st.I, th)

  // ③ θ ≈ 0：速度与 B 平行，沿轴走直线（会打在泡壁上）
  if (kind === 'line') {
    let prev = null
    let wall = null
    for (let d = 0; d < G.bubbleR; d += 0.4) {
      const x = x0
      const y = y0
      const z = sz * d
      if (!inside(x, y, z)) {
        wall = prev ? wallCross(prev, { x, y, z }) : null
        if (wall) pts.push(wall.p)
        return { pts, escaped: true, hit: 'wall', wall }
      }
      prev = { x, y, z }
      pts.push(new THREE.Vector3(x, y, z))
    }
    return { pts, escaped: false, hit: 'none', wall: null }
  }

  // ④ 圆周 / 螺旋：圆心在入射点 n 方向（n = (0, −sz, 0)），沿 B 匀速平移
  const r = Math.max(0.8, Math.min(rCm, 60))
  const hh = Number.isFinite(hCm) ? hCm : 0
  const cy = y0 - sz * r
  // 螺旋要绕到出泡为止：z 向每弧度推进 hh/2π，走满 ~0.92 个泡半径就是应绕的圈数。
  // （原来写死 1.8 圈，轨迹会在半空凭空断掉，看着像两个一大一小悬空的圈）
  const zPerRad = Math.abs(hh) / (Math.PI * 2)
  const turns = kind === 'helix'
    ? Math.min(5, Math.max(1.6, (G.bubbleR * 1.02) / Math.max(0.15, zPerRad) / (Math.PI * 2)))
    : 1.0
  const steps = kind === 'helix' ? 1080 : 480
  let started = false
  let escaped = false
  let wall = null
  let prev = null
  for (let i = 0; i <= steps; i += 1) {
    const phi = (i / steps) * Math.PI * 2 * turns
    const x = x0 - r * Math.sin(phi)
    const y = cy + r * sz * Math.cos(phi)
    const z = sz * (hh / (2 * Math.PI)) * phi
    if (!inside(x, y, z)) {
      if (!started) continue
      // r 超出泡能容纳的整圆半径时轨迹会在壁上截断——记下壁上交点
      wall = prev ? wallCross(prev, { x, y, z }) : null
      if (wall) pts.push(wall.p)
      escaped = true
      break
    }
    started = true
    prev = { x, y, z }
    pts.push(new THREE.Vector3(x, y, z))
  }
  return { pts, escaped, hit: escaped ? 'wall' : 'none', wall }
}

function Beam({ st }) {
  const dotRef = useRef(null)
  const spotRef = useRef(null)
  const { U, I, closed, warm, theta, dir, Ud, pol } = st
  const path = useMemo(() => beamPoints({ U, I, closed, warm, theta, dir, Ud, pol }), [U, I, closed, warm, theta, dir, Ud, pol])
  const pts = path.pts
  const thin = (st.Ud ?? 0) > 0 && (st.pol ?? 1) !== 0 // 电场偏转时束要细一点，才看得清板间轨迹
  const curve = useMemo(() => (pts.length > 3 ? new THREE.CatmullRomCurve3(pts) : null), [pts])
  const coreGeo = useMemo(() => (curve ? new THREE.TubeGeometry(curve, 160, thin ? 0.2 : 0.3, 14, false) : null), [curve, thin])
  const glowGeo = useMemo(() => (curve ? new THREE.TubeGeometry(curve, 120, thin ? 0.55 : 0.86, 18, false) : null), [curve, thin])
  const haloGeo = useMemo(() => (curve ? new THREE.TubeGeometry(curve, 100, thin ? 0.8 : 1.5, 18, false) : null), [curve, thin])
  const soft = useMemo(softAlphaTex, [])
  const end = pts.length ? pts[pts.length - 1] : null
  const wall = path.wall || null
  // 亮点要贴在泡壁上：把 +z 的圆/环转到球面法线方向
  const wallQuat = useMemo(
    () => (wall ? new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), wall.n) : null),
    [wall],
  )
  const plateHit = path.hit === 'up' || path.hit === 'down'

  useEffect(() => () => {
    coreGeo?.dispose()
    glowGeo?.dispose()
    haloGeo?.dispose()
  }, [coreGeo, glowGeo, haloGeo])

  useFrame((state) => {
    const dot = dotRef.current
    if (!dot) return
    if (!curve) { dot.visible = false; return }
    dot.visible = true
    dot.position.copy(curve.getPointAt((state.clock.elapsedTime * 0.3) % 1))
    if (spotRef.current) spotRef.current.scale.setScalar(1 + 0.16 * Math.sin(state.clock.elapsedTime * 3.2))
  })

  if (!curve || !end) return null
  // 螺旋时多发几圈会叠成一团白，把外层辉光收一收
  const helix = Math.abs((st.theta ?? 90) - 90) > 2
  return (
    <group>
      <mesh geometry={haloGeo} renderOrder={1}>
        <meshBasicMaterial color="#1B7FB0" transparent opacity={helix ? 0.18 : 0.3} alphaMap={soft} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={glowGeo} renderOrder={2}>
        <meshBasicMaterial color="#2FD3FF" transparent opacity={helix ? 0.34 : 0.55} alphaMap={soft} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={coreGeo} renderOrder={4}>
        <meshBasicMaterial color="#E8FBFF" toneMapped={false} />
      </mesh>
      <mesh ref={dotRef} renderOrder={5}>
        <sphereGeometry args={[0.36, 12, 10]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      {/* 打在泡壁上：白核 + 青辉 + 一圈贴壁亮环（呼吸），对应实物「电子束在玻璃壁上留一个亮点」 */}
      {(wall || path.escaped) && (
        <group position={wall ? wall.p : end}>
          {wall && (
            <mesh renderOrder={6} quaternion={wallQuat}>
              <circleGeometry args={[0.5, 24]} />
              <meshBasicMaterial color="#FFFFFF" side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          )}
          <mesh ref={spotRef} renderOrder={6}>
            <sphereGeometry args={[0.92, 18, 14]} />
            <meshBasicMaterial color="#9BF0FF" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          {wall && (
            <mesh renderOrder={5} quaternion={wallQuat}>
              <ringGeometry args={[0.88, 1.26, 40]} />
              <meshBasicMaterial color="#D8FAFF" transparent opacity={0.85} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
          )}
        </group>
      )}
      {plateHit && (
        <mesh position={end} renderOrder={6}>
          <sphereGeometry args={[0.55, 16, 12]} />
          <meshBasicMaterial color="#FF6B6B" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

/* ── 相机飞行 / 环境 ─────────────────────────────────────── */
function Rig({ flight, controlsRef, onArrive }) {
  const { camera } = useThree()
  const toCam = useMemo(() => new THREE.Vector3(), [])
  const toLook = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    if (!flight) return
    toCam.fromArray(flight.cam)
    toLook.fromArray(flight.look)
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 8)
    camera.position.lerp(toCam, k)
    if (controlsRef.current) {
      controlsRef.current.target.lerp(toLook, k)
      controlsRef.current.update()
    }
    if (camera.position.distanceTo(toCam) < 0.5) onArrive()
  })
  return null
}

function EnvSetup() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.55
    return () => {
      scene.environment = null
      env.dispose()
      pm.dispose()
    }
  }, [gl, scene])
  return null
}

function SceneContent({ st, sel, setSel, flight, setFlight, onArrive, onToggleDir, onTogglePol }) {
  const controlsRef = useRef(null)
  const { size } = useThree()
  const pick = (id) => setSel(id)
  const focus = (id) => {
    const p = PART_INFO[id]
    if (!p) return
    setSel(id)
    setFlight({ cam: p.cam, look: p.look })
  }
  const reset = () => {
    setSel(null)
    setFlight({ cam: HOME.cam, look: HOME.look })
  }
  // θ 一变就换视角：斜射时自动侧过身，才看得见螺旋的螺距；加偏转电压时正面平视，才看得清板间抛物线
  const tilt = (st.theta ?? 90) < 88
  const eView = (st.Ud ?? 0) > 0 && (st.pol ?? 1) !== 0 && !(st.I > I_ON)
  /* 手机横屏的舞台是 2.4–2.6:1 的扁条，竖直方向只剩两百来像素：相机按容器纵横比等比靠近，
     仪器上下才能贴满。仪器是竖长的，横向留白根除不了，只能把竖直那点余量吃干净。 */
  const aspect = size.height > 0 ? size.width / size.height : 0
  const zoomIn = aspect > 2.15 ? Math.max(0.88, 1 - (aspect - 2.15) * 0.2) : 1
  useEffect(() => {
    const base = eView ? EVIEW : tilt ? SIDE : HOME
    // cam 与 look 一起缩，构图比例不变，只是整体拉近
    setFlight({ cam: base.cam.map((c) => c * zoomIn), look: base.look.map((c) => c * zoomIn) })
  }, [tilt, eView, zoomIn])
  return (
    <>
      <EnvSetup />
      <color attach="background" args={['#101519']} />
      <fog attach="fog" args={['#101519', 170, 360]} />
      <ambientLight intensity={0.58} />
      <hemisphereLight args={['#cfe6ff', '#1b1410', 0.45]} />
      <directionalLight position={[44, 82, 60]} intensity={2.0} color="#fff4e2" />
      <directionalLight position={[-52, 44, -34]} intensity={0.8} color="#a9cbff" />
      <directionalLight position={[0, 22, 60]} intensity={0.45} color="#e7f2ff" />
      <pointLight position={[0, 50, -26]} intensity={1.5} color="#9fd8ff" distance={70} />
      <pointLight position={[0, 46, 40]} intensity={1.2} color="#e6f4ff" distance={58} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow onDoubleClick={() => reset()}>
        <circleGeometry args={[120, 64]} />
        <meshStandardMaterial color="#171c21" roughness={0.95} metalness={0.05} />
      </mesh>
      <ContactShadows position={[0, 0.05, 0]} scale={110} blur={2.6} far={80} opacity={0.5} resolution={512} color="#000000" />

      <ControlBox
        Ud={st.Ud} U={st.U} I={st.I} pol={st.pol} dir={st.dir} onDirToggle={onToggleDir} onPolToggle={onTogglePol}
        eOn={st.eOn} bOn={st.bOn} closed={st.closed}
        sel={sel} onPick={pick} onFocus={focus}
      />
      <FrameRing powered={!!st.closed && st.warm >= 1 && st.bOn} dir={st.dir} sel={sel} onPick={pick} onFocus={focus} />
      <Bubble firing={!!st.closed && st.warm >= 1} sel={sel} onPick={pick} onFocus={focus} />
      <PhysicsLayer st={st} />
      {!!st.closed && st.warm >= 1 && (st.Ud ?? 0) > 0 && (st.pol ?? 1) !== 0 && (
        <DeflectPlates pol={st.pol} sel={sel} onPick={pick} onFocus={focus} />
      )}
      <Beam st={st} />

      <OrbitControls
        ref={controlsRef}
        target={HOME.look}
        enableDamping
        dampingFactor={0.08}
        minDistance={26}
        maxDistance={260}
        minPolarAngle={0.18}
        maxPolarAngle={Math.PI / 2 - 0.06}
        makeDefault
      />
      <Rig flight={flight} controlsRef={controlsRef} onArrive={onArrive} />
    </>
  )
}

/* ── 浮层壳 ─────────────────────────────────────────────── */
const STEPS = [
  {
    t: '① 合上电源',
    d: '点面板右下角那只红色「电源」翘板。',
    e: '指示灯亮；泡底枪口泛起橙红光点。约 2 秒灯丝预热完成才会出束（实物要几分钟）。',
  },
  {
    t: '② 加加速电压',
    d: '顺时针拧「加速极电压」到 200 V。',
    e: '电子从枪口水平射出。此时还没有励磁，束是一条直直的亮线，末端打在泡壁上。',
  },
  {
    t: '③ 加励磁电流',
    d: '把「励磁电流」拧到 0.8 A（B = 1.2 mT）；再拧到 1.2 A，圆会明显收缩。',
    e: '直线立刻弯成整圆，r = 3.97 cm；泡里同时浮出 v、F、r 和 B 的符号。再把 I 拧到 1.2 A：B 涨到 1.8 mT，环明显收小（r 反比于 B），但转一圈的时间 T 不变。',
  },
  {
    t: '④ 换一次磁场方向',
    d: '点「励磁方向」开关，从「顺时 ⊗ 向里」扳到「逆时 ⊙ 向外」。',
    e: '⊗ 全部变成 ⊙，洛伦兹力 F 反向，电子改从另一侧绕圈——圆的方向整个反过来。',
  },
  {
    t: '⑤ 让速度斜着进磁场',
    d: '把「速度与 B 的夹角 θ」从 90° 下拉到 75°。',
    e: '圆被拉成等距螺旋：垂直于 B 的分量继续绕圆，平行分量匀速前进，螺距 h = v∥·T。',
  },
  {
    t: '⑥ 换成电场偏转',
    d: '把「励磁电流」归零，再把「偏转极电压」拧到 200 V（极性开关打「上正」）。',
    e: '板间浮出向下的 E 和向上的 F：束在板间走类平抛，出板后沿出射方向直线走。把极性扳到「下正」，偏转整个翻到下面；电压再大就打在板上。',
  },
]

function stepIndex(st) {
  let i = 0
  if (st.closed && (st.warm ?? 0) >= 1) i = 1
  if (st.U >= 60) i = 2
  if (st.I > I_ON) i = 3
  if (st.dir === 'out') i = 4
  if ((st.theta ?? 90) < 88) i = 5
  if ((st.Ud ?? 0) > 0 && (st.pol ?? 1) !== 0) i = 5 // ⑥ 电场偏转（与 ⑤ 同一位置，互斥）
  return i
}

function StepBubble({ st, embed, compact = false }) {
  const cur = stepIndex(st)
  const [view, setView] = useState(null) // 手动翻看时暂存，null = 跟着当前状态
  const [open, setOpen] = useState(false) // 手机紧凑：默认收起成一颗胶囊，点开才铺全文
  const i = view ?? cur
  const s = STEPS[i]
  const btn = {
    border: '1px solid rgba(0,0,0,0.16)', background: '#fff', color: '#2b3b46',
    borderRadius: 6, fontSize: 11, lineHeight: '16px', padding: '1px 7px', cursor: 'pointer',
  }
  const head = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
      <span style={{
        fontSize: 10, fontWeight: 800, letterSpacing: 1, color: '#fff',
        background: view === null ? '#2E8FB8' : '#7c8b95', borderRadius: 5, padding: '2px 6px',
      }}>步骤 {i + 1}/{STEPS.length}</span>
      <span style={{ flex: 1 }} />
      <button type="button" style={btn} onClick={() => setView(Math.max(0, i - 1))}>‹</button>
      <button type="button" style={btn} onClick={() => setView(Math.min(STEPS.length - 1, i + 1))}>›</button>
      {view !== null && (
        <button type="button" style={{ ...btn, color: '#2E8FB8' }} onClick={() => setView(null)}>回到当前</button>
      )}
    </div>
  )

  if (compact) {
    // 窄而矮的手机舞台：默认只留一颗胶囊，点开才展开整张引导卡，避免压住演示仪
    return (
      <div style={{ position: 'absolute', left: 8, top: 8, maxWidth: 'calc(100% - 16px)', zIndex: 4 }}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, maxWidth: '100%',
            background: 'rgba(255,255,255,0.96)', color: '#12303F', border: '1px solid rgba(0,0,0,0.10)',
            borderRadius: 14, padding: '3px 10px 3px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
          }}
        >
          <span style={{
            fontSize: 9.5, fontWeight: 800, color: '#fff', background: '#2E8FB8', borderRadius: 4, padding: '1px 5px',
          }}>{i + 1}/{STEPS.length}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.t}</span>
          <span style={{ color: '#2E8FB8' }}>{open ? '▴' : '▾'}</span>
        </button>
        {open && (
          <div style={{
            marginTop: 6, width: 236, maxHeight: 'calc(100% - 40px)', overflow: 'auto',
            background: 'rgba(255,255,255,0.98)', color: '#1b2730',
            borderRadius: 10, padding: '8px 10px 9px', boxShadow: '0 10px 26px rgba(0,0,0,0.45)',
            border: '1px solid rgba(0,0,0,0.08)',
          }}>
            {head}
            <div style={{ fontSize: 12, fontWeight: 800, color: '#12303F', marginBottom: 4 }}>{s.t}</div>
            <div style={{ fontSize: 11, lineHeight: 1.55, color: '#2b3b46' }}>{s.d}</div>
            <div style={{
              marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(0,0,0,0.14)',
              fontSize: 10.5, lineHeight: 1.55, color: '#0B6B4A',
            }}>
              <b>应看到　</b>{s.e}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{
      position: 'absolute', left: 16, top: '28%', width: embed ? 200 : 258,
      background: 'rgba(255,255,255,0.97)', color: '#1b2730',
      borderRadius: 12, padding: '10px 13px 11px',
      boxShadow: '0 10px 26px rgba(0,0,0,0.45)',
      border: '1px solid rgba(0,0,0,0.08)',
    }}>
      {head}
      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#12303F', marginBottom: 5 }}>{s.t}</div>
      <div style={{ fontSize: 12, lineHeight: 1.62, color: '#2b3b46' }}>{s.d}</div>
      <div style={{
        marginTop: 8, paddingTop: 8, borderTop: '1px dashed rgba(0,0,0,0.14)',
        fontSize: 11.5, lineHeight: 1.6, color: '#0B6B4A',
      }}>
        <b>应看到　</b>{s.e}
      </div>
      {/* 指向装置的小三角 */}
      <div style={{
        position: 'absolute', right: -6, top: '44%', width: 12, height: 12,
        background: 'rgba(255,255,255,0.97)', transform: 'rotate(45deg)',
        borderRight: '1px solid rgba(0,0,0,0.08)', borderTop: '1px solid rgba(0,0,0,0.08)',
      }} />
    </div>
  )
}

export default function Lorentz3DView({ st, onClose, embed = false, compact = false, onToggleDir = () => {}, onTogglePol = () => {} }) {
  const [sel, setSel] = useState(null)
  const [flight, setFlight] = useState(null)
  const info = sel ? PART_INFO[sel] : null
  const focus = (id) => {
    const p = PART_INFO[id]
    if (!p) return
    setSel(id)
    setFlight({ cam: p.cam, look: p.look })
  }

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      style={{
        position: 'absolute', inset: 0, zIndex: embed ? 0 : 60,
        background: embed ? 'transparent' : 'rgba(9,12,15,0.88)',
        backdropFilter: embed ? 'none' : 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div style={{
        position: 'relative', width: embed ? '100%' : '94%', height: embed ? '100%' : '94%',
        borderRadius: embed ? 0 : 14,
        overflow: 'hidden', background: '#101519',
        border: embed ? 'none' : '1px solid rgba(255,255,255,0.12)',
        boxShadow: embed ? 'none' : '0 24px 70px rgba(0,0,0,0.6)', display: 'flex',
      }}>
        <Canvas
          dpr={[1, 2]}
          shadows={false}
          camera={{ position: HOME.cam, fov: 36, near: 2, far: 400 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onPointerMissed={() => setSel(null)}
        >
          <SceneContent
            st={st}
            sel={sel}
            setSel={setSel}
            flight={flight}
            setFlight={setFlight}
            onArrive={() => setFlight(null)}
            onToggleDir={onToggleDir}
            onTogglePol={onTogglePol}
          />
        </Canvas>

        {!embed && (
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, padding: '12px 16px',
            display: 'flex', alignItems: 'center', gap: 12,
            background: 'linear-gradient(180deg, rgba(7,10,13,0.94), rgba(7,10,13,0))',
            pointerEvents: 'none',
          }}>
            <span style={{ color: '#e8f0f6', fontSize: 14, fontWeight: 700, letterSpacing: 0.3 }}>🧊 3D 器材</span>
            <span style={{ color: '#8fa4b4', fontSize: 12 }}>点部件选中 · 再点一次或用右侧按钮推近 · 拖动旋转 · 滚轮缩放 · Esc 关闭</span>
          </div>
        )}

        {/* 操作步骤气泡：跟着当前状态走，写清「这一步做什么」和「应该看到什么」 */}
        <StepBubble st={st} embed={embed} compact={compact} />

        {/* 部件按钮列：每个都是一次点击就生效，比在三维里戳小零件稳 */}
        {!embed && (
        <div style={{
          position: 'absolute', right: 14, top: 54, width: 100,
          display: 'flex', flexDirection: 'column', gap: 5,
        }}>
          {PART_NAV.map(([id, label]) => {
            const on = sel === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => focus(id)}
                style={{
                  padding: '5px 8px', borderRadius: 7, cursor: 'pointer', textAlign: 'left',
                  fontSize: 11.5, letterSpacing: 0.2,
                  border: `1px solid ${on ? 'rgba(120,220,255,0.7)' : 'rgba(255,255,255,0.14)'}`,
                  background: on ? 'rgba(30,86,110,0.92)' : 'rgba(16,22,28,0.82)',
                  color: on ? '#8fe8ff' : '#b9c9d6',
                  fontWeight: on ? 700 : 400,
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
        )}

        {!embed && (
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute', top: 10, right: 12, width: 32, height: 32, borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(18,24,30,0.85)',
            color: '#dfe9f2', fontSize: 16, cursor: 'pointer', lineHeight: '30px',
          }}
        >
          ✕
        </button>
        )}

        <div style={{
          position: 'absolute', right: 14, bottom: 14, width: embed ? 220 : 300,
          background: info ? 'rgba(14,19,24,0.93)' : 'rgba(14,19,24,0.6)',
          border: `1px solid ${info ? 'rgba(120,200,240,0.4)' : 'rgba(255,255,255,0.1)'}`,
          borderRadius: 10, padding: '12px 14px', color: '#dbe7f0',
          transition: 'border-color .2s',
          display: info || !embed ? 'block' : 'none',
        }}>
          {info ? (
            <>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#8fe0f7', marginBottom: 6 }}>{info.t}</div>
              <div style={{ fontSize: 12, lineHeight: 1.72, color: '#c3d3e0' }}>{info.d}</div>
              <button
                type="button"
                onClick={() => focus(sel)}
                style={{
                  marginTop: 9, padding: '4px 10px', borderRadius: 7, cursor: 'pointer',
                  border: '1px solid rgba(120,220,255,0.45)', background: 'rgba(28,72,92,0.9)',
                  color: '#9fe9fb', fontSize: 11.5,
                }}
              >
                🔍 推近看这一件
              </button>
            </>
          ) : (
            <>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#b8cad8', marginBottom: 4 }}>点一件看说明</div>
              <div style={{ fontSize: 12, lineHeight: 1.7, color: '#8fa0ae' }}>
                电子枪 · 玻璃泡 · 偏转极板 · 励磁线圈 · 控制箱 · 三只旋钮（偏转极/加速极/励磁）· 极性开关 · 励磁方向开关 · 电源。
                直接点三维里的零件，或用右侧按钮；选中后再点一次就推近。
              </div>
            </>
          )}
        </div>

        <div style={{
          position: 'absolute', left: 14, bottom: 14, display: embed ? 'none' : 'flex', alignItems: 'center', gap: 10,
          background: 'rgba(14,19,24,0.88)', border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 10, padding: '8px 12px', color: '#a9bcca', fontSize: 12,
        }}>
          <span>U <b style={{ color: '#9fe9fb' }}>{st.U.toFixed(0)} V</b></span>
          <span>Ud <b style={{ color: (st.Ud ?? 0) > 0 ? '#ffd479' : '#9fe9fb' }}>{(st.Ud ?? 0).toFixed(0)} V</b></span>
          <span>I <b style={{ color: '#9fe9fb' }}>{st.I.toFixed(2)} A</b></span>
          <span>B <b style={{ color: '#9fe9fb' }}>{(B_PER_A * st.I * 1000).toFixed(2)} mT</b></span>
          <span>θ <b style={{ color: '#9fe9fb' }}>{Math.round(st.theta ?? 90)}°</b></span>
          <span style={{ color: st.dir === 'out' ? '#f0c674' : '#8fc9a4' }}>{st.dir === 'out' ? '逆时 ⊙ 向外' : '顺时 ⊗ 向里'}</span>
          <span style={{ color: st.closed ? '#7fe0b0' : '#7d8f9e' }}>
            {!st.closed ? '断电' : (st.warm ?? 1) >= 1 ? '通电出束' : '预热中'}
          </span>
          {!embed && (
          <button
            type="button"
            onClick={() => setFlight({ cam: HOME.cam, look: HOME.look })}
            style={{
              marginLeft: 4, padding: '3px 9px', borderRadius: 7, cursor: 'pointer',
              border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(36,46,56,0.9)', color: '#dbe7f0', fontSize: 11,
            }}
          >
            ⤢ 复位视角
          </button>
          )}
        </div>
      </div>
    </div>
  )
}
