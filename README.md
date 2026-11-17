# Stochastic Learning

A personal project for learning probability and stochastic processes through
reading, problem solving, and interactive experiments, with applications to
market making.

Start with the [Mathematics Fundamentals Preparation Plan](00_Math_Fundamentals/README.md).
It contains the eight-week curriculum, reading order, exercises, and readiness
checks for the university stochastic-processes lecture.

## Contents

- `00_Math_Fundamentals/` — the preparation plan and all 10 local study PDFs.
- `app/` — the interactive learning app; open `app/index.html` in a browser.
  See the [app README](app/README.md).
- `helper/` and `start-tutor.cmd` — the local helper for the app's AI tutor
  and its progress file; double-click `start-tutor.cmd` to study with the tutor.
- `docs/astra/` — briefings for and reviews by Astra (Codex CLI) as a second
  reviewer of the app's didactics.
- `scripts/download_math_fundamentals.ps1` — restores the PDF pack from its
  published source links and skips existing valid PDFs.

Run the downloader from this project folder when needed:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\download_math_fundamentals.ps1
```

PDFs are local reading copies; `.gitignore` excludes them if this project is
later placed under Git version control.

## Interactive learning app

The [app](app/README.md) is built after Brilliant's course model: four areas
(Mathematische Werkzeuge, Wahrscheinlichkeit, Stochastische Prozesse,
Statistik und Märkte) with eight levels each, and lessons made of short
interactive cards that move from prediction and experiment to explanation,
calculation and independent application. Each level of the first three areas
maps to a week of the eight-week plan. These 24 levels are complete: 123
lessons with 1,446 cards, plus generated practice and test tasks for every
level. The fourth area extends the plan by weeks 9–12 (statistics, Itô
calculus, option pricing, optimal market making); its levels are being added.
The five original Poisson lessons remain as optional deep dives in
Stochastische Prozesse levels 1–3.

The app is available in German and English (EN/DE button in the top bar).
Open `app/index.html` in a browser; no installation is needed. Run the tests
with `node --test app/tests/`.

An AI tutor (*Tutor fragen* / *Ask the tutor*) knows the question you are on
and guides you towards the solution instead of giving it away. It answers
through Claude Code or Codex on this computer, so it uses your Claude or
ChatGPT plan; start it with `start-tutor.cmd` (needs Node.js). Details in the
[app README](app/README.md#ai-tutor).

Progress: started with `start-tutor.cmd`, the app keeps it in a file outside
the project (`Documents\Stochastic Learning\progress.json`, with backups of
the last 14 days), the same for every browser; put that folder in OneDrive to
carry it between computers. Opened directly as a file, the app keeps its
progress in the browser and offers to carry it over. Details in the
[app README](app/README.md#progress).

## Connection to the market-making study

The curriculum and PDFs were moved here from
`Project_PolyBot/Quant_Market_Making_Study/00_Math_Fundamentals` on 2026-10-21,
along with their download script. Market-making research tasks continue in
the [study's TASKS.md](../Project_PolyBot/Quant_Market_Making_Study/TASKS.md).
That link assumes both projects sit together under Documents.
