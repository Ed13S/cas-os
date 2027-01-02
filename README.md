# CAS OS

A TI-Nspire-style student calculator that runs in the browser. Free, with nothing to install.

- **CAS maths:** solve, factor, expand, simplify, derivatives, integrals, limits, logs and more, with a menu laid out like the TI-Nspire CX II CAS.
- **Graphs:** up to four functions, zoom, auto zoom, trace, and automatic intercepts, turning points and intersections.
- **TI-Nspire files:** open, edit and create `.tns` files, including a no-code Notes / Flashcards builder that produces a Lua app for the calculator.
- **AI tutor:** plain-English maths questions go to an OpenRouter model.

## Open it

**Use it online: <https://ed13s.github.io/cas-os/>**

Nothing to install and no account. It loads math.js and Algebrite from a CDN, so you need an internet connection the first time.

## Using it

**Calculator page.** Type and press Enter. Missing closing brackets are added for you (`solve(x^2=4` works) and the row shows a note saying what was added. Typos and everyday words are understood: `factorise x^2-9`, `differentate x^3`, `what is the derivative of x^2`. Press **menu** for the command list.

| Area | Commands |
|---|---|
| Algebra | `solve`, `nSolve`, `zeros`, `factor`, `expand`, `simplify`, `completeSquare` |
| Calculus | `diff(f,x)`, `diff(f,x,2)`, `integral(f,x)`, `integral(f,x,a,b)`, `limit(f,x,a)`, `fMin`, `fMax`, `tangentLine`, `arcLen` |
| Number | `approx`, `approxFraction`, `gcd`, `lcm`, `remainder`, `5!` |
| Probability and statistics | `nPr`, `nCr`, `randInt`, `mean`, `median`, `stdDev`, `variance` |
| Matrices | `det`, `inv`, `transpose`, `[1,2;3,4]` |
| Logs | `log(x)` base 10, `ln(x)`, `log_2(x)` any base |

Anything that reads like a sentence is sent to the AI tutor.

**Graph page.** One function per line. **＋/－** or the mouse wheel zoom, **Standard** resets to -10..10, **Auto zoom** fits the interesting points, **Square** equalises the axes. **Mode: Pan** drags the graph, **Mode: Trace** follows your finger or mouse (arrow keys also work) and snaps to special points. Intercepts, minima/maxima and intersections are marked and listed.

**TI-Nspire files.** Use **Docs → Open .tns / Export .tns**, or add a *Calculator app: Notes* or *Flashcards* page, type your content, and export. Copy the `.tns` to the calculator with the TI-Nspire software. The *TI-Nspire file (advanced)* page edits Lua and Python scripts inside `.tns` files made by CAS OS.

Limits: the Notes, Calculator and Lua pages inside `.tns` files saved by TI's own software are encrypted, so CAS OS cannot read or edit them. Python files (`.py`) inside a TI-made document are not encrypted, so CAS OS can open, edit and re-save those. It can open and edit only `.tns` files it made itself. To change an existing TI file, edit it in the TI-Nspire software and paste text in from CAS OS.

See [USER_MANUAL.md](USER_MANUAL.md) for more detail.

## AI tutor

Plain-English maths questions go to an AI tutor. If the tutor is not switched on for the site, those questions will not get an answer, but all the maths, graphing and `.tns` features still work.

## Credits

[math.js](https://mathjs.org) and [Algebrite](http://algebrite.org) do the maths. The `.tns` writer follows [Luna](https://github.com/ndless-nspire/Luna) (MPL 1.1).

## Send to your calculator over USB

Click **⇄ Calculator** in the top bar (Chrome or Edge only), plug in the calculator and press **Connect calculator**.

- **Send file(s)** copies any files into the folder you are viewing. Existing files are never replaced without asking.
- **＋ New folder** makes a folder (nested names like `Maths/Week 1` work). Click a folder to open it, **⬆ Up** to go back.
- **Send a folder** uploads a whole folder from your computer, keeping its sub-folders.
- **Send to calculator** buttons sit beside **Save as .tns** in the notes builder and the .tns editor.
- **Install all UDFs** sends `UDF Guide.tns` (how-to pages for every function). Open it on the calculator, press **i**, and every `Define` line from `docs/udfs/udfs.txt` is defined for you. This is experimental (not yet tried on real hardware); fallback: *Copy Program Editor installer text*, paste it into one new program, run `installudfs()`.

Native Calculator pages made by TI software are encrypted, so CAS OS cannot write them. That is why UDFs go in via an installer.

The USB code in `vendor/nspirelink/` is GPL-3.0-or-later (see its LICENSE). It has only been tested against a simulator.

<!-- more-tools:start -->
## More free tools

Everything below runs in your browser with nothing to install. My main site is <https://ed13s.github.io/>.

| Tool | What it does |
|---|---|
| [MakeSpec](https://ed13s.github.io/MakeSpec/) | Turn a project idea into a build plan, 3D model, circuit and code |
| [WireFrame](https://ed13s.github.io/WireFrame/) | Circuit editor with a breadboard view and simulator |
| [ONYX](https://ed13s.github.io/ONYX/) | Study vault with notes, equations, mind maps and an AI tutor |
| [CAS-OS](https://ed13s.github.io/cas-os/) | TI-Nspire-style calculator in the browser |
| [Parts Generator](https://ed13s.github.io/Parts-Generator/) | Make Fritzing and KiCad parts from a description |
| [Part Doctor](https://ed13s.github.io/doc/) | Check and repair Fritzing parts |
| [Enclosure Generator](https://ed13s.github.io/Enclosure-Generator/) | AI-made 3D-printable cases |
| [Exam Timer](https://ed13s.github.io/Exam-Timer/) | Reading and writing time countdown |
| [Part Finder](https://ed13s.github.io/Part-Finder/) | Find and price the parts for your build |
<!-- more-tools:end -->

## Licence

This project is licensed under GPL-3.0-or-later (see LICENSE), because it includes the GPL-licensed nspirelink code in vendor/nspirelink/.

**More UDF options:** *Copy UDFs with LibPub (for MyLib)* in the USB dialog gives you every definition as `Define LibPub …`. Paste it into a Calculator page in TI-Nspire Student Software, save the document into `MyLib`, then Refresh Libraries on the calculator. In **Docs**, *Export Define lines as a calculator installer .tns* turns any `Define` lines you typed on a CAS OS Calculator page into an installer file.

## Mac app and iPad

- **Mac app** (USB works, which Safari can't do): [download CAS OS for Mac](https://github.com/Ed13S/cas-os/releases/latest/download/CAS.OS-1.0.0-universal.dmg).
- **iPad**: tap the calculator rows and use the on-screen keys (the iPad keyboard stays hidden); the **⌨** button in the top bar switches the device keyboard on. iPad can't send over USB (Apple blocks it), so the send buttons save the file to Files / the share sheet instead.

## Two views: TI-Nspire and Solver

The **View** button in the top bar switches between the **TI-Nspire** look (calculator body and keys) and the **Solver** look: a clean page with big typeset rows and a Microsoft-Math-Solver-style keyboard (tabs for numbers, functions and letters, with `=`, `<`, `>`, fractions, roots, powers, Greek letters, d/dx, integral, limit). Typing an equation such as `5x-6=30` and pressing **Solve** gives `x = 36/5`. Phones and iPads open in Solver view by default.

**Scan and Draw (Solver view):** tap **Scan** to photograph (or pick) a page of maths, or **Draw** to write it with your finger or Apple Pencil and press **Read it**. An AI vision model turns the picture into rows and solves them. Tap **🔑 AI** to add a **Gemini** key (free at aistudio.google.com/apikey; Gemini reads photos and sketches very well and is tried first) and/or an OpenRouter key (fallback). Keys are kept on your device only. It needs internet and can misread messy writing: check the row it fills in.

## Typeset maths entry

Calculator rows are real maths editors (MathLive), like the older nspire-web: type `x^2` and the 2 becomes a power, press the ÷ key (or `/`) for a fraction, the √ key for a root. Words such as `solve(`, `factor(`, `integral(` work as typed. Press **▶** (or the right arrow) to leave a power, root or fraction. The **ƒ(x)** button in the top bar switches back to plain text entry. Each row's maths is converted to the plain text the CAS engine reads (`mathedit.js`).

**Notes with maths boxes:** on a Notes page, **＋ Math box** (or Ctrl+M inside the text) drops a typeset maths box into the text, split at the caret like in a word processor. Press Enter in a box to work it out; the answer shows beside it. **＋ Text** adds a text block, ✕ deletes a box. Old notes open as a single text block.

**Symbols in the no-code notes builder:** maths symbols the calculator may not draw (×, ÷, −, ∞, ∑, ∫, →, ≈, °, higher superscripts, extra Greek letters) are swapped for plain text (`*`, `/`, `-`, `inf`, `sum`, `int`, `->`, `~=`) when you save, send or copy a notes app. This is on by default. Symbols that do work (² ³ √ π θ ≤ ≥ ≠ ±) are kept. Press the **Symbols: replaced** button in the builder to keep every symbol as typed (even just for one export), and press it again to turn replacement back on.
