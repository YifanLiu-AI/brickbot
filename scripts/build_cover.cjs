// Render the same two views as the booklet into a GitHub-friendly SVG.
const fs = require("node:fs");
const path = require("node:path");
const { picture } = require("../guide/draw.js");

const root = path.resolve(__dirname, "..");
const page = fs.readFileSync(path.join(root, "examples/WaterTool.html"), "utf8");
const data = JSON.parse(page.match(/id="design">([^<]*)<\/script>/)[1]);
const target = path.join(root, "docs/guide.svg");

function view(x, y, w, h, step, plan) {
  const image = picture(data, step, plan);
  const graphic = image.svg.replace(/<title>[^<]*<\/title>/g, "");
  return '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
    '" viewBox="' + image.viewBox + '">' + graphic + "</svg>";
}
const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="410" viewBox="0 0 1120 410" role="img" aria-labelledby="title desc">
<title id="title">双耳取水杯 · 65 件，9 个步骤</title>
<desc id="desc">左侧是完整模型，中间展示第 8 步的两块米色握持板，右侧是同一步的俯视图。</desc>
<rect width="1120" height="410" rx="18" fill="#f3f7f3"/>
<path stroke="#cfddd6" d="M390 34V376M808 34V376"/>
<g fill="#254d47" text-anchor="middle" font-family="system-ui,sans-serif" font-size="17" font-weight="600">
<text x="195" y="370">成品 · 65 件</text>
<text x="598" y="370">第 8 步 · 夹入握持耳</text>
<text x="964" y="370">俯视 · 每侧露两排</text>
</g>
` + view(12, 25, 366, 310, 0, false) + "\n" +
    view(407, 25, 385, 310, 8, false) + "\n" +
    view(835, 28, 258, 303, 8, true) + "\n</svg>\n";

if (process.argv.includes("--check")) {
  if (fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n") !== cover)
    throw Error("Run node scripts/build_cover.cjs after rebuilding WaterTool.html");
} else {
  fs.writeFileSync(target, cover);
}
