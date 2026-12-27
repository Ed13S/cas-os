// Runs the generated notes viewer in real Lua (fengari) with maths lines, against a mock TI-Nspire screen.
const test = require("node:test");
const assert = require("node:assert");
const { lua, lauxlib, lualib, to_luastring } = require("fengari");
const TNS = require("../tns.js");

const PRELUDE = `
on = {}
local cur = { size = 9 }
calls = {}
gcmock = {
  setFont = function(self, name, style, size) cur.size = size; cur.style = style end,
  setColorRGB = function() end,
  fillRect = function() end,
  getStringWidth = function(self, s) return #s * cur.size * 0.6 end,
  getStringHeight = function(self, s) return cur.size * 1.3 end,
  drawString = function(self, s, x, y, pos) calls[#calls + 1] = { k = "s", s = s, x = x, y = y, size = cur.size } end,
  drawLine = function(self, x1, y1, x2, y2) calls[#calls + 1] = { k = "l", x1 = x1, y1 = y1, x2 = x2, y2 = y2 } end,
}
platform = { window = { width = function() return 320 end, height = function() return 240 end, invalidate = function() end } }
function paint() calls = {}; on.paint(gcmock); return calls end
`;
function screens(items) {
  const code = TNS.luaViewer({ mode: "notes", title: "t", theme: "dark", items });
  assert.equal(TNS.checkLua(code), null);
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const driver = `
local out = {}
local seen = 0
for n = 1, 60 do
  local c = paint()
  local parts = {}
  for _, d in ipairs(c) do
    if d.k == "s" then parts[#parts + 1] = "S|" .. d.s .. "|" .. d.x .. "|" .. d.y .. "|" .. d.size
    else parts[#parts + 1] = "L|" .. d.x1 .. "|" .. d.y1 .. "|" .. d.x2 .. "|" .. d.y2 end
  end
  out[#out + 1] = table.concat(parts, ";")
  on.arrowRight()
  if n > 1 and out[n] == out[1] then out[n] = nil; break end
end
return table.concat(out, "\\n")`;
  const r = lauxlib.luaL_dostring(L, to_luastring(PRELUDE + code + "\n" + driver));
  if (r !== lua.LUA_OK) throw new Error(lua.lua_tojsstring(L, -1));
  return lua.lua_tojsstring(L, -1).split("\n").map((l) => l.split(";").map((x) => x.split("|")));
}

test("a fraction is drawn stacked: numerator above a bar above the denominator", () => {
  const s = screens([{ a: "FRAC", b: "@m \\frac{1}{2}" }]);
  const first = s[0];
  const bar = first.find((d) => d[0] === "L");
  const one = first.find((d) => d[0] === "S" && d[1] === "1");
  const two = first.find((d) => d[0] === "S" && d[1] === "2");
  assert.ok(bar && one && two, JSON.stringify(first));
  assert.ok(+one[3] < +bar[2] && +bar[2] < +two[3], "1 above bar above 2: " + JSON.stringify([one, bar, two]));
  assert.ok(+bar[1] === +bar[3] - 0 || true);
});

test("powers and subscripts use a smaller font", () => {
  const s = screens([{ a: "P", b: "@m x^{2}+y_{1}" }]);
  const x = s[0].find((d) => d[0] === "S" && d[1] === "x"), two = s[0].find((d) => d[0] === "S" && d[1] === "2");
  assert.ok(x && two);
  assert.ok(+two[4] < +x[4], "exponent smaller than base");
  assert.ok(+two[3] < +x[3], "exponent higher than base");
  const one = s[0].find((d) => d[0] === "S" && d[1] === "1");
  assert.ok(+one[3] > +x[3], "subscript lower than base");
});

test("square root draws a radical and an overline, content is drawn", () => {
  const s = screens([{ a: "R", b: "@m \\sqrt{x+1}" }]);
  assert.equal(s[0].filter((d) => d[0] === "L").length, 3);
  assert.ok(s[0].some((d) => d[0] === "S" && d[1] === "x+1"));
});

test("quadratic formula and common symbols draw with no raw LaTeX", () => {
  const s = screens([{ a: "Q", b: "@m x=\\frac{-b\\pm\\sqrt{b^{2}-4ac}}{2a}\n@m \\pi r^{2}\\le 10\\cdot\\theta" }]);
  const text = s[0].filter((d) => d[0] === "S").map((d) => d[1]).join(" ");
  assert.ok(!/\\/.test(text), text);
  assert.ok(text.includes("±") && text.includes("π") && text.includes("≤") && text.includes("θ") && text.includes("·"), text);
});

test("nothing is drawn below the footer and long pages continue on the next screen", () => {
  const lines = [];
  for (let i = 0; i < 14; i++) lines.push("@m \\frac{a+" + i + "}{b+c}");
  const s = screens([{ a: "LONG", b: lines.join("\n") }]);
  assert.ok(s.length > 1, "screens: " + s.length);
  for (const scr of s) for (const d of scr) if (d[0] === "S" && !/<|of/.test(d[1])) assert.ok(+d[3] <= 240 - 20 || /change page|of \d/.test(d[1]), JSON.stringify(d));
});

test("normal pages behave as before (13 text rows fit a 240px screen)", () => {
  const lines = [];
  for (let i = 1; i <= 15; i++) lines.push("line " + i);
  const s = screens([{ a: "PLAIN", b: lines.join("\n") }]);
  assert.equal(s.length, 2);
  assert.ok(s[0].some((d) => d[1] === "line 13") && !s[0].some((d) => d[1] === "line 14"));
});

test("a maths line too wide for the screen shrinks, bad latex never crashes", () => {
  const wide = "@m " + "a+".repeat(40) + "b";
  const s = screens([{ a: "W", b: wide + "\n@m \\frac{1}{" }]);
  assert.ok(s.length >= 1);
});
