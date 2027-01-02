(() => {
  const $ = (s) => document.querySelector(s),
    KEY = "cas-os-reliable-v1",
    types = [
      ["calculator", "Calculator", "Arithmetic and CAS"],
      ["graph", "Graphs", "Plot f(x)"],
      ["notes", "Notes", "Plain-text notes"],
      ["tutor", "AI Tutor", "OpenRouter help"],
      ["python", "Python", "Runs with Pyodide"],
      ["spreadsheet", "Lists & Spreadsheet", "Table editor"],
      ["geometry", "Geometry", "Construction notes"],
      ["statistics", "Data & Statistics", "Data notes"],
      ["tnsnotes", "Calculator app: Notes", "Type revision notes, get a .tns for your TI-Nspire (no coding)"],
      ["tnscards", "Calculator app: Flashcards", "Question and answer cards for your TI-Nspire (no coding)"],
      ["tns", "TI-Nspire file (advanced)", "Open and edit .tns files, Lua and Python code"],
    ],
    MENU = [
      ["Actions", [["Clear history", "@clear"], ["Ask AI tutor", "@ai"]]],
      ["Number", [["Approximate to decimal", "approx("], ["Approximate to fraction", "approxFraction("], ["Factor", "factor("], ["Greatest common divisor", "gcd("], ["Least common multiple", "lcm("], ["Remainder", "remainder("], ["Factorial  !", "!"]]],
      ["Algebra", [["Solve", "solve("], ["Numerical solve", "nSolve("], ["Zeros", "zeros("], ["Factor", "factor("], ["Expand", "expand("], ["Simplify", "simplify("], ["Complete the square", "completeSquare("]]],
      ["Calculus", [["Derivative", "diff("], ["Integral", "integral("], ["Definite integral", "integral(f,x,a,b"], ["Limit", "limit("], ["Function minimum", "fMin("], ["Function maximum", "fMax("], ["Tangent line", "tangentLine("], ["Arc length", "arcLen("]]],
      ["Probability", [["Factorial  !", "!"], ["Permutations nPr", "nPr("], ["Combinations nCr", "nCr("], ["Random integer", "randInt("]]],
      ["Statistics", [["Mean", "mean({"], ["Median", "median({"], ["Standard deviation", "stdDev({"], ["Variance", "variance({"], ["Min", "min({"], ["Max", "max({"]]],
      ["Matrix & Vector", [["Determinant", "det("], ["Inverse", "inv("], ["Transpose", "transpose("]]],
    ],
    blank = () => ({
      name: "My Document",
      active: 0,
      pages: [{ kind: "calculator", title: "Calculate", rows: [{ input: "", output: "" }] }],
    });
  let doc;
  try {
    doc = JSON.parse(localStorage.getItem(KEY)) || blank();
  } catch {
    doc = blank();
  }
  if (!doc || !Array.isArray(doc.pages) || !doc.pages.length) doc = blank();
  for (const pg of doc.pages) if (pg && pg.kind === "calculator" && (!Array.isArray(pg.rows) || !pg.rows.length)) pg.rows = [{ input: "", output: "" }];
  doc.active = Math.min(Math.max(+doc.active || 0, 0), doc.pages.length - 1);
  let selected = 0,
    py = null;
  const esc = (x) =>
      String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]),
    page = () => doc.pages[doc.active],
    persist = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(doc));
      } catch (e) {
        /* storage full or blocked: keep working, just don't save */
      }
      $("#name").textContent = doc.name || "My Document";
    },
    getKey = () => {
      let k = "";
      try { k = localStorage.getItem("cas-os-key") || ""; } catch (e) { /* storage blocked */ }
      const c = (window.CAS_CONFIG && window.CAS_CONFIG.openrouterKey) || "";
      return k || (/^PASTE_/.test(c) ? "" : c);
    },
    download = (name, bytes, type) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: type || "application/octet-stream" }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    b64enc = (u8) => {
      let s = "";
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return btoa(s);
    },
    b64dec = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  // On a touchscreen the calculator's own keys are used and the iPad keyboard stays hidden
  // (it covers the screen and capitalises "Solve"). The ⌨ button in the bar switches it on.
  // Typeset editor: real fractions, roots and powers as you type (MathLive). Falls back to plain text if it did not load.
  function symOn() {
    try { return localStorage.getItem("cas-os-replace-symbols") !== "0"; } catch (e) { return true; }
  }
  function setSymOn(v) {
    try { localStorage.setItem("cas-os-replace-symbols", v ? "1" : "0"); } catch (e) { /* storage blocked */ }
  }
  function typesetOn() {
    if (!(window.customElements && customElements.get("math-field")) || !window.MathEdit) return false;
    try { return localStorage.getItem("cas-os-typeset") !== "0"; } catch (e) { return true; }
  }
  const isMF = (x) => x && x.tagName === "MATH-FIELD";
  let focusRow = false;
  function useSystemKeyboard() {
    let v = null;
    try { v = localStorage.getItem("cas-os-system-keyboard"); } catch (e) { /* storage blocked */ }
    if (v === "1") return true;
    if (v === "0") return false;
    return !(window.matchMedia && matchMedia("(pointer: coarse)").matches);
  }
  function render() {
    let p = page(),
      v =
        "<nav>" +
        doc.pages
          .map(
            (x, i) =>
              '<button data-tab="' +
              i +
              '" class="' +
              (i === doc.active ? "on" : "") +
              '">' +
              (i + 1) +
              ". " +
              esc(x.title) +
              "</button>",
          )
          .join("") +
        "</nav>";
    if (p.kind === "calculator")
      v +=
        '<section class="page"><h3>Calculator <small>solve(x^3=27,x) &middot; diff(x^3) &middot; integral(x^2) &middot; factor(x^2-9)</small></h3>' +
        p.rows
          .map(
            (r, i) =>
              '<div class="row ' +
              (i === selected ? "sel" : "") +
              '"><i>' +
              (i + 1) +
              '</i><div>' +
              (typesetOn()
                ? '<math-field data-row="' + i + '" placeholder="Type a calculation"></math-field>'
                : '<input data-row="' + i + '" value="' + esc(r.input) + '" placeholder="Type a calculation" inputmode="' + (useSystemKeyboard() ? "text" : "none") + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">') +
              "<output>" +
              esc(r.output) +
              "</output>" +
              (r.note ? '<small class="note">' + esc(r.note) + "</small>" : "") +
              "</div></div>",
          )
          .join("") +
        '<button id="addRow">+ Calculation</button></section>';
    else if (p.kind === "graph") v += GraphKit.html(p);
    else if (p.kind === "tutor")
      v +=
        '<section class="page"><h3>AI Tutor</h3><textarea id="question" placeholder="Ask a maths question">' +
        esc(p.question || "") +
        '</textarea><button id="ask">Ask tutor</button><pre id="answer">' +
        esc(p.answer || "") +
        "</pre><small>Plain text only, no LaTex.</small></section>";
    else if (p.kind === "python")
      v +=
        '<section class="page"><h3>Python</h3><textarea id="code" spellcheck="false">' +
        esc(p.code || 'print("Hello from CAS OS")') +
        '</textarea><button id="runPython">Run Python</button><pre id="pythonOut">' +
        esc(p.output || "") +
        "</pre></section>";
    else if (p.kind === "tns" && p.builder) v += builderHtml(p);
    else if (p.kind === "tns")
      v +=
        '<section class="page tns"><h3>TI-Nspire file <small>' +
        esc(p.title) +
        '</small></h3><label>Part <select id="tnsFile">' +
        tnsParts(p)
          .map((x, i) => '<option value="' + i + '"' + (i === (p.sel || 0) ? " selected" : "") + ">" + esc(x.label) + "</option>")
          .join("") +
        '</select></label><textarea id="tnsText" spellcheck="false"></textarea><div class="tnsbar"><button id="tnsSave">Save as .tns</button><button id="tnsSend">Send to calculator</button><button id="tnsAddLua">Add Lua script</button><button id="tnsAddPy">Add Python script</button></div><output id="tnsOut">' +
        esc(p.status || "") +
        "</output><small>Lua scripts and Problem XML can be edited as text. Files made by TI\u2019s own software may be locked parts that are kept as they are.</small></section>";
    else if (p.kind === "notes") v += notesHtml(p);
    else
      v +=
        '<section class="page"><h3>' +
        esc(p.title) +
        '</h3><textarea id="notes" placeholder="Write here">' +
        esc(p.text || "") +
        "</textarea></section>";
    $("#work").innerHTML = v;
    wire();
    persist();
  }
  function wire() {
    document.querySelectorAll("[data-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          doc.active = +b.dataset.tab;
          selected = 0;
          render();
        }),
    );
    let p = page();
    if (p.kind === "calculator") {
      document.querySelectorAll("[data-row]").forEach((x) => {
        const row = p.rows[+x.dataset.row];
        x.onfocus = () => {
          selected = +x.dataset.row;
          try { x.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* old browser */ }
        };
        if (isMF(x)) {
          x.mathVirtualKeyboardPolicy = "manual"; // our own keys; no second keyboard
          x.smartMode = false;
          x.inlineShortcuts = MathEdit.SHORTCUTS;
          x.inputMode = useSystemKeyboard() ? "text" : "none";
          x.value = row.latex || MathEdit.textToLatex(row.input, CASEngine.normalize);
          x.addEventListener("input", () => {
            row.latex = x.value;
            row.input = MathEdit.latexToText(x.value);
            persist();
          });
          x.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              evaluate(+x.dataset.row);
            }
          }, true);
          return;
        }
        x.oninput = () => {
          prettify(x);
          row.input = x.value;
          delete row.latex;
          persist();
        };
        x.onkeydown = (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            evaluate(+x.dataset.row);
          }
        };
      });
      if (focusRow) {
        focusRow = false;
        const f = document.querySelector('[data-row="' + selected + '"]');
        if (f) f.focus();
      }
      $("#addRow").onclick = addRow;
    } else if (p.kind === "notes") wireNotes(p);
    else if (["geometry", "statistics", "spreadsheet"].includes(p.kind))
      $("#notes").oninput = (e) => {
        p.text = e.target.value;
        persist();
      };
    else if (p.kind === "graph")
      GraphKit.mount({ page: p, math, prepare: CASEngine.prepare, pretty: CASEngine.pretty, persist, $ });
    else if (p.kind === "tutor") {
      $("#ask").onclick = askTutor;
    } else if (p.kind === "tns") (p.builder ? wireBuilder(p) : wireTns(p));
    else if (p.kind === "python") $("#runPython").onclick = runPython;
  }

  // ---- Notes page: text with maths boxes in between, like a word processor -------------------------------
  let focusBlock = -1, nbSel = 0;
  function noteBlocks(p) {
    if (!Array.isArray(p.blocks) || !p.blocks.length) p.blocks = [{ t: "text", s: p.text || "" }];
    return p.blocks;
  }
  function syncNoteText(p) { // p.text stays as plain text for .tns export and older code
    p.text = noteBlocks(p).map((b) => (b.t === "math" ? (b.input || "") + (b.output ? "  =  " + b.output : "") : b.s)).join("\n");
  }
  function notesHtml(p) {
    const blocks = noteBlocks(p), ts = typesetOn();
    return (
      '<section class="page"><h3>' + esc(p.title) + ' <small>Notes &middot; <b>＋ Math box</b> puts typeset maths between the lines (Enter works it out)</small></h3><div id="nb">' +
      blocks.map((b, i) =>
        b.t === "math"
          ? '<div class="mbox" data-b="' + i + '">' +
            (ts ? '<math-field data-m="' + i + '" placeholder="maths"></math-field>' : '<input data-m="' + i + '" value="' + esc(b.input || "") + '" placeholder="maths" autocomplete="off" autocapitalize="off" spellcheck="false">') +
            '<output>' + esc(b.output || "") + '</output><button class="mx" data-del="' + i + '" title="Delete this box">✕</button></div>'
          : '<textarea class="tbox" data-b="' + i + '" rows="1" placeholder="' + (i === 0 ? "Write here" : "") + '">' + esc(b.s) + "</textarea>"
      ).join("") +
      '</div><div class="nbbar"><button id="nbText">＋ Text</button><button id="nbMath">＋ Math box</button></div></section>'
    );
  }
  function wireNotes(p) {
    const blocks = noteBlocks(p);
    const grow = (t) => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; };
    const save = () => { syncNoteText(p); persist(); };
    document.querySelectorAll("#nb textarea").forEach((t) => {
      grow(t);
      t.onfocus = () => (nbSel = +t.dataset.b);
      t.oninput = () => { blocks[+t.dataset.b].s = t.value; grow(t); save(); };
      t.onkeydown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "m") { e.preventDefault(); addBlock("math"); }
      };
    });
    const evalBlock = (i, field) => {
      const b = blocks[i], text = (b.input || "").trim();
      if (!text) return;
      const res = CASEngine.calculate(text, { math, Algebrite });
      b.output = res.kind === "question" ? "That reads like a question; use the AI Tutor page." : res.output;
      const out = document.querySelector('#nb [data-b="' + i + '"] output');
      if (out) out.textContent = b.output;
      save();
    };
    document.querySelectorAll("#nb [data-m]").forEach((x) => {
      const i = +x.dataset.m, b = blocks[i];
      x.addEventListener("focus", () => (nbSel = i));
      if (isMF(x)) {
        x.mathVirtualKeyboardPolicy = "manual";
        x.smartMode = false;
        x.inlineShortcuts = MathEdit.SHORTCUTS;
        x.inputMode = useSystemKeyboard() ? "text" : "none";
        x.value = b.latex || MathEdit.textToLatex(b.input || "", CASEngine.normalize);
        x.addEventListener("input", () => { b.latex = x.value; b.input = MathEdit.latexToText(x.value); save(); });
      } else {
        x.addEventListener("input", () => { b.input = x.value; delete b.latex; save(); });
      }
      x.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); evalBlock(i); }
      }, true);
    });
    document.querySelectorAll("#nb [data-del]").forEach((x) => {
      x.onclick = () => {
        blocks.splice(+x.dataset.del, 1);
        if (!blocks.length) blocks.push({ t: "text", s: "" });
        focusBlock = Math.min(+x.dataset.del, blocks.length - 1);
        save();
        render();
      };
    });
    function addBlock(kind) {
      const at = Math.min(nbSel, blocks.length - 1);
      let insertAt = at + 1;
      const a = document.activeElement;
      if (a && a.matches && a.matches("#nb textarea") && kind === "math") {
        // split the text at the caret: before, [math box], after
        const i = +a.dataset.b, c = a.selectionStart == null ? a.value.length : a.selectionStart;
        const before = a.value.slice(0, c), after = a.value.slice(c);
        blocks[i].s = before;
        blocks.splice(i + 1, 0, { t: "math", latex: "", input: "", output: "" }, { t: "text", s: after });
        focusBlock = i + 1;
      } else {
        blocks.splice(insertAt, 0, kind === "math" ? { t: "math", latex: "", input: "", output: "" } : { t: "text", s: "" });
        if (kind === "math" && (!blocks[insertAt + 1] || blocks[insertAt + 1].t === "math")) blocks.splice(insertAt + 1, 0, { t: "text", s: "" });
        focusBlock = insertAt;
      }
      save();
      render();
    }
    $("#nbText").onclick = () => addBlock("text");
    $("#nbMath").onclick = () => addBlock("math");
    if (focusBlock >= 0) {
      const f = document.querySelector('#nb [data-b="' + focusBlock + '"]');
      const el = f && (f.matches("textarea") ? f : f.querySelector("[data-m]"));
      focusBlock = -1;
      if (el) setTimeout(() => el.focus(), 50);
    }
  }

  function evaluate(i) {
    const rows = page().rows,
      r = rows[i],
      s = r.input.trim();
    if (!s) return;
    let res = CASEngine.calculate(s, { math, Algebrite });
    if (res.kind === "error" && /is an equation/.test(res.output) && !/^\s*(solve|nsolve)\s*\(/i.test(s)) {
      // an equation such as 5x-6=30: solve it for its letter (x first) instead of asking the user to type solve(...)
      const v = (s.match(/(?<![A-Za-z])[a-z](?![A-Za-z])/g) || []).sort((p, q) => (p === "x" ? -1 : q === "x" ? 1 : 0))[0];
      if (v) {
        const sol = CASEngine.calculate("solve(" + s + "," + v + ")", { math, Algebrite });
        if (sol.kind !== "error") res = sol;
      }
    }
    r.note = res.notes.join(" ");
    if (res.kind === "question") {
      // plain English, not maths: hand it to the AI tutor instead of the maths parser
      r.output = hasAI() ? "Asking the AI tutor\u2026" : "That reads like a question. Tap 🔑 AI to add a key.";
      if (hasAI()) {
        const mine = r;
        tutorRequest(res.question)
          .then((t) => (mine.output = t))
          .catch((e) => (mine.output = "AI error: " + e.message))
          .then(() => {
            if (doc.pages.some((pg) => pg.rows && pg.rows.includes(mine))) render();
          });
      }
    } else {
      r.output = res.output;
      if (res.kind === "error" && hasAI()) {
        // the calculator could not do it: let the AI tutor see the input and the error and explain
        const mine = r, err = res.output;
        r.output = err + "\nAsking the AI tutor\u2026";
        tutorRequest("I typed this into my calculator: " + s + "\nIt said: " + err + "\nWhat did I probably mean, and what is the answer?")
          .then((t) => (mine.output = err + "\nAI tutor: " + t))
          .catch(() => (mine.output = err))
          .then(() => {
            if (doc.pages.some((pg) => pg.rows && pg.rows.includes(mine))) render();
          });
      }
    }
    if (i === rows.length - 1) rows.push({ input: "", output: "" });
    selected = Math.min(i + 1, rows.length - 1);
    focusRow = true;
    render();
  }
  function addRow() {
    page().rows.push({ input: "", output: "" });
    selected = page().rows.length - 1;
    focusRow = true;
    render();
  }
  function activeInput() {
    const a = document.activeElement;
    if (a && a.matches && a.matches("[data-m]")) return a;
    return document.querySelector(".sel [data-row]") || document.querySelector("[data-row]");
  }
  // The calculator's keys, as LaTeX for the typeset editor.
  function mfInsert(x, v, tex) {
    x.focus();
    if (tex) return x.insert(tex);
    if (v === "del") return x.executeCommand("deleteBackward");
    let m;
    if (v === "^") return x.insert("^{#?}");
    if (v === "/") return x.insert("\\frac{#@}{#?}");
    if (v === "*") return x.insert("\\cdot ");
    if (v === "sqrt(") return x.insert("\\sqrt{#?}");
    if ((m = /^([A-Za-z]+)\($/.exec(v))) {
      const f = m[1], known = { sin: 1, cos: 1, tan: 1, ln: 1, log: 1, exp: 1 };
      return x.insert(known[f] ? "\\" + f + "\\left(#?\\right)" : "\\operatorname{" + f + "}\\left(#?\\right)");
    }
    x.insert(v);
  }
  /** Show x^2 as x², log_10 as log₁₀ etc. while typing, keeping the caret where it was. */
  function prettify(x) {
    const caret = x.selectionStart,
      before = CASEngine.pretty(x.value.slice(0, caret)),
      all = CASEngine.pretty(x.value);
    if (all === x.value) return;
    x.value = all;
    x.setSelectionRange(before.length, before.length);
  }
  function insert(v, tex) {
    let x = activeInput();
    if (!x) return;
    if (isMF(x)) {
      mfInsert(x, v, tex);
      x.dispatchEvent(new Event("input")); // make sure the row text is saved right away
      return;
    }
    let a = x.selectionStart,
      b = x.selectionEnd;
    if (v === "del") x.value = x.value.slice(0, a - (a === b ? 1 : 0)) + x.value.slice(b);
    else x.value = x.value.slice(0, a) + v + x.value.slice(b);
    const caret = a + (v === "del" ? (a === b ? -1 : 0) : v.length);
    x.setSelectionRange(Math.max(caret, 0), Math.max(caret, 0));
    prettify(x);
    page().rows[+x.dataset.row].input = x.value;
    x.focus();
  }
  async function orRequest(system, user, model) {
    const key = getKey();
    if (!key) throw Error("No AI key is set. Put it in config.js.");
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({
        model: model || "openrouter/free",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.status === 401 && !orRequest.asked) {
      // the saved key is invalid or revoked: let the person paste a working one (kept on this device only)
      orRequest.asked = true;
      const k = (prompt("The AI key was rejected (invalid or revoked). Paste a working OpenRouter key. It is saved on this device only:") || "").trim();
      if (k) {
        try { localStorage.setItem("cas-os-key", k); } catch (e) { /* storage blocked */ }
        orRequest.asked = false;
        return orRequest(system, user, model);
      }
    }
    orRequest.asked = false;
    if (!res.ok) throw Error((j.error && j.error.message) || "Request failed (" + res.status + ")");
    const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!text) throw Error("The AI returned an empty answer. Try again.");
    return text;
  }
  const TUTOR_SYSTEM =
    "You are a maths tutor built into a calculator. The student may type quickly: expect typos and missing closing brackets. " +
    "Work out what they most likely meant, say what you assumed, then answer. Use plain text maths only. No LaTeX.";
  const tutorRequest = (q) => aiRequest(TUTOR_SYSTEM, q);
  const FORMAT_SYSTEM =
    "You format pasted study notes for a TI-Nspire calculator Notes app. Reply with ONLY one JSON object, no markdown fences, no commentary:\n" +
    '{"pages":[{"title":"1. PAGE TITLE","lines":["# Heading","a normal line",""]}]}\n' +
    "Rules: keep ALL of the user's content and do not invent facts. Split into pages of at most 12 lines (a heading line starting with '# ' counts as one line). " +
    "Keep each line under about 40 characters by splitting long lines. Use '# ' for sub-headings and an empty string for a blank line. " +
    "Plain text only: no LaTeX, no markdown, no bold. Use these symbols where they fit: ² ³ √ ± π θ Δ ≤ ≥ ≠ ⇒. Write other maths in ASCII, e.g. a^m, log_b(x), int(f(x)dx). " +
    "Page titles are short, numbered and in capitals.";
  async function aiFormat(text, onProgress) {
    const chunks = TNS.chunkNotes(text, 3000);
    const pages = [];
    let used = 0;
    for (let i = 0; i < chunks.length; i++) {
      onProgress("Formatting part " + (i + 1) + " of " + chunks.length + "\u2026");
      try {
        pages.push(...TNS.parseAiPages(await aiRequest(FORMAT_SYSTEM, chunks[i])));
        used++;
      } catch (e) {
        pages.push(...TNS.localFormat(chunks[i]).items.map((p) => ({ title: p.a, lines: p.b.split("\n") })));
      }
    }
    return { pages, used, parts: chunks.length };
  }
  async function askTutor() {
    const p = page(),
      q = $("#question").value.trim();
    if (!q) return ($("#answer").textContent = "Type a question first.");
    $("#answer").textContent = "Thinking\u2026";
    try {
      p.answer = await tutorRequest(q);
      p.question = q;
      $("#answer").textContent = p.answer;
      persist();
    } catch (e) {
      $("#answer").textContent = "AI error: " + e.message;
    }
  }
  async function runPython() {
    let p = page(),
      o = $("#pythonOut");
    o.textContent = "Loading Python…";
    try {
      if (!py) {
        await new Promise((ok, bad) => {
          let s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js";
          s.onload = ok;
          s.onerror = bad;
          document.head.appendChild(s);
        });
        py = await loadPyodide();
      }
      let lines = [];
      py.setStdout({ batched: (x) => lines.push(x) });
      await py.runPythonAsync($("#code").value);
      p.code = $("#code").value;
      p.output = lines.join("\n") || "Done";
      o.textContent = p.output;
      persist();
    } catch (e) {
      o.textContent = "Python error: " + e.message;
    }
  }
  // ---- no-code calculator apps (notes / flashcards) ------------------------------------
  function builderHtml(p) {
    const b = p.builder,
      cards = b.mode === "cards",
      sel = Math.min(b.sel || 0, b.items.length - 1),
      it = b.items[sel];
    const opt = (v, label) => '<option value="' + v + '"' + ((b.theme || "dark") === v ? " selected" : "") + ">" + label + "</option>";
    return (
      '<section class="page tns builder"><h3>' + (cards ? "Flashcards app" : "Notes app") + " <small>for your TI-Nspire - no coding needed</small></h3>" +
      '<label>App title <input id="bTitle" value="' + esc(b.title) + '"></label>' +
      '<label>Colours <select id="bTheme">' + opt("dark", "Dark") + opt("light", "Light (white)") + "</select></label>" +
      '<nav class="bnav">' + b.items.map((x, i) => '<button data-bi="' + i + '" class="' + (i === sel ? "on" : "") + '">' + (i + 1) + "</button>").join("") + '<button id="bAdd">+ ' + (cards ? "Card" : "Page") + "</button></nav>" +
      "<label>" + (cards ? "Question" : "Page title") + ' <input id="bA" value="' + esc(it.a) + '"></label>' +
      "<label>" + (cards ? "Answer" : "Text") + ' <textarea id="bB" placeholder="' + (cards ? "The answer" : "Type one line per line. Start a line with # to make a heading. Long lines wrap and long pages continue on the next screen automatically.") + '">' + esc(it.b) + "</textarea></label>" +
      '<div class="tnsbar"><button id="bSym" title="Swap maths symbols the calculator may not draw for plain text">Symbols: </button><button id="bPrev">Preview</button><button id="bDel">Delete this ' + (cards ? "card" : "page") + '</button><button id="bSend">Send to calculator</button><button id="bSave">Save as .tns</button><button id="bCode">Edit the code instead</button></div>' +
      (cards ? "" : '<label>Paste a slab of notes <textarea id="bPaste" placeholder="Paste any notes here, then press Auto-format. It splits them into pages and headings for you."></textarea></label><div class="tnsbar"><button id="bFormat">Auto-format into pages</button></div><div class="tnsbar"><button id="bCopy">Copy as text for a Notes page</button><button id="bTxt">Download .txt</button><label class="file">Import a .lua or .txt notes file<input id="bLua" type="file" accept=".lua,.txt"></label></div>') +
      '<canvas id="bPreview" width="320" height="240" hidden></canvas>' +
      '<div class="tnsbar" id="bPrevBar" hidden><button id="bPp">&#9664; Back</button><button id="bPn">Next &#9654;</button>' + (cards ? '<button id="bPe">Show / hide answer</button>' : "") + "</div>" +
      '<output id="tnsOut">' + esc(p.status || "") + "</output>" +
      "<small>Save it, then copy the .tns onto your calculator with the TI-Nspire software. On the calculator use the left/right arrow keys" + (cards ? " and Enter to show the answer." : " to change page.") + " This is an approximate preview.</small></section>"
    );
  }
  function previewScreens(b, ctx) {
    const maxw = 300,
      rowsPer = Math.floor((240 - 30 - 24) / 14);
    const font = (st) => (st === "b" ? "bold " : "") + "9px sans-serif";
    const wrapJs = (text, style, rows) => {
      ctx.font = font(style);
      if (text === "") return void rows.push({ t: "", s: style });
      let line = "";
      for (const word of text.split(/\s+/).filter(Boolean)) {
        const t = line ? line + " " + word : word;
        if (ctx.measureText(t).width <= maxw) line = t;
        else {
          if (line) rows.push({ t: line, s: style });
          line = word;
        }
      }
      if (line) rows.push({ t: line, s: style });
    };
    const items = b.items.filter((x) => (x.a || "").trim() || (x.b || "").trim());
    const out = [];
    if (b.mode === "cards") {
      for (const c of items) {
        const q = [],
          a = [];
        wrapJs(c.a.trim(), "b", q);
        wrapJs(c.b.trim(), "r", a);
        out.push({ title: b.title, rows: q, ans: a });
      }
      return out;
    }
    for (const pg of items) {
      const rows = [];
      for (const l of (pg.b || "").replace(/\r/g, "").split("\n")) {
        if (l.startsWith("@m ") && window.MathEdit) {
          ctx.font = "9px sans-serif";
          const m = MathEdit.mathLine(ctx, l.slice(3), maxw);
          rows.push({ m, slots: Math.max(1, Math.ceil((m.a + m.d + 4) / 14)), t: "", s: "r" });
        } else l.startsWith("# ") ? wrapJs(l.slice(2), "b", rows) : wrapJs(l, "r", rows);
      }
      const list = [];
      let cur = [], used = 0;
      for (const r of rows) {
        const need = r.slots || 1;
        if (used + need > rowsPer && used > 0) { list.push(cur); cur = []; used = 0; }
        cur.push(r);
        used += need;
      }
      list.push(cur);
      list.forEach((rs, k) => out.push({ title: pg.a.trim() + (list.length > 1 ? " (" + (k + 1) + "/" + list.length + ")" : ""), rows: rs }));
    }
    return out;
  }
  function wireBuilder(p) {
    const b = p.builder,
      out = $("#tnsOut"),
      cv = $("#bPreview"),
      ctx = cv.getContext("2d");
    b.sel = Math.min(b.sel || 0, b.items.length - 1);
    const pv = { i: 0, ans: false };
    const draw = () => {
      if (cv.hidden) return;
      const th = TNS.THEMES[b.theme] || TNS.THEMES.dark,
        col = (c) => "rgb(" + c.join(",") + ")",
        sc = previewScreens(b, ctx);
      ctx.fillStyle = col(th.bg);
      ctx.fillRect(0, 0, 320, 240);
      if (!sc.length) return;
      pv.i = ((pv.i % sc.length) + sc.length) % sc.length;
      const s = sc[pv.i];
      ctx.textBaseline = "top";
      ctx.fillStyle = col(th.head);
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(b.mode === "cards" ? b.title + "  " + (pv.i + 1) + "/" + sc.length : s.title, 10, 6);
      const rows = b.mode === "cards" && pv.ans ? s.rows.concat([{ t: "", s: "r" }], s.ans) : s.rows;
      let yy = 30;
      rows.forEach((r) => {
        ctx.fillStyle = col(r.s === "b" ? th.sub : th.body);
        ctx.strokeStyle = col(th.body);
        if (r.m) {
          r.m.draw(10, yy + r.m.a + 2);
          yy += r.slots * 14;
          return;
        }
        ctx.font = (r.s === "b" ? "bold " : "") + "9px sans-serif";
        ctx.textBaseline = "top";
        ctx.fillText(r.t, 10, yy);
        yy += 14;
      });
      ctx.font = "9px sans-serif";
      ctx.fillStyle = col(th.hint);
      ctx.fillText(b.mode === "cards" ? "enter: show/hide answer    < > next card" : "< > change page    " + (pv.i + 1) + " of " + sc.length, 10, 222);
    };
    $("#bTitle").oninput = (e) => {
      b.title = e.target.value;
      persist();
      draw();
    };
    $("#bTheme").onchange = (e) => {
      b.theme = e.target.value;
      persist();
      draw();
    };
    const cur = () => b.items[b.sel];
    $("#bA").oninput = (e) => {
      cur().a = e.target.value;
      persist();
      draw();
    };
    $("#bB").oninput = (e) => {
      cur().b = e.target.value;
      persist();
      draw();
    };
    document.querySelectorAll("[data-bi]").forEach(
      (x) =>
        (x.onclick = () => {
          b.sel = +x.dataset.bi;
          render();
        }),
    );
    $("#bAdd").onclick = () => {
      b.items.push({ a: "", b: "" });
      b.sel = b.items.length - 1;
      render();
    };
    $("#bDel").onclick = () => {
      if (b.items.length === 1) return (out.textContent = "Keep at least one " + (b.mode === "cards" ? "card." : "page."));
      if (confirm("Delete this one?")) {
        b.items.splice(b.sel, 1);
        b.sel = Math.max(0, b.sel - 1);
        render();
      }
    };
    const symBtn = $("#bSym");
    const symLabel = () => (symBtn.textContent = "Symbols: " + (symOn() ? "replaced" : "kept"));
    symLabel();
    symBtn.onclick = () => { setSymOn(!symOn()); symLabel(); };
    $("#bPrev").onclick = () => {
      cv.hidden = $("#bPrevBar").hidden = !cv.hidden;
      pv.i = b.sel;
      pv.ans = false;
      draw();
    };
    $("#bPp").onclick = () => {
      pv.i--;
      pv.ans = false;
      draw();
    };
    $("#bPn").onclick = () => {
      pv.i++;
      pv.ans = false;
      draw();
    };
    if ($("#bPe"))
      $("#bPe").onclick = () => {
        pv.ans = !pv.ans;
        draw();
      };
    if ($("#bFormat")) {
      $("#bFormat").onclick = async () => {
        const raw = $("#bPaste").value.trim();
        if (!raw) return (out.textContent = "Paste some notes first.");
        if (b.items.some((x) => x.b.trim()) && !confirm("Replace the pages you have now with the formatted notes?")) return;
        $("#bFormat").disabled = true;
        let got, how;
        try {
          if (hasAI()) {
            const r = await aiFormat(raw, (m) => (out.textContent = m));
            got = { items: r.pages.map((p) => ({ a: p.title, b: p.lines.join("\n") })) };
            how = r.used === r.parts ? "Formatted with the AI." : "The AI failed on " + (r.parts - r.used) + " part(s); those used the simple formatter.";
          } else {
            got = TNS.localFormat(raw);
            how = "Formatted without AI (no key set).";
          }
          b.items = got.items.length ? got.items : b.items;
          b.sel = 0;
          p.status = how + " " + b.items.length + " page(s). Check them, then save or copy.";
        } finally {
          $("#bFormat").disabled = false;
        }
        render();
      };
    }
    if ($("#bCopy")) {
      $("#bCopy").onclick = async () => {
        try {
          await navigator.clipboard.writeText(TNS.plainNotes(b, { mathToPlain: MathEdit.toPlain, replaceSymbols: symOn() }));
          out.textContent = "Copied. In the TI-Nspire software open a Notes page and press Ctrl+V.";
        } catch (e) {
          out.textContent = "Could not copy automatically. Use Download .txt instead.";
        }
      };
      $("#bTxt").onclick = () => {
        download((b.title || "notes").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") + ".txt", new TextEncoder().encode(TNS.plainNotes(b, { mathToPlain: MathEdit.toPlain, replaceSymbols: symOn() })), "text/plain");
        out.textContent = "Saved. Open the .txt, select all, copy, and paste into a Notes page.";
      };
      $("#bLua").onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const txt = await f.text();
          let got;
          try {
            got = TNS.luaToItems(txt);
          } catch (e1) {
            // not a Lua script: treat it as plain notes (e.g. the Gem's "No-Code Notes" text)
            if (/\bon\.paint\b/.test(txt)) throw e1;
            got = TNS.localFormat(txt);
            got.title = b.title;
            if (!got.items.length) throw e1;
          }
          b.title = got.title;
          b.items = got.items;
          b.sel = 0;
          render();
        } catch (err) {
          out.textContent = err.message;
        }
      };
    }
    $("#bSend").onclick = async () => {
      try {
        const bytes = await TNS.write(TNS.newLuaDocument(TNS.luaViewer(Object.assign({}, b, { replaceSymbols: symOn() }))));
        await CalcUI.offer((b.title || "app").replace(/[^\w\- ]+/g, "").trim() + ".tns", bytes);
      } catch (e) {
        out.textContent = "Could not send: " + e.message;
      }
    };
    $("#bSave").onclick = async () => {
      try {
        const bytes = await TNS.write(TNS.newLuaDocument(TNS.luaViewer(Object.assign({}, b, { replaceSymbols: symOn() }))));
        download((b.title || "app").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") + ".tns", bytes);
        out.textContent = "Saved. Copy the .tns to your calculator.";
      } catch (e) {
        out.textContent = "Could not save: " + e.message;
      }
    };
    $("#bCode").onclick = () => {
      if (!confirm("Switch to the code view? You can then edit the Lua by hand, but the simple builder will no longer be used for this page.")) return;
      try {
        p.lua = TNS.luaViewer(Object.assign({}, b, { replaceSymbols: symOn() }));
        p.builder = null;
        p.sel = 0;
        render();
      } catch (e) {
        out.textContent = e.message;
      }
    };
  }

  // ---- TI-Nspire (.tns) pages ------------------------------------------------------
  const TNS_STARTER =
    '-- A TI-Nspire Lua program. Save this page as .tns and open it on the calculator.\n' +
    'function on.paint(gc)\n' +
    '  gc:setFont("sansserif", "b", 12)\n' +
    '  gc:drawString("Hello from CAS OS", 10, 10, "top")\n' +
    'end\n';
  // The editable "parts" of a .tns page: the Lua script (if any) and each file in the archive.
  function tnsParts(p) {
    const parts = [];
    if (p.lua != null) parts.push({ label: "Lua script", lua: true });
    p.files.forEach((f, i) => parts.push({ label: f.name + (f.kind === "xml" || f.kind === "text" ? "" : f.kind === "opaque" ? " (locked, kept as is)" : " (binary)"), index: i }));
    return parts;
  }
  function tnsDoc(p) {
    const files = p.files.map((f) => (f.kind === "text" ? { name: f.name, kind: "binary", data: new TextEncoder().encode(f.text) } : f.b64 ? { name: f.name, kind: f.kind, data: b64dec(f.b64), method: f.method, usize: f.usize } : { name: f.name, kind: f.kind, text: f.text, mode: f.mode, header: f.header }));
    if (p.pyName && !files.some((f) => f.name === "Problem1.xml")) files.push(TNS.pythonProblemFile(p.pyName));
    let d = { version: p.version, files };
    if (p.lua != null) {
      const cur = TNS.luaFromDocument(d);
      if (!cur || cur.source !== p.lua) d = cur ? TNS.replaceLua(d, p.lua) : { version: d.version, files: [...files, ...TNS.newLuaDocument(p.lua).files] };
    }
    return d;
  }
  function tnsFromRead(name, d) {
    const p = { kind: "tns", title: name, version: d.version, sel: 0, status: "", lua: null, files: [] };
    const TEXTY = /\.(py|txt|lua|csv)$/i;
    for (const f of d.files) p.files.push(f.kind === "binary" && TEXTY.test(f.name) ? { name: f.name, kind: "text", text: new TextDecoder().decode(f.data) } : f.kind === "xml" ? { name: f.name, kind: "xml", text: f.text, mode: f.mode, header: f.header } : { name: f.name, kind: f.kind, b64: b64enc(f.data), method: f.method });
    const lua = TNS.luaFromDocument(d);
    if (lua) p.lua = lua.source;
    return p;
  }
  function wireTns(p) {
    const sel = $("#tnsFile"),
      box = $("#tnsText"),
      out = $("#tnsOut");
    const show = () => {
      const part = tnsParts(p)[p.sel || 0];
      if (!part) {
        box.value = "";
        box.disabled = true;
        return;
      }
      const f = part.lua ? null : p.files[part.index];
      box.disabled = !!f && f.kind !== "xml" && f.kind !== "text";
      box.value = part.lua ? p.lua : f.kind === "xml" || f.kind === "text" ? f.text : "(" + (f.kind === "opaque" ? "locked" : "binary") + " file, kept exactly as it is)";
    };
    sel.onchange = () => {
      p.sel = +sel.value;
      show();
    };
    box.oninput = () => {
      const part = tnsParts(p)[p.sel || 0];
      if (part.lua) p.lua = box.value;
      else p.files[part.index].text = box.value;
      persist();
    };
    $("#tnsAddLua").onclick = () => {
      if (p.lua == null) p.lua = TNS_STARTER;
      p.sel = 0;
      render();
    };
    $("#tnsAddPy").onclick = () => {
      if (!p.files.some((f) => /\.py$/i.test(f.name))) {
        p.files.push({ name: "program.py", kind: "text", text: "from math import *\nprint(sqrt(2))\n" });
        if (!p.files.some((f) => f.name === "Problem1.xml")) {
          p.pyName = "program.py";
          p.lua = null; // a document runs either a Lua script or a Python script
        }
      }
      p.sel = tnsParts(p).findIndex((x) => !x.lua && /\.py$/i.test(p.files[x.index].name));
      render();
    };
    $("#tnsSend").onclick = async () => {
      try {
        await CalcUI.offer(p.title.replace(/\.tns$/i, "") + ".tns", await TNS.write(tnsDoc(p)));
      } catch (e) {
        out.textContent = "Could not send: " + e.message;
      }
    };
    $("#tnsSave").onclick = async () => {
      try {
        const warn = p.lua ? TNS.checkLua(p.lua) : null;
        if (warn && !confirm("This Lua script has a problem:\n\n" + warn + "\n\nSave it anyway?")) {
          out.textContent = "Not saved: " + warn;
          return;
        }
        const bytes = await TNS.write(tnsDoc(p));
        download(p.title.replace(/\.tns$/i, "") + ".tns", bytes);
        out.textContent = "Saved " + bytes.length + " bytes.";
      } catch (e) {
        out.textContent = "Could not save: " + e.message;
      }
    };
    show();
  }
  async function openTns(file) {
    const d = await TNS.read(new Uint8Array(await file.arrayBuffer()));
    const p = tnsFromRead(file.name, d);
    doc.pages.push(p);
    doc.active = doc.pages.length - 1;
    render();
  }
  async function exportTnsViewer() {
    const d = TNS.newLuaDocument(TNS.luaFromCasDoc(doc));
    download((doc.name || "CAS OS") + ".tns", await TNS.write(d));
  }

  function addPage(k) {
    let t = types.find((x) => x[0] === k),
      p = { kind: k, title: t[1], rows: [{ input: "", output: "" }] };
    if (["notes", "geometry", "statistics", "spreadsheet"].includes(k)) p.text = "";
    if (k === "graph") p.formula = "sin(x)";
    if (k === "tutor") p = { kind: k, title: "AI Tutor", question: "", answer: "" };
    if (k === "python") p = { kind: k, title: "Python", code: 'print("Hello from CAS OS")', output: "" };
    if (k === "tnsnotes" || k === "tnscards")
      p = {
        kind: "tns",
        title: k === "tnsnotes" ? "Notes app" : "Flashcards app",
        version: "0500",
        files: [],
        lua: null,
        sel: 0,
        status: "",
        builder:
          k === "tnsnotes"
            ? { mode: "notes", title: "My notes", theme: "dark", sel: 0, items: [{ a: "INDEX LAWS", b: "# Multiply and divide\na^m * a^n = a^(m+n)\na^m / a^n = a^(m-n)\n\n# Powers\n(a^m)^n = a^(mn)\na^0 = 1" }] }
            : { mode: "cards", title: "My flashcards", theme: "dark", sel: 0, items: [{ a: "What is a^0 ?", b: "1 (for any a that is not 0)" }] },
      };
    if (k === "tns") p = { kind: k, title: "new.tns", version: "0500", files: [], lua: TNS_STARTER, sel: 0, status: "" };
    doc.pages.push(p);
    doc.active = doc.pages.length - 1;
    selected = 0;
    render();
  }
  $("#pageTypes").innerHTML = types
    .map((t) => '<button data-kind="' + t[0] + '"><b>' + t[1] + "</b><small>" + t[2] + "</small></button>")
    .join("");
  document.querySelectorAll("[data-kind]").forEach(
    (b) =>
      (b.onclick = () => {
        addPage(b.dataset.kind);
        $("#picker").close();
      }),
  );
  $("#addPage").onclick = () => $("#picker").showModal();
  $("#deletePage").onclick = () => {
    if (doc.pages.length === 1) return alert("A document needs at least one page.");
    if (confirm("Delete this page?")) {
      doc.pages.splice(doc.active, 1);
      doc.active = Math.max(0, doc.active - 1);
      render();
    }
  };
  $("#clear").onclick = () => {
    if (page().kind === "calculator") {
      if (confirm("Clear all calculations on this page?")) {
        page().rows = [{ input: "", output: "" }];
        selected = 0;
        render();
      }
    } else if (confirm("Clear this page?")) {
      page().text = "";
      render();
    }
  };
  $("#exportInst").onclick = () => CalcUI.exportInstaller(doc, download);
  $("#docs").onclick = () => {
    $("#docName").value = doc.name;
    $("#documents").showModal();
  };
  $("#rename").onclick = () => {
    doc.name = $("#docName").value.trim() || "Untitled";
    persist();
  };
  $("#newDoc").onclick = () => {
    if (confirm("Start a new empty document?")) {
      doc = blank();
      selected = 0;
      render();
      $("#documents").close();
    }
  };
  $("#export").onclick = () => {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
    a.download = doc.name + ".casdoc";
    a.click();
  };
  $("#import").onchange = (e) => {
    let f = e.target.files[0],
      r = new FileReader();
    if (!f) return;
    r.onload = () => {
      try {
        doc = JSON.parse(r.result);
        if (!Array.isArray(doc.pages)) throw Error("No pages");
        doc.active = 0;
        doc.name = doc.name || "Imported document";
        render();
        $("#documents").close();
      } catch (x) {
        alert("Invalid CAS OS file: " + x.message);
      }
    };
    r.readAsText(f);
  };
  $("#importTns").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      await openTns(f);
      $("#documents").close();
    } catch (err) {
      alert("Could not open that .tns file: " + err.message);
    }
  };
  $("#exportTns").onclick = async () => {
    try {
      await exportTnsViewer();
    } catch (err) {
      alert("Could not make the .tns file: " + err.message);
    }
  };
  // ---- Solver view: Microsoft-Math-Solver-style keyboard (123 / functions / letters) ----
  (function buildSolverKeys() {
    const host = $("#sv");
    if (!host) return;
    const F = (n) => ["\\operatorname{" + n + "}\\left(#?\\right)"];
    // [label, text for plain rows, LaTeX for maths rows (optional), css class]
    const num = [
      ["AC", "@clear", "", "dark"], [",", ",", "", "", [["%", "%"], [";", ";"], ["!", "!"], ["'", "'"]]], ["7", "7"], ["8", "8"], ["9", "9"], ["÷", "/", "", "", [["/", "/"], ["∶", "/"]]],
      ["x", "x", "", "", [["y", "y"], ["z", "z"], ["t", "t"], ["n", "n"]]], ["√▢", "sqrt(", "", ""], ["4", "4"], ["5", "5"], ["6", "6"], ["×", "*"],
      ["▢²", "^2", "^{2}"], ["▢/▢", "/"], ["1", "1"], ["2", "2"], ["3", "3"], ["−", "-"],
      ["(", "(", "", "", [["[", "["], ["{", "{"], ["|", "|"]]], [")", ")", "", "", [["]", "]"], ["}", "}"]]], ["0", "0"], [".", ".", "", "", [[",", ","]]], ["=", "=", "", "", [["≠", "!="], ["≤", "<="], ["≥", ">="], ["<", "<"], [">", ">"]]], ["+", "+", "", "", [["±", "+/-"]]],
    ];
    const fn = [
      ["<", "<"], [">", ">"], ["≤", "<="], ["≥", ">="], ["≠", "!="], ["π", "pi", "\\pi "],
      ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["log", "log("], ["ln", "ln("], ["e", "e"],
      ["eˣ", "exp(", "e^{#?}"], ["xⁿ", "^"], ["|x|", "abs(", "\\operatorname{abs}\\left(#?\\right)"], ["n!", "!"], ["max", "max("], ["min", "min("],
      ["d/dx", "diff(", "\\operatorname{diff}\\left(#?,x\\right)"], ["∫", "integral(", "\\operatorname{integral}\\left(#?,x\\right)"], ["lim", "limit(", "\\operatorname{limit}\\left(#?,x,#?\\right)"], ["∞", "inf", "\\infty "], ["nPr", "npr(", "\\operatorname{npr}\\left(#?\\right)"], ["gcd", "gcd(", "\\operatorname{gcd}\\left(#?\\right)"],
    ];
    const mk = (n) => [n, n + "("];
    const more = [
      "asin acos atan sinh cosh tanh sec csc cot cbrt log2 logb ceil floor round mod lcm gcd ncr npr abs exp solve nsolve factor expand simplify completesquare approx fmin fmax tangentline arclen det inv transpose mean median std var randint binompdf binomcdf normpdf normcdf invnorm poissonpdf poissoncdf geompdf"
        .split(" ").map(mk),
    ][0].concat([["ⁿ√", "root(", "\\sqrt[#?]{#?}"], ["n!", "!"]]);
    const ltr = "abcdefghijklmnopqrstuvwxyz".split("").map((c) => [c, c]).concat([["α", "alpha", "\\alpha "], ["β", "beta", "\\beta "], ["θ", "theta", "\\theta "], ["σ", "sigma", "\\sigma "], ["μ", "mu", "\\mu "], ["ω", "omega", "\\omega "]]);
    const symMap = { "▢²": "^2", "√▢": "sqrt(", "▢/▢": "/" };
    const key = (k, cols) => {
      const [label, txt, tex, cls, alts] = k;
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.className = cls || (/^[0-9]$/.test(label) ? "num" : "");
      b.dataset.insert = txt;
      if (tex) b.dataset.tex = tex;
      if (txt === "@clear") { delete b.dataset.insert; b.onclick = () => { const x = activeInput(); if (x && isMF(x)) x.value = ""; else if (x) x.value = ""; if (x) x.dispatchEvent(new Event("input")); }; }
      if (alts) {
        // hold the key to pick one of its alternatives
        let timer = null, held = false;
        b.addEventListener("pointerdown", () => {
          held = false;
          timer = setTimeout(() => { held = true; showAlts(b, alts); }, 350);
        });
        const stop = () => clearTimeout(timer);
        b.addEventListener("pointerup", stop); b.addEventListener("pointerleave", stop); b.addEventListener("pointercancel", stop);
        b.addEventListener("click", (e) => { if (held) { e.stopImmediatePropagation(); e.preventDefault(); held = false; } }, true);
        b.classList.add("hasalt");
      }
      return b;
    };
    const showAlts = (anchor, alts) => {
      let pop = $("#svAlt");
      if (!pop) { pop = document.createElement("div"); pop.id = "svAlt"; document.body.appendChild(pop); }
      pop.innerHTML = "";
      alts.forEach(([l, t, tx]) => {
        const bt = document.createElement("button");
        bt.type = "button"; bt.textContent = l;
        bt.onpointerdown = (e) => e.preventDefault();
        bt.onclick = () => { pop.hidden = true; insert(t, tx); };
        pop.appendChild(bt);
      });
      const r = anchor.getBoundingClientRect();
      pop.hidden = false;
      pop.style.left = Math.max(4, Math.min(innerWidth - pop.offsetWidth - 4, r.left)) + "px";
      pop.style.top = r.top - pop.offsetHeight - 6 + "px";
      setTimeout(() => document.addEventListener("pointerdown", (e) => { if (!pop.contains(e.target)) pop.hidden = true; }, { once: true }), 0);
    };
    const pad = (keys, cls) => {
      const d = document.createElement("div");
      d.className = "svpad " + cls;
      keys.forEach((k) => d.appendChild(key(k)));
      return d;
    };
    const tabs = document.createElement("div");
    tabs.className = "svtabs";
    const names = [["123", "num"], ["f ∫ △", "fn"], ["more", "more"], ["abc", "ltr"]];
    const pads = { num: pad(num, "c6"), fn: pad(fn, "c6"), more: pad(more, "c5"), ltr: pad(ltr, "c8") };
    const show = (n) => {
      Object.entries(pads).forEach(([k, el]) => (el.hidden = k !== n));
      tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.svtab === n));
    };
    names.forEach(([l, n]) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = l; b.dataset.svtab = n; b.onclick = () => show(n);
      tabs.appendChild(b);
    });
    const act = document.createElement("div");
    act.className = "svact";
    act.innerHTML = '<button data-nav="left">←</button><button data-nav="right">→</button><button data-nav="down" title="Next row">↵</button><button data-action="del">⌫</button><button data-action="enter" class="go">Solve ➤</button>';
    host.append(tabs, pads.num, pads.fn, pads.more, pads.ltr, act);
    show("num");
    host.addEventListener("pointerdown", (e) => e.preventDefault());
  })();
  // ---- Gemini (Google) as an extra AI: great at photos and sketches ----
  const hasAI = () => !!(getKey() || geminiKey());
  const geminiKey = () => {
    let k = "";
    try { k = localStorage.getItem("cas-os-gemini") || ""; } catch (e) { /* storage blocked */ }
    const c = (window.CAS_CONFIG && window.CAS_CONFIG.geminiKey) || "";
    return k || (/^PASTE_/.test(c) ? "" : c);
  };
  async function geminiRequest(system, parts) {
    const key = geminiKey();
    if (!key) throw Error("No Gemini key set.");
    let err;
    for (const model of ["gemini-3.5-flash-lite"]) {
      try {
        const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }] }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw Error((j.error && j.error.message) || "Gemini request failed (" + res.status + ")");
        const t = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts.map((p) => p.text || "").join("");
        if (!t) throw Error("Gemini returned an empty answer.");
        return t;
      } catch (e) { err = e; if (/API key|permission|PERMISSION|UNAUTHENTICATED/i.test(e.message)) break; }
    }
    throw err;
  }
  /** OpenRouter first; if it fails and a Gemini key is set, Gemini answers instead. */
  async function aiRequest(system, user, model) {
    try {
      return await orRequest(system, user, model);
    } catch (e) {
      if (!geminiKey() || typeof user !== "string") throw e;
      return geminiRequest(system, [{ text: user }]);
    }
  }
  function openKeys() {
    let d = $("#keysDlg");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "keysDlg";
      d.innerHTML = '<h2>AI keys</h2><p>Kept on this device only. Gemini is tried first for Scan and Draw (it reads photos and sketches well); OpenRouter is the fallback, and Gemini is also the fallback for the AI tutor.</p><label>Gemini key (aistudio.google.com/apikey)<input id="kGem" autocomplete="off" spellcheck="false" style="width:100%"></label><br><br><label>OpenRouter key<input id="kOr" autocomplete="off" spellcheck="false" style="width:100%"></label><br><br><button id="kSave">Save</button> <button class="close">Close</button>';
      document.body.appendChild(d);
      d.querySelector(".close").onclick = () => d.close();
      d.querySelector("#kSave").onclick = () => {
        try {
          const g = d.querySelector("#kGem").value.trim(), o = d.querySelector("#kOr").value.trim();
          g ? localStorage.setItem("cas-os-gemini", g) : localStorage.removeItem("cas-os-gemini");
          o ? localStorage.setItem("cas-os-key", o) : localStorage.removeItem("cas-os-key");
        } catch (e) { /* storage blocked */ }
        d.close();
      };
    }
    let g = "", o = "";
    try { g = localStorage.getItem("cas-os-gemini") || ""; o = localStorage.getItem("cas-os-key") || ""; } catch (e) { /* storage blocked */ }
    d.querySelector("#kGem").value = g;
    d.querySelector("#kOr").value = o;
    d.showModal();
  }
  // ---- Scan / Draw: read maths from a photo or a sketch with a vision model ----
  async function readMathImage(dataUrl) {
    const sys = "You read handwritten or printed maths from an image. Reply with ONLY the expression or equation on one line in plain ASCII: x^2, sqrt(x), a/b, *, pi, integral(f,x). Use + - * / ^ = ( ). If there are several lines, join them with ' ; '. No words, no LaTeX, no explanation.";
    const user = [{ type: "text", text: "Transcribe the maths in this image." }, { type: "image_url", image_url: { url: dataUrl } }];
    let err;
    const clean = (t) => t.replace(/```[a-z]*|```|\$|\\\(|\\\)/g, "").split("\n")[0].trim();
    if (geminiKey()) {
      try {
        const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
        return clean(await geminiRequest(sys, [{ text: "Transcribe the maths in this image." }, { inline_data: { mime_type: m[1], data: m[2] } }]));
      } catch (e) { err = e; }
    }
    for (const m of ["google/gemma-3-27b-it:free", "openrouter/free"]) {
      try {
        const t = await orRequest(sys, user, m);
        return t.replace(/```[a-z]*|```|\$|\\\(|\\\)/g, "").split("\n")[0].trim();
      } catch (e) { err = e; }
    }
    throw err;
  }
  /** Show what the AI read in an editable box (with a typeset preview) so mistakes can be fixed before solving. */
  function reviewRead(text) {
    const host = $("#sv");
    let rv = $("#svReview");
    if (!rv) {
      rv = document.createElement("div");
      rv.id = "svReview";
      rv.innerHTML = '<label>Check what I read (edit if it is wrong). Use ; between lines.</label><math-field id="svRvPrev" read-only></math-field><input id="svRvText" spellcheck="false" autocapitalize="off" autocomplete="off"><div class="svact r"><button data-r="cancel">Cancel</button><button data-r="use" class="go">Use this ➤</button></div>';
      host.prepend(rv);
      rv.querySelector("#svRvText").addEventListener("input", (e) => prev(e.target.value));
      rv.onclick = (e) => {
        const r = e.target.dataset && e.target.dataset.r;
        if (!r) return;
        const v = rv.querySelector("#svRvText").value.trim();
        rv.hidden = true;
        if (r === "use" && v) putInRow(v);
      };
    }
    const prev = (t) => {
      const m = rv.querySelector("#svRvPrev");
      try { if (m.setValue) m.setValue(MathEdit.textToLatex(t.split(";")[0], CASEngine.normalize)); } catch (e) { /* preview only */ }
    };
    rv.hidden = false;
    rv.querySelector("#svRvText").value = text;
    prev(text);
    rv.querySelector("#svRvText").focus();
  }
  function putInRow(text) {
    const x = activeInput();
    if (!x) return;
    const parts = String(text).split(/\s*;\s*/).filter(Boolean);
    const p = page();
    parts.forEach((t, k) => {
      let row = +x.dataset.row + k;
      if (!p.rows[row]) p.rows.push({ input: "", output: "" });
      p.rows[row].input = t;
      delete p.rows[row].latex;
    });
    render();
    const first = +x.dataset.row;
    parts.forEach((t, k) => evaluate(first + k));
    render();
  }
  async function scanFile(file) {
    const st = $("#svStatus");
    st.textContent = "Reading the image…";
    try {
      const url = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = () => rej(Error("Could not open that image."));
        img.src = URL.createObjectURL(file);
      });
      const text = await readMathImage(url);
      if (!text) throw Error("Could not find any maths in the image.");
      st.textContent = "Read it. Check it below.";
      reviewRead(text);
    } catch (e) { st.textContent = "Scan failed: " + e.message; }
  }
  (function buildScanDraw() {
    const host = $("#sv");
    if (!host) return;
    const bar = document.createElement("div");
    bar.className = "svmode";
    bar.innerHTML = '<button data-mode="scan">📷 Scan</button><button data-mode="draw">✎ Draw</button><button data-mode="type" class="on">⌨ Type</button><span id="svStatus"></span>';
    const file = document.createElement("input");
    file.type = "file"; file.accept = "image/*"; file.setAttribute("capture", "environment"); file.hidden = true;
    file.onchange = () => { if (file.files[0]) scanFile(file.files[0]); file.value = ""; };
    const dr = document.createElement("div");
    dr.id = "svDraw"; dr.hidden = true;
    dr.innerHTML = '<canvas width="900" height="360"></canvas><div class="svact d"><button data-d="undo">Undo</button><button data-d="clear">Clear</button><button data-d="read" class="go">Read it ➤</button></div>';
    host.prepend(bar, file, dr);
    const cv = dr.querySelector("canvas"), g = cv.getContext("2d");
    let strokes = [], cur = null;
    const paint = () => {
      g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
      g.strokeStyle = "#111"; g.lineWidth = 6; g.lineCap = g.lineJoin = "round";
      for (const s of strokes) { g.beginPath(); s.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); if (s.length === 1) g.lineTo(s[0][0] + 0.1, s[0][1]); g.stroke(); }
    };
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * cv.width) / r.width, ((e.clientY - r.top) * cv.height) / r.height]; };
    cv.style.touchAction = "none";
    cv.onpointerdown = (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); paint(); };
    cv.onpointermove = (e) => { if (cur) { cur.push(pt(e)); paint(); } };
    cv.onpointerup = cv.onpointercancel = () => (cur = null);
    dr.onclick = async (e) => {
      const d = e.target.dataset && e.target.dataset.d;
      if (d === "undo") strokes.pop();
      else if (d === "clear") strokes = [];
      else if (d === "read") {
        if (!strokes.length) return;
        const st = $("#svStatus");
        st.textContent = "Reading your sketch…";
        try {
          const text = await readMathImage(cv.toDataURL("image/jpeg", 0.9));
          if (!text) throw Error("Could not read that. Try writing larger.");
          st.textContent = "Read it. Check it below.";
          strokes = []; paint();
          setMode("type");
          reviewRead(text);
        } catch (err) { st.textContent = "Couldn't read it: " + err.message; }
      }
      paint();
    };
    paint();
    function setMode(m) {
      bar.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
      dr.hidden = m !== "draw";
      host.classList.toggle("drawing", m === "draw");
    }
    bar.onclick = (e) => {
      const m = e.target.dataset && e.target.dataset.mode;
      if (!m) return;
      if (m === "scan") file.click();
      else setMode(m);
    };
  })();
  function viewMode() {
    let v = null;
    try { v = localStorage.getItem("cas-os-view"); } catch (e) { /* storage blocked */ }
    if (v === "solver" || v === "nspire") return v;
    return window.matchMedia && matchMedia("(pointer: coarse)").matches ? "solver" : "nspire";
  }
  function applyView() {
    const s = viewMode() === "solver";
    document.body.classList.toggle("solver", s);
    const vt = $("#viewToggle");
    if (vt) vt.textContent = s ? "View: Solver" : "View: TI‑Nspire";
  }
  applyView();
  const kbtn = $("#keysBtn");
  if (kbtn) kbtn.onclick = openKeys;
  const vtBtn = $("#viewToggle");
  if (vtBtn) vtBtn.onclick = () => {
    try { localStorage.setItem("cas-os-view", viewMode() === "solver" ? "nspire" : "solver"); } catch (e) { /* storage blocked */ }
    applyView();
  };
  document.querySelectorAll(".close").forEach((x) => (x.onclick = () => x.closest("dialog").close()));
  document.querySelectorAll("[data-insert]").forEach((x) => (x.onclick = () => insert(x.dataset.insert, x.dataset.tex)));
  document.querySelectorAll("[data-action]").forEach(
    (x) =>
      (x.onclick = () => {
        let a = x.dataset.action;
        if (a === "docs") $("#docs").click();
        else if (a === "menu") openMenu();
        else if (a === "clear") $("#clear").click();
        else if (a === "del") insert("del");
        else if (a === "enter") {
          let x = activeInput();
          if (x && x.dataset.m != null) x.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
          else if (x) evaluate(+x.dataset.row);
        }
      }),
  );
  // direction pad: up/down change row, left/right move the cursor, centre = enter.
  // On pages that are not a calculator, left/right switch page.
  document.querySelectorAll("[data-nav]").forEach(
    (b) =>
      (b.onclick = () => {
        const d = b.dataset.nav,
          p = page();
        if (p.kind !== "calculator") {
          const next = doc.active + (d === "right" ? 1 : d === "left" ? -1 : 0);
          if (next !== doc.active && next >= 0 && next < doc.pages.length) {
            doc.active = next;
            selected = 0;
            render();
          }
          return;
        }
        const x = activeInput();
        if (d === "up" || d === "down") {
          selected = Math.max(0, Math.min(p.rows.length - 1, selected + (d === "down" ? 1 : -1)));
          render();
          const row = document.querySelector('[data-row="' + selected + '"]');
          if (row) row.focus();
        } else if (isMF(x) && (d === "left" || d === "right")) {
          x.focus();
          x.executeCommand(d === "right" ? "moveToNextChar" : "moveToPreviousChar");
        } else if (x && (d === "left" || d === "right")) {
          const at = Math.max(0, Math.min(x.value.length, (x.selectionStart == null ? x.value.length : x.selectionStart) + (d === "right" ? 1 : -1)));
          x.focus();
          x.setSelectionRange(at, at);
        } else if (x && d === "center") evaluate(+x.dataset.row);
      }),
  );
  function showMenu(cat) {
    const box = $("#commandTypes");
    const items = cat === undefined ? MENU.map((m, n) => [(n + 1) + ": " + m[0], n]) : MENU[cat][1].map((m, n) => [m[0], m[1]]);
    box.innerHTML =
      (cat === undefined ? "" : '<button data-back="1">◀ Back</button>') +
      items.map((c, n) => '<button data-i="' + n + '">' + (cat === undefined ? c[0] : (n + 1) + ": " + c[0]) + "</button>").join("");
    box.querySelectorAll("[data-i]").forEach(
      (x) =>
        (x.onclick = () => {
          const n = +x.dataset.i;
          if (cat === undefined) return showMenu(n);
          const v = MENU[cat][1][n][1];
          $("#commands").close();
          if (v === "@ai") {
            let t = doc.pages.findIndex((p) => p.kind === "tutor");
            if (t < 0) addPage("tutor");
            else {
              doc.active = t;
              render();
            }
          } else if (v === "@clear") $("#clear").click();
          else insert(v);
        }),
    );
    const back = box.querySelector("[data-back]");
    if (back) back.onclick = () => showMenu();
  }
  $("#commands").addEventListener("show", () => showMenu());
  const openMenu = () => {
    showMenu();
    $("#commands").showModal();
  };
  window.__openMenu = openMenu;
  // Calculator keys must not steal focus from the row being typed in (it would drop the caret and, on iPad, flash the keyboard).
  document.querySelectorAll(".keys button,.letters button,.side button,.pad button").forEach((b) => b.addEventListener("pointerdown", (e) => e.preventDefault()));
  if (window.MathfieldElement) {
    MathfieldElement.soundsDirectory = null;
    MathfieldElement.plonkSound = null;
    MathfieldElement.keypressSound = null;
  }
  const ts = $("#tsToggle");
  if (ts) {
    ts.classList.toggle("on", typesetOn());
    ts.onclick = () => {
      try { localStorage.setItem("cas-os-typeset", typesetOn() ? "0" : "1"); } catch (e) { /* storage blocked */ }
      ts.classList.toggle("on", typesetOn());
      render();
    };
  }
  const kb = $("#kbToggle");
  if (kb) {
    const paint = () => { kb.classList.toggle("on", useSystemKeyboard()); kb.title = useSystemKeyboard() ? "Using the device keyboard" : "Using the calculator keys"; };
    kb.onclick = () => {
      try { localStorage.setItem("cas-os-system-keyboard", useSystemKeyboard() ? "0" : "1"); } catch (e) { /* storage blocked */ }
      paint(); render();
    };
    paint();
  }
  try {
    render();
  } catch (e) {
    console.error(e);
    // A saved page that cannot be drawn must not leave a blank screen: fall back to its first page that can.
    for (let i = 0; i < doc.pages.length; i++) {
      doc.active = i;
      try { render(); break; } catch (e2) { /* try the next one */ }
    }
  }
  document.addEventListener("keydown", (e) => {
    if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (document.querySelector("dialog[open]")) return;
    if (e.code === "KeyM") { e.preventDefault(); openMenu(); }
    else if (e.code === "KeyD") { e.preventDefault(); $("#docs").click(); }
  });
})();
