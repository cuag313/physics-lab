# 自感与互感 · Tab2 器材与操作口径

> key `selfInduction`｜Tab2 =「自己动手」四阶段：①组装 → ②通电自感 → ③断电自感 → ④互感
> 画法统一在 `src/lab/scenes/selfInductionRig.js`；物理口径唯一来源 `selfInductionModel.js`

## 1. 台面布置（设计坐标 cm，1:1）

| 机位 | cx / cy | 实物尺寸 | 来源 |
| --- | --- | --- | --- |
| `acc` 6 V 蓄电池 | −19.0 / 5.4 | 90 × 92.6 mm | `accumulator_c.png`（九格壳、三格 2 V 串联） |
| `sw` 单刀开关 | −10.6 / 1.8 | 76 × 53 mm | `switch_c.png` 226×158，只取底座；刀臂矢量绕右柱摆 |
| `lampA` 灯 A | −3.6 / 9.0 | 64 × 30.3 mm | `bulb_c.png` 256×121 |
| `lampB` 灯 B | 4.0 / 9.0 | 64 × 30.3 mm | 同上 |
| `coil` 自感线圈（②④） | 11.6 / 3.1 | Ø46 × 95 mm | `coil_c.png` 115×238（竖绕组 + 上法兰黑/红柱、中心通孔可插铁芯） |
| `coilLow` 自感线圈（③） | 0.4 / 3.2 | 同上 | 同上（③ 把线圈挪到左中，给并联的灯让位） |
| `lampC` ③ 的灯 | 8.8 / 3.4 | 64 × 30.3 mm | 同 `bulb_c.png` |
| `trans` 可拆变压器 | 2.0 / 4.6 | 130 × 130 mm | `transformer_c.png` 256×256（原 4 红柱 0/2/8/14、副 3 黑柱 0/1/4、绿/红双线圈） |
| `lampD` 副边灯 | 17.4 / 8.4 | 64 × 30.3 mm | 同 `bulb_c.png` |

台面 `T2B = {x0:−24, x1:24, y0:−8.6, y1:12.2}`（48 × 20.8 cm）；`efGeom(stage, {cw:50, ch:21.6})`，1:1 比例误差 ≤ 5%。

## 2. 器材表

| # | 器材 | 画法 | 1:1 校核 |
| --- | --- | --- | --- |
| 1 | 6 V 蓄电池 | NB 实拍 `accumulator_c.png` | 90 × 92.6 mm，三格 2 V |
| 2 | 单刀开关 | NB 实拍底座 `switch_c.png` + 矢量刀臂（钢色 `#D3DAE2→#8C96A1`、黑柄 `#23262A`） | 底板 76 × 53 mm，柱位 0.159W / 0.885W |
| 3 | 小灯泡 A / B / C / D | NB 实拍 `bulb_c.png`（4 只同款） | 64 × 30.3 mm，玻璃泡中心 (0.5, 0.345) |
| 4 | 自感线圈 L | NB 实拍 `coil_c.png` | Ø46 × 95 mm，上口内径可插 Ø20 铁芯 |
| 5 | 可拆变压器 | NB 实拍 `transformer_c.png` | 130 × 130 mm；柱位 x = **0.080 / 0.186 / 0.295 / 0.414**（红 0/2/8/14）、**0.602 / 0.746 / 0.883**（黑 0/1/4），柱帽 y = 0.500 |
| 6 | 铁芯（钢棒） | 矢量圆角钢棒，未插时**平放在线圈前方台面**并标「铁芯（未插入）」 | Ø20 × 80 mm |

### 2.1 借用与复用

- 蓄电池 / 灯泡 / 开关底座：与 `capacitorCharge`、`coulombLaw` 同一套 NB 实拍件，风格统一。
- 公共件全部 re-export：`electricFieldRig`（`efLayout/efStage/efGeom/drawSpace/drawCard/drawPill/drawTable/drawGraph/drawTrace/drawNarration/txt/rr/FONT/MONO/hexA/EFC`）+ `capacitorChargeRig`（`drawLead/drawRoute/drawJunction/drawGhost`）。
- **不新建整件矢量自绘器材**：本项只有「铁芯」一件是纯矢量（NB 图集里没有单独的铁芯图）。

## 3. 四阶段操作与判据

| 阶段 | 操作 | 判据 / 读数 |
| --- | --- | --- |
| ① 组装 | 按右侧器材区顺序点装 6 件（乱序提示，装错不扣） | 已装 n/6；台面 6 个虚框（变压器虚框落在底排 `cy = −1.4`，避免压灯） |
| ② 通电自感 | 合闸 → 看两灯 | A 灯（串 2 Ω）立刻亮、B 灯（串线圈）慢慢亮；`i` 0 → 0.30 A、τ = 300 ms（插铁芯 900 ms）；稳态两灯**同亮 0.81 倍** |
| ③ 断电自感 | 合闸等线圈电流到 3 A → 断开 | 灯闪亮（峰值 81 倍额定，画面钳 1.6 倍亮度）后熄灭；`L ∥ 灯` 回路高亮，结束时 `i = 0`（**不许回升**） |
| ④ 互感 | 合闸 / 断开原边 | 副边灯闪一下；ε₂ 峰 10.8 V、`ε₂` 读数随手动衰减；换 n₂ = 200 后 n₂ 生效、U₂ = 6 V |

## 4. 接线（每阶段独立走线，绘制顺序：台面 → 器材 → 导线 → 流动点 → 标注）

- ② A 支路：`A.+ → 开关铰点 → 开关触点 → 灯 A 左柱`；`灯 A 右柱 → 2 Ω 电阻块 → 底母线`
- ② B 支路：`开关触点 → 灯 B 左柱`；`灯 B 右柱 → 线圈上黑柱`；`线圈下红柱 → 台面右沿下 → 底母线 → A.−`
- ③ `A.+ → 开关 → 线圈上柱`；`开关 → 灯 C 上柱`（两者并联）；两路下柱各自落到同一条底母线，`A.−` 回电池
- ④ 原边：`A.+ → 开关 → 变压器红柱 0`；`红柱 2 → 直落台面 → 底母线 → A.−`（**接 0–2 即 200 匝**）；副边：`黑柱 0 → 副边灯左柱`；`副边灯右柱 → 台面右下 → 黑柱 4`（0–4 即 400 匝）
- **导线必须压在实拍件之上**：否则末端被位图盖住，看着像「没接在柱上」（`docs/改造工作流-电学篇.md` §10 第 45 条）。

## 5. DOM 契约（QA 依赖）

- 画布：`data-role="diy-canvas"` + `data-stage / data-inst / data-switch / data-phase / data-iron / data-i / data-e2 / data-tau / data-rec`
- 按钮：`data-act="primary|primary-side|toggle|iron|record|clear"`、`data-stage-btn="1..4"`、`data-install="acc|sw|lampA|lampB|coil|trans"`、`data-ctrl="iron|n2"`
- 开关本体可点：`onPointerDown` 命中盒外扩 8%，中位 ↔ 合闸循环（与 `capacitorCharge` 同一套「点器材本体」交互）