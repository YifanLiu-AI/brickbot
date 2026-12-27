# 从一块砖到一份装配说明

[首页](../README.md) · [命令行完整示例](../SKILL.md) · [插件工具](../plugin/README.md)

## 找到连接点

使用 Python 3.11+。在完整仓库根目录执行 `uv sync`，命令行入口为 `uv run brickbot`，兼容旧名 `brick-engine`。如果要单独安装工具，可以在仓库根目录执行 `uv tool install .`。

```sh
echo '{"op":"search","query":"Brick 2 x 4"}' | uv run brickbot
echo '{"op":"describe","part":"3001","compact":false}' | uv run brickbot
```

`grid:[column,row]` 以局部最小 X、最小 Z 一侧的凸点中心为原点，从零开始。列沿 +X，行沿 +Z，相邻点相距 20 LDU（8 mm）。LDraw 的 +Y 朝下，1 LDU 等于 0.4 mm。按 `grid.column_range`、`grid.row_range` 选择坐标，范围包括端点。零件名称里的尺寸顺序未必等于局部 X、Z 的顺序。

两块同型号的 `3001` 不旋转、齐边叠放，用 `target_stud:[0,0]` 和 `anchor:[0,0]`。旧接口 `s0` 和 `a0` 的遍历顺序不同，直接配对会错开三列一行。旋转以新件的局部网格为准。不同尺寸的件选相同网格，可以对齐靠近局部原点的凸点。

## 一次命令怎样传递装配状态

命令从标准输入或 `--input request.json` 读取一个 JSON 对象，标准输出返回一个 JSON 对象。`root` 和成功的 `add` 会给出 `assembly`，下一次请求应传入这一份更新后的装配。`propose` 只解位姿。`add` 另查实体碰撞和竖直插入路径，失败时保留原装配。最后对全模型运行 `validate`。

| 操作 | 关键字段 |
|---|---|
| `catalog`、`search` | `category`，或 `query`、`limit` |
| `describe` | `part`、`compact`。超过 64 个接口时默认精简，指定 `false` 可展开 |
| `root` | `part`、`id`、`color` |
| `propose`、`add` | `assembly`、`part`、`target`、`target_stud`、`anchor`、`rotation`、`id`、`structure`、`color` |
| `validate`、`order` | `assembly` |
| `export` | `assembly`、`directory` |

旧字段 `target_interface` 和 `interface` 仍可使用。同时传入网格与序号时，两者应指向同一接口。网格范围内没有经过验证的接口也会返回 `E_INTERFACE`。

| 单次 CLI 退出码 | 如何处理 |
|---|---|
| 0 | 操作通过 |
| 2 | 核对 JSON、字段、实例编号、网格与序号 |
| 3、4 | 核对零件、目标或接口是否存在 |
| 5 | 核对接口类型、方向与旋转角度 |
| 6 | 检查碰撞及整体验证中的 `issues` |
| 7、8 | 检查支撑、地面、插入路径与顺序依赖 |
| 10 | 证据有限，结果为 `unknown`，需要单独确认 |

## 把设计交给另一个人

`order.steps` 保留逐件先后顺序和 `depends_on`。`order.grouped_steps` 把同一依赖层、同一高度的件合为一步。组内各件仍要分别装到下方支撑上。

`export` 输出装配记录、零件清单、`instructions.md`、`steps.json`、LDR、MPD 和 `scene.json`。先核对 `validation.json`。`scene.steps` 是分组步骤，`scene.piece_steps` 是逐件步骤。若用 Three.js 显示网格，要把 LDraw 向下的 +Y 转换为显示坐标。

[双耳杯的参考设计](../scripts/build_reference.py) 通过连接接口逐次装配。完整模型的原始投影图可看 [顶部视角](../reference/water-tool/top-45.png)、[正面](../reference/water-tool/front.png) 和 [底部](../reference/water-tool/bottom.png)。本例几何估算与 [DSH 历史示例](../evidence/v0.2.2/README.md) 属于不同设计，各有独立的零件表和步骤。

## 多次操作与插件

`uv run brickbot --serve` 接收逐行 JSON。常驻进程复用零件目录，装配以 `assembly_id` 标识。默认状态目录为 `.brickbot/`，也可用 `--state-directory` 指定。需要批量添加、整组失败回滚、重启后继续时，可参考 [DSH 的 11 个工具](../plugin/README.md)。

## 验证范围

[目录快照](../evidence/coverage.json) 收录砖、板、光面板和底板共 109 件，106 件提取到了接口，合计 13,327 个接口。其中 94 件验证完整，剩余 15 件的具体原因见 `unknown_reasons`。

引擎递归读取 LDraw 原语和三角面。底部接口需要截面空腔及接触证据。碰撞计算保留空腔、壁厚与底管，沿竖直方向检查插入路径。支持绕 Y 轴按 90° 旋转的刚性矩形件。接触约束能描述就位后的自由度，夹持力、弹性、承载与水密性要另行测量。

引擎源码位于 [src/brick_engine](../src/brick_engine/)。要运行原有几何测试，可在完整仓库安装开发依赖后执行 `uv run --with pytest python -m pytest tests/test_core.py -q`。参考模型生成脚本会写入 `reference/water-tool/`，只复查现有样例时请用 `python3 scripts/build_guide.py --check`。
