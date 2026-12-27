/* Typeset maths entry (MathLive <math-field>) <-> the plain text the CAS engine reads.
 *   MathEdit.latexToText("\\frac{x^{2}}{4}")  -> "((x^2)/(4))"
 *   MathEdit.textToLatex("sqrt(x)+1/2")       -> "\\sqrt{x}+\\frac{1}{2}"
 * The text form is what is stored in each row's `input`; the LaTeX is kept beside it so the editor reopens as typed. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MathEdit = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FUNCS = { arcsin: "asin", arccos: "acos", arctan: "atan", arcsec: "asec", arccsc: "acsc", arccot: "acot" };
  const SAME = "sin cos tan sec csc cot sinh cosh tanh ln log lg exp min max det gcd lim sup inf deg arg".split(" ");
  const SYMBOL = {
    cdot: "*", times: "*", div: "/", pi: "pi", infty: "inf", le: "<=", leq: "<=", ge: ">=", geq: ">=", ne: "!=", neq: "!=",
    to: "->", Rightarrow: "=>", Leftrightarrow: "<=>", approx: "~", degree: "deg", rightarrow: "->", exponentialE: "e", imaginaryI: "i", differentialD: "d", pm: "+-", ast: "*", lbrace: "{", rbrace: "}",
    theta: "theta", alpha: "alpha", beta: "beta", gamma: "gamma", delta: "delta", lambda: "lambda", mu: "mu", sigma: "sigma", omega: "omega",
    phi: "phi", rho: "rho", tau: "tau", epsilon: "epsilon", Delta: "Delta", Sigma: "Sigma", Omega: "Omega",
  };
  // how symbols read on the calculator's Notes page (only characters its font is known to draw)
  const DISPLAY = { cdot: "*", times: "*", div: "/", theta: "θ", alpha: "α", beta: "β", omega: "ω", mu: "μ", sigma: "σ", Delta: "Δ", delta: "Δ", pi: "π",
    pm: "±", Rightarrow: "=>", Leftrightarrow: "<=>", approx: "~", infty: "inf", deg: "deg" };
  const PASS = new Set(["mathrm", "operatorname", "text", "mathbf", "mathit", "textit", "textbf", "mathsf", "mathtt", "boldsymbol", "placeholder", "displaystyle", "textstyle", "mathbb"]);

  function tokenize(s) {
    const out = [];
    for (let i = 0; i < s.length; ) {
      const c = s[i];
      if (c === "\\") {
        let j = i + 1;
        if (/[A-Za-z]/.test(s[j] || "")) { while (/[A-Za-z]/.test(s[j] || "")) j++; out.push({ t: "cmd", v: s.slice(i + 1, j) }); }
        else { out.push({ t: "cmd", v: s[j] || "" }); j++; }
        i = j;
      } else if (/\s/.test(c)) i++;
      else { out.push({ t: "ch", v: c }); i++; }
    }
    return out;
  }

  const simple = (a) => /^[A-Za-z0-9.]+$/.test(a) && (a.length === 1 || /^[0-9.]+$/.test(a));
  function balancedEnd(str, at) { // str[at] === "(" -> index after its ")"
    let d = 0;
    for (let i = at; i < str.length; i++) { if (str[i] === "(") d++; else if (str[i] === ")" && --d === 0) return i + 1; }
    return str.length;
  }

  function latexToText(latex, display) {
    const toks = tokenize(String(latex || ""));
    let p = 0;
    const peek = () => toks[p];
    const isCh = (t, v) => t && t.t === "ch" && t.v === v;
    function group() { // after "{"
      let s = "";
      while (p < toks.length && !isCh(peek(), "}")) s += atom();
      p++;
      return s;
    }
    function arg() { // a {group} or one atom
      const t = peek();
      if (!t) return "";
      if (isCh(t, "{")) { p++; return group(); }
      return atom();
    }
    function raw() { // text inside {...} with commands such as \mathrm and \operatorname passed through (MathLive nests them)
      const t = peek();
      if (!isCh(t, "{")) return atom();
      p++;
      let s = "";
      while (p < toks.length && !isCh(peek(), "}")) {
        const x = toks[p];
        if (isCh(x, "{")) { p++; s += rawInner(); continue; }
        p++;
        if (x.t === "ch") s += x.v;
        else if (PASS.has(x.v)) s += raw();
        else s += x.v in SYMBOL ? SYMBOL[x.v] : x.v;
      }
      p++;
      return s;
    }
    function rawInner() { p--; return raw(); }
    // Typed in a row without arrow keys, "e^(2)+1" or "log_10(100)" leave the rest inside the power / subscript.
    // Keep the part that belongs to it and put the remainder back on the line.
    function script(op, a) {
      let m;
      if (op === "_" && (m = /^([A-Za-z0-9.]+)(\(.*)$/.exec(a))) return "_" + m[1] + m[2];
      if (a[0] === "(") {
        const e = balancedEnd(a, 0);
        if (e < a.length) return "^" + a.slice(0, e) + a.slice(e);
      }
      return op + (simple(a) ? a : "(" + a + ")");
    }
    function atom() {
      const t = toks[p++];
      if (!t) return "";
      if (t.t === "ch") {
        if (t.v === "{") return group();
        if (t.v === "}") return "";
        if (t.v === "^") { const a = arg(); return script("^", a); }
        if (t.v === "_") { const a = arg(); return script("_", a); }
        if (t.v === "&" || t.v === "~") return "";
        return t.v;
      }
      const c = t.v;
      if (c === "frac" || c === "dfrac" || c === "tfrac") {
        const a = arg(), b = arg();
        const d = /^d\s*([A-Za-z])$/.exec(b);
        if (display && a === "d" && d) return "d/d" + d[1];
        if (a === "d" && d) return "\u0001D" + d[1] + "\u0001";
        if (display) { const w = (x) => (x === "" ? "?" : /^([0-9.]+|[A-Za-z])$/.test(x) || (x[0] === "(" && balancedEnd(x, 0) === x.length) ? x : "(" + x + ")"); return w(a) + "/" + w(b); }
        return "((" + a + ")/(" + b + "))";
      }
      if (c === "sqrt") {
        let n = null;
        if (isCh(peek(), "[")) { p++; n = ""; while (p < toks.length && !isCh(peek(), "]")) n += atom(); p++; }
        const a = arg();
        if (display) return n ? n + "-root(" + a + ")" : simple(a) ? "sqrt(" + a + ")" : "sqrt(" + a + ")";
        return n ? "((" + a + ")^(1/(" + n + ")))" : "sqrt(" + a + ")";
      }
      if (c === "left" || c === "right") {
        const d = toks[p++];
        const v = d ? (d.t === "ch" ? d.v : d.v) : "";
        if (v === ".") return "";
        if (v === "|") return c === "left" ? "abs(" : ")";
        if (v === "lbrace" || v === "{") return c === "left" ? "{" : "}";
        return v;
      }
      if (c === "int") {
        let lo = "", hi = "";
        for (let k = 0; k < 2; k++) {
          if (isCh(peek(), "_")) { p++; lo = arg(); } else if (isCh(peek(), "^")) { p++; hi = arg(); }
        }
        return "\u0001I" + lo + "\u0002" + hi + "\u0001";
      }
      if (c === "lim") {
        if (isCh(peek(), "_")) {
          p++;
          const a = arg(), m = /^([A-Za-z])\s*(?:->|\\to)\s*(.*)$/.exec(a);
          if (m) return "\u0001L" + m[1] + "\u0002" + m[2] + "\u0001";
          return "lim_(" + a + ")";
        }
        return "lim";
      }
      if (PASS.has(c)) return c === "placeholder" ? arg() : raw();
      if (c in FUNCS || (SAME.includes(c) && c !== "lim")) {
        const name = c in FUNCS ? FUNCS[c] : c, n = peek();
        // \sin x -> sin(x): a function with no bracket takes the next symbol as its argument
        if (n && !(n.t === "ch" && ["(", "_", "^", ")", "}", "+", "-", "=", ","].includes(n.v)) && !(n.t === "cmd" && (n.v === "left" || n.v === "right"))) return name + "(" + atom() + ")";
        return name;
      }
      if (SAME.includes(c)) return c;
      if (display && c in DISPLAY) return DISPLAY[c];
      if (c in SYMBOL) return SYMBOL[c];
      if (/^[,;:! ]$/.test(c) || c === "quad" || c === "qquad") return "";
      if (c === "%") return "%";
      if (c === "|") return "|";
      if (c === "{" || c === "}") return c;
      return c;
    }
    let out = "";
    while (p < toks.length) out += atom();
    return finish(out).replace(/\s+/g, " ").trim();
  }

  // Turn the \u0001 markers (derivative, integral, limit) into function calls.
  function finish(s) {
    let guard = 0;
    while (s.includes("\u0001") && guard++ < 20) {
      let m = /\u0001D([A-Za-z])\u0001/.exec(s);
      if (m) {
        const after = s.slice(m.index + m[0].length);
        let end = after[0] === "(" ? balancedEnd(after, 0) : (/^[A-Za-z0-9.^_]+/.exec(after) || [""])[0].length;
        let body = after.slice(0, end);
        if (body[0] === "(" ) body = body.slice(1, -1);
        s = s.slice(0, m.index) + "diff(" + body + "," + m[1] + ")" + after.slice(end);
        continue;
      }
      m = /\u0001I([^\u0002]*)\u0002([^\u0001]*)\u0001/.exec(s);
      if (m) {
        const after = s.slice(m.index + m[0].length);
        let cut = -1, v = "x", depth = 0;
        for (let i = 0; i < after.length; i++) {
          const ch = after[i];
          if (ch === "(") depth++; else if (ch === ")") depth--;
          if (depth === 0 && ch === "d" && /[a-z]/.test(after[i + 1] || "") && !/[A-Za-z]/.test(after[i + 2] || "")) {
            const prev = after[i - 1] || "", prev2 = after[i - 2] || "";
            if (!/[A-Za-z]/.test(prev) || !/[A-Za-z]/.test(prev2)) { cut = i; v = after[i + 1]; break; }
          }
        }
        if (cut < 0) { cut = after.length; v = (/[a-z]/.exec(after) || ["x"])[0]; s = s.slice(0, m.index) + "integral(" + after.slice(0, cut) + "," + v + (m[1] ? "," + m[1] + "," + m[2] : "") + ")"; continue; }
        s = s.slice(0, m.index) + "integral(" + after.slice(0, cut) + "," + v + (m[1] ? "," + m[1] + "," + m[2] : "") + ")" + after.slice(cut + 2);
        continue;
      }
      m = /\u0001L([A-Za-z])\u0002([^\u0001]*)\u0001/.exec(s);
      if (m) {
        s = s.slice(0, m.index) + "limit(" + s.slice(m.index + m[0].length).trim() + "," + m[1] + "," + m[2] + ")";
        continue;
      }
      s = s.replace(/\u0001/g, "").replace(/\u0002/g, "");
    }
    return s;
  }

  // ---------------------------------------------------------------------------
  const LATEX_FUNCS = { sin: 1, cos: 1, tan: 1, sec: 1, csc: 1, cot: 1, sinh: 1, cosh: 1, tanh: 1, ln: 1, log: 1, exp: 1, min: 1, max: 1, det: 1, gcd: 1 };
  const INV = { asin: "arcsin", acos: "arccos", atan: "arctan", asec: "arcsec", acsc: "arccsc", acot: "arccot" };

  /** Plain text -> LaTeX, for rows made before (or without) the typeset editor. `normalize` reads x², log₁₀ etc. back. */
  function textToLatex(text, normalize) {
    let s = String(text || "");
    if (normalize) { try { s = normalize(s); } catch (e) { /* keep as is */ } }
    function conv(str) {
      let out = "";
      for (let i = 0; i < str.length; ) {
        const rest = str.slice(i);
        let m;
        if ((m = /^[A-Za-z]+/.exec(rest))) {
          const w = m[0], after = str[i + w.length];
          if (w === "sqrt" && after === "(") { const e = balancedEnd(str, i + w.length); out += "\\sqrt{" + conv(str.slice(i + w.length + 1, e - 1)) + "}"; i = e; continue; }
          if (w === "abs" && after === "(") { const e = balancedEnd(str, i + w.length); out += "\\left|" + conv(str.slice(i + w.length + 1, e - 1)) + "\\right|"; i = e; continue; }
          if (w === "pi") { out += "\\pi"; i += 2; continue; }
          if (w === "inf") { out += "\\infty"; i += 3; continue; }
          if (after === "(" || after === "_") {
            if (LATEX_FUNCS[w]) out += "\\" + w;
            else if (INV[w]) out += "\\" + INV[w];
            else if (w.length > 1) out += "\\operatorname{" + w + "}";
            else out += w;
          } else out += w.length > 1 && /^(theta|alpha|beta|gamma|delta|lambda|mu|sigma|omega|phi|rho|tau)$/.test(w) ? "\\" + w : w;
          i += w.length;
          continue;
        }
        if ((m = /^\^(\(|[A-Za-z0-9.]+)/.exec(rest))) {
          if (m[1] === "(") { const e = balancedEnd(str, i + 1); out += "^{" + conv(str.slice(i + 2, e - 1)) + "}"; i = e; }
          else { out += "^{" + m[1] + "}"; i += m[0].length; }
          continue;
        }
        if ((m = /^_(\(|[A-Za-z0-9.]+)/.exec(rest))) {
          if (m[1] === "(") { const e = balancedEnd(str, i + 1); out += "_{" + conv(str.slice(i + 2, e - 1)) + "}"; i = e; }
          else { out += "_{" + m[1] + "}"; i += m[0].length; }
          continue;
        }
        if (rest.startsWith("<=")) { out += "\\le "; i += 2; continue; }
        if (rest.startsWith(">=")) { out += "\\ge "; i += 2; continue; }
        if (rest.startsWith("!=")) { out += "\\ne "; i += 2; continue; }
        if (rest.startsWith("->")) { out += "\\to "; i += 2; continue; }
        const c = str[i];
        if (c === "*") out += "\\cdot ";
        else if (c === "{" || c === "}") out += "\\" + c;
        else out += c;
        i++;
      }
      return out;
    }
    // simple a/b -> \frac{a}{b} first, so the slash does not stay a slash for the easy cases
    s = s.replace(/(^|[^A-Za-z0-9.^_)])(\d+(?:\.\d+)?|[A-Za-z])\/(\d+(?:\.\d+)?|[A-Za-z])(?![A-Za-z0-9.(^_])/g, "$1\u0003$2\u0004$3\u0005");
    let out = conv(s);
    return out.replace(/\u0003([^\u0004]*)\u0004([^\u0005]*)\u0005/g, "\\frac{$1}{$2}");
  }

  // Words typed in a row become real functions, not italic letters (and MathLive's own shortcuts such as
  // "or" -> ∨ and "int" -> ∫ would wreck words like factor and integral, so these replace them).
  const WORDS = ("solve factor expand simplify diff derivative integral integrate approx float zeros nsolve completesquare limit fmin fmax " +
    "tangentline arclen variance stddev npr ncr remainder randint approxfraction logb log2 log10 sinh cosh tanh sqrt cbrt abs round floor ceil mean median").split(" ");
  const SHORTCUTS = { pi: "\\pi", theta: "\\theta", alpha: "\\alpha", beta: "\\beta", sin: "\\sin", cos: "\\cos", tan: "\\tan", ln: "\\ln", log: "\\log", exp: "\\exp" };
  for (const w of WORDS) if (!(w in SHORTCUTS)) SHORTCUTS[w] = "\\operatorname{" + w + "}";


  // ---------------------------------------------------------------------------
  // Drawn maths for the builder's preview: the same layout as the calculator's Lua viewer (see tns.js).
  const MSYM = { pi: "π", theta: "θ", alpha: "α", beta: "β", omega: "ω", mu: "μ", sigma: "σ", Delta: "Δ", delta: "Δ", pm: "±", times: "×", div: "÷",
    cdot: "·", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", infty: "inf", to: "->", rightarrow: "->", Rightarrow: "⇒", Leftrightarrow: "⇔",
    approx: "~", int: "int", lim: "lim", sum: "sum", arcsin: "asin", arccos: "acos", arctan: "atan", degree: "deg" };
  function mparse(src) {
    let pos = 0;
    const peekc = () => src[pos] || "";
    const readCmd = () => { const m = /^[A-Za-z]+/.exec(src.slice(pos)); if (m) { pos += m[0].length; return m[0]; } return src[pos++] || ""; };
    function group() { pos++; const n = seq("}"); if (peekc() === "}") pos++; return n; }
    function arg() { return peekc() === "{" ? group() : atom(); }
    function atom() {
      const c = peekc();
      if (c === "{") return group();
      if (c === "\\") {
        pos++;
        const name = readCmd();
        if (name === "frac" || name === "dfrac" || name === "tfrac") { const n = arg(), d = arg(); return { t: "frac", n, d }; }
        if (name === "sqrt") {
          let idx = null;
          if (peekc() === "[") { const e = src.indexOf("]", pos); const end = e < 0 ? src.length : e; idx = src.slice(pos + 1, end); pos = end + 1; }
          return { t: "sqrt", c: arg(), idx };
        }
        if (name === "left" || name === "right") {
          let d = peekc(); pos++;
          if (d === ".") return { t: "s", v: "" };
          if (d === "\\") { const nm = readCmd(); d = nm === "{" || nm === "}" || nm === "|" ? nm : ""; }
          return { t: "s", v: d };
        }
        if (["operatorname", "mathrm", "text", "mathbf", "placeholder"].includes(name)) return arg();
        if ([",", ";", " ", "!", "quad", "displaystyle"].includes(name)) return { t: "s", v: "" };
        return { t: "s", v: MSYM[name] || name };
      }
      pos++;
      return { t: "s", v: c };
    }
    function seq(stop) {
      const items = [];
      while (pos < src.length && peekc() !== stop) {
        if (peekc() === " ") { pos++; continue; }
        let base = atom(), scripted = false;
        for (;;) {
          const nc = peekc();
          if (nc === "^") { pos++; base = { t: "sup", b: base, e: arg() }; scripted = true; }
          else if (nc === "_") { pos++; base = { t: "sub", b: base, e: arg() }; scripted = true; }
          else break;
        }
        const last = items[items.length - 1];
        if (!scripted && base.t === "s" && last && last.t === "s") last.v += base.v; else items.push(base);
      }
      return { t: "seq", items };
    }
    return seq(null);
  }
  function mmeasure(ctx, n, sz) {
    const font = (z) => (ctx.font = z + "px sans-serif");
    if (n.t === "s") { font(sz); const h = sz * 1.3; return [n.v === "" ? 0 : ctx.measureText(n.v).width, h * 0.75, h * 0.25]; }
    if (n.t === "seq") { let w = 0, a = 0, d = 0; for (const it of n.items) { const [iw, ia, id] = mmeasure(ctx, it, sz); w += iw; a = Math.max(a, ia); d = Math.max(d, id); } return [w, a, d]; }
    if (n.t === "frac") {
      const fs = Math.max(7, sz - 1), [nw, na, nd] = mmeasure(ctx, n.n, fs), [dw, da, dd] = mmeasure(ctx, n.d, fs), axis = sz * 0.35;
      return [Math.max(nw, dw) + 4, axis + 2 + nd + na, Math.max(0, -axis + 2 + da + dd)];
    }
    if (n.t === "sup" || n.t === "sub") {
      const [bw, ba, bd] = mmeasure(ctx, n.b, sz), [ew, ea, ed] = mmeasure(ctx, n.e, Math.max(7, Math.floor(sz * 0.7)));
      if (n.t === "sup") { const sh = ba * 0.55; return [bw + ew + 1, Math.max(ba, sh + ea), Math.max(bd, ed - sh)]; }
      return [bw + ew + 1, ba, Math.max(bd, ba * 0.3 + ed)];
    }
    if (n.t === "sqrt") { const [cw, ca, cd] = mmeasure(ctx, n.c, sz); let iw = 0; if (n.idx) { font(7); iw = ctx.measureText(n.idx).width; } return [cw + 9 + iw, ca + 3, cd]; }
    return [0, 0, 0];
  }
  function mdraw(ctx, n, x, y, sz) {
    const font = (z) => (ctx.font = z + "px sans-serif"), line = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
    if (n.t === "s") { if (n.v === "") return 0; font(sz); ctx.textBaseline = "top"; ctx.fillText(n.v, x, y - sz * 1.3 * 0.75); return ctx.measureText(n.v).width; }
    if (n.t === "seq") { let cx = x; for (const it of n.items) cx += mdraw(ctx, it, cx, y, sz); return cx - x; }
    if (n.t === "frac") {
      const fs = Math.max(7, sz - 1), [w] = mmeasure(ctx, n, sz), [nw, na, nd] = mmeasure(ctx, n.n, fs), [dw, da] = mmeasure(ctx, n.d, fs), axis = sz * 0.35;
      line(x, y - axis, x + w, y - axis);
      mdraw(ctx, n.n, x + (w - nw) / 2, y - axis - 2 - nd, fs);
      mdraw(ctx, n.d, x + (w - dw) / 2, y - axis + 2 + da, fs);
      return w;
    }
    if (n.t === "sup" || n.t === "sub") {
      const [bw, ba] = mmeasure(ctx, n.b, sz);
      mdraw(ctx, n.b, x, y, sz);
      const ew = mdraw(ctx, n.e, x + bw + 1, n.t === "sup" ? y - ba * 0.55 : y + ba * 0.3, Math.max(7, Math.floor(sz * 0.7)));
      return bw + ew + 1;
    }
    if (n.t === "sqrt") {
      const [cw, ca, cd] = mmeasure(ctx, n.c, sz);
      let ox = x;
      if (n.idx) { font(7); ctx.textBaseline = "top"; ctx.fillText(n.idx, x, y - ca); ox = x + ctx.measureText(n.idx).width; }
      const top = y - ca - 2;
      line(ox, y - (ca + cd) * 0.35, ox + 2, y + cd); line(ox + 2, y + cd, ox + 6, top); line(ox + 6, top, ox + 8 + cw, top);
      mdraw(ctx, n.c, ox + 8, y, sz);
      return ox - x + cw + 9;
    }
    return 0;
  }
  /** Lays out one "@m latex" line for a canvas: { w, a, d, sz, draw(x, baselineY) }. Shrinks to fit maxw like the calculator does. */
  function mathLine(ctx, latex, maxw) {
    const tree = mparse(latex);
    for (const sz of [10, 9, 8, 7]) {
      const [w, a, d] = mmeasure(ctx, tree, sz);
      if (w <= maxw || sz === 7) return { w, a, d, sz, draw: (x, y) => mdraw(ctx, tree, x, y, sz) };
    }
  }

  const toPlain = (latex) => latexToText(latex, true);
  return { latexToText, textToLatex, toPlain, mathLine, SHORTCUTS };
});
