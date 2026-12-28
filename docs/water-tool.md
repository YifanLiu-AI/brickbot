# 两个人怎样照着同一份图纸搭出一只杯子？

[下载离线手册](https://github.com/YifanLiu-AI/brickbot/raw/refs/heads/main/examples/WaterTool.html) · [零件清单 CSV](../reference/water-tool/bom.csv) · [LDraw 模型](../reference/water-tool/model.mpd) · [查看九步原图](../reference/water-tool/steps-contact-sheet.png) · [返回首页](../README.md)

一个人设计了一只两边带握持耳的杯子，希望它能一次取 500 mL 水。另一个人只有手边的积木和一台电脑，想知道还缺什么、从哪里开始、每个接缝应该朝哪边。

![双耳杯成品、握持板和俯视图](guide.svg)

把 [WaterTool.html](../examples/WaterTool.html) 保存到电脑上，打开后可以离线清点零件和查看步骤。

## 先把备料说清楚

备料时按零件编号和颜色分别清点。桌上的深灰长砖多出来一块，不会让浅灰长砖少买一块。把已有数量填在清单里，可以打印完整清单，也可以只导出缺少的编号、颜色和数量。更改数量后，搭建进度不变。

**验收**　先用空清单检查总数 65 件。按表备齐，唯独米色 `3035` 少一块。下载的 CSV 表头应为 `part,color,quantity`，仅有一行 `3035,19,1`。补齐后，页面显示全部备齐并停用缺件导出。

## 搭到中间也能接着来

先看成品，再按步骤加零件。旧层淡化，本步保留原色。点选某一款可以只突出它的摆放位置。俯视图用来对齐凸点，立体图用来检查层高。完成一步后可以继续，也能撤销勾选。进度保存在当前浏览器，禁止本地存储时仅在当前页面内保留。

**验收**　第 1 步放一块板，其余八步各加八件。第 8 步两块握持板的内边与内壁齐平，向外各伸出 16 mm。第 9 步压上最后一圈砖。两次切换视角不改变库存或步骤编号。

## 算一遍杯子有多深

按 [尺寸和测量记录](../reference/water-tool/capacity.json) 计算内腔空间。杯底的 144 个凸点已经占去约 4.169 mL。滑块从 50 mL 开始，此时水面高过凸点，可以扣除完整的凸点体积。

**验收**　内腔尺寸为 96 × 96 × 70.4 mm，可用几何容积约 644.637 mL。500 mL 对应 54.7 mm 水深。选择 700 mL 时，图示水位到杯口为止，并提示超过容积约 55.4 mL。实际密封和提起承载需要另做物理试验。

## 图纸从哪里来

[生成器](../scripts/build_guide.py) 用 [装配位置](../reference/water-tool/assembly.json) 和 [分步记录](../reference/water-tool/steps.json) 画出矩形零件的投影，把 [零件表](../reference/water-tool/bom.json) 与 [CSV](../reference/water-tool/bom.csv) 及 [验收结果](../reference/water-tool/validation.json) 逐项对照。数量、层次、轮廓或容积不一致时，构建应指出偏差，保留原有手册。

当前手册只描述这款双耳杯。自定义模型沿用 [引擎](engine.md) 的建模、验证和导出接口，避免套用本例专属的步骤说明或容量假设。
