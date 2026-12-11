// node mods/better-sidebar/views/collapse.check.cjs: every sidebar view agrees on the rail, follows a
// drag across it, and » after a drag opens the sidebar at the width it settled at.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const state = {}, timers = [];
let sidebar = { id: "sidebar", size: { px: 268 } }, writes = 0;
const env = {
  layout: () => ({ id: "root", children: [sidebar] }),
  shared: (k) => state[k],
  setShared: (k, v) => { writes++; state[k] = v; },
};
const strip = (f) => fs.readFileSync(path.join(__dirname, f), "utf8")
  .replace(/^import [\s\S]*?;\r?\n/gm, "").replace(/^export /gm, "");
const ctx = vm.createContext(env);
vm.runInContext(strip("find-node.js") + strip("collapse.js")
  + "\nObject.assign(globalThis, { isCollapsed, trackWidth });", ctx);
const { isCollapsed, trackWidth } = ctx;

const cx = () => {
  const c = { notified: 0, notify() { c.notified++; } };
  c.timer = { after: (ms, fn) => { const t = { fn, cancelled: false, cancel() { t.cancelled = true; } }; timers.push(t); return t; } };
  return c;
};
const settle = () => { for (const t of timers.splice(0)) if (!t.cancelled) t.fn(); };

// Before measuring, views go by the layout's size; after, by their own width.
const spaces = {}, footer = {}, agents = {};
assert.equal(isCollapsed(spaces.width), false);
sidebar = { id: "sidebar", size: { px: 76 } };
assert.equal(isCollapsed(spaces.width), true);
sidebar = { id: "sidebar", size: { px: 268 } };

// A drag from 268 to the rail: every view re-renders once, when it crosses 160, and they all agree.
const views = [spaces, footer, agents].map((v) => ({ v, cx: cx() }));
for (const w of [268, 240, 200, 161, 150, 76])
  for (const { v, cx } of views) trackWidth(v)({ width: w, height: 400 }, cx);
for (const { v, cx } of views) {
  assert.equal(cx.notified, 1);
  assert.equal(isCollapsed(v.width), true);
}
// The widths passed through on the way down were never saved: timers were cancelled before settling.
sidebar = { id: "sidebar", size: { px: 76 } };
settle();
assert.equal(state["sidebar.width"], undefined);
assert.equal(writes, 0);

// Dragged out again to 320 and left there: saved once, though three views measured it.
sidebar = { id: "sidebar", size: { px: 320 } };
for (const { v, cx } of views) trackWidth(v)({ width: 320, height: 400 }, cx);
settle();
assert.equal(state["sidebar.width"], 320);
assert.equal(writes, 1);
for (const { cx } of views) assert.equal(cx.notified, 2);

// A height change (agents list shown) at the same width doesn't re-render or write again.
trackWidth(spaces)({ width: 320, height: 200 }, views[0].cx);
settle();
assert.equal(views[0].cx.notified, 2);
assert.equal(writes, 1);

console.log("collapse ok");
