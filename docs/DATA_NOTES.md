# Evidence and data notes

This release is dated **17 December 2026**. Keep the archived examples stable for comparison. It is neither a live data feed nor an official situation report. Read the exact observation period before showing a figure. All CSV files are UTF-8 with a header row. Parse quoted fields with a CSV library. Empty fields mean missing, suppressed, grouped or inapplicable as described by the record.

## What each file contains

| File in `data/` | Identity and meaning |
| --- | --- |
| `sources.json` | Sixty reference records linking the report, source owner, title, locator, URL and review date. The key is `id`. The review date is distinct from publication and observation dates. |
| `ontario_baseline.csv` | Twenty-one selected provincial facts and derived measures. Retain operator `gt` as “more than”, `approx` as “about”, `eq` as “reported” and `derived` as “calculated”. Preserve the reference period, definition and unit. `source_id` joins to the register. |
| `regional_profiles.csv` | Six illustrative regional profiles from the Ontario Observatory working extract. `profile_url` identifies the ministry’s 2021 census profile for each row. `corn_source_id` identifies the separate Agricorp table for 2025, as of 16 January 2026. AFY means average farm yield. Use Agricorp’s percentages. The displayed yields are rounded. Thunder Bay is grouped under Other. |
| `indicator_registry.csv` | Fifty possible measures. `id` is stable within this version. `source_ids` is a comma-separated list inside the CSV field. Empty source fields denote proposed first-hand or simulated measures. A public context citation does not supply partner values. The cadence is a design goal. |
| `quote_metadata.json` | Exact origin, product, pack, grade, market and source-file checksum for the three selected Ontario products in CA-03. |
| `toronto_quotes.csv` | 816 observations from 24 November 2025 to 11 December 2026. Keyed by `series_id` and `date`. Prices in CAD per specified package. Midpoints are from the snapshot. |
| `weekly_quotes.csv` | Monday-start product weeks, including incomplete weeks. `mean_cad` is blank unless five daily observations exist. No interpolation. |
| `price_triples.csv` | A centre week, exactly one adjacent week on either side, and 10% binary signal and event labels. Includes 141 product-week windows. |
| `price_screen.csv` | Counts for four signal thresholds. The following-week outcome definition remains fixed at 10%. |
| `scenarios.json` | Five fictional service models. A separate evidence list carries the recorded events, source IDs, geographical limits and first eligible date at day resolution. Only fiction supplies quantities for service calculations. |
| `exercise_results.csv` | The 15 default choices, unmet quantity, consequence of backup failure, and end stocks and missed days when applicable. |
| `daily_ledger.csv` | Day-by-day mass balance for the forage and northern cases. The other cases use a single deadline. |

## Distinguish measures by access

| Registry status | Allowed display |
| --- | --- |
| `snapshot` | Show only the dated numbers contained in the approved local extract with publisher, unit and period. |
| `historical` | Show recorded events with date and scope. Archive status remains visible. |
| `derived` | Show the calculation, numerator, denominator and limitations alongside the result. |
| `simulation` | Show the fictional input and editable assumptions. No observed stock, transport or buyer activity is implied. |
| `public_candidate` | Provide a definition and a link. A reviewed extract and tested update path are still required. |
| `partner_required` | Show the proposed measure and missing agreement. No operational reading. |
| `research_needed` | Explain the study needed and uncertainty. Do not generate a number to fill a space. |

For confidence, show evidence age, geographic match, coverage, missingness and whether an alternative has been verified. Avoid an invented composite confidence score.

## Market example

The four source prototypes were supplied by the project originator. The archived Toronto series here come from the [Canadian Observatory release](https://github.com/bdzion/canada-food-system-observatory/tree/2f2e137e4aae9c2e517bd74f2a1e76f7371bb0e1/data), snapshot time 2026-12-15 15:25:39 UTC. Source 41 explains AAFC InfoHort wholesale asking ranges. The file contains no verified sales, shipment quantities, orders, retail prices or farm-gate returns.

- Select the Ontario-origin Toronto series for greenhouse vine tomatoes, greenhouse red peppers and jumbo carrots. Keep each specification in `quote_metadata.json`. Preserve the published midpoint. Allow at most half a cent of midpoint rounding.
- A complete week has exactly one published record for each weekday, Monday through Friday. The extract gives 272 observations and 53 complete weeks per product. Two incomplete weeks per product break adjacency. Each product supplies 47 eligible three-week windows.
- Compute each mean using the five daily midpoints. A threshold of `h` percentage points of change is met when `100 × current >= (100 + h) × previous`. Use exact decimal or integer arithmetic. A move from CAD 20.00 to 22.00 qualifies at 10%.
- Apply the same comparison to the next week using a fixed target of 10%. Keep December 7–11, 2026 as a potential observed outcome only. The extract cannot evaluate a signal during that week.
- True positives are flags followed by a target event. False positives are flags without an event. False negatives are events without a flag. True negatives are the remaining eligible windows. Precision is TP divided by TP plus FP. Recall is TP divided by TP plus FN. If the denominator is zero, the rate is undefined.
- Adjacent weeks overlap. Pooling different products can conceal variation. The latest vintage may include revisions. This check does not reconstruct original availability times, prove an operational advantage, or estimate causal effects. Retain the unconditional event frequency, 21/141, next to any reported score.

## Reference scenario models

Time starts at day 0. An arrival is available at the beginning of its day. Routine service has no incremental supply. Early and delayed choices change the backup day. Known unavailability removes the backup. If eligibility is unknown, compute both bounds and label uncertainty. The scenario start is separate from the historical timeline.

For each **daily stock** case, supply equals opening quantity plus eligible arrivals. Served quantity equals the smaller of supply and need. Closing quantity equals supply less served quantity. Carry stock forward. Never erase prior unmet demand. For a **deadline** case, regular and independent alternative deliveries count only when accepted by the due day. Cap on-time credit at the demand.

Forage water values are deliberately missing. A separate calculation would require usable litres, daily needs and delivery options. Never infer water outcomes from dry matter. For all cases, an uncovered service unit indicates a gap in the specified exercise only.

## Update and review sequence

1. **Register a candidate.** Identify owner, retrieval method, licence, permissions to redistribute, contact role, geography, definition, unit, historical coverage, normal release delay, expected cadence and fallback. The source register is a starting directory. Verify terms and attribution with each rights holder before publishing an extract.
2. **Select compatible evidence.** Use local ministry county estimates [49] with stable boundary codes. Read official series metadata [53–58] before selecting Ontario, product and units. Never force a Canada-only series to represent a county. Record the original year and price basis. Preserve the direction of trade and quantity basis.
3. **Retain the vintage.** Store an immutable version or authorized pointer. Record observation start and end, publication or first known availability, retrieval timestamp with time zone, original hash, pipeline version, source ID, quality flags and reviewer. Never backfill release dates with the build date.
4. **Validate.** Require unique keys and expected units. Reject reversals of low and high, impossible stocks, date gaps hidden by joins, incompatible shares and changes in geography. Keep a statement of which partners replied and known demand represented, where appropriate. Flag revisions and delay.
5. **Publish a reviewed release.** Keep the prior accepted snapshot with its date if an update fails. Explain the failure. Suppress any time-sensitive recommendation relying on an expired observation. Maintain a human-approved change log and a way to restore the previous version.
6. **Separate sensitive work.** Keep any future partner records in authorized restricted infrastructure. Review linkage, re-identification through small cells and differencing, consent, data residency, retention, community permissions and Alliance access terms [46–47]. Never put raw restricted data into a public repository, its history, test fixtures, analytics or browser storage.

### Suggested order for later connections

| Stage | Inputs | Minimum verification before publication |
| --- | --- | --- |
| Frozen public demonstration | The included figures and calculations, observations and dated evidence | Reproducibility, source rights, correct labels, mobile and print check |
| Public statistical updates | Provincial retail prices and CPI [53–54], input prices [55] and manufacturing [56] via [58] | Record exact vectors, units, coverage, revised values and release dates |
| Geographic context | Crop production, land cover, AAFC drought, watershed notices and Ontario 511 [28–29,49–52] | Confirm extent and validity, document overlays, avoid inferring traffic or deliveries from proximity |
| Market and supply accounts | InfoHort, greenhouse accounts, Ontario and national trade sources [12,41,51,57] | Control for pack and quality, distinguish partner and origin, report missing domestic movement |
| Restricted pilot | Order deadlines, stock ranges, acceptable substitutes, commitments, costs and outcomes | Agreements and ethical review, access restrictions, deduplication and a pre-agreed evaluation protocol |

The report links [all sources](LAB_REPORT.md#linked-sources). The numeric register is a catalogue, with separate profile links for the six local documents.
