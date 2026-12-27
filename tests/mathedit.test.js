const test = require("node:test");
const assert = require("node:assert");
const math = require("mathjs");
const Algebrite = require("algebrite");
const ME = require("../mathedit.js");
const E = require("../engine.js");
const L = ME.latexToText;

test("latex -> engine text", () => {
  assert.equal(L("x^{2}+3x"), "x^2+3x");
  assert.equal(L("\\frac{x^{2}}{4}"), "((x^2)/(4))");
  assert.equal(L("\\sqrt{x+1}"), "sqrt(x+1)");
  assert.equal(L("\\sqrt[3]{8}"), "((8)^(1/(3)))");
  assert.equal(L("e^{-x}"), "e^(-x)");
  assert.equal(L("2\\cdot 3\\times 4"), "2*3*4");
  assert.equal(L("\\log_{10}\\left(100\\right)"), "log_10(100)");
  assert.equal(L("\\ln\\left(x\\right)"), "ln(x)");
  assert.equal(L("\\sin\\left(\\pi\\right)"), "sin(pi)");
  assert.equal(L("\\operatorname{solve}\\left(x^{2}=4,x\\right)"), "solve(x^2=4,x)");
  assert.equal(L("\\mathrm{factor}\\left(x^{2}-9\\right)"), "factor(x^2-9)");
  assert.equal(L("\\left|x-3\\right|"), "abs(x-3)");
  assert.equal(L("x\\le 3"), "x<=3");
  assert.equal(L("\\frac{d}{dx}\\left(x^{3}\\right)"), "diff(x^3,x)");
  assert.equal(L("\\int x^{2}\\,dx"), "integral(x^2,x)");
  assert.equal(L("\\int xdx"), "integral(x,x)");
  assert.equal(L("\\int_{0}^{2}x^{2}\\,dx"), "integral(x^2,x,0,2)");
  assert.equal(L("\\lim_{x\\to 0}\\frac{\\sin x}{x}"), "limit(((sin(x))/(x)),x,0)");
  assert.equal(L("\\arcsin\\left(0.5\\right)"), "asin(0.5)");
  assert.equal(L("\\placeholder{}+1"), "+1");
  assert.equal(L("\\sin x+\\cos 2"), "sin(x)+cos(2)");
  // typed straight through without leaving a power or subscript
  assert.equal(L("e^{\\left(2\\right)+\\sqrt{4}}"), "e^(2)+sqrt(4)");
  assert.equal(L("\\log_{10\\left(100\\right)}"), "log_10(100)");
  assert.equal(L("\\operatorname{\\mathrm{factor}}\\left(x^{2}-9\\right)"), "factor(x^2-9)");
  assert.equal(L(""), "");
});

test("engine text -> latex", () => {
  assert.equal(ME.textToLatex("x^2+3x"), "x^{2}+3x");
  assert.equal(ME.textToLatex("sqrt(x+1)"), "\\sqrt{x+1}");
  assert.equal(ME.textToLatex("1/2+x"), "\\frac{1}{2}+x");
  assert.equal(ME.textToLatex("solve(x^2=4,x)"), "\\operatorname{solve}(x^{2}=4,x)");
  assert.equal(ME.textToLatex("sin(pi/2)"), "\\sin(\\pi/2)");
  assert.equal(ME.textToLatex("log_10(100)"), "\\log_{10}(100)");
  assert.equal(ME.textToLatex("a*b"), "a\\cdot b");
  assert.equal(ME.textToLatex("e^(-x)"), "e^{-x}");
  assert.equal(ME.textToLatex("abs(x)"), "\\left|x\\right|");
  assert.equal(ME.textToLatex("x²+log₁₀(100)", E.normalize), "x^{2}+\\log_{10}(100)");
});

test("round trip keeps the maths", () => {
  for (const t of ["x^2+3*x", "sqrt(x+1)", "solve(x^2=4,x)", "sin(pi/2)", "log_10(100)", "e^(-x)", "abs(x-3)", "factor(x^2-9)", "(x+1)^(2)"]) {
    const back = L(ME.textToLatex(t));
    const a = E.calculate(t, { math, Algebrite }).output, b = E.calculate(back, { math, Algebrite }).output;
    assert.equal(b, a, t + " -> " + back);
  }
});

test("typed latex goes through the calculator", () => {
  const run = (latex) => E.calculate(L(latex), { math, Algebrite }).output;
  assert.match(run("\\operatorname{solve}\\left(x^{2}=4,x\\right)"), /-2.*2/);
  assert.match(run("\\frac{1}{2}+\\frac{1}{3}"), /^(5\/6|0\.8333)/);
  assert.equal(run("\\log_{10}\\left(100\\right)"), "2");
  assert.equal(run("\\sqrt{16}"), "4");
  assert.match(run("\\operatorname{diff}\\left(x^{3}\\right)"), /3.*x/);
  assert.match(run("\\int_{0}^{2}x^{2}\\,dx"), /8\/3|2\.66/);
  assert.match(run("\\frac{d}{dx}\\left(x^{3}\\right)"), /3.*x/);
});

test("maths box text for the calculator's Notes (display form)", () => {
  const TNS = require("../tns.js");
  const D = (l) => TNS.symbolize(ME.toPlain(l));
  assert.equal(D("\\frac{1}{2}"), "1/2");
  assert.equal(D("\\frac{x+1}{2}"), "(x+1)/2");
  assert.equal(D("x^{2}+y^{3}"), "x²+y³");
  assert.equal(D("x^{4}"), "x^4");
  assert.equal(D("\\sqrt{x+1}"), "√(x+1)");
  assert.equal(D("\\pi r^{2}"), "πr²");
  assert.equal(D("a\\le b\\ne c"), "a≤b≠c");
  assert.equal(D("\\frac{d}{dx}"), "d/dx");
  assert.equal(D("\\theta+\\alpha"), "θ+α");
  assert.equal(D("\\log_{10}\\left(100\\right)"), "log₁₀(100)");
  assert.equal(D("A\\Rightarrow B"), "A⇒B");
  assert.equal(D("\\frac{-b\\pm\\sqrt{b^{2}-4ac}}{2a}"), "(-b±√(b²-4ac))/(2a)");
  // the engine form is unchanged
  assert.equal(ME.latexToText("\\frac{1}{2}"), "((1)/(2))");
});
