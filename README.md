# brickbot

**把一盒散装积木搭成一只双耳杯。** 先清点手头的砖，导出缺件清单，再按图一层层搭。想做自己的设计，也可以用 Python 检查连接和碰撞，导出别人能接着搭的图纸。

[![Build guide](https://github.com/YifanLiu-AI/brickbot/actions/workflows/guide.yml/badge.svg)](https://github.com/YifanLiu-AI/brickbot/actions/workflows/guide.yml) [![65 件积木，9 个步骤](docs/badges/guide.svg)](reference/water-tool/instructions.md) [![Python 3.11+](docs/badges/python.svg)](pyproject.toml) [![代码采用 MIT](docs/badges/license.svg)](LICENSE)

**[下载离线搭建手册](https://github.com/YifanLiu-AI/brickbot/raw/refs/heads/main/examples/WaterTool.html)** · [零件清单 CSV](reference/water-tool/bom.csv) · [九步图解](reference/water-tool/steps-contact-sheet.png) · [LDraw 模型](reference/water-tool/model.mpd)

[![双耳取水杯成品、第 8 步浅色旧件与新加的两块握持板，以及握持板的俯视位置](docs/guide.svg)](examples/WaterTool.html)

## 先搭一只杯子

把 `WaterTool.html` 保存到电脑，双击打开。手册内置图纸和计算器，可以断网使用。

1. **清点零件。** 对着桌上的积木填写已有数量。比如只找到一块米色 `3035`，另一块就会留在缺件清单里。可以下载 CSV，或打印整份备料表。
2. **看图搭建。** 切到第 8 步，点选 `4 × 8 板`。两块握持板会变绿，俯视图可以数出每侧露在外面的两排凸点。按「完成本步」记录进度。
3. **估算容量。** 把滑块拨到 500 mL，水深约 54.7 mm，距杯口约 15.7 mm。计算假设接缝不漏水，实物的密封性和握持强度仍需实测。

手册按编号和颜色分开清点。完整模型用浅灰 25 件、深灰 38 件、米色 2 件。浏览器允许本地存储时，重新打开同一份文件可以接着搭。

| LDraw 编号 | 零件 | 浅灰 71 | 深灰 72 | 米色 19 |
|---|---|---:|---:|---:|
| 91405 | 16 × 16 板 | 1 | — | — |
| 2456 | 2 × 6 砖 | 12 | 16 | — |
| 3007 | 2 × 8 砖 | 12 | 16 | — |
| 2445 | 2 × 12 板 | — | 2 | — |
| 3020 | 2 × 4 板 | — | 4 | — |
| 3035 | 4 × 8 板 | — | — | 2 |

[成品原图](reference/water-tool/finished.png) · [内腔剖视](reference/water-tool/cutaway.png) · [第 8 步零件](reference/water-tool/step-parts/008.png) · [容量数据](reference/water-tool/capacity.json)

## 复查这份图纸

检出仓库后，在根目录运行。第一条命令只用 Python 3.11+ 标准库。它核对零件表、装配位置、每步依赖和容量，再检查网页是否与源文件一致。

```bash
python3 scripts/build_guide.py --check
```

预期输出为 `WaterTool.html OK · 65 pieces · 9 steps · 644.637 mL`。

修改手册后，用 Python 和 Node.js 24 重建页面并跑测试。无需安装 npm 包或下载 LDraw 完整库。

```bash
python3 scripts/build_guide.py
node scripts/build_cover.cjs
python3 -B -m unittest discover -s tests -p test_guide.py -v
node --test tests/guide.test.cjs
```

## 设计自己的模型

装好 [uv](https://docs.astral.sh/uv/)，在仓库根目录运行下面两行。首次使用会安装引擎依赖。`3001` 是一块 2 × 4 砖，返回的 `grid` 给出可选的行列范围。

```sh
uv sync
echo '{"op":"describe","part":"3001"}' | uv run brickbot
```

从一块底板开始，选一个已存在的凸点和新砖底部的对应位置。下面的例子用 `uv run python` 执行，会把零件清单、模型与步骤写到 `output/`。

```python
from brick_engine import Engine

engine = Engine()
model = engine.root("91405", id="base")
engine.add(
    model, part="3001", id="wall", color=7,
    target="base", target_stud=[2, 2], anchor=[0, 0], rotation=0,
)
assert engine.validate(model)["status"] == "pass"
engine.export(model, "output")
```

引擎按 LDraw 几何提取接口。当前快照覆盖 [109 件矩形零件](evidence/coverage.json)，其中 94 件验证完整，15 件仍有待确认的接口或几何条件。网页手册针对双耳杯设计。自己的模型可以查看引擎输出的 `instructions.md`、`bom.csv` 和 `model.mpd`。

| 想继续做什么 | 从哪里开始 |
|---|---|
| 理解局部坐标、验证结果和 CLI 参数 | [引擎指南](docs/engine.md) |
| 让编程助手逐件装配 | [工具使用说明](SKILL.md) · [DSH 插件](plugin/README.md) |
| 了解手册的使用场景与验收方法 | [产品需求](docs/PRD.md) |
| 改图纸或页面 | [模型数据](reference/water-tool/) · [参考模型生成器](scripts/build_reference.py) · [手册源文件](guide/) |

## 许可

brickbot 与 LEGO 官方无隶属关系。代码采用 [MIT](LICENSE)。LDraw 来源和派生几何按[零件目录](src/brick_engine/data/catalog.json)记录各自的作者和许可，见 [CAlicense](src/brick_engine/data/ldraw/CAlicense.txt) 和 [CAlicense4](src/brick_engine/data/ldraw/CAlicense4.txt)。
