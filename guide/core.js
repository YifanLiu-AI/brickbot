"use strict";

// One inventory row per (LDraw part, colour), even if it occurs in many steps.
const Brickbook = (() => {
  function stockCount(value) {
    const raw = String(value).trim();
    if (raw === "") return 0;
    return /^\d{1,7}$/.test(raw) ? Number(raw) : null;
  }

  function inventory(rows, stock) {
    const items = rows.map((row, i) => {
      const own = stockCount(stock[i] ?? 0);
      if (own === null) throw new RangeError("库存需要填写非负整数");
      return { ...row, own, need: Math.max(0, row.quantity - own) };
    });
    const total = items.reduce((n, row) => n + row.quantity, 0);
    const missing = items.reduce((n, row) => n + row.need, 0);
    return { items, total, missing, ready: total - missing };
  }

  function shortageCSV(items) {
    // The build step admits only numeric IDs and colour codes.
    const lines = ["part,color,quantity"];
    for (const { part, color, need } of items) {
      if (need > 0) lines.push([part, color, need].join(","));
    }
    return lines.join("\r\n") + "\r\n";
  }

  function stepParts(step) {
    const counts = new Map();
    for (const piece of step.pieces) {
      counts.set(piece.sku, 1 + (counts.get(piece.sku) || 0));
    }
    return Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);
  }

  function level(cap, ml) {
    // The 50 mL minimum keeps the surface above the 1.6 mm studs.
    if (!Number.isFinite(ml) || ml < 50 || ml > 700) {
      throw new RangeError("请选择 50 到 700 mL");
    }
    const [width, length, height] = cap.interior_mm;
    const area = width * length;
    const displacement = cap.base_studs_displacement_ml;
    const limit = area * height / 1000 - displacement;
    const depth = Math.min(height, (ml + displacement) * 1000 / area);
    return { limit, depth, headroom: height - depth, overflow: Math.max(0, ml - limit) };
  }

  function restore(data, saved) {
    const rows = data.rows, steps = data.steps;
    const current = saved?.current;
    const target = saved?.target;
    return {
      current: Number.isInteger(current) && current >= 0 && current <= steps.length ? current : 0,
      target: Number.isInteger(target) && target >= 50 && target <= 700 && target % 10 === 0
        ? target : data.capacity.target_ml,
      done: steps.map((_, i) => saved?.done?.[i] === true),
      stock: rows.map((_, i) => stockCount(saved?.stock?.[i] ?? 0) ?? 0),
      plan: saved?.plan === true
    };
  }

  return { stockCount, inventory, shortageCSV, stepParts, level, restore };
})();

if (typeof module !== "undefined") module.exports = Brickbook;
