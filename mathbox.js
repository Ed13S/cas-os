/* "Insert maths" dialog for the no-code notes builder: a typeset editor with a palette of templates and symbols (like
 * Word's equation tool). Inserts the result as plain text the calculator's Notes font can draw (x², ½ as 1/2, √(x), π, ≤ ...). */
(function () {
  const PALETTE = [
    ["Templates", [
      ["a/b", "\\frac{#@}{#?}", "Fraction"], ["xⁿ", "#@^{#?}", "Power"], ["x²", "#@^{2}", "Squared"], ["x₂", "_{#?}", "Subscript"],
      ["√", "\\sqrt{#?}", "Square root"], ["ⁿ√", "\\sqrt[#?]{#?}", "nth root"], ["|x|", "\\left|#?\\right|", "Absolute value"],
      ["( )", "\\left(#?\\right)", "Brackets"], ["d/dx", "\\frac{d}{dx}", "Derivative"], ["∫", "\\int_{#?}^{#?}#?\\,dx", "Integral"],
      ["lim", "\\lim_{x\\to #?}", "Limit"], ["logₙ", "\\log_{#?}\\left(#?\\right)", "Log with a base"],
    ]],
    ["Symbols", [
      ["π", "\\pi"], ["θ", "\\theta"], ["α", "\\alpha"], ["β", "\\beta"], ["ω", "\\omega"], ["μ", "\\mu"], ["σ", "\\sigma"], ["Δ", "\\Delta"],
      ["±", "\\pm"], ["×", "\\times"], ["÷", "\\div"], ["≤", "\\le"], ["≥", "\\ge"], ["≠", "\\ne"], ["≈", "\\approx"], ["∞", "\\infty"],
      ["→", "\\to"], ["⇒", "\\Rightarrow"], ["⇔", "\\Leftrightarrow"], ["°", "^{\\circ}"],
    ]],
    ["Functions", [
      ["sin", "\\sin\\left(#?\\right)"], ["cos", "\\cos\\left(#?\\right)"], ["tan", "\\tan\\left(#?\\right)"], ["ln", "\\ln\\left(#?\\right)"],
      ["log", "\\log\\left(#?\\right)"], ["eˣ", "e^{#?}"], ["sin⁻¹", "\\arcsin\\left(#?\\right)"], ["cos⁻¹", "\\arccos\\left(#?\\right)"],
    ]],
  ];
  let dlg = null, field = null, onInsert = null;

  function build() {
    dlg = document.createElement("dialog");
    dlg.id = "mathBox";
    dlg.innerHTML =
      "<h2>Insert maths</h2>" +
      '<math-field id="mbField" placeholder="Type here, or use the buttons"></math-field>' +
      '<div id="mbPal">' +
      PALETTE.map((g, gi) => "<h4>" + g[0] + '</h4><div class="mbg">' + g[1].map((b, i) => '<button data-g="' + gi + '" data-i="' + i + '" title="' + (b[2] || b[0]) + '">' + b[0] + "</button>").join("") + "</div>").join("") +
      "</div>" +
      '<p class="mbhint">If you copy the notes as text for the calculator\'s own Notes page, this line becomes:</p><pre id="mbPlain"></pre>' +
      '<small>In your Notes app the maths is drawn with stacked fractions, powers and roots. Press ▶ to leave a fraction or power.</small>' +
      '<div class="tnsbar"><button id="mbInsert">Insert</button><button id="mbCancel">Cancel</button></div>';
    document.body.appendChild(dlg);
    field = dlg.querySelector("#mbField");
    field.mathVirtualKeyboardPolicy = "manual";
    field.smartMode = false;
    field.inlineShortcuts = MathEdit.SHORTCUTS;
    const preview = () => { dlg.querySelector("#mbPlain").textContent = plain() || "(empty)"; };
    field.addEventListener("input", preview);
    dlg.querySelectorAll("#mbPal button").forEach((b) => {
      b.addEventListener("pointerdown", (e) => e.preventDefault());
      b.onclick = () => { field.focus(); field.insert(PALETTE[+b.dataset.g][1][+b.dataset.i][1]); preview(); };
    });
    dlg.querySelector("#mbCancel").onclick = () => dlg.close();
    dlg.querySelector("#mbInsert").onclick = () => {
      const t = plain(), latex = field.value.trim();
      dlg.close();
      if (t && onInsert) onInsert(t, latex);
    };
    field.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); dlg.querySelector("#mbInsert").click(); }
    });
  }
  const plain = () => TNS.symbolize(MathEdit.toPlain(field.value)).trim();

  function open(cb) {
    if (!(window.customElements && customElements.get("math-field")) || !window.MathEdit) {
      const t = prompt("Type the maths as text (the equation editor did not load):");
      if (t) cb(TNS.symbolize(t), "");
      return;
    }
    if (!dlg) build();
    onInsert = cb;
    field.value = "";
    dlg.querySelector("#mbPlain").textContent = "(empty)";
    dlg.showModal();
    setTimeout(() => field.focus(), 80);
  }
  window.MathBox = { open };
})();
