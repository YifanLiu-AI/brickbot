"use strict";

// Orthographic views of the reference footprints, in stud pitches and LDU.
// Each row is top, left, right, stud, outline. Old layers fade in step mode.
const BrickDraw = (() => {
  const palette = {
    19: ["#efd8a1", "#d4b172", "#b38a47", "#ffe8b6", "#775321"],
    71: ["#c2cbd1", "#a4afb6", "#8b979f", "#dce2e6", "#53636c"],
    72: ["#77858a", "#5e6c70", "#455356", "#99a6aa", "#334344"],
    old: ["#e5eae8", "#d7dfdc", "#c8d2cf", "#f2f5f4", "#adbdb7"],
    active: ["#21ba91", "#079772", "#007559", "#84f1cb", "#004936"]
  };

  function order(pieces) {
    // When two faces share the same projected x range, paint the box
    // further away first. Centre-depth sorting breaks for long corner bricks.
    const left = p => p.x - p.z - p.d;
    const right = p => p.x + p.w - p.z;
    const behind = (a, b) => right(a) > left(b) && left(a) < right(b) &&
      (a.x + a.w <= b.x || a.z + a.d <= b.z);
    const rest = [...pieces], sorted = [];
    while (rest.length) {
      const idx = rest.findIndex(p => !rest.some(q => behind(q, p)));
      if (idx < 0) throw new Error("同层投影顺序有误");
      sorted.push(rest.splice(idx, 1)[0]);
    }
    return sorted;
  }

  const position = (x, z, h, plan) =>
    plan ? [x * 28, z * 28] : [(x - z) * 19, (x + z) * 10 - h * 1.16];

  function picture(data, current = 0, plan = false, focus = -1) {
    const count = current || data.steps.length;
    const layers = data.steps.slice(0, count);
    const top = layers[count - 1].height;
    const pictures = [];
    const viewBox = plan ? "-259 -302 518 604" :
      [-348, -196 - top * 1.16, 696, 398 + top * 1.16].join(" ");
    function poly(points, fill) {
      const corners = points.map(([x, z, h]) => position(x, z, h, plan).join(",")).join(" ");
      pictures.push('<polygon fill="' + fill + '" points="' + corners + '"/>');
    }
    const point = (x, z, h) => [x, z, h];
    for (let layer = 0; layer < count; layer++) {
      const { height: h, pieces } = layers[layer];
      const base = layer > 0 ? layers[layer - 1].height : -8;
      const covers = layers[layer + 1]?.pieces || [];
      for (const piece of order(pieces)) {
        const { sku, x, z, w, d } = piece, row = data.rows[sku];
        let shade = row.color;
        if (current > 0 && layer < current - 1) shade = "old";
        else if (focus >= 0) shade = sku === focus ? "active" : "old";
        const [surface, light, dark, stud, ink] = palette[shade];
        pictures.push('<g stroke="' + ink + '" stroke-width="1.08" stroke-linejoin="round"><title>' +
          row.label + " · " + row.part + " · " + row.tone + " " + row.color + "</title>");
        const a = point(x, z, h), b = point(x + w, z, h);
        const c = point(x + w, z + d, h), e = point(x, z + d, h);
        if (!plan) {
          const foot = point(x + w, z + d, base);
          poly([e, c, foot, point(x, z + d, base)], light);
          poly([b, c, foot, point(x + w, z, base)], dark);
        }
        poly([a, b, c, e], surface);
        // The next layer suppresses any covered studs.
        for (let i = x; i < x + w; i++) {
          for (let k = z; k < z + d; k++) {
            if (covers.some(p => i >= p.x && i < p.x + p.w && k >= p.z && k < p.z + p.d)) continue;
            const [u, v] = position(i + 0.5, k + 0.5, h, plan);
            if (!plan) {
              pictures.push('<ellipse cx="' + u + '" cy="' + v + '" rx="8" ry="4.2" fill="' + dark + '"/>');
            }
            pictures.push('<ellipse cx="' + u + '" cy="' + (plan ? v : v - 3.4) +
              '" rx="8" ry="' + (plan ? 8 : 4.2) + '" fill="' + stud + '"/>');
          }
        }
        pictures.push("</g>");
      }
    }
    return { viewBox, svg: pictures.join("") };
  }
  return { picture };
})();
if (typeof module !== "undefined") module.exports = BrickDraw;
