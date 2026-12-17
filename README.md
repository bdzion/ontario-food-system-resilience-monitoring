# Ontario Food System Resilience Monitoring and Early Action Lab

**Website:** https://bdzion.github.io/ontario-food-system-resilience-monitoring/

A public research prototype for a **proposed** collaboration between the University of Guelph, the Ontario Ministry of Agriculture, Food and Agribusiness (OMAFA) and sector partners through the Ontario Agri-Food Innovation Alliance.

> Ontario grows, processes and trades food. When one supply route is under pressure, how long can the people who depend on it manage, and what can they still do in time?

The site uses dated public evidence and fictional exercises. It issues no alerts, forecasts or risk scores, and it implies no institutional endorsement or funding.

## What is in the site

| Route | What a visitor can do |
| --- | --- |
| `#/` | Read the question, see the evidence scope and start one decision. |
| `#/case/<id>` | Work through seven steps for `forage`, `produce`, `grain`, `dairy` or `north`: choose the service, replay dated evidence, verify the buffer, make the call, compare outcomes, ask what should change and print a one-page brief with CSV. |
| `#/ontario` | Follow food from land and inputs to households and surplus, one measure at a time, with a full table. |
| `#/regions` | Compare six regional profiles: 2021 farm structure and separate 2025 insured corn evidence. |
| `#/monitor` | Inspect the Toronto asking-price snapshot week by week, and search a catalogue of 50 possible measures. |
| `#/change` | Compare two long-term options for a recurring constraint and choose an actor and an outcome to measure. |
| `#/evidence` | Switch the price-screen threshold, try the early-action hold example, download the data and filter 60 sources. |
| `#/partnership` | See current OMAFA practice beside the proposed test, roles, a 90-day scope and first-meeting questions. |

### A three-minute demonstration

1. Open the home page and select **Try a decision**.
2. Step 2: only the July 31, 2025 crop report is visible. Select **August 7, 2025** to reveal the watershed notice, then step back to show it disappear.
3. Step 3: read the four checks. Note that the farm's ability to pay for a load is unknown and water is not calculated.
4. Step 4: choose **Reserve a load now**.
5. Step 5: compare 4, 0 and 2 tonnes unmet. Switch to **Shares the failed constraint** and every choice returns to 4 tonnes.
6. Step 7: print the brief. It lists only the evidence available on July 31, 2025.

## Develop, test and build

Requirements: Node.js 20 or later and Python 3.9 or later. No accounts, tokens or network services are needed at run time.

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

`npm run build` writes a static site to `dist/`: one `index.html`, one script and one stylesheet. All asset paths are relative and every route uses the URL hash, so the same build works at a site root or under any project path, and a reload on any page works. Evidence files are bundled into the script, so the site works with no internet connection.

## Repository layout

```
data/            Frozen evidence release (December 17, 2026). Do not edit in place.
docs/            Discussion paper, data notes, concept refinements, specification, acceptance checks
docs/original/   The dated PDF of the discussion paper
src/lang/en.ts   All interface text, ready for a reviewed French file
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
5. Interface wording lives in `src/lang/en.ts`. A French version would be a reviewed copy of that file.

## Publishing on GitHub Pages

Publishing is a separate decision for the repository owner. Nothing deploys automatically.

1. In the repository settings, under **Pages**, set the source to **GitHub Actions**.
2. Open the **Actions** tab, choose **Deploy to GitHub Pages** and select **Run workflow**. The workflow runs the checks, builds and deploys `dist/`.

The site is served at https://bdzion.github.io/ontario-food-system-resilience-monitoring/.

## Known limitations

- All exercise quantities are invented. No farm, buyer, elevator, processor or community is represented.
- Water for the forage case is not calculated: usable litres, daily need and delivery options are not in the release.
- The price screen tests price continuation only, on a small, overlapping sample. It cannot set a threshold, show shortages or estimate avoided losses.
- Six regional profiles cannot represent the province. No map is shown because no verified, reusable boundary file is included.
- Source links point to publishers' pages and may change. Reuse terms for each source remain under review before wider distribution.
- Interface text is English only. French content needs qualified review.

## Status and rights

This is a research proposal for discussion. It does not represent an approved ministry service, a university position or a public alert capability. Source data remain subject to each publisher's terms. No institutional marks are used.

Questions and comments: mbodrudd@uoguelph.ca
