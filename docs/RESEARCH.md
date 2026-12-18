# Reviewing a warning and evaluating an action

## What changed in the interface

The former opening gave a mission statement, four readings, a glossary and four economic figures similar weight. The indicators page required readers to scan every stage. A fixed price screen sat among references, separated from the decisions it might inform. A reader could easily take the difference between two invented deliveries for an observed benefit.

The opening now pairs a question with a map or a price chart. The selected place suggests a question for a regional contact. A separate exercise compares three possible delivery outcomes, using only the assumptions in the selected case. The catalogue can be filtered by stage or searched by product, place and source. All five timelines pass a selected arrival day into the waiting option. An evidence menu connects historical tests, action studies and the methods archive. Descriptions distinguish public readings, retrospective comparisons, estimated effects and exercises. The six regional profiles and earlier deep links remain available.

## What the tests show so far

- Price warnings are compared with two benchmarks on the same months: how often the outcome happens anyway, and the simple rule of warning when last month's grocery inflation was already at least 5%. In the December 18, 2026 release, neither fresh vegetable prices nor diesel prices beat the simple rule at three months. The site computes this summary from the current release, so it can change as data are added.
- The early-action page summarizes four sources in plain words and states the overall answer: earlier action sometimes helps by a modest amount, and there is no direct Ontario evidence yet for food supply.
- Pages are named consistently as "Evidence 1 · Past warnings" (`#/validation`, `#/forage`) and "Evidence 2 · Early action" (`#/action`).

## Reproducing a comparison

1. Record the code commit, all hash parameters, and the release ID printed with the results. Save `data/latest.json` from the deployed site. The `data` branch stores a dated archive and a full file for fallback. A new run on the same UTC day can replace the archive entry. Use the matching branch commit for an earlier run.
2. For an exact reconstruction place that JSON in `public/data/latest.json`, run `npm ci` and `npm run build`, then serve the built site using `node scripts/serve.mjs`. Reopen the saved hash and compare the CSV. Exercise assumptions, historical quotes and study coefficients are versioned with the code.
3. Run `npm run verify`, `npm test` and `npm run test:e2e`. Pipeline tests run with `python -m pytest -q` in `pipeline`. The frozen price comparisons must match the independent, integer-based price screen for every cutoff.

## Price warnings

Statistics Canada tables 18-10-0004-01, 18-10-0001-01 and 32-10-0098-01 provide up to 228 monthly observations per series. Table 18-10-0258-01 supplies up to 72 quarters of input cost context. Table 18-10-0245-01 adds up to 60 months of retail package prices. Product labels and Ontario must resolve uniquely in the provider metadata. Average retail prices can vary with product mix. Use the CPI for inflation.

At the end of month m, the candidate signal is year-over-year change at m−1 for grocery, fresh vegetable and diesel prices or m−3 for farm product prices. The reference rule flags the m−1 grocery CPI change at or above 5%. The outcome is grocery price growth of at least 5% year over year in m+3 or m+6. Each change uses two exact calendar months one year apart. Signal and reference levels require reported release dates by month end. Outcomes must be available in the release and dated later than the decision. Exclusions are counted before filtering. Candidate thresholds are exploratory choices. No outcome is used to fit them.

Compare rules on the same eligible dates. Different series and leads can have different eligible samples. Rates for months from 2020 onwards are a calendar split, without a claim of independent holdout validation. Restricting the sample to earlier inflation below 5% helps separate newly elevated readings from persistence. Consecutive elevated months can reflect one shock. Current release metadata cannot reconstruct every initially published value. Prospective assessment would preserve first releases, register the rule before use and follow individual events.

The Toronto sample uses three Ontario products from the existing fixed December 2026 extract. Each product-week needs a complete preceding, current and following Monday-to-Friday week. The outcome is a further 10% weekly rise. The buying exercise has a different endpoint. A warning after Friday's close leads to a hypothetical purchase at the next Monday midpoint instead of that week's Friday midpoint. The net difference is Friday less Monday less assumed carrying cost. The no-warning difference is zero. Always buying on Monday uses that same difference every week. Never add packages of different sizes. Transaction prices, order availability, physical spoilage and actual holding costs are unknown.

## Water and forage

The July exercise links Jackson Creek at Peterborough (02HJ001) and the Kaministiquia River (02AB006) separately to the same-named county or district in [Ontario's hay workbook](https://data.ontario.ca/dataset/ontario-field-crop-area-and-production-estimates-by-county/resource/d24af1a6-6fa9-4890-9398-26e48e9eeca4). The existing ECCC approved daily download is reused. For each year require all seven daily values ending July 31. Compare that mean with July 24 through August 7 averages in earlier years, requiring at least seven days per comparison and ten prior years. Count half of ties. The record begins with the rolling data request, so the sample can change each year.

Compare percentiles strictly below 10, 25 or 40 against annual yield strictly below 80% of the mean of at least three positive yields in the preceding five calendar years. These choices examine the existing low-flow and low-yield categories. This is a same-season association. Watershed boundaries, management, harvest dates and retrospective revisions limit interpretation. No operational lead time or causal effect follows from it.

## Evidence for earlier action

- [OMAFA Field Crop Team, 17 July 2025, Table 1](https://fieldcropnews.com/2025/07/optimizing-winter-wheat-quality-at-harvest-2/) reports Ontario winter wheat yield, test weight and sprouting by harvest date, credited to Johnson et al. (2011). The calculator multiplies the yield difference by a user-specified common price, then subtracts incremental costs. It excludes quality premiums. Sample sizes and intervals are unavailable in the table.
- [Christian et al., Fast Action for Floods, BFI working paper 2025-140, Table A11](https://bfi.uchicago.edu/wp-content/uploads/2025/11/BFI_WP_2025-140.pdf#page=36) supplies randomized timing comparisons. Columns 1, 4 and 7 give the acceptable Food Consumption Score estimates. Multiply coefficients and standard errors by 100 to obtain percentage points. The plotted intervals use the normal approximation on rounded estimates. The pooled row uses the authors' inverse-variance weighting. Country results are not directly transferable to Ontario.
- [Agricorp annual report 2021–22](https://ero.ontario.ca/public/public_uploads/2023-08/Agricorp-AnnualReport-2022-en.pdf#page=31) records transported feed spending. Administrative expenditure does not measure the losses averted. The evaluation section identifies the remaining comparison data required.

The empirical tables are curated. The daily pipeline updates only the public series, water and hay records and derived comparisons. Keep studies and scenario assumptions under explicit review when new evidence becomes available.

## Revisions and the prospective check

The Farm Product Price Index can have a single release date for several years of revised values. Its dashboard keeps three populations separate. The strict test above requires a usable release date. A second, descriptive table compares the full revised history at identical calendar offsets. It contributes nothing to the strict score. A third table follows observations recorded by the site itself.

On successful collections the pipeline saves a pair of farm index levels for m−3 and m−15 and a pair of grocery levels for m−1 and m−13. It updates only the open UTC month. Each pair includes the collection timestamp and the provider's release dates. Stale collections do not replace the saved pair. The monthly record closes automatically at the next month boundary. For a decision in m and horizon h, the outcome uses the grocery pair in the m+h+1 record. Missing pairs stay unscored. The current month is provisional. Threshold choice remains exploratory, and changing the rule reclassifies the archived observations. This register is held in §observations§ inside the public JSON and retained by the full data release.

## Ontario map

The three views have different units of observation.

- **Places** locates the six named profiles in `data/regional_profiles.csv`. Points label the largest polygon of each selected census division. They do not locate individual farms, towns, facilities or areas of impact.
- **Hay yield** uses the OMAFA county series (ON-16) for those six profiles only. Divide the latest yield in tons per acre by the mean of the available yields in the preceding five years, requiring at least three. A value of 100% means the two are equal. Reuse the unrounded calculation from the pipeline. Extremes warrant a source check. A lower yield does not measure stocks or establish a shortage.
- **River flow** plots seven [Water Survey of Canada](https://api.weather.gc.ca/collections/hydrometric-stations) gauges (ON-12). Coordinates come from the station service and match the configured station IDs. The seven-day discharge is provisional. The colour compares it with the historical seasonal distribution at that station. Below the 25th percentile is low, above the 75th is high. The historical July exercise uses a separate date and comparison period. Gauge catchments do not coincide with census divisions.

Adapted from Statistics Canada, [Census Division Boundary File, 2021 Census](https://www150.statcan.gc.ca/n1/pub/92-160-g/92-160-g2021002-eng.htm). This does not constitute an endorsement by Statistics Canada of this product. See the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence). The underlying cartographic file is `lcd_000b21a_e.zip`, available from the publisher and the Data for Canada archive. Great Lakes outlines come from [Natural Earth, 1:10m](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/).

To rebuild the locator, run `python tools/prepare_map.py` with the packages listed in the script. The program projects the 49 divisions into Ontario MNR Lambert (EPSG 3161), omits small islands and interior rings, simplifies outlines for screen display and stores scaled map coordinates in `data/ontario-map.json`. Use the original boundaries for spatial analysis. The daily workflow refreshes the readings independently of the locator. Before changing profiles or gauge IDs, review the label offsets and concise names in `src/ui/atlas.ts` and run the responsive tests. The browser loads no remote map tiles.
