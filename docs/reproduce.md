# 复现装配、导出和插件调用

[回到首页](../README.md) · [局部网格与错误码](engine.md) · [零件目录覆盖情况](../evidence/coverage.json)

## 环境

从完整仓库根目录开始。包内已有 109 种零件的目录、三角网格和 LDraw 递归依赖，日常建模与测试无需下载完整零件库。

```sh
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e . pytest Pillow
.venv/bin/python -m pytest -q -rs tests
```

[pyproject.toml](../pyproject.toml) 规定 Python 3.11+ 和引擎依赖。渲染测试还使用 Pillow。旧版 DSH 小装配的测试在缺少历史记录时会显示跳过。仓库中的 [0.2.2 交付模型](../evidence/v0.2.2/delivery/assembly.json)有单独的几何回归测试，不需要模型服务。

## 验证一份导出

```sh
.venv/bin/python examples/bridge.py bridge-output
.venv/bin/python - <<'PY'
import json
from pathlib import Path
from brick_engine import Engine

folder = Path("bridge-output")
model = json.loads((folder / "assembly.json").read_text())
check = Engine().validate(model)
assert check["status"] == "pass", check["geometry"]
print(len(model["instances"]), len(check["connections"]))
print([step["add"] for step in check["order"]["grouped_steps"]])
print({c["lower"] for c in check["connections"] if c["upper"] == "deck"})
PY
```

应当看到 4 件、16 处连接和 3 个步骤。最后一行列出 `left` 和 `right`，说明桥面两端都有支撑。重复运行请另选空闲的输出路径。

首页的[三步图](bridge.png)使用[项目渲染器](../scripts/render_reference.py)绘制。要从刚导出的真实网格重现它，可以在同一个目录继续执行。

```sh
.venv/bin/python - <<'PY'
from pathlib import Path
import json
from PIL import Image
from scripts.render_reference import Renderer

scene = json.loads(Path("bridge-output/scene.json").read_text())
renderer = Renderer(scene)
sheet = Image.new("RGB", (2160, 490), (249, 249, 249))
installed = []
for i, step in enumerate(scene["steps"]):
    installed.extend(step["add"])
    view = renderer.render(installed, 720, 490, az=-63, el=23)
    sheet.paste(view, (i * 720, 0))
sheet.save("bridge-output/bridge.png")
PY
```

## 本地检查 DSH 插件

安装 Node.js 后运行插件检查。指定解释器可直接使用本项目的引擎。测试在本地注册并调用全部 11 个工具，启动一个 Python 进程，检查并发排队、姿态预览、批量回滚、模型验证、分组、导出和取消。

```sh
export BRICK_ENGINE_PYTHON="$PWD/.venv/bin/python"
node scripts/check_packed_plugin.mjs
```

也可以测试 npm 实际打包的插件入口。

```sh
dest="$(mktemp -d)"
npm pack ./plugin --ignore-scripts --pack-destination "$dest"
tar -xzf "$dest"/dsh-plugin-brickbot-*.tgz -C "$dest"
BRICKBOT_PLUGIN="$dest/package/index.mjs" node scripts/check_packed_plugin.mjs
```

这里不连接 DSH 的模型渠道。历史的 DSH 调用与交付物可在[验收记录](../evidence/v0.2.2/README.md)中查看。

## 检查参考案例

```sh
.venv/bin/python scripts/build_guide.py --check
node scripts/build_cover.cjs --check
node --test tests/guide.test.cjs
```

[65 件示例](water-tool.md)的离线页面应与装配记录、零件表、9 组步骤、容量和投影图一致。若要从零重建，请在单独的工作副本里运行 [build_reference.py](../scripts/build_reference.py)。它会重新写入 `reference/water-tool/`。生成全部投影和中文图注还需运行 [render_reference.py](../scripts/render_reference.py)，图注使用 macOS 的华文黑体。

## 构建 Python 分发包

```sh
uv build --out-dir dist
```

安装新 wheel 后，可在完整的仓库副本中用对应的 Python 执行 `python -I scripts/check_installed.py`。检查脚本会验证包内零件、接口、碰撞、导出、65 件装配及真实网格，并在 `evidence/` 下记录输出。

只有更新 LDraw 快照才需要 [build_library.py](../scripts/build_library.py)。若缺少 `reference/official.zip`，它将下载官方完整库、解压并重建项目的零件数据。请在独立工作副本里处理该步骤，并复核覆盖率与原许可。
