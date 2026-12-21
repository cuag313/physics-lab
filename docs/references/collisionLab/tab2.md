# Tab2 对标记录 — 碰撞实验室（PhET Collision Lab · 一维增强实验台）

> 检索日期：2026-12-21。检索词：`PhET 碰撞实验室 Collision Lab Explore 1D 弹性系数 质量 速度 动量 动能 中心 Of Mass 反射边框`（general_search）。
> 说明：PhET 官方页面为前端渲染，正文抓取到的是页面标题/截图/资源描述；交互细节取自 PhET 页面描述、PhET 官方教师指南 PDF（Teachable 镜像）与 UNLV PHYS 151 实验 8 讲义的对 PhET Collision Lab 的操作描述。

## 1. 参考源

- PhET《Collision Lab》官方页面：https://phet.colorado.edu/en/simulations/legacy/collision-lab —— 主题「Collisions · Momentum · Velocity」；三个屏：Introduction / Explore 1D / Explore 2D / Inelastic；「用气垫桌研究一维与二维碰撞，改变圆盘数量、质量与初始条件，改变弹性系数，观察总动量与动能怎样变化」。
- PhET《Collision Lab Tips for Teachers》（PDF）：https://uploads.teachablecdn.com/attachments/5b09f60ad17247d185381cac699dc20e.pdf ——
  - 改质量：点击数据栏输入；拖拽物体到目标位置；暂停时拖速度矢量端点设初速度；
  - 反射边框（Reflecting Border）把球限制在观察窗内；显示质心（Center of Mass）；显示速度 / 动量 / 动能 / 数值 / 路径；
  - 「Elasticity 百分比代表碰撞中动能损失的量；100% 完全弹性，动能守恒；Elasticity = 30% 时沿连心线方向的速度变为弹性碰撞时的 30%」；
  - 「球周围描边粗细代表弹性系数：弹性越低描边越粗」；
  - Inelastic 屏有「Slip」与「Stick」两种非弹性：Stick 即碰后粘在一起。
- PhET 旧版 collison-lab（Introduction/Advanced 屏）：「Show Values / Show Paths / Kinetic Energy」；质量滑块 0.5–3.0 kg；一维 / 二维切换。
- UNLV PHYS 151 Lab 8《Collisions and Momentum Lab Procedure》：https://www.physics.unlv.edu/~tporter/PHYS_151L_Simulations/Lab%208/Lab%208%20Procedure.pdf —— 用 PhET 做 0.5 kg 与 1.5 kg 弹性（100%）与完全非弹性（0%）两组，先算碰前 p 与 KE，再算碰后 p 与 KE，比较是否守恒。
- 上一项 momentumConservation 的经验（`docs/references/momentumConservation/tab2.md`）：装配从空台开始、ghost 虚线框、主按钮橙色、错误拦错、记录入表、合格记录 ≥3 组后下结论。

## 2. 实物与比例（`C_PPC = 60 px/m` 基准，纵向设计高 500 px，横向 ≥ 700 自适应）

| 元素 | 实物 / PhET 对应 | 设计坐标 px | 备注 |
| --- | --- | --- | --- |
| 水平光滑轨道 | PhET 1D 球心所在水平线 + 下方刻度尺 | 轨面 y = 132（暗场：y=132 是桌面以上的轨道中心线）；轨道 0–10 m，长 `10 × 60 = 600` px（左端 left+40，右端 left+40+600） | 刻度尺每 1 m 一格、0.5 m 小格，标 0/1/…/10；桌面 y = 176（同 energyRig） |
| 小球 A / B | PhET 彩球：红 A、蓝 B；半径随质量增大 r = (0.15 + 0.14·∛m) m → 0.29 m（1 kg）～0.39 m（5 kg） | `r_px = C_PPC × r_m`（桌面 17.4 px / 1 kg）；球身带 √m 编号圆章（PhET 球面数字） | 球心在轨线上（y = 132），球体带高光与碰端描边：e 越小描边越粗（PhET 约定） |
| 速度矢量 | PhET 绿色箭头（Velocity） | 从球心出发，长度 ∝ |v|（1 m/s = 26 px／Tab1 的细轨用 22 px）；向右为 + | 数值标签 `v₁ = +2.00 m/s` |
| 动量箭头 | PhET 紫色箭头（Momentum） | 球心下方 / 右下：p = m·v，缩放 40 px/(kg·m/s)，Tab2 复选框控制 | 长度随质量变化 |
| 质心标记 | PhET「Center of Mass」× 记号 | 轨线上方 22 px 处：黑色 × +「质心」小字 | Tab2 复选框控制；质心匀速运动（合外力为零） |
| 读数条 / 卡片 | PhET「Values」勾选后的数值 | 轨道上方读数药丸：`v₁ / v₂`；轨道两端药丸：`m₁ = 1.0 kg`、`m₂ = 1.0 kg` | 单位统一：m/s、kg、kg·m/s、J |
| 装配 ghost | 淡橙虚线框 + 「点这里安装」药丸 | `track`（轨整条）→ `ball1`（左端 x=2.5 m）→ `ball2`（x=6.5 m）→ `com`（质心标尺） | 4 件错序装配 |

## 3. 交互对照（五段式：装 → 调 → 跑 → 读 → 结）

对标 PhET Collision Lab（Explore 1D + Inelastic Stick）：
1. **装**（`data-part`，顺序 `track → ball1 → ball2 → com`）：空台起装（轨道没装时画布只画暗场与桌面）；乱序点错给提示「「球 B」先等等：要先装「光滑轨道」（第 1 个）」；`[data-act="build"]` 一键装下一件。装齐 4 件后进入 run。
2. **调**（`data-role` / `data-act`）：
   - 球 A：质量 `m1` 0.5–5.0 kg（步进 0.1，默认 1.0），初速度 `v1` −4.0～+4.0 m/s（步进 0.2，默认 +2.0）；
   - 球 B：质量 `m2` 0.5–5.0 kg（默认 1.0），初速度 `v2` −4.0～+4.0 m/s（默认 −1.0）；
   - 弹性系数（恢复系数）`e` 0–100%（步进 5%，默认 100%）；
   - 预设按钮 `data-act="preset"`：`等质量弹性`（1/1，+2/−1，e=100%）、`重撞轻`（3/1，+2/0，e=100%）、`轻撞重`（1/3，+2/0，e=100%）、`完全非弹性`（1/1，+2/0，e=0%）；
   - 复选框 `data-act="opt"`：速度矢量 `vec`、动量箭头 `mom`、质心 `com`；
   - 改任一参数 → 回到起点（未碰撞态）、清空本次运行态（运动中的滑块不允许改参数：拦「先暂停/等碰完再改」？——改为允许「暂停并回到起点后改」：运动中控件禁用并说明原因）。
3. **跑**：`[data-act="play"]`（▶ 播放 / ⏸ 暂停 / ▶ 继续）、`[data-act="rewind"]`（↺ 回起点）、`.res-reset`（重新装配）。碰撞前两球匀速靠近；**未发生碰撞就出界**（如两球同向且 v₁ ≤ v₂）时给出提示「两球没有相遇：调大 v₁ 或调小 v₂ 让它们相向运动」。
4. **读**：canvas 上画轨道 + 小球 + 速度/动量箭头 + 质心 × + 碰撞闪光；右侧数据卡（碰前 / 碰后：v₁、v₂、p、Ek）、动量条（p前 vs p后 同长）、动能条（Ek前 vs Ek后，e 越小越短）、恢复系数 e 实测 `(v₂′−v₁′)/(v₁−v₂)`、动能损失 %。`Values` 同源同值（都来自 collisionModel.js）。
5. **结**：`[data-act="record"]` 📌 记录本次结果（同一组参数不重复计数）；**需至少三类碰撞各 1 组合格记录**：`e = 100%`（弹性）、`0 < e < 100%`（部分弹性）、`e = 0%`（完全非弹性）→ `[data-act="conclude"]` ✓ 得出结论 → `[data-role="conclusion"][data-done="1"]`。

## 4. 画法（Tab2 亮色 PhET 风，Tab1 暗场抖音风共用 `collisionRig.js`）

- Tab2：画布底色 #EEF3F8 渐变 + 浅灰蓝地面；轨道为一条带刻度尺的深青灰水平轨道（轨面高光 + 两端缓冲挡块）；小球为带高光的 3D 质感球（A 红 #E53935 系，B 蓝 #1E88E5 系）＋白色编号圆章（A / B）；速度箭头绿色 #2E7D32（向右）/ #C62828（向左，表负向）；动量箭头紫色 #6A1B9A；质心 × 深灰；碰撞瞬间黄白闪光。
- Tab1：暗场（沿用 `drawEnergyRoom` 的深灰渐变 + 橙桌）；轨道在 y = 132 的橙桌上方的「光滑水平面」；读数卡与公式卡浮在右侧 300 px 面板；球色、箭头色与 Tab2 同源。
- 配色：p 前/后条 #1E88E5 / #FB8C00；Ek 前/后条 #2E7D32 / #EF6C00；e 标尺绿→橙→红三段（100% 绿、0% 红）。

## 5. 本项目取舍

- 一维、两球、无摩擦、无转动、无空气阻力（理想模型，PhET Explore 1D 同款简化）；不做二维屏幕（Explore 2D）。
- 恢复系数 e 与 PhET「Elasticity」同义：e = 分离速度 / 接近速度 = (v₂′ − v₁′) / (v₁ − v₂)；PhET 措辞「30% 时沿连心线速度为弹性碰撞的 30%」在 1D 即 e = 0.30。
- 质量范围 0.5–5.0 kg（步进 0.1），速度范围 −4.0～+4.0 m/s（步进 0.2），e 0–100%（步进 5%）；初始位置固定 x₁ = 2.5 m、x₂ = 6.5 m，轨道 0–10 m。
- 不模拟 PhET 的「反射边框」（球到达轨道端即停，运行结束），不做「Path」轨迹与「Momenta Diagram」；保留 PhET 的核心读数量：速度矢量、动量箭头、质心、数值、动能条、质量/速度可调、弹性系数连续可调、一键回起点。
- 小球半径按 r = (0.15 + 0.14·∛m) m 随质量变化（相当于 PhET「Constant Size」不勾选）；描边粗细随 e 变小而加粗（PhET 教师指南约定）。
- e 取 0 时两球接触后同速前进（Stick），绘制为两球相切粘合、一起移动。