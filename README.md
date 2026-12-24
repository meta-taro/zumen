*日本語版は [README.ja.md](https://github.com/meta-taro/zumen/blob/develop/README.ja.md) にあります（詳しい版）。*

# zumen

<p align="center">
  <img src="https://meta-taro.github.io/zumen/readme/hero-en.svg" width="560" alt="Four steps: the AI draws an order-flow diagram; a person moves the Order DB box to the left; the AI is asked again and adds a Stock API; the box the person moved is still where they put it">
</p>

**Let an AI draw the diagram, fix what you want by hand, ask the AI again — and your fix is still there.**

*AI-editable diagrams as code: a desktop editor with an MCP server for Claude Code and other agents. One YAML file is the source of truth; it renders SVG and exports Mermaid and draw.io.*

Diagrams are plain text (YAML). Where you move things is stored in a `pins:` block the AI is not allowed to write,
so however many times the AI redraws, your corrections survive.

## When it helps

| | The problem | With zumen |
|---|---|---|
| **A team whose architecture keeps changing** | Updating the diagram is tedious, so the diagram drifts into fiction | Say what changed; the AI updates the diagram, and the layout you tidied stays |
| **Specialists drawing on paper, Excel or PowerPoint** (lighting plots, pallet patterns, periodontal charts, property flyers…) | No dedicated software, or it is expensive; every redraw is by hand | The AI reads 415 worked examples and draws in the same notation — symbols, dimensions, legends |
| **Anyone writing a spec together with an AI** | Hard to check whether the AI's drawing is right, or what it changed | Every AI rewrite arrives as a **diff; nothing changes until a person presses apply** |
| **Anyone making sheets to print and hand out** (answer sheets, notices, seating plans…) | Building the frame in Word or Excel, you only find out at print time whether it fits; an AI asked to draw one does not know the paper size | **Fix the paper first** (`paper: B4`). You know the printable area in pixels, and what fits inside prints at the size you see on screen. The app shows the paper frame and a print preview; `pnpm pdf` makes a real-size PDF |
| **Anyone whose diagrams pile up** | A diagram saved as an image or a slide **cannot be searched by what is drawn in it** — "which of our drawings has an ammeter?" has no answer | **Search by the text inside the drawings.** Labels, notes and sources are all text, so a search for "DMX" finds the stage lighting plot even though no title says DMX. Works in the VS Code panel, the [example gallery](https://meta-taro.github.io/zumen/en/all/), over MCP, and with plain `grep` |

## What you see

**1. Open — the boxes a person moved are drawn with a heavier outline**

<img src="https://meta-taro.github.io/zumen/readme/gui-open-en.png" width="720" alt="The zumen window with an order-flow diagram; only the Order DB box, which a person moved, has a heavier outline">

**2. Load the AI's proposal — the change shows as a diff, and nothing is applied until you say so**

<img src="https://meta-taro.github.io/zumen/readme/gui-diff-en.png" width="720" alt="The zumen window with a Look before applying panel on the right showing the added Stock API lines in green, above Apply to the source of truth and Cancel buttons">

**3. Start from the paper — name a paper and the sheet and its printable area appear; print from the preview at that size**

<img src="https://meta-taro.github.io/zumen/readme/gui-paper-en.png" width="720" alt="The zumen window with a made-up Japanese answer sheet on a white B4 landscape sheet, the printable area outlined with a dotted line">

## Try it in a minute

| You want to | Do this |
|---|---|
| **View and correct diagrams in the app** | Download from [Releases](https://github.com/meta-taro/zumen/releases/latest) (Windows x64 / ARM64, macOS: since v0.8.0 one build runs on both Apple silicon and Intel). **Not code-signed yet**, so the plain executables (`zumen-windows-*.exe`, `zumen-macos-app.tar.gz`) are the safest bet |
| **Let an AI agent draw** (MCP) | `claude mcp add zumen -- npx -y @metataro/zumen-mcp` (from 0.6.0; until then, run the four lines below and add `pnpm mcp` to your agent's MCP config — [details](https://github.com/meta-taro/zumen/blob/develop/docs/install.md)) |
| **Render SVG from your own code** | `pnpm add @metataro/zumen` and `toSvg(source)` |

```bash
git clone https://github.com/meta-taro/zumen.git && cd zumen
corepack enable && pnpm install
pnpm dev     # the window, in a browser (http://localhost:5173)
pnpm mcp     # for an agent
```

## Why

The hard part is not the first diagram. It is the second one, and the tenth:
*"the architecture changed, so the diagram has to change."*

```
the system changes
  → updating the diagram is tedious
  → nobody updates it
  → the diagram becomes a lie
  → nobody looks at diagrams any more
```

Existing drawing tools are finished products for drawing the *first* diagram.
zumen does not compete there. It competes on the diagram that has to keep up.

## The one line that has to work

```text
ask in prose → a diagram appears → a human fixes one thing
            → ask again → the human's fix is still there
```

**That last step is the whole product.** If a human's edit does not survive the next
AI pass, nothing else matters.

Concretely: what a person pins lives in a separate `pins:` block that the AI is not
allowed to write. Regeneration rewrites `nodes:` and `edges:`; it cannot touch `pins:`.
Measured over 10 real AI round trips, **10/10 kept every human edit** — and a pin
survives a regeneration in **469/469 of the example drawings**, whatever their shape.

## What it looks like

469 example drawings, all generated from the YAML sources in
[`examples/gallery/`](https://github.com/meta-taro/zumen/tree/develop/examples/gallery/):

**[→ Browse the gallery](https://meta-taro.github.io/zumen/)**

Reading this as an agent? [`llms.txt`](https://meta-taro.github.io/zumen/llms.txt) is the short version — what it does, what it does not do, and where the spec is.


| | | |
|---|---|---|
| <img src="https://meta-taro.github.io/zumen/gallery/81-東京の地下鉄13路線.svg" width="260" alt="Tokyo subway map, 13 lines"> | <img src="https://meta-taro.github.io/zumen/gallery/369-ドームライブの照明仕込図.svg" width="260" alt="Stadium concert lighting plot in USITT RP-2 notation"> | <img src="https://meta-taro.github.io/zumen/gallery/72-歯周チャート.svg" width="260" alt="Periodontal chart, 32 teeth by 6 sites"> |
| Subway network (13 lines, offsets where lines share track) | Concert lighting plot (USITT RP-2) | Periodontal chart |
| <img src="https://meta-taro.github.io/zumen/gallery/359-販売図面の作風-グレースケール.svg" width="260" alt="Japanese property sales flyer floor plan"> | <img src="https://meta-taro.github.io/zumen/gallery/383-アメリカンフットボールのフィールド-NFLとNCAAのハッシュ.svg" width="260" alt="American football field with NFL and NCAA hash marks"> | <img src="https://meta-taro.github.io/zumen/gallery/212-割物花火の断面.svg" width="260" alt="Cross-section of a Japanese spherical firework shell"> |
| Property sales flyer | Football field (NFL vs NCAA hashes) | Firework shell, in section |

They are deliberately not all boxes and arrows. Among them:

| | |
|---|---|
| Transit | Tokyo subway network (13 lines), Yamanote loop, train graph (time × distance), stopping-pattern charts, station track layout, platform timetables |
| Architecture / civil | Floor plans with grid lines and dimensions, elevation sections, site plans with crane radii, road alignment with real curves |
| Plant / electrical | P&ID-style loops, switchgear single-line, electronic circuits with IEC/JIS symbols |
| Specialist | Periodontal charts (32 teeth × 6 sites), stage lighting plots with channel hookup, container ship bay plans (ISO 9711 slot addressing), Japanese inheritance-registration family charts, fishing rigs, go/shogi/chess boards |
| Software / UI | UML, ER, network diagrams, and **UI structure specs** (desktop vs. mobile, with the structural diff spelled out) |

The point of that range is a claim: **one rendering model and a small set of
primitives, not a per-industry engine.** No new primitive was added for most of
those drawings.

### Indoor directions, with a map component

From a 3D floor guide you can export a base drawing with no route on it (light and dark) and the walkable network on top of it as JSON (points, one-way paths, step-by-step text). The map component [mmj-map](https://meta-taro.github.io/mmj-map/floor.html) takes both, picks the way from an entrance to a shop, and draws the line, direction, numbered steps and text over the drawing, with a step-free (lifts only) option. Files and format: [`examples/embed/456`](https://github.com/meta-taro/zumen/tree/develop/examples/embed/456). The network is hand-written for now; the source format cannot generate it yet.

## The format

One YAML file is the source of truth. It is designed to be read and written by both
people and machines, and to survive `git diff`.

```yaml
version: 1
kind: placement
title: Ward office, 2F
scale: { mm: 25 }
# pins is the human-only channel. The AI must never write here.
pins:
  reception:
    position: { x: 240, y: 120 }
nodes:
  - id: reception
    label: Reception
    at: { x: 240, y: 120 }
    size: { w: 200, h: 120 }
    openings:
      - { kind: door, side: bottom, at: 0.5, width: 90 }
  - id: waiting
    label: Waiting area
    at: { x: 240, y: 260 }
    size: { w: 200, h: 140 }
edges:
  - from: reception
    to: waiting
```

For floor plans and other placement drawings, the source can also say:

- **Doors** — single, double, sliding, window, plain opening; which way a door swings (`swing: out`) and which side it is hinged (`hinge`)
- **Style tables** (`styles`) — rooms carry only a style name; swap the table and the same plan takes another house style
- **Floor patterns** — `rows` (boards across), `columns` (boards lengthwise), `grid` (tiles)
- **Screenshots with numbered callouts** (`image`, `to: { node, at }`, `callout`) — lay a PNG / JPEG / WebP capture under the drawing and point into it in the image's own pixels, so the points stay put when you scale it; the image is embedded in the SVG
- **Paper size** (`paper: B4` / `paper: { size: A3, orient: landscape }`) — the SVG comes out at real size in mm, one pixel being a 96 dpi pixel, so you can work back from the printable area (895 × 1300 px on B4 portrait); anything that overflows is shrunk onto the one sheet and inspection says so; `pnpm pdf` makes a PDF of that sheet, and inspection warns when printed text would fall below 2.5 mm (answer sheets, notices)
- **Sources** (`sources`) — name, retrieval date and licence are drawn along the bottom of the figure, with the URL as a link, so the attribution travels with a single SVG
- **Rule tables** (`basis: { rule, as_of }`) — for copies of official forms, the sources, the effective date and a review-by date live in a versioned rule table under `rules/`, not in the drawing; the watermark's date line and the sources are made from the version in force on `as_of`. If no version is in force, nothing is drawn. If the table is past its review date or has been superseded, inspection warns and the exported SVG / PNG / PDF carries an EXPIRED band across the top. SVG / PNG / PDF exports also carry a bottom line naming the rule, the version it was drawn under, and the date it was exported (draw.io and Mermaid exports do not). Where versions of a form differ in their fields, an element can name the versions it belongs to (`in_versions`) or override its position, text or look for one version only (`per_version`); changing `as_of` then switches the drawn fields too, while the source and hand edits stay in one file
- **Required items** (`requires` in a rule table, `basis.shows` in the drawing) — where a regulation lists what a drawing must show (Japanese building-permit site and floor plans), the rule table lists the items and the drawing names the element that shows each one. Inspection names any item that is missing or points at an element that does not exist; conditional items can be dropped with a reason. Local rules stack on the national table (`extends`), and the bottom line then names both tables and their versions. It checks that items are present, not that the drawing complies
- **Country, jurisdiction and amendment watching** (`jurisdiction` and `watch` in a rule table, `pnpm watch:rules`) — a rule table says which country and which level (national, federal, state, municipal) it belongs to, and federal, state and municipal tables are named on the bottom line ("us/irs/w-9 (US federal)"). Each watched source records the value seen when the table was last checked — the latest eCFR amendment date, the revision on the IRS forms and drafts lists, the latest e-Gov law revision — and `pnpm watch:rules` compares it with today's, listing what changed and what could not be reached; `--apply` sets the review date of a changed table to yesterday, so the EXPIRED band shows from that day, and rewrites the bundled copy. A weekly job (`rule-watch`) runs it and fails when a source changed or has been unreachable three runs in a row (one miss is a warning); to pull those review dates forward, download the last two runs' `watch-result` artifacts and run `pnpm watch:rules --apply --previous <newer> <older>`. US examples: IRS Forms W-9, W-4 and 1099-NEC, OSHA Forms 300A and 301

The full specification is [`spec/zumen-format-v1.md`](https://github.com/meta-taro/zumen/blob/develop/spec/zumen-format-v1.md).
It is written so that **another implementation could read and write the same files** —
the spec is deliberately separate from this implementation.

## Status — honestly

This is **not finished software.** It is being built in the open, small step by small step.

**Works today**

- Reading and writing the source, automatic layout, SVG output (light/dark)
- Export to Mermaid, draw.io XML, and embedding into Markdown
- A validator (208 checks) that explains, in the writer's terms, what will not be drawn —
  including one that lays the drawing out and reports labels that would collide
- Checks that read the drawing the way a professional would: things sitting inside a door's
  swing, lines running through boxes they do not connect, rooms that cannot be reached from a
  corridor, and areas or jō counts that do not match the box size and scale
- A Git merge driver so two people editing the same diagram merge structurally
- **Bands with over/under crossings** (`ribbon: <px>` on a path): a stroke with width, drawn as
  two edges and a paper-coloured face, so a band written later passes over one written
  earlier. A knot is split into pieces between crossings; example 440 draws the reef knot and
  the granny knot, which differ only at which strand is on top. A dashed band shows the part
  that wraps behind; example 266 draws ankle taping this way, from the outside and from behind
- An MCP server, so an agent can read the spec and write diagrams
- A minimal desktop GUI (Tauri) limited to **eight operations** — enough to approve or
  reject what the AI changed, and no more
- A headless check that drives those eight operations for real (46 assertions), and a
  separate gate (`pnpm qa:verify`) that reads back **git-qa** evidence and refuses to
  pass when no human has actually looked at the app

**Measured limits**

- Automatic layout holds its structure at any size — no overlapping boxes, nothing
  escaping its group — but **crossings grow with the square of the node count**
  (2 at 10 nodes, 22 at 40, 51 at 60), and **past ~30 nodes the text is too small
  to read even on A3**. A real architecture of that size has to be split into
  several drawings; `zumen_inspect` says so (`tooTangled`, `tooSmallToPrint`)
  rather than pretending otherwise

**Does not exist yet**

- Rich editing. That is not the goal; see [What this will not become](#what-this-will-not-become)
- Web version, real-time collaboration, importing other formats
- 3D — planned as a *separate renderer over the same source*, not a separate format

## Commands

Requires Node 22.18+ and [pnpm](https://pnpm.io/).

```bash
pnpm install
pnpm dev                      # the GUI in a browser (http://localhost:5173)
pnpm app                      # the desktop app (Tauri; needs Rust)

pnpm gui:check                # drive the eight operations for real (needs Chrome)
pnpm qa:verify                # read back human verification evidence (git-qa)

pnpm svg examples/gallery/25-路線図.zumen.yaml out.svg
pnpm svg examples/gallery/25-路線図.zumen.yaml out.svg --embed-font   # carry the typeface inside, so it looks the same on every device
pnpm pdf examples/gallery/25-路線図.zumen.yaml out.pdf   # a printable PDF (real paper size when the source names a paper)
pnpm validate examples/gallery/14-間取り.zumen.yaml
pnpm inspect examples/gallery/14-間取り.zumen.yaml   # observations: crossings, straddles, text overlaps, print ratio
pnpm inspect examples/gallery/*.zumen.yaml --tally   # count them up instead: which check fires, how often, where
pnpm mermaid examples/gallery/04-ネットワーク構成.zumen.yaml
```

To let an agent draw, run the MCP server:

```bash
pnpm mcp
```

It exposes `zumen_spec` (read this first), **`zumen_examples`** (the catalogue and
sources of the 189 bundled examples), `zumen_propose`, `zumen_export`,
`zumen_inspect` and others. **There is no tool that writes the source directly** —
an agent proposes, and a human applies.

`zumen_spec` hands over the *syntax*. **What to draw** comes from `zumen_examples`:
how a periodontal chart, a plywood cutting diagram, a lighting plot, a used-car
appraisal chart, a timber joint or tactile paving is actually put together. Each
one-liner states what that drawing must get right, not its title.

With the server running, it also **links to the open desktop window**, so you can
adjust a diagram by talking: the agent reads what is actually on screen (including
unsaved hand edits), puts a proposal **on that screen**, and waits. You see the diff
and press apply — or don't, and say "no, like this."

```
zumen_live_status    is a window connected, and what is it showing?
zumen_live_read      the source as the screen has it — newer than the disk
zumen_live_propose   put a proposal on the screen; optionally wait for the answer
zumen_timelapse      film the drawing growing: one animated SVG plus numbered frames
                     (no screen recording, so it also works on a machine you are not sitting at)
zumen_live_point     "this box" — selects it, changes nothing
zumen_screen         the agent cursor: a purple arrow inside the window that points, clicks,
                     types and talks by the words on screen (never the person's mouse;
                     buttons the person must press, like apply, are refused)
```

**The source of truth does not change.** A proposal is a diff on screen until a person
presses apply, and **there is no way across the link to press it**: `applied` comes back
only when a human did, and `timeout` means "hasn't looked yet", not "rejected". The link
binds to 127.0.0.1 only and added no dependencies.

## What this will not become

- **Not a Figma replacement.** For UI it stores *structure*, not visual design
- **Not a general drawing program.** Selection, drag, resize and undo exist only as far
  as a human needs them to approve what the AI changed
- **Not an "AI makes a pretty diagram" tool.** A diagram nobody argues with is a diagram
  nobody read. Keeping the human in the loop is the point, not a limitation

## Documents

| | |
|---|---|
| [`spec/zumen-format-v1.md`](https://github.com/meta-taro/zumen/blob/develop/spec/zumen-format-v1.md) | the file format |
| [`DESIGN.md`](https://github.com/meta-taro/zumen/blob/develop/DESIGN.md) | visual decisions (written by a human, not by the AI) |
| [`CHANGELOG.md`](https://github.com/meta-taro/zumen/blob/develop/CHANGELOG.md) | what changed, in terms of behaviour; how versions are numbered, the conditions for 1.0 and the theme of the next minor version (at the top) |
| [`CONTRIBUTING.md`](https://github.com/meta-taro/zumen/blob/develop/CONTRIBUTING.md) | how to work on this |
| [`README.ja.md`](https://github.com/meta-taro/zumen/blob/develop/README.ja.md) | the longer Japanese version |

## Name

*Zumen* (図面) is the ordinary Japanese word for a drawing — the kind a builder,
an electrician or a signal engineer works from. Not an illustration. A document.

## Licence

[MIT](https://github.com/meta-taro/zumen/blob/develop/LICENSE). Third-party notices are in [`LICENSES.md`](https://github.com/meta-taro/zumen/blob/develop/LICENSES.md).
