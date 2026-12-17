# Acceptance checks for the future website

These checks describe the site to be built. The Python verifier in this kit covers the frozen inputs and calculations. The web interface tests live in `tests/unit` and `tests/e2e`.

## Decision calculations

| Case | Current plan | Secure backup now | Wait | Unit of unmet service |
| --- | ---: | ---: | ---: | --- |
| Forage | 4 | 0 | 2 | Tonnes of usable dry matter |
| Produce | 200 | 50 | 200 | Cartons |
| Grain | 120 | 0 | 120 | Tonnes needing drying |
| Dairy | 1,500 | 500 | 1,500 | Litres needing acceptance |
| Northern delivery | 120 | 0 | 80 | Locally defined units |

- Running all three choices in each case matches [expected.json](../tests/reference/expected.json). Disabling the alternative makes all choices equal to the routine result. Unknown eligibility shows bounds between the applicable outcomes.
- Forage delayed delivery misses days 10 and 11 and ends with 2 tonnes. Water remains unknown. Northern delayed delivery misses days 5 and 6 and ends with 80 units.
- Change the forage early arrival to day 10. No demand goes unmet. On day 11 the shortfall is 1 tonne. On day 14 it is 4 tonnes. Restore defaults.
- Change the independent produce backup to 300 cartons with arrival on day 4. The gap is zero and service is capped at 100%. Credit the same batch only once. A day 5 arrival leaves 200 uncovered.
- Reject invalid numerics, negative values, non-integral days and fractional carton counts. With demand unknown, show the missing information. With zero demand, return zero unmet and no percentage.
- For the hold example, use CAD 300 cost, CAD 1,500 net avoided harm before fees and conditional success 80%. Disruption probabilities 10%, 25%, 40% yield expected net benefits of −180, 0 and +180 CAD. If success is zero the hold cannot break even.

## Integrity and dates

- Every public fact has a period, unit and source. All 50 metric definitions are searchable. Candidate, restricted and missing readings must never receive a simulated operational status.
- No evidence dated August 7 or later appears in the July 31, 2025 replay, including its printed decision or tooltip. Later summaries must remain hidden until the correct publication step. Rewind and verify the same behaviour. The 2019 case cannot use the 2026 crop estimate as prior knowledge.
- Six profile choices work. Thunder Bay has no standalone 2025 insured corn yield. Peterborough’s 54% of average farm yield is accompanied by 41% fully reported. Counties and watersheds use different geographies.
- The market series have 816 observations, 159 complete product-weeks and 141 eligible centre weeks. Latest weekly comparison for tomatoes is CAD 22.00 to CAD 26.50, an increase of 20.5%. The corresponding pepper and carrot changes are −2.1% and +3.0%.
- At the inclusive 10% threshold there are 19 flags, 4 hits, 15 false flags, 17 misses and 105 correct negatives. Precision is 21.1%, recall is 19.0%. Display the defined price outcome and 21/141 base frequency. Switching cutoffs updates all counts and labels.
- A failed load or invalid data row identifies the affected panel and the accepted snapshot date. Other panels stay useful. An old record never acquires today’s date or a “normal” condition because a refresh failed.

## Interaction and handover

1. Walk through every route by keyboard and with touch-sized controls. Test widths of 360, 768 and 1440 pixels. Inspect focus order, accessible names, zoom, contrast, chart alternatives, long source titles and reduced-motion behaviour.
2. Select a case, change inputs, step back, print a summary, export CSV and reset. Repeat for every case. Confirm shared links reproduce permitted non-sensitive selections. Clear unrelated state after switching cases.
3. Test direct route loads, browser Back and Forward, the deployed project subpath and a reload on the result page. With external calls blocked, all bundled evidence and exercises must remain available from the local server.
4. Check the full and abbreviated Lab names, proposed status, correct institutional roles and source links. Verify assumptions in print, no invented deadlines attributed to officials and no private raw records in build output.
5. Run `python3 tools/verify.py`, the new unit and browser suites, and a production build. Provide the output, tested paths, unresolved limitations and two screenshots. Public deployment is separate.
