# brickbot

**用代码搭积木，检查它能不能按顺序装起来，再导出别人可以照着搭的 LDraw 模型和说明书。**

[![装配引擎](https://github.com/YifanLiu-AI/brickbot/actions/workflows/engine.yml/badge.svg)](https://github.com/YifanLiu-AI/brickbot/actions/workflows/engine.yml) [![Python 3.11+](docs/badges/python.svg)](pyproject.toml) [![示例手册检查](https://github.com/YifanLiu-AI/brickbot/actions/workflows/guide.yml/badge.svg)](https://github.com/YifanLiu-AI/brickbot/actions/workflows/guide.yml) [![MIT](docs/badges/license.svg)](LICENSE)

[Python 和 JSON 命令](docs/engine.md) · [DSH 插件](plugin/README.md) · [助手技能](SKILL.md) · [复现与测试](docs/reproduce.md)

![从灰色底板到两座桥墩，再到横跨两端的黄色桥面。三张图按引擎输出的装配顺序渲染。](docs/bridge.png)

比如这座小桥，放好底板和两座桥墩，只需告诉 brickbot 桥面左端扣在哪个凸点。它会算出整块板的位置，找到右端的支撑，并检查下压安装时会不会被其他零件挡住。

Python、命令行和 DSH 插件共用同一个[装配引擎](src/brick_engine/engine.py)。仓库内置 **109 种矩形砖、板、光面板和底板**，附带对应的 LDraw 源文件、网格和连接点数据。

## 第一次搭建

在仓库根目录安装 Python 包。下面用 uv 建一个独立环境。

```sh
git clone https://github.com/YifanLiu-AI/brickbot.git
cd brickbot
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e .
.venv/bin/python examples/bridge.py bridge-output
```

[小桥示例](examples/bridge.py) 会在新目录 `bridge-output/` 里写出模型、零件表和装配说明。预期结果是 `pass`、4 件、16 处连接，按底板、两座桥墩、桥面分成 3 步。用支持 LDraw 的软件打开 `model.mpd`，或直接查看 `instructions.md`。

只想用命令行，也可以在已安装 uv 的环境里直接查询零件。

```sh
echo '{"op":"search","query":"Brick 2x4"}' | uvx git+https://github.com/YifanLiu-AI/brickbot
```

## 设计自己的模型

从目录里查找合适的砖，再用 `describe` 查看局部网格。下面用 `3035` 底板、两块 `3003` 和一块 `3034` 搭出图里的桥。

```python
from brick_engine import Engine

engine = Engine()
model = engine.root("3035", id="base", color=71)

for name, column in [("left", 0), ("right", 6)]:
    engine.add(model, part="3003", id=name, color=4,
               target="base", target_stud=[column, 1], anchor=[0, 0])

engine.add(model, part="3034", id="deck", color=14,
           target="left", target_stud=[0, 0], anchor=[0, 0])

check = engine.validate(model)
if check["status"] == "pass":
    engine.export(model, "my-bridge")
else:
    print(check["geometry"]["issues"])
```

- `target_stud` 选已装零件的凸点，`anchor` 选新件底部的接收点，两者都按各自旋转前的局部 `[列, 行]` 编号，从 0 开始。相邻凸点中心相距 8 mm。
- `propose` 预览位置，`add` 检查实体碰撞和竖直插入路径后再安装。试着把右侧桥墩也放在第 0 列，会得到 `E_COLLISION`，已装好的部分保持原样。
- `validate` 检查整套模型的支撑、接口、碰撞和安装顺序。`order` 同时给出逐件依赖和分组步骤。

## 接入自己的工具

### JSON 命令行

```sh
echo '{"op":"catalog","category":"Brick"}' | .venv/bin/brickbot
echo '{"op":"describe","part":"3001.dat","compact":true}' | .venv/bin/brickbot
.venv/bin/brickbot --serve --state-directory .brickbot
```

单次命令从标准输入或 `--input` 读一个 JSON 对象。把 `root` 或 `add` 返回的 `assembly` 传给下一次操作。旧命令名 `brick-engine` 仍可用。

常驻模式每行接收一条 JSON 请求。先输入 `{"op":"root","part":"3035"}`，之后通过返回的 `assembly_id` 继续搭建。状态保存在指定目录，重启后可以用 `get` 继续。

### DSH 插件和助手技能

[DSH 插件](plugin/README.md) 提供 11 个工具。安装 `npx jsr add @shiyi/brickbot` 后，将 `index.mjs` 加入 DSH 的插件配置。要使用当前检出的引擎，启动 DSH 前执行 `export BRICK_ENGINE_PYTHON="$PWD/.venv/bin/python"`。

先用 `lego_catalog` 和 `lego_describe` 选件，再用 `lego_root` 创建模型。`lego_add_batch` 能把一层砖按顺序装好，其中任何一件失败，整批回滚并返回失败位置。`lego_validate` 和 `lego_order` 用来复核，`lego_export` 在几何验收通过后交付图纸。[SKILL.md](SKILL.md) 提供助手可直接照着执行的完整流程。

## 导出物

| 文件 | 用途 |
| --- | --- |
| `model.mpd`、`model.ldr` | 自包含的 LDraw 模型和引用零件库的模型，均带 `0 STEP` 分步标记 |
| `bom.csv`、`bom.json` | 按零件编号和颜色统计数量 |
| `instructions.md`、`steps.json` | 分步说明、每步新增件和逐件装配依赖 |
| `assembly.json`、`validation.json` | 实例、连接、几何检查和待核实项 |
| `scene.json` | 供渲染器使用的三角网格、边线、颜色、位姿和步骤 |

引擎目前支持矩形件绕 Y 轴以 90° 为单位旋转、沿竖直方向安装。[目录记录](evidence/coverage.json)中 94 种零件完整通过验证，15 种标记为 `unknown`。几何检查能发现干涉、悬空和顺序冲突，夹持力、承重和防水性仍需实物测试。

## 更大的例子

[双耳取水杯](docs/water-tool.md) 演示了 65 件积木如何分成 9 步，交错搭墙并夹住两块握持板。下载[离线搭建手册](https://github.com/YifanLiu-AI/brickbot/raw/refs/heads/main/examples/WaterTool.html)可以清点手头的砖、导出缺件清单，或逐步查看新增零件。另有一份[通过 DSH 完成的独立设计](evidence/v0.2.2/README.md)，共 40 件、6 步。

[产品说明](docs/PRD.md) · [装配规则与错误码](docs/engine.md) · [代码采用 MIT 许可](LICENSE)。LDraw 文件与衍生几何沿用各自的原始许可。brickbot 由社区独立维护，与 LEGO 官方无隶属关系。
