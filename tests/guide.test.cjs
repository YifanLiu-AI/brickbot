const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { Script } = require("node:vm");
const core = require("../guide/core.js");
const { picture } = require("../guide/draw.js");
const page = fs.readFileSync(path.resolve(__dirname, "../examples/WaterTool.html"), "utf8");
const data = JSON.parse(page.match(/id="design">([^<]*)<\/script>/)[1]);

test("the embedded JavaScript parses as a single script", () => {
  assert.doesNotThrow(() => new Script(page.match(/<script>([\s\S]*?)<\/script>/)[1]));
});

test("inventory does not transfer surplus stock across colours", () => {
  const owned = data.rows.map(r => r.quantity);
  owned[1] += 3;
  owned[2] -= 1;
  const state = core.inventory(data.rows, owned);
  assert.equal(state.missing, 1);
  assert.equal(state.ready, 64);
  assert.equal(core.shortageCSV(state.items), "part,color,quantity\r\n2456,72,1\r\n");
});

test("a blank inventory needs all 65 pieces", () => {
  const state = core.inventory(data.rows, []);
  assert.equal(state.ready, 0);
  assert.equal(state.missing, 65);
  assert.equal(core.shortageCSV(state.items).trim().split("\r\n").length, 9);
});

test("non-integral, signed and overlong stock counts are rejected", () => {
  for (const value of ["-1", "5.2", "one", "1e2", "+2", "12345678"]) {
    assert.equal(core.stockCount(value), null);
    assert.throws(() => core.inventory(data.rows, [value]), RangeError);
  }
  assert.equal(core.stockCount("  "), 0);
  assert.equal(core.stockCount("02"), 2);
});

test("restoring progress drops out-of-range state", () => {
  const state = core.restore(data, { current: 10, target: 999, done: [1, true], stock: [-1, 4] });
  assert.equal(state.current, 0);
  assert.equal(state.target, 500);
  assert.deepEqual(state.done.slice(0, 2), [false, true]);
  assert.deepEqual(state.stock.slice(0, 2), [0, 4]);
  assert.deepEqual(core.restore(data, JSON.parse(JSON.stringify(state))), state);
});

test("step quantities reproduce each BOM row", () => {
  const count = data.rows.map(() => 0);
  for (const step of data.steps) {
    for (const [index, n] of core.stepParts(step)) count[index] += n;
  }
  assert.deepEqual(count, data.rows.map(r => r.quantity));
});

test("present both views of every layer with the right piece count", () => {
  for (const plan of [false, true]) {
    for (let i = 0; i <= data.steps.length; ++i) {
      const { svg } = picture(data, i, plan);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      assert.equal(svg.match(/<title>/g).length, i ? 1 + 8 * (i - 1) : 65);
    }
  }
});

test("only the two handles are highlighted on step eight", () => {
  const idx = data.rows.findIndex(r => r.part === "3035");
  const { svg } = picture(data, 8, true, idx);
  assert.equal(svg.match(/#21ba91/g).length, 2);
});

test("the 500 mL mark matches the checked-in estimate", () => {
  const result = core.level(data.capacity, 500);
  assert.ok(Math.abs(result.depth - 54.70586156433915) < 1e-8);
  assert.equal(result.headroom.toFixed(1), "15.7");
  assert.equal(result.overflow, 0);
});

test("an overflowing cup stays capped at the rim", () => {
  const result = core.level(data.capacity, 700);
  assert.equal(result.overflow.toFixed(1), "55.4");
  assert.equal(result.depth, 70.4);
  assert.equal(result.headroom, 0);
  assert.throws(() => core.level(data.capacity, -1), RangeError);
});
