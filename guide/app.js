"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const data = JSON.parse($("design").textContent);
  const { rows, steps, capacity } = data;
  const key = "brickbot.water." + data.revision;
  const total = rows.reduce((n, row) => n + row.quantity, 0);
  const text = (id, value) => { $(id).textContent = value; };
  const pressed = (el, value) => el.setAttribute("aria-pressed", String(value));
  let saved = null, selected = -1;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* optional */ }
  const state = Brickbook.restore(data, saved);

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      text("saved", "已保存在此浏览器");
    } catch {
      text("saved", "仅在本页保留进度");
    }
  }

  function changeTab(tab) {
    for (const button of document.querySelectorAll("[data-tab]")) {
      const active = tab === button.dataset.tab;
      pressed(button, active);
      $(button.dataset.tab).hidden = !active;
    }
  }
  for (const button of document.querySelectorAll("[data-tab]")) {
    button.onclick = () => changeTab(button.dataset.tab);
  }
  $("to-parts").onclick = () => changeTab("parts");
  $("to-build").onclick = () => changeTab("build");
  $("print").onclick = () => window.print();
  text("facts", total + " 件积木　·　" + steps.length + " 个步骤　·　目标 " + capacity.target_ml + " mL");

  function sample(row) {
    return '<span class="sample c' + row.color + '" aria-hidden="true"></span>';
  }
  function partName(row) {
    return "<span>" + row.label + "<small>" + row.part + " · " + row.tone + " " + row.color + "</small></span>";
  }

  function draw() {
    const { current, plan } = state;
    const geometry = BrickDraw.picture(data, current, plan, selected);
    const model = $("model");
    model.setAttribute("viewBox", geometry.viewBox);
    model.innerHTML = geometry.svg;
    const caption = current ? "第 " + current + " 步 · " + steps[current - 1].title : "成品预览";
    text("drawing-caption", caption);
    model.setAttribute("aria-label", caption + (plan ? "俯视图" : "立体图"));
    text("drawing-key", selected >= 0 ? "绿色为选中的 " + rows[selected].part + " · 再点一次取消"
      : current > 1 ? "浅色为已搭好的部分 · 点选本步零件查看位置"
        : current === 1 ? "底板凸点朝上 · 每边 16 个凸点" : "切换俯视图，看看两侧握持耳的位置");
    pressed($("iso"), !plan);
    pressed($("plan"), plan);
    for (const b of $("step-parts").querySelectorAll("button")) {
      pressed(b, Number(b.dataset.sku) === selected);
    }
  }

  const stepButtons = Array.from({ length: steps.length + 1 }, (_, i) => {
    const button = document.createElement("button");
    button.textContent = i || "成品";
    button.onclick = () => go(i);
    $("steps").append(button);
    return button;
  });

  function go(current) {
    state.current = current;
    selected = -1;
    const count = state.done.filter(Boolean).length;
    const all = count === steps.length;
    for (const [i, b] of stepButtons.entries()) {
      const done = i > 0 && state.done[i - 1];
      b.classList.toggle("complete", done);
      pressed(b, i === current);
      b.setAttribute("aria-label", i ? "第 " + i + " 步" + (done ? "，已搭好" : "") : "成品预览");
    }
    text("progress-label", "已搭好 " + count + " / " + steps.length + " 步");
    $("progress").max = steps.length;
    $("progress").value = count;
    $("clear-progress").disabled = count === 0;
    $("paging").hidden = !current;
    $("previous").disabled = current <= 1;
    $("next").disabled = current === steps.length;
    const list = $("step-parts");
    list.replaceChildren();
    if (current === 0) {
      text("title", all ? "九步搭完了" : "从一块底板开始");
      text("instruction", all ? "对照俯视图，确认两块握持板向外各露两排凸点，再检查四条杯壁是否齐平。"
        : "搭六层交错的杯壁，夹入两个握持耳，再加一圈砖收口。你可以先清点手边的积木，或直接跟图搭建。");
      text("summary", "按颜色准备");
      const colors = [...new Set(rows.map(r => r.color))];
      for (const color of colors) {
        const same = rows.filter(r => r.color === color);
        const n = same.reduce((sum, r) => sum + r.quantity, 0);
        const box = document.createElement("div");
        box.className = "part-summary";
        box.innerHTML = sample(same[0]) + "<span>" + same[0].tone + " " + color +
          "</span><strong>" + n + " 件</strong>";
        list.append(box);
      }
      const resume = 1 + state.done.indexOf(false);
      text("action", all ? "查看估算容量 →" : (count === 0 ? "开始搭建 →" : "继续第 " + resume + " 步 →"));
      $("action").onclick = () => all ? changeTab("measure") : go(resume);
    } else {
      const step = steps[current - 1];
      text("title", step.title);
      text("instruction", step.note);
      text("summary", "本步新增 " + step.pieces.length + " 件");
      for (const [sku, n] of Brickbook.stepParts(step)) {
        const b = document.createElement("button");
        b.dataset.sku = sku;
        b.innerHTML = sample(rows[sku]) + partName(rows[sku]) + "<strong>× " + n + "</strong>";
        b.onclick = () => { selected = selected === sku ? -1 : sku; draw(); };
        list.append(b);
      }
      const done = state.done[current - 1];
      text("action", done ? "已搭好 · 撤销勾选" : "完成本步 ✓");
      $("action").onclick = () => {
        state.done[current - 1] = !done;
        go(done ? current : (current < steps.length ? current + 1 : 0));
      };
    }
    draw();
    save();
  }

  $("previous").onclick = () => go(state.current - 1);
  $("next").onclick = () => go(state.current + 1);
  $("iso").onclick = () => { state.plan = false; draw(); save(); };
  $("plan").onclick = () => { state.plan = true; draw(); save(); };
  $("clear-progress").onclick = () => {
    if (window.confirm("清除搭建勾选？已清点的数量会保留。")) {
      state.done.fill(false);
      go(0);
    }
  };

  const ledger = $("ledger");
  ledger.innerHTML = '<div class="line labels"><span>型号 / 颜色</span><span>需要</span><span>已有</span><span>还缺</span></div>';
  const quantities = rows.map((row, i) => {
    const line = document.createElement("div");
    line.className = "line";
    const id = "owned-" + i;
    line.innerHTML = '<label class="sku" for="' + id + '">' + sample(row) + partName(row) + '</label>' +
      '<span>' + row.quantity + '</span><input id="' + id + '" type="text" inputmode="numeric" ' +
      'autocomplete="off" aria-label="' + row.part + " " + row.tone + '已有数量">' +
      '<output for="' + id + '"></output>';
    ledger.append(line);
    const input = line.querySelector("input");
    input.value = state.stock[i] || "";
    input.placeholder = "0";
    input.oninput = recalculate;
    return { input, output: line.querySelector("output") };
  });

  function recalculate() {
    const counts = quantities.map(({ input, output }, i) => {
      const n = Brickbook.stockCount(input.value);
      const need = Math.max(0, rows[i].quantity - n);
      output.textContent = n === null ? "—" : need;
      output.classList.toggle("full", n !== null && !need);
      input.setAttribute("aria-invalid", String(n === null));
      return n;
    });
    const error = counts.includes(null);
    $("print").disabled = error;
    $("warning").hidden = !error;
    if (error) {
      $("csv").disabled = true;
      text("stock-title", "数量需要修正");
      text("stock-note", "修正后自动保存");
      text("to-parts", "返回清单修正数量 →");
      return;
    }
    state.stock = counts;
    save();
    const { items, missing, ready } = Brickbook.inventory(rows, counts);
    text("stock-title", missing ? "已备 " + ready + " 件，还缺 " + missing + " 件" : "全部 " + ready + " 件已备齐");
    text("stock-note", "共 " + rows.length + " 种型号与颜色组合，" + items.filter(i => i.need > 0).length + " 种需要补齐。");
    text("to-parts", (missing ? "还缺 " + missing + " 件 · 清点零件" : "已备齐 · 查看清单") + " →");
    $("csv").disabled = missing === 0;
  }
  $("csv").onclick = () => {
    const { items, missing } = Brickbook.inventory(rows, state.stock);
    if (!missing || $("csv").disabled) return;
    const csv = Brickbook.shortageCSV(items);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "brickbot-missing.csv";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("clear-stock").onclick = () => {
    if (window.confirm("清空手边已有的数量？搭建进度会保留。")) {
      for (const { input } of quantities) input.value = "";
      recalculate();
    }
  };

  function measure(ml) {
    state.target = ml;
    $("volume").value = ml;
    const { depth, limit, headroom, overflow } = Brickbook.level(capacity, ml);
    text("amount", ml);
    text("depth", "水深 " + depth.toFixed(1) + " mm");
    $("water").style.height = depth / capacity.interior_mm[2] * 100 + "%";
    $("margin").classList.toggle("over", overflow > 0);
    text("margin", overflow > 0 ? "超过几何容积约 " + overflow.toFixed(1) + " mL"
      : "水面距杯口约 " + headroom.toFixed(1) + " mm");
    text("interior", "内腔 " + capacity.interior_mm.join(" × ") + " mm");
    text("how", "内腔长、宽、高相乘得到 " + capacity.gross_ml.toFixed(3) + " mL。扣除底部 " +
      capacity.base_stud_count + " 个凸点占用的 " + capacity.base_studs_displacement_ml.toFixed(3) +
      " mL，可用空间约为 " + limit.toFixed(3) + " mL。");
    save();
  }
  $("volume").oninput = e => measure(Number(e.target.value));
  $("target").onclick = () => measure(capacity.target_ml);
  recalculate();
  measure(state.target);
  go(state.current);
})();
