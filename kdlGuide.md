# KDL 关卡配置完全指南

**创建时间**: 2025-12-27  
**版本**: 4.0（完全自包含版）  
**适用于**: Lightpath (Godot 4.5)

---

## 📖 文档说明

本文档是 **完全自包含** 的 KDL 关卡编写指南。仅凭此文档，无需查看任何代码或其他文件，即可编写所有情况下的 KDL 关卡文件。

---

## 0. 核心原则

### 0.1 坐标系统

游戏使用网格坐标系统，原点 (0,0) 在左上角，x 向右递增，y 向下递增。

存在三种坐标类型：

1. **Cell 坐标（格子坐标）**：
   - 表示一个完整的格子单元
   - 使用整数 `(x, y)` 表示
   - 适用元件：`light`, `mirror`, `white_wall`, `crate`, `player`, `goal`, `pressure_plate`, `emergency_battery`, `optical_comparator`, `mobile_conductive_plate`

2. **Grid Point 坐标（格点坐标）**：
   - 表示格子的交点位置
   - 使用整数 `(x, y)` 表示，但语义是"格子左上角顶点"
   - `wire` 和 `thin_wall` 使用此坐标系统
   - 例如：格点 (2, 3) 是格子 (2,3), (1,3), (2,2), (1,2) 四个格子的公共顶点

3. **Vertex 坐标（顶点坐标）**：
   - 与格点坐标数值相同，但用于不同语境
   - `wall` 折线使用顶点坐标
   - 电路节点（`load` 的 `input`，电源的 `circuit_output`）使用顶点坐标

### 0.2 direction 方向系统

`direction` 参数用于指定元件朝向或所在边，必须是以下小写字符串之一：

- `"north"`：北边（上边）
- `"south"`：南边（下边）
- `"east"`：东边（右边）
- `"west"`：西边（左边）

**对于 wire 和 thin_wall**：`direction` 指定它们位于格点的哪条边上。

以格点 `(x, y)` 为例：
- `direction="north"`：该格点向东延伸的边，连接 `(x, y)` 到 `(x+1, y)`（水平边）
- `direction="east"`：该格点向南延伸的边，连接 `(x, y)` 到 `(x, y+1)`（竖直边）
- `direction="south"`：该格点下方格子的北边（不常用）
- `direction="west"`：该格点左侧格子的东边（不常用）

**最常用组合**：
- `wire x=X y=Y direction="north"`：水平导线，从 (X,Y) 到 (X+1,Y)
- `wire x=X y=Y direction="east"`：竖直导线，从 (X,Y) 到 (X,Y+1)

**对于 switch**：`direction` 指定开关安装在哪个方向的墙上（用于视觉和交互）。

### 0.3 电路系统机制

#### 电路组成

1. **电路节点（Circuit Node）**：
   - 由导线端点自动生成
   - 使用顶点坐标标识
   - 例如：`wire x=2 y=3 direction="north"` 会在 (2,3) 和 (3,3) 创建两个节点

2. **电路导线（Circuit Wire）**：
   - 使用 `wire` 关键字创建
   - 使用 `switch` 关键字创建（开关本身就是一条可控导线）
   - 连接两个节点，允许电流传播

3. **电路负载（Circuit Load）**：
   - 使用 `load` 关键字创建
   - 监听某个节点的供电状态，控制对应灯的亮灭
   - 使用 `angle` 参数的灯会自动创建负载，无需手动 `load`

4. **电源（Power Source）**：
   - 向指定节点注入电能
   - 必须使用专门的电源元件：`pressure_plate`, `emergency_battery`, `optical_comparator`
   - 开关 **不是** 电源

#### 电路传播规则

- 电路系统使用 BFS（广度优先搜索）从电源节点开始传播
- 电流沿着导线从一个节点传播到相邻节点
- **门控机制**：开关作为"可断开的导线"
  - 开关 ON (`on=true`)：电流可通过
  - 开关 OFF (`on=false`)：电流被阻断，无法通过

#### 供电判定

- 灯的初始状态 **始终是关闭的**，KDL 中不使用 `enabled` 参数
- 灯是否点亮 **完全由电路系统决定**：
  - 负载监听的节点有电 → 灯亮
  - 负载监听的节点无电 → 灯灭

### 0.4 开关门控机制

开关在新系统中的作用彻底改变：

**旧系统（已废弃）**：
- 开关是电源，有 `circuit_output` 属性
- 开关 ON 时向 `circuit_output` 注入电能

**新系统（当前）**：
- 开关是 **门控导线**（gated wire）
- 开关在其所在位置自动创建一条导线
- `on=true|false` 控制该导线的通断状态
- 开关 OFF 时，该段导线阻断，电路断开（串联截断）
- 开关 ON 时，该段导线导通，电路连接

**实际应用**：
- 串联控制：多个开关依次排列，任意一个 OFF 都会截断电路
- 门控节点：开关可以放在关键节点上，控制整个分支的通断

---

## 1. 解析器限制（必须严格遵守）

KDL 解析器是 **逐行前缀匹配** 的简化实现，非标准 KDL AST 解析器。

### 1.1 语法规则

- **每个元件必须独占一行**，行首必须是关键字
- **关键字大小写敏感**，必须全部小写
- **属性格式严格**：
  - 整数：`x=3`，`y=5`
  - 字符串：`id="L1"`，`direction="north"`（必须有引号）
  - 布尔：`on=true`，`is_glass=false`（只识别 `true`/`false`）
  - Vector2i：`circuit_output={x=3, y=5}`（必须有花括号和逗号）
- **注释**：以 `//` 开头的行会被跳过
- **空行和缩进**：会被忽略，可任意使用

### 1.2 支持的关键字

**网格配置**：
- `grid_size`：格子像素尺寸
- `size`：网格宽高

**放置元件**：
- `player`：玩家出生点
- `goal` / `exit`：目标点
- `floor`：地板（通常自动生成，无需手写）

**障碍物**：
- `wall`：实墙折线（顶点坐标）
- `thin_wall`：细墙（格点坐标+方向）
- `white_wall`：白墙（格子坐标，可反射光线）
- `crate`：箱子（格子坐标，可推动）

**光源与视觉**：
- `light` / `fluo`：光源（`fluo` 是 `light` 的别名）
- `mirror`：镜子（格子坐标+类型）

**电路元件**：
- `wire`：导线（格点坐标+方向）
- `switch`：开关（格点坐标+方向+初始状态）
- `load`：电路负载（顶点坐标+灯ID）

**电源元件**：
- `pressure_plate`：压力板（格子坐标+输出节点）
- `emergency_battery`：应急电池（格子坐标+输出节点）
- `optical_comparator`：光学比较器（格子坐标+输出节点）

**特殊元件**：
- `mobile_conductive_plate`：可动接电片（格子坐标）

### 1.3 direction 值限制

`direction` 参数必须是以下之一（必须有引号）：
- `"north"`
- `"south"`
- `"east"`
- `"west"`

---

## 2. 坐标系统详解

### 2.1 Cell 坐标详解

**定义**：表示一个格子单元，坐标 `(x, y)` 指向该格子的左上角。

**适用元件**：所有"占据一个格子"的元件
- `light x=2 y=3`：光源位于第 2 列第 3 行的格子中心
- `player x=1 y=1`：玩家出生在第 1 列第 1 行
- `crate x=3 y=4`：箱子占据 (3, 4) 格子

**可视化**：
```
     0   1   2   3   4
   +---+---+---+---+---+
 0 |   |   |   |   |   |
   +---+---+---+---+---+
 1 |   | P |   |   |   |  P = player x=1 y=1
   +---+---+---+---+---+
 2 |   |   | L |   |   |  L = light x=2 y=2
   +---+---+---+---+---+
```

### 2.2 Grid Point 坐标详解

**定义**：表示格子的交点（顶点），坐标 `(x, y)` 指向该顶点位置。

**适用元件**：`wire`, `thin_wall`（需配合 `direction`）

**direction 含义**：
- `x=X y=Y direction="north"`：从格点 (X,Y) 向东（右）延伸的边
- `x=X y=Y direction="east"`：从格点 (X,Y) 向南（下）延伸的边

**可视化**：
```
格点坐标标注：
     0   1   2   3   4
   ·---·---·---·---·---·
 0 |   |   |   |   |   |
   ·---·---·---·---·---·
 1 |   |   |   |   |   |
   ·---·---·---·---·---·
 2 |   |   |   |   |   |
   ·---·---·---·---·---·

· = Grid Point (格点)

wire x=1 y=1 direction="north"：
     0   1   2   3   4
   ·---·===·---·---·---·  (===表示导线，从格点(1,1)到(2,1))
 0 |   |   |   |   |   |
   ·---·---·---·---·---·
 1 |   |   |   |   |   |
   ·---·---·---·---·---·

wire x=1 y=1 direction="east"：
     0   1   2   3   4
   ·---·---·---·---·---·
 0 |   |   |   |   |   |
   ·---·║--·---·---·---·  (║表示导线，从格点(1,1)到(1,2))
 1 |   |║  |   |   |   |
   ·---·---·---·---·---·
```

### 2.3 Vertex 坐标详解

**定义**：顶点坐标，数值上与格点坐标相同，但用于不同的语境。

**适用场景**：
1. `wall` 折线的顶点
2. 电路节点的位置（`load input`, `circuit_output`）

**wall 示例**：
```kdl
// 矩形外墙，顶点坐标
wall (0, 0) (7, 0) (7, 6) (0, 6) (0, 0)
// 从 (0,0) 到 (7,0) 到 (7,6) 到 (0,6) 回到 (0,0)
```

**电路节点示例**：
```kdl
// 导线从 (2,3) 到 (3,3)，会在这两个顶点创建电路节点
wire x=2 y=3 direction="north"

// 负载监听节点 (3,3) 的供电状态
load input={x=3, y=3} light_id="L1"
```

---

## 3. 关卡结构模板

### 3.1 最小完整模板

```kdl
// 最小可运行的关卡文件
size width=5 height=5
grid_size 32
player x=1 y=1

// 外墙（必需）
wall (0, 0) (5, 0) (5, 5) (0, 5) (0, 0)

// 目标点
goal x=3 y=3
```

### 3.2 推荐组织结构

```kdl
level "level_name" {
	// ============ 基础配置 ============
	size width=9 height=7
	grid_size 32
	player x=1 y=1

	grid {
		// ============ 墙体 ============
		wall (0, 0) (9, 0) (9, 7) (0, 7) (0, 0)
		
		// ============ 光源 ============
		light x=2 y=2 id="L1"
		
		// ============ 电路 - 电源 ============
		emergency_battery x=1 y=2 circuit_output={x=2, y=2}
		
		// ============ 电路 - 导线 ============
		wire x=2 y=2 direction="north"
		
		// ============ 电路 - 开关 ============
		switch x=3 y=2 direction="north" on=true
		
		// ============ 电路 - 负载 ============
		load input={x=3, y=2} light_id="L1"
		
		// ============ 障碍物 ============
		crate x=4 y=3
		
		// ============ 目标 ============
		goal x=7 y=5
	}
}
```

---

## 4. 元件标准格式与范例

### 4.1 网格像素尺寸（grid_size）

**格式**：`grid_size NUM`

**说明**：
- 定义每个格子的边长（像素）
- **必需**，否则关卡无法正确渲染
- 常用值：`32`（标准格子大小）
- 影响所有基于格子的坐标计算和渲染

**示例**：

```kdl
grid_size 32  // 标准尺寸
grid_size 64  // 大格子（不常用）
```

### 4.2 网格尺寸（size）

**格式**：`size width=NUM height=NUM`

**完整属性列表**：
- `width`：**必需**，网格宽度（格子数量）
- `height`：**必需**，网格高度（格子数量）

**说明**：
- 定义关卡的网格尺寸（以格子为单位）
- **必需**，否则关卡无法初始化
- 自动填充地板（无需手动写 `floor`）
- 坐标范围：x ∈ [0, width-1]，y ∈ [0, height-1]

**示例**：

```kdl
size width=7 height=6   // 7列6行的网格
size width=10 height=10 // 10x10的正方形网格
```

### 4.3 玩家出生点（player）

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）

**说明**：
- 定义玩家角色的初始位置
- **必需**，否则玩家无法进入关卡
- 每个关卡只能有一个玩家出生点
- 出生点必须在有效范围内且不能被墙体阻挡

**示例**：

```kdl
player x=1 y=1  // 玩家出生在 (1,1)
```

### 4.4 地板（floor）

**坐标类型**：Cell 坐标

**说明**：
- 通常**无需手动编写**，系统会根据 `size` 自动填充整个区域
- 仅在需要特殊地板类型或调试时使用

**示例**：

```kdl
floor x=2 y=3  // 手动指定地板（通常不需要）
```

### 4.5 细墙（thin_wall）

**坐标类型**：Grid Point 坐标 + direction

**完整属性列表**：
- `x`：**必需**，格点 x 坐标（整数）
- `y`：**必需**，格点 y 坐标（整数）
- `direction`：**必需**，墙面方向（字符串）
  - `"north"`：水平墙面，从 (x,y) 到 (x+1,y)
  - `"east"`：竖直墙面，从 (x,y) 到 (x,y+1)

**说明**：
- 细墙是单边墙体，只阻挡一条边
- 用于创建复杂的房间分隔
- 不阻挡光线（光可以穿过）
- 常用于走廊、迷宫等结构

**示例**：

```kdl
// 在格点 (0,0) 的北边（上边）创建水平细墙
thin_wall x=0 y=0 direction="north"

// 在格点 (0,0) 的东边（右边）创建竖直细墙
thin_wall x=0 y=0 direction="east"

// 创建 L 型走廊
thin_wall x=2 y=2 direction="north"
thin_wall x=3 y=2 direction="east"
```

### 4.6 墙折线（wall）

**坐标类型**：Vertex 坐标（顶点序列）

**格式**：`wall (x1, y1) (x2, y2) ... (xN, yN)`

**说明**：
- 墙是折线，由一系列顶点坐标定义
- 相邻顶点之间会自动生成墙体
- 通常用于创建关卡外墙或大型障碍物
- 墙体完全阻挡移动和光线

**示例**：

```kdl
// 矩形外墙（封闭）
wall (0, 0) (7, 0) (7, 6) (0, 6) (0, 0)

// 直线内墙（非封闭）
wall (2, 1) (4, 1)

// 复杂折线墙
wall (1, 1) (3, 1) (3, 3) (5, 3)
```

**最佳实践**：
- 外墙必须封闭（首尾顶点相同）
- 顶点顺序影响渲染，建议顺时针或逆时针一致
- 避免自相交的折线（可能导致渲染问题）

### 4.7 光源 (light / fluo)

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）
- `id`：**必需**，灯的唯一标识符（字符串），用于 `load` 绑定
- `angle`：**可选**，映射供电检测点到格子四角（字符串）
  - `"nw"`：左上角顶点，坐标为 `(x, y)`
  - `"ne"`：右上角顶点，坐标为 `(x+1, y)`
  - `"sw"`：左下角顶点，坐标为 `(x, y+1)`
  - `"se"`：右下角顶点，坐标为 `(x+1, y+1)`
- ~~`enabled`~~：**已废弃**，不再使用，灯的亮灭完全由电路控制

**重要说明**：
- `fluo` 是 `light` 的完全别名，解析规则相同
- `id` 必须非空且唯一，否则无法被 `load` 绑定
- 使用 `angle` 时系统会自动创建 `CircuitLoad`，**无需** 手动写 `load` 元素
- 不使用 `angle` 时，必须手动创建 `load` 元素来控制灯的亮灭
- 灯的初始状态始终是关闭的，亮灭完全由电路系统决定

**示例**：

```kdl
// 方式1：常规灯 + 手动 load（负载监听格子中心顶点）
light x=2 y=1 id="L1"
load input={x=2, y=1} light_id="L1"

// 方式2：使用 angle 自动创建 load（推荐用于精确控制）
light x=2 y=1 id="L2" angle="nw"  // 监听左上角顶点 (2,1)
light x=3 y=2 id="L3" angle="se"  // 监听右下角顶点 (4,3)

// 方式3：fluo 别名（完全等价于 light）
fluo x=4 y=3 id="F1" angle="nw"
```

**使用场景**：
- **angle="nw"**：常用于左上角区域的电路节点
- **angle="se"**：常用于右下角区域的电路节点
- **不使用 angle**：负载节点位置自由，由 `load` 的 `input` 决定

### 4.8 镜子（mirror）

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）
- `type`：**必需**，镜子类型（字符串）
  - `"/"`：正斜杠镜子，左上到右下
  - `"\\"`：反斜杠镜子，左下到右上（需要转义）

**说明**：
- 镜子可以反射光线，改变光的传播方向
- 镜子占据一个格子，阻挡移动但不阻挡光线
- 反射规则：
  - `"/"` 镜子：东→北，北→东，西→南，南→西
  - `"\\"` 镜子：东→南，南→东，西→北，北→西

**示例**：

```kdl
// 正斜杠镜子
mirror x=3 y=2 type="/"

// 反斜杠镜子（注意转义）
mirror x=4 y=2 type="\\"

// 完整光路谜题
light x=1 y=2 id="L1"                    // 光源向右发光
mirror x=3 y=2 type="/"                  // 反射向上
optical_comparator x=3 y=1 circuit_output={x=4, y=1}  // 接收反射光
```

### 4.9 白墙（white_wall）

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）

**说明**：
- 白墙占据一个格子，完全阻挡移动
- 白墙可以反射光线（类似镜子），从四个方向都可以反射
- 与普通墙（wall）的区别：白墙是独立的格子对象，普通墙是边界
- 常用于创建可反射光线的障碍物

**示例**：

```kdl
// 基础白墙
white_wall x=5 y=4

// 白墙阵列
white_wall x=3 y=3
white_wall x=4 y=3
white_wall x=5 y=3
```

### 4.10 箱子（crate）

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）
- `is_glass`：**可选**，是否为玻璃箱子（布尔），默认 `false`
  - `false`：普通箱子，阻挡光线，可反射
  - `true`：玻璃箱子，透光不反射

**说明**：
- 箱子是可推动物体，玩家可以推动箱子移动
- 普通箱子阻挡光线传播，可以用于遮挡光路
- 玻璃箱子允许光线穿透，但不会反射光线
- 箱子可以放置在压力板上，用于触发机关
- 箱子无法推入墙体或其他箱子

**示例**：

```kdl
// 普通箱子（阻挡光线）
crate x=3 y=2

// 玻璃箱子（透光）
crate x=4 y=2 is_glass=true

// 完整谜题示例：用箱子遮挡光线
light x=1 y=2 id="L1"
crate x=3 y=2              // 普通箱子阻挡光路
optical_comparator x=5 y=2 circuit_output={x=6, y=2}
// 玩家需要推开箱子，让光线照到比较器

// 玻璃箱子谜题：箱子压住压力板但不阻光
pressure_plate x=3 y=2 circuit_output={x=4, y=2}
crate x=3 y=2 is_glass=true  // 玻璃箱子压住压力板
light x=1 y=2 id="L1"        // 光线可以穿透玻璃箱子
```

### 4.11 导线（wire）

**坐标类型**：Grid Point 坐标 + direction

**完整属性列表**：
- `x`：**必需**，格点 x 坐标（整数）
- `y`：**必需**，格点 y 坐标（整数）
- `direction`：**必需**，导线延伸方向（字符串）
  - `"north"`：水平导线，从 (x,y) 到 (x+1,y)
  - `"east"`：竖直导线，从 (x,y) 到 (x,y+1)
  - `"south"` 和 `"west"`：不常用

**重要说明**：
- 导线连接两个电路节点，允许电流在这两个节点之间传播
- 导线的两个端点会自动创建电路节点（如果不存在）
- 多条导线可以共享节点，形成电路网络

**示例**：

```kdl
// 水平导线：连接 (2,2) 和 (3,2) 两个节点
wire x=2 y=2 direction="north"

// 竖直导线：连接 (2,2) 和 (2,3) 两个节点
wire x=2 y=2 direction="east"

// 构建 L 型电路：(2,2) -> (3,2) -> (3,3)
wire x=2 y=2 direction="north"  // 水平段
wire x=3 y=2 direction="east"   // 竖直段
```

**可视化示例**：
```
格点坐标标注：
     2   3   4
   ·---·---·---·
 2 |   |   |   |
   ·===·---·---·  wire x=2 y=2 direction="north" (水平导线)
 3 |   ║   |   |  wire x=3 y=2 direction="east" (竖直导线)
   ·---·---·---·
```

### 4.12 开关（switch）

**坐标类型**：Grid Point 坐标 + direction

**完整属性列表**：
- `x`：**必需**，格点 x 坐标（整数）
- `y`：**必需**，格点 y 坐标（整数）
- `direction`：**必需**，开关所在墙面方向（字符串）
  - `"north"`：北墙（上墙），水平导线方向
  - `"east"`：东墙（右墙），竖直导线方向
  - `"south"` / `"west"`：其他墙面
- `on`：**可选**，初始状态（布尔），默认 `false`
  - `true`：初始导通，电流可通过
  - `false`：初始阻断，电流被截断
- `id`：**可选**，开关标识符（字符串，很少使用）
- ~~`circuit_output`~~：**已废弃**，不再使用

**核心机制**：
- 开关是 **门控导线**（gated wire），不是电源
- 开关会在其位置自动创建一条导线（与 `wire` 等效）
- `on` 状态控制该导线的通断：
  - ON：导线导通，电流可以通过
  - OFF：导线阻断，电流无法通过
- 玩家可以与开关交互，切换 ON/OFF 状态
- 切换状态后，电路系统会重新计算供电状态

**示例**：

```kdl
// 基础：初始 OFF，阻断电路
switch x=2 y=1 direction="north"

// 初始 ON，导通电路
switch x=3 y=2 direction="north" on=true

// 串联门控示例：SW1 和 SW2 任意一个 OFF 都会截断电路
wire x=1 y=2 direction="north"       // 起始导线
switch x=2 y=2 direction="north" on=true   // SW1: ON
wire x=3 y=2 direction="north"       // 中间导线
switch x=4 y=2 direction="north" on=false  // SW2: OFF (截断)
wire x=5 y=2 direction="north"       // 后续导线（无电）
```

**电路行为说明**：
上述示例中，由于 SW2 是 OFF，电流无法通过 (4,2) 到 (5,2) 的连接，因此后续导线无电。只有将 SW2 切换为 ON，电路才能完全导通。

### 4.13 电路负载（load）

**坐标类型**：Vertex 坐标

**完整属性列表**：
- `input`：**必需**，监听的电路节点坐标（Vector2i）
  - 格式：`{x=NUM, y=NUM}`
  - 必须是实际存在的电路节点（由导线端点创建）
- `light_id`：**必需**，控制的灯的 ID（字符串）
  - 必须与某个 `light` 的 `id` 完全匹配

**核心机制**：
- 负载是电路系统与灯光系统的桥梁
- 负载持续监听指定节点的供电状态：
  - 节点有电 → 灯亮
  - 节点无电 → 灯灭
- 一个灯只能有一个负载
- 多个负载可以监听同一个节点（用于控制多个灯）

**示例**：

```kdl
// 基础：负载监听节点 (3,2)，控制灯 L1
load input={x=3, y=2} light_id="L1"

// 完整电路示例：电源 -> 导线 -> 节点 -> 负载 -> 灯
emergency_battery x=1 y=2 circuit_output={x=2, y=2}  // 电源注入 (2,2)
wire x=2 y=2 direction="north"                       // (2,2) -> (3,2)
load input={x=3, y=2} light_id="L1"                  // 监听 (3,2)
light x=3 y=2 id="L1"                                // 灯

// 使用 angle 的灯不需要手动 load
light x=4 y=3 id="L2" angle="nw"  // 自动创建 load，监听 (4,3)
```

**注意事项**：
- `input` 坐标必须是有效的电路节点，否则负载永远无效
- `light_id` 必须精确匹配，区分大小写
- 使用 `angle` 的灯会自动创建 `load`，无需手动编写

### 4.14 重力压板（pressure_plate）⚡电源

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）
- `circuit_output`：**必需**，电源注入点坐标（Vector2i）
  - 格式：`{x=NUM, y=NUM}`
  - 必须是有效的电路节点坐标（Vertex坐标）
  - 当压板被按下时，向此节点注入电能

**核心机制**：
- 压板是 **触发式电源**
- 可被玩家、箱子、AI 踩踏触发
- **被按下时**：向 `circuit_output` 注入电源（成为电源节点）
- **被释放时**：移除电源注入，电路可能断电
- 典型用途：需要保持站立的机关、箱子压住触发的谜题

**示例**：

```kdl
// 基础：压板在 (2,3)，触发后向 (4,1) 注入电源
pressure_plate x=2 y=3 circuit_output={x=4, y=1}

// 完整谜题示例：压板控制灯
pressure_plate x=2 y=2 circuit_output={x=3, y=2}
wire x=3 y=2 direction="north"
load input={x=4, y=2} light_id="L1"
light x=4 y=2 id="L1"
// 玩家或箱子踩到 (2,2) 时，L1 点亮
```

**注意事项**：
- `circuit_output` 必须精确指向电路节点，否则电源无效
- 如果节点既不是导线端点也不是已有节点，系统会输出警告
- 压板支持多个物体同时踩踏，只要有一个物体在上面就保持触发

### 4.15 应急电池（emergency_battery）⚡电源

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）
- `circuit_output`：**可选**，电源注入点坐标（Vector2i）
  - 格式：`{x=NUM, y=NUM}`
  - 如果省略，电池仅作为可推动光源使用
  - 如果提供，电池成为移动电源
- `light_radius`：**可选**，微光半径（浮点数），默认 `48.0`

**核心机制**：
- 电池是 **移动电源**，可被玩家推动
- 自带微弱光源，可照亮周围区域
- 如果配置了 `circuit_output`，电池会持续向该节点注入电源
- 电池移动时，电源注入点**不会**跟随移动（注入点固定在初始位置）
- 典型用途：需要移动电源的谜题、需要移动光源照亮黑暗区域

**示例**：

```kdl
// 基础：电池在 (2,2)，向 (2,3) 注入电源
emergency_battery x=2 y=2 circuit_output={x=2, y=3}

// 仅作为可推动光源（无电源功能）
emergency_battery x=3 y=3 light_radius=60.0

// 完整谜题示例：电池作为主电源
emergency_battery x=1 y=2 circuit_output={x=2, y=2}
wire x=2 y=2 direction="north"
switch x=3 y=2 direction="north" on=false  // 玩家需要打开开关
wire x=4 y=2 direction="north"
load input={x=5, y=2} light_id="L1"
light x=5 y=2 id="L1"
```

**注意事项**：
- `circuit_output` 是初始位置的注入点，推动电池不会改变注入点
- 如果需要移动电源功能，应该使用压力板+箱子组合，而非电池
- 电池的微光不会触发光学比较器

### 4.16 光学比较器（optical_comparator）⚡电源

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）
- `circuit_output`：**必需**，电源注入点坐标（Vector2i）
  - 格式：`{x=NUM, y=NUM}`
- `activation_duration`：**可选**，触发后保持通电的秒数（浮点数），默认 `0.0`
  - `0.0`：仅在被光照期间通电（光消失立即断电）
  - `> 0.0`：触发后保持通电指定秒数（延时断电）

**核心机制**：
- 比较器是 **感光电源**
- 当被光线照射时触发，向 `circuit_output` 注入电源
- `activation_duration` 控制电源持续时间：
  - `0.0`：实时跟随光线（光照时通电，光消失时断电）
  - `> 0.0`：延时断电（光消失后继续通电一段时间）
- 典型用途：镜子反射谜题、光路触发机关、定时电源

**示例**：

```kdl
// 基础：实时跟随光线（默认）
optical_comparator x=4 y=2 circuit_output={x=4, y=3}

// 延时断电：光消失后继续通电 2 秒
optical_comparator x=5 y=3 circuit_output={x=5, y=4} activation_duration=2.0

// 完整谜题示例：镜子反射触发
light x=1 y=2 id="L1"  // 光源
mirror x=3 y=2 type="/"  // 镜子反射光线
optical_comparator x=4 y=2 circuit_output={x=5, y=2}  // 感光触发
wire x=5 y=2 direction="north"
load input={x=6, y=2} light_id="L2"
light x=6 y=2 id="L2"
// 当 L1 点亮，光线经镜子反射照到比较器，L2 点亮
```

**注意事项**：
- 比较器需要被实际光线照射，电池的微光不会触发
- `activation_duration` 常用于创建时序谜题或缓冲时间
- 多个比较器可以向同一个节点注入电源

### 4.17 可动接电片（mobile_conductive_plate）

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）

**核心机制**：
- 接电片是 **可推动的电路负载**
- 玩家可以推动接电片移动到不同位置
- 接电片所在位置如果有电路节点通电，接电片会 **击杀** 所在格子的生物（包括玩家和AI）
- 电路判定由系统自动处理，无需手动配置
- 典型用途：陷阱谜题、需要避开通电区域的关卡

**示例**：

```kdl
// 基础：接电片在 (2,3)
mobile_conductive_plate x=2 y=3

// 完整谜题示例：危险的通电区域
emergency_battery x=1 y=2 circuit_output={x=2, y=2}
wire x=2 y=2 direction="north"  // 节点 (3,2) 通电
mobile_conductive_plate x=3 y=2  // 在通电节点上，踩上去会死亡

// 安全谜题：需要先断电再通过
emergency_battery x=1 y=2 circuit_output={x=2, y=2}
switch x=2 y=2 direction="north" on=true  // 初始导通
wire x=3 y=2 direction="east"  // 节点 (3,3) 通电
mobile_conductive_plate x=3 y=3  // 危险区域
// 玩家需要先关闭开关，再安全通过
```

**注意事项**：
- 接电片的致死判定基于其所在格子的电路节点通电状态
- 即使接电片未通电，仍然可以作为推动物体使用（类似箱子）
- 接电片无法放在压力板上（物理碰撞限制）

### 4.18 目标点（goal / exit）

**坐标类型**：Cell 坐标

**完整属性列表**：
- `x`：**必需**，格子 x 坐标（整数）
- `y`：**必需**，格子 y 坐标（整数）

**说明**：
- `goal` 和 `exit` 是完全等价的别名
- 玩家到达目标点后，关卡胜利

**示例**：

```kdl
goal x=6 y=4

// 或者使用 exit（完全等价）
exit x=6 y=4
```

---

## 5. 完整电路示例

### 5.1 最小电路示例（电源 -> 灯）

**说明**：演示最简单的电路：电源直接供电给灯。

```kdl
size width=5 height=5
grid_size 32
player x=1 y=1

// 外墙
wall (0, 0) (5, 0) (5, 5) (0, 5) (0, 0)

// 灯（使用 angle 自动创建负载）
light x=3 y=2 id="L1" angle="nw"

// 电源：应急电池，直接注入到灯的节点
emergency_battery x=1 y=2 circuit_output={x=3, y=2}

goal x=4 y=4
```

**电路行为**：
- 电池向节点 (3,2) 注入电源
- L1 的 `angle="nw"` 自动监听节点 (3,2)
- L1 立即点亮

---

### 5.2 单开关控制灯（串联门控）

**说明**：演示开关作为门控导线，控制灯的亮灭。

```kdl
size width=7 height=5
grid_size 32
player x=1 y=1

wall (0, 0) (7, 0) (7, 5) (0, 5) (0, 0)

// 灯
light x=5 y=2 id="L1"

// 电源：电池向 (2,2) 注入电源
emergency_battery x=1 y=2 circuit_output={x=2, y=2}

// 导线：(2,2) -> (3,2)
wire x=2 y=2 direction="north"

// 开关：(3,2) -> (4,2)，初始 OFF（阻断）
switch x=3 y=2 direction="north" on=false

// 导线：(4,2) -> (5,2)
wire x=4 y=2 direction="north"

// 负载：监听 (5,2)
load input={x=5, y=2} light_id="L1"

goal x=6 y=4
```

**电路行为**：
- 初始状态：开关 OFF，电路断开，L1 熄灭
- 玩家打开开关：电路导通，L1 点亮
- 玩家关闭开关：电路断开，L1 熄灭

---

### 5.3 双开关串联（AND 逻辑）

**说明**：两个开关串联，必须**都打开**才能点亮灯。

```kdl
size width=9 height=5
grid_size 32
player x=1 y=1

wall (0, 0) (9, 0) (9, 5) (0, 5) (0, 0)

light x=7 y=2 id="L1"

// 电源
emergency_battery x=1 y=2 circuit_output={x=2, y=2}

// 导线段1：(2,2) -> (3,2)
wire x=2 y=2 direction="north"

// 开关1：(3,2) -> (4,2)，初始 ON
switch x=3 y=2 direction="north" on=true

// 导线段2：(4,2) -> (5,2)
wire x=4 y=2 direction="north"

// 开关2：(5,2) -> (6,2)，初始 OFF（关键阻断点）
switch x=5 y=2 direction="north" on=false

// 导线段3：(6,2) -> (7,2)
wire x=6 y=2 direction="north"

// 负载
load input={x=7, y=2} light_id="L1"

goal x=8 y=4
```

**电路行为**：
- 初始：SW1=ON，SW2=OFF → L1 熄灭
- 打开 SW2：SW1=ON，SW2=ON → L1 点亮
- 关闭任意一个开关：L1 熄灭（串联逻辑）

---

### 5.4 压力板触发（动态电源）

**说明**：使用压力板作为可触发电源。

```kdl
size width=7 height=6
grid_size 32
player x=1 y=1

wall (0, 0) (7, 0) (7, 6) (0, 6) (0, 0)

light x=5 y=3 id="L1"

// 压力板：玩家踩上去时向 (3,3) 注入电源
pressure_plate x=2 y=3 circuit_output={x=3, y=3}

// 导线：(3,3) -> (4,3)
wire x=3 y=3 direction="north"

// 导线：(4,3) -> (5,3)
wire x=4 y=3 direction="north"

// 负载
load input={x=5, y=3} light_id="L1"

// 可推动箱子（可用于压住压力板）
crate x=3 y=2

goal x=6 y=5
```

**电路行为**：
- 玩家或箱子不在压力板上：L1 熄灭
- 玩家踩上压力板：L1 点亮
- 玩家推箱子到压力板：L1 持续点亮（即使玩家离开）

---

### 5.5 光学比较器触发（光路谜题）

**说明**：使用镜子反射光线触发比较器。

```kdl
size width=9 height=7
grid_size 32
player x=1 y=1

wall (0, 0) (9, 0) (9, 7) (0, 7) (0, 0)

// 光源（需要电路供电）
light x=2 y=3 id="LightSource"

// 镜子：反射光线向上
mirror x=4 y=3 type="/"

// 光学比较器：接收反射光，触发电源
optical_comparator x=4 y=2 circuit_output={x=5, y=2}

// 目标灯
light x=7 y=2 id="TargetLight"

// 目标灯的电路
wire x=5 y=2 direction="north"
wire x=6 y=2 direction="north"
load input={x=7, y=2} light_id="TargetLight"

// 光源的电路（使用压力板控制）
pressure_plate x=1 y=3 circuit_output={x=2, y=3}
load input={x=2, y=3} light_id="LightSource"

goal x=8 y=6
```

**电路行为**：
1. 玩家踩上压力板 (1,3)
2. LightSource 点亮，发出光线向右
3. 光线被镜子 (4,3) 反射向上
4. 反射光照到比较器 (4,2)
5. 比较器向 (5,2) 注入电源
6. TargetLight 点亮

---

### 5.6 复杂谜题：多路电路

**说明**：综合示例，包含多个开关、压力板、多个灯。

```kdl
size width=11 height=8
grid_size 32
player x=1 y=1

wall (0, 0) (11, 0) (11, 8) (0, 8) (0, 0)

// ========== 灯组 ==========
light x=5 y=2 id="L1" angle="nw"
light x=8 y=4 id="L2"
light x=10 y=6 id="L3"

// ========== 主电源 ==========
emergency_battery x=1 y=3 circuit_output={x=2, y=3}

// ========== 电路分支1：L1（主开关控制）==========
wire x=2 y=3 direction="north"  // (2,3) -> (3,3)
wire x=3 y=3 direction="north"  // (3,3) -> (4,3)
wire x=4 y=3 direction="north"  // (4,3) -> (5,3)
wire x=5 y=3 direction="north"  // (5,3) -> (6,3)
// 主开关：控制是否供电
switch x=3 y=3 direction="north" on=true
// L1 的负载（angle="nw" 已自动创建，但这里我们用自定义节点）
wire x=5 y=2 direction="east"  // (5,2) -> (5,3)，连接到主干
// L1 通过 angle="nw" 监听 (5,2)

// ========== 电路分支2：L2（串联双开关）==========
wire x=6 y=3 direction="east"  // (6,3) -> (6,4)
wire x=6 y=4 direction="north"  // (6,4) -> (7,4)
switch x=7 y=4 direction="north" on=false  // SW2
wire x=8 y=4 direction="north"  // (8,4) -> (9,4)
switch x=9 y=4 direction="north" on=false  // SW3
wire x=10 y=4 direction="north"  // (10,4) -> (11,4)
// L2 负载
load input={x=8, y=4} light_id="L2"

// ========== 电路分支3：L3（压力板触发）==========
pressure_plate x=3 y=6 circuit_output={x=10, y=6}
load input={x=10, y=6} light_id="L3"

// ========== 辅助物体 ==========
crate x=2 y=6  // 可推到压力板上

goal x=10 y=7
```

**谜题逻辑**：
- **L1**：主开关控制，初始 ON，玩家可切换
- **L2**：需要 SW2 和 SW3 都打开，且主开关也要 ON
- **L3**：需要玩家或箱子压住压力板

**通关条件示例**：
假设需要所有灯都亮才能通关，玩家需要：
1. 确保主开关 ON
2. 打开 SW2 和 SW3
3. 推箱子到压力板 (3,6)

---

## 6. 复杂电路示例（多开关 + 串联门控）

```kdl
level "complex_circuit_demo" {
	size width=9 height=7
	grid_size 32
	player x=1 y=1

	grid {
		// 外墙
		wall (0, 0) (9, 0) (9, 7) (0, 7) (0, 0)

		// 电源：应急电池作为主电源
		// 注入到 (2, 3) 节点，使得 SW1 (位于 1,2 East, 连接 2,2-2,3) 能控制通往 L1(2,2) 的电力
		emergency_battery x=0 y=2 circuit_output={x=2, y=3}

		// 光源组
		light x=2 y=2 id="L1" angle="nw"   // 角落灯，自动映射到 (2,2)
		light x=5 y=3 id="L2"
		light x=7 y=5 id="L3"

		// 开关组
		// SW1: 主路控制，初始 ON
		switch x=1 y=2 direction="east" on=true

		// SW2: 串联门控，初始 OFF（截断主电路）
		switch x=4 y=3 direction="north" on=false

		// SW3: 并联支路，初始 OFF
		switch x=6 y=5 direction="west" on=false

		// 导线网络
		// 主干：从 SW1 到 SW2
		wire x=2 y=2 direction="east"
		wire x=3 y=2 direction="east"
		wire x=3 y=2 direction="south"
		wire x=3 y=3 direction="east"

		// 中段：从 SW2 到 L2
		wire x=5 y=3 direction="east"
		wire x=6 y=3 direction="east"

		// 并联支路：到 SW3
		wire x=6 y=3 direction="south"
		wire x=6 y=4 direction="south"
		wire x=6 y=5 direction="east"

		// 负载
		load input={x=2, y=2} light_id="L1"   // L1 由 SW1 直接供电（通过 angle）
		load input={x=7, y=3} light_id="L2"   // L2 需要同时打开 SW1 和 SW2
		load input={x=7, y=5} light_id="L3"   // L3 需要打开 SW1、SW2、SW3

		goal x=8 y=6
	}
}
```

**电路行为说明**：
- L1：仅 SW1 控制（主电源）。
- L2：需要 SW1 和 SW2 同时开启（串联）。
- L3：需要 SW1、SW2、SW3 全部开启（串联+并联）。

---

## 7. 常见错误与排查

### 7.1 灯不亮（最常见）

**症状**：关卡加载后，灯始终不亮。

**排查步骤**：

1. **检查是否有电源**
   - 开关 **不是** 电源，必须有 `pressure_plate`, `emergency_battery`, 或 `optical_comparator`
   - 错误示例：
     ```kdl
     switch x=2 y=2 direction="north" on=true
     wire x=3 y=2 direction="north"
     load input={x=4, y=2} light_id="L1"
     light x=4 y=2 id="L1"
     // ❌ 缺少电源，L1 永远不会亮
     ```
   - 正确示例：
     ```kdl
     emergency_battery x=1 y=2 circuit_output={x=2, y=2}  // ✅ 电源
     switch x=2 y=2 direction="north" on=true
     wire x=3 y=2 direction="north"
     load input={x=4, y=2} light_id="L1"
     light x=4 y=2 id="L1"
     ```

2. **检查电路连通性**
   - 导线必须形成连续路径：电源 → 导线 → 负载
   - 开关 OFF 会截断电路
   - 常见错误：导线坐标写错，导致断路
   ```kdl
   emergency_battery x=1 y=2 circuit_output={x=2, y=2}
   wire x=2 y=2 direction="north"  // (2,2) -> (3,2)
   wire x=4 y=2 direction="north"  // ❌ (4,2) -> (5,2)，与 (3,2) 无连接！
   ```

3. **检查负载配置**
   - `load` 的 `input` 必须是实际存在的电路节点
   - `light_id` 必须与灯的 `id` 完全匹配（区分大小写）
   ```kdl
   light x=3 y=2 id="L1"
   load input={x=3, y=2} light_id="l1"  // ❌ "l1" != "L1"
   ```

4. **检查使用 angle 时的冲突**
   - 使用 `angle` 的灯会 **自动创建** `load`，不要再手动写 `load`
   ```kdl
   light x=3 y=2 id="L1" angle="nw"
   load input={x=3, y=2} light_id="L1"  // ❌ 重复负载，可能导致冲突
   ```

---

### 7.2 开关无效

**症状**：玩家切换开关，但灯的状态不变。

**排查步骤**：

1. **检查开关是否在电路路径上**
   - 开关本身就是一条导线，必须位于电源和负载之间
   - 错误示例：
     ```kdl
     emergency_battery x=1 y=2 circuit_output={x=2, y=2}
     wire x=2 y=2 direction="north"  // (2,2) -> (3,2)
     wire x=3 y=2 direction="north"  // (3,2) -> (4,2)
     load input={x=4, y=2} light_id="L1"
     
     switch x=5 y=5 direction="north" on=true  // ❌ 开关不在电路路径上
     ```

2. **检查 direction 是否正确**
   - `direction` 决定开关创建的导线方向
   - 必须与相邻导线方向匹配
   ```kdl
   wire x=2 y=2 direction="north"  // 水平
   switch x=3 y=2 direction="east" on=true  // ❌ 竖直，无法连接
   wire x=4 y=2 direction="north"  // 水平
   ```

3. **检查初始状态**
   - 开关默认 `on=false`（OFF），如果需要初始导通，必须显式设置 `on=true`

---

### 7.3 坐标系统混淆

**症状**：元件位置不正确，或电路节点找不到。

**常见错误**：

1. **Cell 坐标与 Grid Point 坐标混淆**
   ```kdl
   light x=2 y=2 id="L1"  // Cell 坐标
   load input={x=2, y=2} light_id="L1"  // ✅ Vertex 坐标，碰巧相同
   
   wire x=2 y=2 direction="north"  // Grid Point 坐标，创建节点 (2,2) 和 (3,2)
   load input={x=2.5, y=2} light_id="L1"  // ❌ 不存在半格坐标
   ```

2. **导线端点计算错误**
   - `wire x=X y=Y direction="north"` 创建节点 `(X,Y)` 和 `(X+1,Y)`
   - `wire x=X y=Y direction="east"` 创建节点 `(X,Y)` 和 `(X,Y+1)`
   ```kdl
   wire x=2 y=2 direction="north"
   load input={x=2, y=3} light_id="L1"  // ❌ (2,3) 不是这条导线的端点
   load input={x=3, y=2} light_id="L1"  // ✅ (3,2) 是端点
   ```

---

### 7.4 电源配置错误

**症状**：电源元件不工作，电路无电。

**常见错误**：

1. **`circuit_output` 坐标无效**
   ```kdl
   emergency_battery x=1 y=2 circuit_output={x=10, y=10}
   // ❌ (10,10) 处没有电路节点，电源无效
   ```
   **解决**：确保 `circuit_output` 指向实际存在的电路节点（导线端点）

2. **压力板未被触发**
   ```kdl
   pressure_plate x=2 y=2 circuit_output={x=3, y=2}
   // 压力板需要玩家或箱子踩踏才能生效
   ```

3. **光学比较器未被照射**
   ```kdl
   optical_comparator x=4 y=2 circuit_output={x=5, y=2}
   // 比较器需要实际光线照射才能触发（电池微光无效）
   ```

---

### 7.5 语法错误

**症状**：关卡加载失败，或元件未正确解析。

**常见错误**：

1. **direction 未加引号或大小写错误**
   ```kdl
   wire x=2 y=2 direction=north  // ❌ 缺少引号
   wire x=2 y=2 direction="North"  // ❌ 大写，必须小写
   wire x=2 y=2 direction="north"  // ✅ 正确
   ```

2. **Vector2i 格式错误**
   ```kdl
   pressure_plate x=2 y=2 circuit_output=3,2  // ❌ 缺少花括号和x/y
   pressure_plate x=2 y=2 circuit_output={3, 2}  // ❌ 缺少x=和y=
   pressure_plate x=2 y=2 circuit_output={x=3, y=2}  // ✅ 正确
   ```

3. **布尔值拼写错误**
   ```kdl
   switch x=2 y=2 direction="north" on=True  // ❌ 大写
   switch x=2 y=2 direction="north" on=1  // ❌ 数字
   switch x=2 y=2 direction="north" on=true  // ✅ 正确
   ```

4. **多个元件写在同一行**
   ```kdl
   wire x=2 y=2 direction="north" wire x=3 y=2 direction="north"  // ❌
   // 必须分行：
   wire x=2 y=2 direction="north"
   wire x=3 y=2 direction="north"  // ✅
   ```

---

### 7.6 调试技巧

1. **从简单开始**：先测试最小电路（电源 → 灯），确保基础工作正常
2. **逐步添加元件**：每次添加一个元件，立即测试
3. **使用注释**：标注电路节点坐标，方便追踪
   ```kdl
   emergency_battery x=1 y=2 circuit_output={x=2, y=2}  // 节点: (2,2)
   wire x=2 y=2 direction="north"  // 节点: (2,2) -> (3,2)
   load input={x=3, y=2} light_id="L1"  // 监听: (3,2)
   ```
4. **检查控制台输出**：游戏运行时会输出电路系统的调试信息
5. **绘制电路图**：在纸上画出电路的节点和连接，更容易发现错误

---

## 8. 最佳实践

### 8.1 代码组织

- 使用注释分隔不同区域：`// ========== 电路 ==========`
- 相关元件放在一起（例如：所有开关放在一起）
- 使用有意义的 ID 名称：`id="MainLight"` 而非 `id="L1"`

### 8.2 电路设计

- **先画图后编码**：在纸上或工具中设计电路布局
- **测试每个分支**：确保每条电路路径都可以独立测试
- **避免过长链**：过多串联开关会增加调试难度
- **注释关键节点**：标注重要电路节点的坐标

### 8.3 可读性

```kdl
// ✅ 好的代码组织
// ========== 基础配置 ==========
size width=9 height=7
grid_size 32
player x=1 y=1

// ========== 墙体 ==========
wall (0, 0) (9, 0) (9, 7) (0, 7) (0, 0)

// ========== 灯光系统 ==========
light x=3 y=2 id="MainLight"
light x=6 y=4 id="SecondaryLight"

// ========== 电路 - 电源 ==========
emergency_battery x=1 y=2 circuit_output={x=2, y=2}

// ========== 电路 - 控制 ==========
switch x=3 y=2 direction="north" on=true  // 主开关

// ========== 电路 - 负载 ==========
load input={x=4, y=2} light_id="MainLight"
```

---

## 9. 进阶技巧

### 9.1 angle 的高级用法

`angle` 参数允许将灯的供电检测点精确映射到格子的四个角，用于创建紧凑的电路布局：

```kdl
// 在同一个格子的四个角创建四个独立电路节点
light x=3 y=3 id="NW" angle="nw"  // 监听 (3,3)
light x=3 y=3 id="NE" angle="ne"  // 监听 (4,3)
light x=3 y=3 id="SW" angle="sw"  // 监听 (3,4)
light x=3 y=3 id="SE" angle="se"  // 监听 (4,4)

// 可以从四个方向分别控制同一个格子的四盏灯
```

### 9.2 并联电路（OR 逻辑）

虽然开关是串联设备，但可以通过多个电源实现 OR 逻辑：

```kdl
// L1 可以由压力板1 OR 压力板2 点亮
light x=5 y=2 id="L1"

// 路径1
pressure_plate x=1 y=2 circuit_output={x=2, y=2}
wire x=2 y=2 direction="north"
wire x=3 y=2 direction="north"
wire x=4 y=2 direction="north"

// 路径2（共享终点节点）
pressure_plate x=1 y=4 circuit_output={x=2, y=4}
wire x=2 y=4 direction="north"
wire x=3 y=4 direction="north"
wire x=4 y=4 direction="north"
wire x=4 y=3 direction="north"  // 连接到 (5,3)
wire x=4 y=2 direction="east"  // 连接到 (4,3)

load input={x=5, y=2} light_id="L1"
// 任意一个压力板触发，L1 都会亮
```

### 9.3 时序电路

使用光学比较器的 `activation_duration` 创建时序逻辑：

```kdl
// 定时器：光消失后继续通电 5 秒
optical_comparator x=3 y=2 circuit_output={x=4, y=2} activation_duration=5.0

// 可以创建"延时断电"谜题：
// - 玩家用箱子遮挡光线
// - 比较器关闭，但 5 秒内电路仍然通电
// - 玩家必须在 5 秒内完成某个操作
```

---

## 10. 扩展元件参考

当前版本（v4.0）支持的所有元件：

**基础配置**：`grid_size`, `size`, `player`, `goal`/`exit`, `floor`  
**墙体**：`wall`, `thin_wall`, `white_wall`  
**视觉**：`light`/`fluo`, `mirror`  
**物理对象**：`crate`  
**电路 - 导线**：`wire`, `switch`  
**电路 - 负载**：`load`  
**电路 - 电源**：`pressure_plate`, `emergency_battery`, `optical_comparator`  
**特殊**：`mobile_conductive_plate`

**未来扩展**（尚未实现）：
- `bait`（诱饵）：AI 控制相关
- 更多电路元件...

---

## 11. 兼容性说明

### 11.1 旧格式兼容

解析器支持旧格式，但**强烈建议使用新格式**：

**旧格式（不推荐）**：
```kdl
light (3, 2) id="L1" enabled=true  // enabled 会被忽略
switch (2, 2) (3, 2) id="SW1"      // 使用坐标对
```

**新格式（推荐）**：
```kdl
light x=3 y=2 id="L1"  // 无 enabled 参数
switch x=2 y=2 direction="north" on=true  // 使用 direction + on
```

### 11.2 废弃功能

以下功能已废弃，不再支持：
- `light` 的 `enabled` 属性：灯的亮灭完全由电路控制
- `switch` 的 `circuit_output` 属性：开关不再是电源

---

## 12. 文档维护

**文档版本**：v4.0  
**最后更新**：2025-12-27  
**对应解析器**：`scripts/io/KdlLevelParser.gd`  
**文档状态**：完全自包含，无需参考其他文件即可编写 KDL 关卡

**更新日志**：
- v4.0 (2025-12-27): 完全重写，添加详细的属性说明、示例、错误排查、最佳实践
- v3.0 (2025-12-25): 更新开关机制，移除电源属性
- v2.x: 早期版本
