/**
 * Lorentz3DView — 「洛伦兹力演示仪」3D 器材查看窗口
 *
 * 造型完全照抖音「用洛伦兹力演示仪观察运动电子在磁场中的偏转」（华渔 J2458-1）：
 *   · 一只米白色大环（两只励磁线圈贴合成一根），左右两个夹块，白色立柱托在黑色控制箱上
 *   · 玻璃泡居中，泡内右侧一支水平电子枪，枪口朝左
 *   · 泡底一段玻璃接管连到控制箱
 *   · 控制箱黑面板：加速电压旋钮、励磁电流旋钮（0 / 0.6 / 1.2 / 1.8 / 2.5 A 刻度）、
 *     顺时—关—逆时三档拨钮、一只红色电源翘板
 *   · 泡内没有横标尺（视频里就没有）
 *
 * 物理口径同视频：
 *   顺时 → 线圈电流顺时针 → 右手螺旋 → B 垂直环面向里 ⊗ → 电子束向上偏
 *   逆时 → B 向外 ⊙ → 电子束向下偏
 *   v 一定时 I↑ → B↑ → r↓（直径变小）；B 一定时 U↑ → v↑ → r↑（直径变大）
 *   r = mv/(eB)，v = √(2eU/m)，B = 0.8 mT × I
 *
 * 1 场景单位 = 1 cm。环 R15、管径 2.3；泡 r9.3、泡心 y31；箱 40×12×22。
 */

import { useMemo, useRef, useState, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, ContactShadows, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { beamPhysics, LZ } from './lorentzArt'

/* ── 关键尺寸（cm） ─────────────────────────────────────── */
const G = {
  base: { w: 40, h: 9.6, d: 22 },
  coilR: 15,
  coilTube: 1.65,
  coilZ: 1.5,
  bubbleR: 9.3,
  bubbleY: 28,
  gunX: 3.4,
  gunY: 28.6,
}
const HOME = { cam: [54, 40, 90], look: [0, 22, 0] }

/* 常驻部件按钮：不依赖三维射线命中，点一下就选中并推近 */
const PART_NAV = [
  ['gun', '电子枪'],
  ['bubble', '玻璃泡'],
  ['coil', '励磁线圈'],
  ['knobUd', '偏转板电压'],
  ['knobU', '加速极电压'],
  ['knobI', '励磁电流'],
  ['pol', '极性开关'],
  ['switches', '励磁·偏转'],
  ['power', '电源'],
  ['base', '控制箱'],
]

const PART_INFO = {
  base: {
    t: '控制箱（灰色金属箱）',
    d: '里面装高压电源、励磁电源和灯丝电源。面板从左到右：偏转板电压、加速极电压、励磁电流三只旋钮，中间是极性开关，右侧「偏转」「励磁」两只拨动开关和红色总电源。',
    cam: [26, 18, 44], look: [0, 7, 8],
  },
  knobUd: {
    t: '偏转板电压旋钮',
    d: '给泡里那对平行偏转板加电压，板间形成匀强电场。电压越大，电子被电场拉得越弯，出泡的角度越大；掰极性开关电场反向，偏转方向跟着翻。',
    cam: [-14.5, 12, 30], look: [-14.5, 6, 11],
  },
  knobU: {
    t: '加速极电压旋钮',
    d: '决定电子从枪口出来时的速度 v：v = √(2eU/m)。视频里把电压调在 100–200 V，束最清楚；加到更大，同样磁场下圆环变大。',
    cam: [-8.5, 12, 30], look: [-8.5, 6, 11],
  },
  knobI: {
    t: '励磁电流旋钮（0–2.5 A）',
    d: '旋钮外圈是 0 / 0.6 / 1.2 / 1.8 / 2.5 A 刻度。I 越大，两只线圈中间的 B 越强：B = 0.8 mT × I，圆环收得越小。',
    cam: [-2.5, 12, 30], look: [-2.5, 6, 11],
  },
  pol: {
    t: '极性开关（上＋ / 下－）',
    d: '换偏转板两极的接线，就是换电场方向。电子带负电，电场一反过来它受力也反过来：原本向上偏的弧线立刻镜像到下方。',
    cam: [4.2, 12, 30], look: [4.2, 6, 11],
  },
  switches: {
    t: '「励磁」「偏转」两只拨动开关',
    d: '分别接通两段实验。合「偏转」才加得上偏转板电压（电场偏转）；合「励磁」才加得上励磁电流（磁场把束绕成圆）。两段分开做，别同时开。',
    cam: [10.5, 12, 30], look: [10.5, 6, 11],
  },
  coil: {
    t: '亥姆霍兹线圈（两只米黄大环）',
    d: '两只相同大环同轴并排，间距等于半径，环内那片空间是近似匀强磁场——电子就在这里走圆。环上四只金属夹把它固定在箱顶托架上。',
    cam: [34, 38, 38], look: [0, 28, 0],
  },
  bubble: {
    t: '玻璃泡（充稀薄气体）',
    d: '抽真空后充一点稀薄气体。电子穿过时把气体分子撞激发，气体发绿光，径迹就被「画」成一条亮线。你看到的不是电子本身，是它走过的路。',
    cam: [2, 34, 40], look: [0, 28, 0],
  },
  gun: {
    t: '电子枪（泡内横置，枪口朝内）',
    d: '阴极灯丝烧热出电子，被加速极电压拉出，水平射入泡内。枪口那点绿光就是出射处。没加场时它在泡里走一条直线。',
    cam: [17, 40, 32], look: [4, 29, 0],
  },
  power: {
    t: '电源开关（红色翘板）',
    d: '整机总电源。打开后要预热一会儿阴极才发得出电子（画面里按 2 s 预热代替）。实验结束先归零旋钮，再断总电源。',
    cam: [17.5, 11, 29], look: [17.5, 5.5, 11],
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
  return makeTex(900, 260, (g, w, h) => {
    g.fillStyle = '#11161a'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(200,215,225,0.35)'
    g.lineWidth = 3
    g.strokeRect(12, 12, w - 24, h - 24)
    g.fillStyle = '#eef4f8'
    g.font = '700 62px "Microsoft YaHei", sans-serif'
    g.textAlign = 'left'
    g.fillText('洛伦兹力演示仪', 40, 104)
    g.fillStyle = '#9fb2c2'
    g.font = '600 46px monospace'
    g.fillText('J2433-1', 40, 186)
  })
}

/** 旋钮外圈刻度盘：环形刻度 + 数字 */
function dialTex(items, startDeg, sweepDeg) {
  return makeTex(512, 512, (g, w, h) => {
    const cx = w / 2
    const cy = h / 2
    g.clearRect(0, 0, w, h)
    const rIn = 186
    const rOut = 240
    g.strokeStyle = 'rgba(225,235,242,0.55)'
    g.lineWidth = 3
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
      g.lineWidth = 5
      g.beginPath()
      g.moveTo(x1, y1)
      g.lineTo(x2, y2)
      g.stroke()
      const tx = cx + Math.cos(a) * 148
      const ty = cy + Math.sin(a) * 148
      g.fillStyle = '#dfe8ee'
      g.font = '600 34px "Microsoft YaHei", sans-serif'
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
function Part({ id, children, onPick, onFocus, selected, hit, mk }) {
  const lastTap = useRef(0)
  const click = (e) => {
    if (e.stopPropagation) e.stopPropagation()
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    onPick(id)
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
function ControlBox({ Ud, U, I, pol, eOn, bOn, closed, sel, onPick, onFocus }) {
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
        <meshStandardMaterial color="#7C8288" metalness={0.32} roughness={0.62} />
      </RoundedBox>
      {/* 顶面深灰 + 散热槽 */}
      <RoundedBox args={[G.base.w - 0.6, 0.45, G.base.d - 0.6]} radius={0.12} smoothness={3} position={[0, G.base.h - 0.05, 0]}>
        <meshStandardMaterial color="#5C6268" metalness={0.4} roughness={0.55} />
      </RoundedBox>
      {[-1.6, -0.8, 0, 0.8, 1.6].map((z) => (
        <mesh key={z} position={[0, G.base.h + 0.2, z]}>
          <boxGeometry args={[G.base.w - 6, 0.07, 0.16]} />
          <meshStandardMaterial color="#464C52" roughness={0.7} />
        </mesh>
      ))}

      {/* 前脸（浅灰面板） */}
      <mesh position={[0, G.base.h / 2, G.base.d / 2 + 0.08]}>
        <planeGeometry args={[G.base.w - 1.2, G.base.h - 0.8]} />
        <meshStandardMaterial color="#8E949A" roughness={0.68} metalness={0.2} />
      </mesh>

      {/* 铭牌 */}
      <mesh position={[-17.4, 1.3, G.base.d / 2 + 0.16]}>
        <planeGeometry args={[4.0, 1.1]} />
        <meshStandardMaterial map={plate} roughness={0.5} metalness={0.25} />
      </mesh>

      {/* 偏转板电压旋钮（0–300 V） */}
      <Part id="knobUd" selected={sel === 'knobUd'} hit={[-14.5, 5.1, 11.7, 6.2, 6.2, 3.4]} mk={[-14.5, 5.1, 11.8, 3.4]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={-14.5} />
        <Dial x={-14.5} y={5.1} map={dialUd} />
        <Knob x={-14.5} y={5.1} rot={(-140 + 280 * Math.min(1, Ud / 300)) * Math.PI / 180} />
      </Part>

      {/* 加速极电压旋钮 */}
      <Part id="knobU" selected={sel === 'knobU'} hit={[-8.5, 5.1, 11.7, 6.2, 6.2, 3.4]} mk={[-8.5, 5.1, 11.8, 3.4]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={-8.5} />
        <Dial x={-8.5} y={5.1} map={dialU} />
        <Knob x={-8.5} y={5.1} rot={(-140 + 280 * Math.min(1, U / 250)) * Math.PI / 180} />
      </Part>

      {/* 励磁电流旋钮（0–2.5 A） */}
      <Part id="knobI" selected={sel === 'knobI'} hit={[-2.5, 5.1, 11.7, 6.2, 6.2, 3.4]} mk={[-2.5, 5.1, 11.8, 3.4]} onPick={onPick} onFocus={onFocus}>
        <LabelBar x={-2.5} />
        <Dial x={-2.5} y={5.1} map={dialI} />
        <Knob x={-2.5} y={5.1} rot={(-140 + 280 * Math.min(1, I / 2.5)) * Math.PI / 180} />
      </Part>

      {/* 极性开关（上＋ / 下－） */}
      <Part id="pol" selected={sel === 'pol'} hit={[4.2, 5.0, 11.8, 3.4, 6.4, 3.2]} mk={[4.2, 5.0, 12.0, 2.2]} onPick={onPick} onFocus={onFocus}>
        <mesh position={[4.2, 5.0, G.base.d / 2 + 0.22]}>
          <boxGeometry args={[2.3, 6.0, 0.8]} />
          <meshStandardMaterial color="#2A3038" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position={[4.2, 7.2, G.base.d / 2 + 0.4]}>
          <planeGeometry args={[2.0, 0.9]} />
          <meshStandardMaterial color="#38506E" roughness={0.5} />
        </mesh>
        {[{ v: 1, y: 6.1, c: '#4C97E8' }, { v: -1, y: 3.5, c: '#E0A21C' }].map((o) => (
          <mesh key={o.v} position={[4.2, o.y, G.base.d / 2 + 0.62]}>
            <boxGeometry args={[1.55, 1.9, 0.34]} />
            <meshStandardMaterial
              color={pol === o.v ? o.c : '#3A4249'}
              emissive={pol === o.v ? o.c : '#000000'}
              emissiveIntensity={pol === o.v ? 0.55 : 0}
              roughness={0.5}
            />
          </mesh>
        ))}
      </Part>

      {/* 「偏转」「励磁」两只拨动开关 */}
      <Part id="switches" selected={sel === 'switches'} hit={[11.0, 5.0, 11.8, 6.4, 5.6, 3.2]} mk={[11.0, 5.0, 12.0, 2.6]} onPick={onPick} onFocus={onFocus}>
        {[{ x: 9.6, on: eOn, c: '#4C97E8' }, { x: 12.3, on: bOn, c: '#49C08B' }].map((o) => (
          <group key={o.x} position={[o.x, 5.0, G.base.d / 2 + 0.2]}>
            <mesh>
              <boxGeometry args={[1.9, 3.8, 0.7]} />
              <meshStandardMaterial color="#232A31" roughness={0.6} metalness={0.3} />
            </mesh>
            <mesh position={[0, o.on ? 0.85 : -0.85, 0.52]} rotation={[o.on ? 0.55 : -0.55, 0, 0]}>
              <boxGeometry args={[1.35, 1.9, 0.38]} />
              <meshStandardMaterial color={o.on ? '#DCE2E7' : '#889098'} metalness={0.55} roughness={0.4} />
            </mesh>
            <mesh position={[0, -2.5, 0.05]}>
              <circleGeometry args={[0.17, 12]} />
              <meshBasicMaterial color={o.on ? o.c : '#3A4249'} />
            </mesh>
          </group>
        ))}
      </Part>

      {/* 红色电源翘板 */}
      <Part id="power" selected={sel === 'power'} hit={[17.5, 4.6, 11.6, 3.6, 4.8, 2.8]} mk={[17.5, 4.6, 11.7, 2.2]} onPick={onPick} onFocus={onFocus}>
        <mesh position={[17.5, 4.6, G.base.d / 2 + 0.2]}>
          <boxGeometry args={[2.7, 3.9, 0.7]} />
          <meshStandardMaterial color="#1a1f24" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position={[17.5, closed ? 5.5 : 3.7, G.base.d / 2 + 0.62]} rotation={[closed ? 0.28 : -0.28, 0, 0]}>
          <boxGeometry args={[2.1, 3.0, 0.5]} />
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

/** 旋钮上方的蓝色小标签条（实物面板的标识条） */
function LabelBar({ x }) {
  return (
    <mesh position={[x, 8.85, G.base.d / 2 + 0.14]}>
      <planeGeometry args={[5.2, 1.05]} />
      <meshStandardMaterial color="#38506E" roughness={0.5} metalness={0.2} />
    </mesh>
  )
}

function Dial({ x, y, map }) {
  if (!map) {
    return (
      <mesh position={[x, y, G.base.d / 2 + 0.13]}>
        <circleGeometry args={[3.2, 40]} />
        <meshStandardMaterial color="#1b2126" roughness={0.65} metalness={0.2} />
      </mesh>
    )
  }
  return (
    <mesh position={[x, y, G.base.d / 2 + 0.13]}>
      <circleGeometry args={[3.45, 48]} />
      <meshBasicMaterial map={map} transparent toneMapped={false} />
    </mesh>
  )
}

function Knob({ x, y, small, rot = 0 }) {
  const r = small ? 1.7 : 2.2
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

/* ── 励磁线圈：米黄双环 + 4 只金属夹 + 立柱 ─────────────── */
function Coils({ powered, sel, onPick, onFocus }) {
  return (
    <Part id="coil" selected={sel === 'coil'} mk={[0, 28, 0, 15.6]} onPick={onPick} onFocus={onFocus}>
      {/* 两只环贴合（z ±3.2），米黄色磨砂胶木 */}
      {[G.coilZ, -G.coilZ].map((z) => (
        <mesh key={z} position={[0, G.bubbleY, z]} castShadow>
          <torusGeometry args={[G.coilR, G.coilTube, 22, 120]} />
          <meshStandardMaterial
            color="#EFE2BE"
            metalness={0.08}
            roughness={0.78}
            emissive="#fff6dd"
            emissiveIntensity={powered ? 0.03 : 0}
          />
        </mesh>
      ))}
      {/* 4 只金属卡箍 */}
      {[30, 150, 210, 330].map((deg) => {
        const a = (deg * Math.PI) / 180
        const rr0 = G.coilR + 0.5
        return (
          <mesh key={deg} position={[Math.cos(a) * rr0, G.bubbleY + Math.sin(a) * rr0, 0]} castShadow>
            <boxGeometry args={[2.3, 4.2, 5.6]} />
            <meshStandardMaterial color="#C9D1D7" metalness={0.55} roughness={0.45} />
          </mesh>
        )
      })}
      {/* 立柱 */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 5.6, (G.base.h + G.bubbleY - G.coilR) / 2, 0]} castShadow>
          <boxGeometry args={[1.8, G.bubbleY - G.coilR - G.base.h + 1.2, 1.8]} />
          <meshStandardMaterial color="#cfd4d6" metalness={0.3} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, G.base.h + 0.35, 0]}>
        <boxGeometry args={[9.5, 0.7, 8.5]} />
        <meshStandardMaterial color="#8f979c" metalness={0.35} roughness={0.5} />
      </mesh>
      {/* 环底指示灯：励磁接通就亮 */}
      {powered && (
        <mesh position={[0, G.bubbleY - G.coilR - 1.6, 0]}>
          <sphereGeometry args={[0.55, 14, 10]} />
          <meshBasicMaterial color="#66f0a0" toneMapped={false} />
        </mesh>
      )}
    </Part>
  )
}

/* ── 玻璃泡 + 泡内电子枪 + 泡底接管 ─────────────────────── */
function Bubble({ firing, sel, onPick, onFocus }) {
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.12,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 0,
    envMapIntensity: 0.6,
    depthWrite: false,
  }), [])
  return (
    <group>
      <Part id="bubble" selected={sel === 'bubble'} mk={[0, 28, 0, 9.8]} onPick={onPick} onFocus={onFocus}>
        <mesh position={[0, G.bubbleY, 0]} material={glass} renderOrder={6}>
          <sphereGeometry args={[G.bubbleR, 48, 36]} />
        </mesh>
        {/* 轮廓高光：球壳边缘一圈亮，中心几乎透明 */}
        <GlassShell r={G.bubbleR + 0.05} y={G.bubbleY} color="#cfeeff" strength={0.9} power={4.2} />
        {/* 稀薄气体 */}
        <mesh position={[0, G.bubbleY, 0]}>
          <sphereGeometry args={[G.bubbleR - 0.4, 32, 24]} />
          <meshBasicMaterial color="#7ff0c8" transparent opacity={0.045} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        {/* 泡底接管（玻璃，轮廓线） */}
        <mesh position={[0, (G.bubbleY - G.bubbleR + G.base.h) / 2, 0]} material={glass} renderOrder={5}>
          <cylinderGeometry args={[1.9, 2.1, G.bubbleY - G.bubbleR - G.base.h, 24, 1, true]} />
        </mesh>
      </Part>

      <Part id="gun" selected={sel === 'gun'} hit={[5.9, 30.0, 0, 6.2, 3.2, 3.2]} mk={[5.9, 30.0, 0, 2.4]} onPick={onPick} onFocus={onFocus}>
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
      {/* 横向枪管 */}
      <mesh position={[5.9, y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.95, 1.05, 6.2, 18]} />
        <meshStandardMaterial color="#a8b4bd" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* 电极环 */}
      {[4.2, 6.2, 8.2].map((x) => (
        <mesh key={x} position={[x, y, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[1.12, 0.24, 10, 22]} />
          <meshStandardMaterial color="#c0894a" metalness={0.85} roughness={0.28} />
        </mesh>
      ))}
      {/* 枪口（朝 -x） */}
      <mesh position={[tip, y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.95, 1.4, 16]} />
        <meshStandardMaterial color="#2c353d" metalness={0.6} roughness={0.42} />
      </mesh>
      {firing && (
        <mesh position={[tip - 0.45, y, 0]}>
          <sphereGeometry args={[0.52, 16, 12]} />
          <meshBasicMaterial color="#9ff5ff" transparent opacity={0.9} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      )}
      {/* 泡内玻璃管，包住枪管（只在两侧留一道淡边） */}
      <mesh position={[7.0, y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.28, 1.34, 3.6, 20, 1, true]} />
        <meshBasicMaterial color="#bfeaf7" transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}

/* ── 电子束：无场走直线；磁场绕圆环；电场弯一段弧 ─────── */
function beamPoints(st) {
  const y0 = G.gunY
  const x0 = G.gunX
  const pts = []
  const on = !!st.closed && st.U >= 60
  if (!on) return { pts, escaped: false }
  const lim = (G.bubbleR - 0.7) ** 2
  const inside = (x, y) => x * x + (y - G.bubbleY) ** 2 <= lim

  const magnetic = !!st.bOn && st.I > 0.05
  const electric = !!st.eOn && st.Ud > 5

  if (!magnetic && !electric) {
    for (let x = x0; x > -G.bubbleR; x -= 0.4) {
      if (!inside(x, y0)) break
      pts.push(new THREE.Vector3(x, y0, 0))
    }
    return { pts, escaped: true }
  }

  let r
  let dir
  if (magnetic) {
    const { rCm } = beamPhysics(st.U, st.I)
    // 2D 里 1 cm = 10 px、泡半径 92 px ↔ 3D 9.3 单位 → 1 px ≈ 0.101 单位
    r = Math.max(1.4, Math.min(rCm * 1.01, 40))
    dir = 1
  } else {
    const rpx = 2600 / (1 + 7 * Math.min(1, st.Ud / LZ.UD_MAX))
    r = Math.max(1.2, rpx * 0.101)
    dir = st.pol >= 0 ? 1 : -1
  }

  const cy = y0 + dir * r
  const steps = 360
  let started = false
  let escaped = false
  for (let i = 0; i <= steps; i += 1) {
    const th = dir > 0
      ? -Math.PI / 2 - Math.PI * 2 * (i / steps)
      : Math.PI / 2 + Math.PI * 2 * (i / steps)
    const x = x0 + Math.cos(th) * r
    const y = cy + Math.sin(th) * r
    if (!inside(x, y)) {
      if (started) { escaped = true; break }
      continue
    }
    started = true
    pts.push(new THREE.Vector3(x, y, 0))
  }
  return { pts, escaped }
}

function Beam({ st }) {
  const dotRef = useRef(null)
  const { U, I, Ud, pol, eOn, bOn, closed } = st
  const path = useMemo(() => beamPoints({ U, I, Ud, pol, eOn, bOn, closed }), [U, I, Ud, pol, eOn, bOn, closed])
  const pts = path.pts
  const curve = useMemo(() => (pts.length > 3 ? new THREE.CatmullRomCurve3(pts) : null), [pts])
  const coreGeo = useMemo(() => (curve ? new THREE.TubeGeometry(curve, 160, 0.28, 14, false) : null), [curve])
  const glowGeo = useMemo(() => (curve ? new THREE.TubeGeometry(curve, 120, 0.58, 18, false) : null), [curve])
  const haloGeo = useMemo(() => (curve ? new THREE.TubeGeometry(curve, 100, 0.9, 18, false) : null), [curve])
  const soft = useMemo(softAlphaTex, [])
  const end = pts.length ? pts[pts.length - 1] : null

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
  })

  if (!curve || !end) return null
  return (
    <group>
      <mesh geometry={haloGeo} renderOrder={1}>
        <meshBasicMaterial color="#1f9c60" transparent opacity={0.2} alphaMap={soft} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={glowGeo} renderOrder={2}>
        <meshBasicMaterial color="#3ddc84" transparent opacity={0.48} alphaMap={soft} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={coreGeo} renderOrder={4}>
        <meshBasicMaterial color="#d6ffe4" toneMapped={false} />
      </mesh>
      <mesh ref={dotRef} renderOrder={5}>
        <sphereGeometry args={[0.36, 12, 10]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      {path.escaped && (
        <mesh position={end} renderOrder={5}>
          <sphereGeometry args={[0.62, 16, 12]} />
          <meshBasicMaterial color="#8cf7b4" transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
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

function SceneContent({ st, sel, setSel, flight, setFlight, onArrive }) {
  const controlsRef = useRef(null)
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
  return (
    <>
      <EnvSetup />
      <color attach="background" args={['#101519']} />
      <fog attach="fog" args={['#101519', 130, 260]} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={['#cfe6ff', '#1b1410', 0.45]} />
      <directionalLight position={[38, 66, 48]} intensity={2.0} color="#fff4e2" />
      <directionalLight position={[-44, 32, -28]} intensity={0.8} color="#a9cbff" />
      <directionalLight position={[0, 16, 52]} intensity={0.4} color="#e7f2ff" />
      <pointLight position={[0, 32, -20]} intensity={1.4} color="#9fd8ff" distance={56} />
      <pointLight position={[0, 31, 34]} intensity={1.1} color="#e6f4ff" distance={44} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow onDoubleClick={() => reset()}>
        <circleGeometry args={[84, 64]} />
        <meshStandardMaterial color="#171c21" roughness={0.95} metalness={0.05} />
      </mesh>
      <ContactShadows position={[0, 0.05, 0]} scale={86} blur={2.4} far={44} opacity={0.55} resolution={512} color="#000000" />

      <ControlBox
        Ud={st.Ud} U={st.U} I={st.I} pol={st.pol}
        eOn={st.eOn} bOn={st.bOn} closed={st.closed}
        sel={sel} onPick={pick} onFocus={focus}
      />
      <Coils powered={st.closed && st.bOn} sel={sel} onPick={pick} onFocus={focus} />
      <Bubble firing={st.closed} sel={sel} onPick={pick} onFocus={focus} />
      <Beam st={st} />

      <OrbitControls
        ref={controlsRef}
        target={HOME.look}
        enableDamping
        dampingFactor={0.08}
        minDistance={20}
        maxDistance={180}
        minPolarAngle={0.18}
        maxPolarAngle={Math.PI / 2 - 0.06}
        makeDefault
      />
      <Rig flight={flight} controlsRef={controlsRef} onArrive={onArrive} />
    </>
  )
}

/* ── 浮层壳 ─────────────────────────────────────────────── */
export default function Lorentz3DView({ st, onClose, embed = false }) {
  const [sel, setSel] = useState(null)
  const [flight, setFlight] = useState(null)
  const [previewOn, setPreviewOn] = useState(true)
  const info = sel ? PART_INFO[sel] : null
  const eff = {
    U: st.U, Ud: st.Ud, I: st.I, pol: st.pol,
    eOn: st.eOn, bOn: st.bOn,
    closed: st.closed || previewOn,
  }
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
        position: 'absolute', inset: 0, zIndex: 60,
        background: 'rgba(9,12,15,0.88)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div style={{
        position: 'relative', width: '94%', height: '94%', borderRadius: 14,
        overflow: 'hidden', background: '#101519', border: '1px solid rgba(255,255,255,0.12)',
        boxShadow: '0 24px 70px rgba(0,0,0,0.6)', display: 'flex',
      }}>
        <Canvas
          dpr={[1, 2]}
          shadows={false}
          camera={{ position: HOME.cam, fov: 36, near: 2, far: 400 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onPointerMissed={() => setSel(null)}
        >
          <SceneContent
            st={eff}
            sel={sel}
            setSel={setSel}
            flight={flight}
            setFlight={setFlight}
            onArrive={() => setFlight(null)}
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
                电子枪 · 玻璃泡 · 励磁线圈 · 控制箱 · 三只旋钮（偏转板/加速极/励磁）· 极性开关 · 励磁与偏转开关 · 电源。
                直接点三维里的零件，或用右侧按钮；选中后再点一次就推近。
              </div>
            </>
          )}
        </div>

        <div style={{
          position: 'absolute', left: 14, bottom: 14, display: 'flex', alignItems: 'center', gap: 10,
          background: 'rgba(14,19,24,0.88)', border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 10, padding: '8px 12px', color: '#a9bcca', fontSize: 12,
        }}>
          <span>U <b style={{ color: '#9fe9fb' }}>{st.U.toFixed(0)} V</b></span>
          <span>Ud <b style={{ color: '#ffc97a' }}>{st.Ud.toFixed(0)} V</b></span>
          <span>I <b style={{ color: '#9fe9fb' }}>{st.I.toFixed(2)} A</b></span>
          <span>B <b style={{ color: '#9fe9fb' }}>{(LZ.B_PER_A * st.I * 1000).toFixed(2)} mT</b></span>
          <span style={{ color: '#7d8f9e' }}>{eff.closed ? '通电' : '断电'}</span>
          {!embed && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: '#a9bcca' }}>
              <input
                type="checkbox"
                checked={previewOn}
                onChange={(e) => setPreviewOn(e.target.checked)}
                style={{ accentColor: '#3897d6', cursor: 'pointer' }}
              />
              预览通电
            </label>
          )}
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
