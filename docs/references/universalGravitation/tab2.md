# universalGravitation「万有引力定律」Tab2 对标与实验台设计（v1，2026-12-22）

> 旧版无 Tab2（旧 `UniversalGravitationScene.jsx` 只有顶部 3 个模式按钮 + 3 个原生滑块）；本次新增 `NbUniversalGravitationLab.jsx`，三方案：
> ① **两球引力**（对标 PhET「Gravity Force Lab」）② **卡文迪什扭秤**（1:1 实物，人教 2019 必修二 图 7.2-3）③ **月–地检验**（近地卫星 / 同步卫星 / 月球，示意）。
> NB（NOBOOK）物理实验项目库中没有"万有引力定律 / 卡文迪什扭秤"独立实验，1:1 实物口径取**人教 2019 必修第二册 7.2 图 7.2-3 卡文迪什扭秤示意图**与图注文字（T 形架倒挂石英丝 N、两端小球 m、竖直部分平面镜 M、两大球 m′、光线反射到刻度尺）；器件交互与默认值取 PhET Gravity Force Lab 2.2.x。

## 一、对标源

### 1.1 PhET「Gravity Force Lab」（HTML5，2.2.x）

- 地址：`https://phet.colorado.edu/sims/html/gravity-force-lab/latest/gravity-force-lab_all.html`（中文：万有引力实验室）
- 官方描述（可读文本）：「Play Area has two mass spheres, a blue sphere labeled m1 and a red sphere labeled m2. A force vector arrow starts at the center of each sphere and points directly at the opposite sphere. Spheres can be moved closer or farther from one another along a measured track. The mass of each sphere can be increased or decreased. Each sphere is held in place by a robot. Optionally, a movable ruler can be used to measure distance between the spheres' centers.」
- 默认值（官方：m₁ = 100 kg、m₂ = 400 kg、球心距 r = 4 m → 0.166852 μN）——手算复核 G·100·400/4² = 6.674×10⁻¹¹×2.5×10⁴ = 1.6685×10⁻⁷ N = 0.16685 μN ✓，模型常数取 G = 6.674×10⁻¹¹ 与之一致。
- 读数：`Force on m1 by m2` = `Force on m2 by m1` = 0.166852 μN（等大反向）；单位 μN。
- 取舍：
  - 取 → 蓝球 m₁ / 红球 m₂ + 球心出发指向对方的力箭头 + 带刻度的水平距离标尺 + 默认 m₁ = 100 kg、m₂ = 400 kg、r = 4 m + μN 读数 + 一对力等大反向。
  - 改 → PhET 是连续滑块 + 拖拽；本实验台用按钮档位（m ∈ {100, 200, 400} kg，r ∈ {1, 2, 3, 4} m），在 286 px 栏里点选即可；箭头长度按 **√F** 标度（画布与 tipBox 都注明），否则 0.167 μN 的箭头只有 2 px 看不见；读数仍严格按 F = Gm₁m₂/r² × 10⁶ μN 计算。

### 1.2 人教 2019 必修二 7.2 图 7.2-3「卡文迪什实验示意图」

- 结构（教材图注 + 正文）：轻而坚固的 **T 形架**倒挂在**石英丝 N** 下端；水平部分两端各装一个质量 **m** 的小球；竖直部分装一面小平面镜 **M**；两个质量都是 **M** 的大球放在图中位置，到两小球距离相等为 **r**；光线照到平面镜反射到**刻度尺**上，光点移动距离 → 求出扭转角 θ → 求引力 F → 算 G。
- 原理链：κθ = F·L（两个小球各受力 F、力臂 L/2）→ F = κθ/L；光杠杆 s = 2D·θ；G = κθr²/(L·M·m)。
- 1:1 口径（教学型扭秤，铅球 ρ = 11.34 g/cm³，**同一场景统一比例 1 m = 620 px，误差 0**）：

| 部件 | 实物尺寸 | 画布 px（620 px/m） | 备注 |
| --- | --- | --- | --- |
| 横杆 L | 200 mm（两小球球心距 200 mm，半臂 100 mm） | 124 px（半臂 62 px） | 轻铝杆 10 g，倒挂于悬丝下方 |
| 小球 m | 铅球 20 g → Ø 15.0 mm | Ø 9.3 px（r = 4.65 px） | 两端各 1 个（哑铃，抖音 #1 的"小哑铃"） |
| 大球 M | 档位 3 / 6 / 9 kg 铅球 → Ø 79.6 / 100.4 / 114.8 mm | Ø 49.4 / 62.3 / 71.2 px | 半径 r=(3M/4πρ)^(1/3)；表面与小球间隙 0.5 mm → 球心距 r = 47.82 / 58.17 / 65.44 mm |
| 悬丝 N | 石英丝，扭摆周期 T = 600 s（标定 κ = 4π²I/T²） | 长 0.28 m → 174 px | I = 4.390×10⁻⁴ kg·m² → κ = 4.815×10⁻⁸ N·m/rad |
| 平面镜 M | 装在 T 形架竖直部分（高 0.12 m 的杆顶部） | 12×8 px 椭圆镜面 + 镜座 | 随 T 形架一起转 θ（画面放大 12 倍显示，标注） |
| 刻度尺 + 光源 | 平面镜到刻度尺 D = 1.50 m；刻度尺 ±45 mm（0 居中，1 mm = 1 px） | 竖向 90 px 刻度尺 + 小灯 | 光路横向距离为**示意**（真实 1.50 m 画不下，标注"光路示意"）；光点偏移 s 按 2D·tanθ 真实计算 |

### 1.3 「月–地检验」示意（人教 7.2 正文）

- 无 1:1 实体器材（天体），画布明确标注「**示意：轨道半径按对数感放大，非真实比例**；读数按真实 r、T 计算」。
- 三档轨道（真实数据）：近地卫星 r = R = 6 371 km、T = 84.4 min；同步卫星 r = 4.216×10⁴ km（6.62 R）、T = 23.93 h；月球 r = 3.844×10⁵ km（60.34 R）、T = 27.32 天。
- 检验口径：观测向心加速度 a观 = 4π²r/T²；若平方反比成立 a理 = g(R/r)²（g = 9.80 m/s²）→ 比值 a观/a理 = 1.000 / 1.002 / 1.012（差 ≤ 1.2%）。

## 二、Tab2 实验台结构（亮色画布，画布列 + HTML 右栏）

五段式「装 → 调 → 跑 → 读 → 结」：

| 段 | 交互 | 说明 |
| --- | --- | --- |
| 选方案 | `[data-act="scheme"][data-v="force|torsion|orbit"]` | ① 两球引力 ② 扭秤测 G ③ 月–地检验（各 4 件，`installed` 分桶互不影响） |
| 装 | `[data-part]` 按顺序装入；点错 → warn「先等等：要先装…」；橙色 `[data-act="build"]` 逐件装 | 见下表 |
| 调 | `[data-act="opt"][data-val="m1|m2|r|bigM|side|body"][data-v=…]` | ① m₁/m₂ ∈ {100, 200, 400} kg、r ∈ {1, 2, 3, 4} m；② 大球 M ∈ {3, 6, 9} kg、大球方位 A/B（半周法）；③ 近地 / 同步 / 月球 |
| 跑 | `[data-act="drive"]`（▶ 演示 / ⏸ 暂停 / ▶ 继续）、`[data-act="rewind"]`（↺ 回起点） | ① 1.6 s（标尺扫过 + 箭头展开）；② 3.2 s（大球移近 0.8 s → T 形架阻尼扭转至 θ 1.4 s → 光点稳定）；③ 2.8 s（天体沿示意轨道绕 1 圈） |
| 读 | 画布右列 4 张读数卡（`drawECards`）与 HTML `.res-readrow [data-read]` 同源 | 见下表 |
| 结 | `[data-act="record"]` → `[data-role="records"]`；`[data-act="conclude"]` → `[data-role="conclusion"][data-done]`；`[data-act="res-reset"]` | 闸门见下 |

### 三方案部件（错序拦截）与读数卡

| 方案 | 顺序（`order`） | 读数卡（key：label） |
| --- | --- | --- |
| ① 两球引力 `force` | `track`（水平距离标尺轨道）→ `ballA`（蓝球 m₁）→ `ballB`（红球 m₂）→ `arrows`（一对引力箭头 F₁₂ = F₂₁） | `F12`：m₁ 受到的引力 / 3 位小数 / μN；`F21`：m₂ 受到的引力 / μN；`r`：球心距 / m；`mm`：m₁·m₂ / kg² |
| ② 扭秤测 G `torsion` | `stand`（底座 + 支架 + 悬丝 N）→ `frame`（T 形架 + 两小球 m）→ `mirror`（平面镜 M）→ `big`（两大球 M′）→ `optic`（光源 + 刻度尺）——**注：为了 4 件整齐，把 mirror 并入 frame**：`stand` → `frame`（T 形架 + 两小球 + 平面镜）→ `big`（两大球）→ `optic`（光源 + 刻度尺） | `F`：大小球间引力 / nN；`theta`：扭转角 θ / °；`s`：光点偏移 s / mm；`G`：测得 G / ×10⁻¹¹ N·m²/kg² |
| ③ 月–地检验 `orbit` | `earth`（地球）→ `orbit`（轨道）→ `body`（近地卫星 / 同步卫星 / 月球）→ `arrow`（向心加速度箭头） | `r`：轨道半径 / km（副行 r/R）；`T`：周期；`aObs`：观测 a = 4π²r/T² / m/s²；`aTh`：理论 a = g(R/r)² / m/s² |

### 记录键与结论闸门

- ① 记录键 `force|mass|r=<r>`（同 r 不同 m₁m₂ 的对照，质量组）与 `force|dist|m=<m1>x<m2>`（同 m₁m₂ 不同 r 的对照，距离组）——同一组参数只记 1 组：key = `force|m1=<m1>|m2=<m2>|r=<r>` 去重。**闸门：质量组（同 r、m₁m₂ 去重）≥ 2 且 距离组（同 m₁m₂、r 去重）≥ 2 → 至少 3 组记录**（如 (100,400,4) + (100,400,2) + (400,400,2)）。
- ② 记录键 `torsion|M=<M>|side=<A|B>`；**闸门：大球档位 M 去重 ≥ 2 且 方位 A/B 都测过（≥ 2）→ 至少 3 组**（如 M6/A、M6/B、M3/A），用来验证 G 与 M 无关、半周法使偏转反向。
- ③ 记录键 `orbit|body=<near|geo|moon>`；**闸门：三档都测（≥ 3 组）**。
- 全部达标 → `concludeGravityLab(records).done === true` → `data-done="1"`，否则只给「还差…」清单，`data-done="0"`。
- 记录对象字段在模型 `make*Record` 里一次列全（渲染用到的每个字段都有），防止 `undefined.toFixed` 白屏。