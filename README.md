# Ontario Food System Resilience Monitoring and Early Action Lab

**Website:** https://bdzion.github.io/ontario-food-system-resilience-monitoring/

A research prototype from the Arrell Food Institute at the University of Guelph. It shows what a **proposed** Ontario lab would do with the Ontario Ministry of Agriculture, Food and Agribusiness (OMAFA) and sector partners through the Ontario Agri-Food Innovation Alliance.

> Ontario grows, processes and trades food. When one supply route is under pressure, how long can the people who depend on it manage, and what can they still do in time?

The site steps a reader through four questions: how Ontario's food system works (the system), which public figures show pressure building (the indicators), what kinds of disruption can hit (the threats), and what difference acting early makes (possible timelines). It reads daily figures from Statistics Canada, Environment and Climate Change Canada, the Bank of Canada and OMAFA's open data, and links to the [Global Food System Observatory](https://bdzion.github.io/global-food-system-observatory/) and the [Canada Food System Observatory](https://bdzion.github.io/canada-food-system-observatory/).

Public readings say where to look. They cannot show whether a farm, buyer or community can still act. That needs partner data, which this prototype does not hold. The site issues no alerts, forecasts or risk scores, and it implies no ministry endorsement or funding.

## What is in the site

The site is written for a reader who is new to the topic, such as a ministry official. It walks through four steps, each with its own page in the main menu.

| Route | What a visitor finds |
| --- | --- |
| `#/` | A map of six places, hay yield and river gauges, four price charts and a worked example of a decision. |
| `#/regions` | Six regional profiles, including Census of Agriculture totals, insured corn reporting and the local question to check. |
| `#/system` | **1 · The system.** How food moves through Ontario in six stages, what can break at each one, the four lines of defence, the global → Canada → Ontario chain, and a closer look at each stage. |
| `#/indicators` | **2 · The indicators.** Public figures refreshed every morning, grouped by stage. Each card says what the figure shows, what it cannot tell you and what to ask next. River flow, county hay harvests, weather warnings and the global and Canadian figures are here too. |
| `#/threats` | **3 · The threats.** Five kinds of disruption: drought and livestock feed, a wet harvest during a rail or fuel disruption, a fresh-food order that falls short, a milk plant that cannot take the full collection, and a northern delivery window that closes early. Each card says whether it has happened in Ontario, how fast it bites and which indicators to watch. |
| `#/timelines` | **4 · Possible timelines.** For each threat, the same worked example played three ways: act on the first warning, wait, or rely on a backup that falls through. |
| `#/case/<id>` | The worked example behind each timeline, in seven steps, with a one-page printable summary. |
| `#/validation` | Historical price tests with selectable thresholds, leads, an explicit benchmark, excluded months and downloadable results. |
| `#/forage` | July river flow versus annual hay yield in Peterborough and Thunder Bay. |
| `#/action` | Ontario harvest timing, experimental evidence on household food consumption, a purchasing exercise and an evaluation plan. |
| `#/evidence` | Source status, methods, fixed evidence, raw files and the original weekly screen. |
| `#/about` | What the Lab can do: the four steps it repeats each season, the levels from global to the farm gate, what public data show now and what partner data would add, an example of partner information, and what it would take. |

Select one threat at a time, or choose **Show all five**. Share `#/?p=Huron&layer=hay`, `#/?layer=flow&gauge=02AB006`, `#/?example=produce` or `#/timelines?c=north` to reproduce a selection. Data update with the current release. Download a dated series to preserve the underlying observations.

Older addresses (`#/monitor`, `#/ontario`, `#/vision`) still open the matching new pages.

### A three-minute demonstration

1. Choose **Hay yield** and select Peterborough. Ask what this harvest estimate leaves out. Confirming reserves and transport requires a local report. Select **Test a decision** for the illustrative comparison.
2. Select **The threats** and read the first card, on drought and livestock feed.
3. Select **See the possible timelines**. Acting on the first warning means no shortfall. Waiting five days leaves the animals 2 tonnes short. If the backup load was already promised elsewhere, they are 4 tonnes short.
4. Select **Work through this example step by step** to see what was publicly known on each date in summer 2025, change the numbers and print a one-page summary.

## Develop, test and build

Requirements: Node.js 20 or later and Python 3.10 or later. No accounts or tokens are needed. The exercises work with no internet connection; the daily readings are read from `public/data/latest.json`.

```sh
npm ci                     # install the exact tool versions in package-lock.json
npm run dev                # local development server
npm run verify             # independent Python check of the frozen evidence and results
npm test                   # unit tests: calculations, data states, date filtering
npm run build              # type-check and build to dist/
npm run test:e2e           # browser walkthroughs against dist/ (root and project path)
npm run check              # all of the above, in order
```

The browser tests use Playwright. Either run `npx playwright install chromium` once, or point to an installed Chrome with `CHROME_PATH=/path/to/chrome npm run test:e2e`.

To preview the production build the way GitHub Pages serves it:

```sh
npm run build
node scripts/serve.mjs 4173
# http://127.0.0.1:4173/  and  http://127.0.0.1:4173/ontario-food-lab/
```

### Build output

`npm run build` writes a static site to `dist/`: one `index.html`, one script, one stylesheet and `data/latest.json`. All asset paths are relative and every route uses the URL hash, so the same build works at a site root or under any project path, and a reload on any page works. The frozen evidence is bundled into the script. If `data/latest.json` cannot be read, the monitor says so and the exercises still run.

## The daily data pipeline

`pipeline/` is a small Python package (standard library plus `openpyxl` for OMAFA's spreadsheets). It reads each source, checks the result and writes one release file.

```sh
cd pipeline
pip install -r requirements.txt
python -m pytest -q                                   # connector and comparison tests
python -m ofsl.run --out ../public/data               # build today's release
python -m ofsl.run --out ../public/data --only ON-12  # one source, for checking
```

Rules the pipeline follows:

- Every figure keeps its own period and publication date. The build date is never used as a data date.
- Changes are compared with the same period a year earlier. Weekly and daily series use the nearest reading within seven days.
- River flow is the mean of the last seven days of provisional readings, ranked against the same two weeks in each of the last 30 years of the approved record.
- If a source fails, the last good data are kept and marked *stale*, with the reason. A release is written only if it passes validation.
- Statistics Canada results are matched by coordinate, because the order of results is not guaranteed.

| ID | Source | Publisher | How often |
| --- | --- | --- | --- |
| ON-01 | Consumer Price Index, Ontario and cities | Statistics Canada | monthly |
| ON-02 | Retail fuel prices, Toronto and Thunder Bay | Statistics Canada | monthly |
| ON-03 | Farm input price index, Ontario | Statistics Canada | quarterly |
| ON-04 | Farm cash receipts, Ontario | Statistics Canada | quarterly |
| ON-05 | Field crop production, Ontario | Statistics Canada | annual, with in-season estimates |
| ON-06 | Cattle on Ontario farms | Statistics Canada | twice a year |
| ON-07 | Milk production, Ontario | Statistics Canada | monthly |
| ON-08 | Food manufacturing sales, Ontario | Statistics Canada | monthly |
| ON-09 | Supermarket and grocery sales, Ontario | Statistics Canada | monthly |
| ON-10 | Agricultural employment, Ontario | Statistics Canada | monthly |
| ON-11 | Household food insecurity, Ontario | Statistics Canada | annual |
| ON-12 | River flow at seven Ontario gauges | Environment and Climate Change Canada | every few minutes (provisional) |
| ON-13 | Weather alerts in effect, Ontario | Environment and Climate Change Canada | continuous |
| ON-14 | US dollar exchange rate | Bank of Canada | each business day |
| ON-15 | Weekly corn, fed steer and hog prices | OMAFA (Farm Market News data) | weekly |
| ON-16 | Hay area and production by county | OMAFA | annual |
| ON-17 | [Retail prices for milk, eggs, apples and tomatoes](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810024501) | Statistics Canada | monthly |
| ON-18 | [Farm prices for all products, crops, grains, oilseeds and livestock](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3210009801) | Statistics Canada | monthly |
| CA-REL | Canada Food System Observatory release | University of Guelph | several times a day |
| GL-REL | Global Food System Observatory release | University of Guelph | daily |

Source definitions (tables, coordinates, gauges and URLs) are in `pipeline/config.json`. Sources the Lab would add with partners are listed on the Evidence page.

### Daily refresh

`.github/workflows/refresh-and-deploy.yml` runs daily at 10:23 UTC, on updates to main and on request. Pull requests have a separate read-only check with tests and layout previews. The publication workflow

1. runs the pipeline tests and builds a release, starting from the previous one;
2. archives the release on the `data` branch (`data/latest.json`, `data/release-full.json`, `data/archive/`);
3. copies `latest.json` into the site, runs every check and the browser tests, and publishes.

If the pipeline fails, the site is published with the newest release that passed validation. If the checks fail, nothing is published and the previous site stays up.

## Repository layout

```
data/            Frozen evidence release for the exercises (December 17, 2026). Do not edit in place.
pipeline/        Daily data pipeline (Python): config, connectors, build and tests
public/data/     The seed daily release the site reads (replaced on each deploy)
docs/            Discussion paper, data notes, concept refinements, specification, acceptance checks
docs/original/   The dated PDF of the discussion paper
src/lang/        All interface text (en.ts, en-live.ts, en-pages.ts), ready for a reviewed French copy
src/data/        Frozen evidence, the daily release loader and the optional live checks
src/ui/          Layout helpers and reading cards
src/lib/         Calculations, price screen, date filtering, formatting
src/views/       One file per route
tests/unit/      Vitest unit tests
tests/e2e/       Playwright browser walkthroughs
tests/reference/ Expected results shared with tools/verify.py
tools/verify.py  Independent Python verification (standard library only)
```

## Updating the content

The release in `data/` is a dated snapshot. Keep it intact so earlier results stay reproducible.

1. Register each new source in `data/sources.json` with owner, title, locator, URL and review date. Confirm reuse terms with the publisher first.
2. Add new observations as a new release. Record observation period, publication date, retrieval time, checksum and reviewer. Never replace a release date with the build date.
3. For a new dated evidence item in an exercise, set `available_from` to the date it was first public. The replay hides it before that date.
4. Run `npm run check`. `tools/verify.py` deliberately fails when frozen inputs change; update `tests/reference/expected.json` only for an intentional new release, and say so in the change log.
5. Interface wording lives in `src/lang/en.ts`, `src/lang/en-live.ts` and `src/lang/en-pages.ts`. It is written in plain language for readers new to the topic. A French version would be a reviewed copy of those files.
6. To add a daily source, add it to `pipeline/config.json`, write or reuse a connector in `pipeline/ofsl/connectors/`, add a test, and give the reading its *what it shows / cannot show / check next* text in `src/lang/en-live.ts`. The live readings never enter the exercises' replay or printed brief.

## Publishing on GitHub Pages

1. In the repository settings, under **Pages**, the source is set to **GitHub Actions**.
2. The **Refresh data and deploy** workflow publishes every day. To publish now, open the **Actions** tab, choose **Refresh data and deploy** and select **Run workflow**.
3. To pause daily publishing, disable the workflow in the **Actions** tab.

The site is served at https://bdzion.github.io/ontario-food-system-resilience-monitoring/.

See [the research notes](docs/RESEARCH.md) for calculations, intervention sources, uncertainty and how to reproduce a release.

## Known limitations

- The daily readings are public aggregates. They can point to where to look; they cannot show whether a specific farm, buyer or community can still act.
- River flow uses provisional data and a historical comparison. The number of reference years varies by gauge. A low reading is not a low-water declaration; those come from conservation authorities.
- Some sources are annual (hay, food insecurity) or published months after the period they cover. Each card shows its period and publication date.
- Live browser checks depend on the providers allowing cross-site requests. If they do not answer, the daily release is shown instead.
- All exercise quantities are invented. No farm, buyer, elevator, processor or community is represented.
- Water for the forage case is not calculated: usable litres, daily need and delivery options are not in the release.
- The price screen tests price continuation only, on a small, overlapping sample. It cannot set a threshold, show shortages or estimate avoided losses.
- The locator covers six study profiles and seven river gauges. Only selected areas have comparisons. It does not estimate values for their neighbours or rank regional risk. See [map methods](docs/RESEARCH.md#ontario-map).
- Source links point to publishers' pages and may change. Reuse terms for each source remain under review before wider distribution.
- Interface text is English only. French content needs qualified review.

## Status and rights

This is a research proposal for discussion. It does not represent an approved ministry service, a university position or a public alert capability. Source data remain subject to each publisher's terms. No institutional marks are used.

Questions and comments: mbodrudd@uoguelph.ca
