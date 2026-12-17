# Build the Ontario Food System Resilience Monitoring and Early Action Lab website

Implement a working, responsive research prototype in this repository. The University of Guelph president should be able to walk a ministry audience through one Ontario decision in three minutes. A researcher should be able to reproduce the result without a presentation. Design the first screen for a new visitor.

## 1. Before changing files

Read repository instructions, inspect existing code and run the baseline checks. Preserve existing work and data provenance. Use the established stack if present. In an otherwise empty repository use a small static build with typed data, automated tests, local assets and a lockfile. Support a GitHub Pages project path such as `/ontario-food-lab/` and direct links. Use relative asset URLs and hash navigation, or an equivalently tested project-path solution.

Read these files in order.

1. [The research report](LAB_REPORT.md). Sections 01, 07–12 and 21–26 define the purpose, roles, evidence limits and user experience. Sections 13–20 specify the cases and evaluation.
2. [Data notes](DATA_NOTES.md) and [source register](../data/sources.json). Validate all references and units.
3. [Cases](../data/scenarios.json), [expected results](../tests/reference/expected.json) and [independent verification](../tools/verify.py). The test data describe the initial state. Compute the results from inputs each time a visitor changes them.
4. [Acceptance tests](ACCEPTANCE.md) and [ministry discovery questions](MINISTRY_DISCUSSION.md).

Run `python3 tools/verify.py` from the repository root. If these files are missing, locate the extracted kit before representing any results as observed. Use explicit unavailable states where evidence is missing. Keep historical copies intact. Do not publish the repository or change account settings unless the owner requests deployment.

## 2. Set the public promise

Use the full Lab name. Under it, introduce the problem in ordinary language.

> Ontario grows, processes and trades food. When one supply route is under pressure, how long can the people who depend on it manage, and what can they still do in time?

Offer one prominent **Try a decision** link. Add **Explore Ontario** and **Check the evidence** as secondary paths. A small line should identify a **Proposed research collaboration · Dated evidence and fictional exercises · No official alerts**. Keep the reference date on each measure. Never describe a date of page generation as a data update. Use Canadian English and Canadian dollars with clear units.

State what is established about the Ontario Agri-Food Innovation Alliance. Name the Ontario Ministry of Agriculture, Food and Agribusiness (OMAFA), Agricultural Research and Innovation Ontario and the University of Guelph. Describe the Lab as a proposal. Avoid official seals, invented quotations, endorsements, active funding claims, traffic-light readiness scores and operational warnings.

## 3. Information architecture

Use a small number of top-level destinations with a consistent location breadcrumb and Back, Reset and Print actions where relevant. Let visitors start with one decision before exploring methods.

| Destination | Purpose | Minimum working interaction |
| --- | --- | --- |
| `#/` | Introduce the Lab | Three entrance paths, current evidence scope and an unobtrusive link to the Alliance proposal |
| `#/ontario` | Describe production, employment, GDP, inputs, trade, affordability and recovery | Select a stage from land and inputs to households and waste. Display one economic or physical measure with source, dependency and next question. Include a table alternative. |
| `#/regions` | Show where evidence is available | Select one of six profiles. Compare 2021 structure with separate 2025 insured corn evidence. Keep missing counties selectable. Link to a relevant exercise without attributing a fictional result to the county. |
| `#/monitor` | Follow a dated change | Switch tomato, pepper and carrot, chart selected weekly asking prices with gaps, and inspect the exact quotes. Open a searchable catalogue of 50 metrics by domain, availability and decision. |
| `#/case/<id>` | Decide and compare | All five cases support evidence steps, verification, a decision, changed assumptions, a result, a structural option and printable summary. |
| `#/change` | Explain long-term options | Select a constraint, see what recurred, compare two interventions, name an actor and choose a follow-up outcome. Make the timing and equity trade-offs explicit. |
| `#/evidence` | Inspect errors, methods and evidence | Switch among 5, 10, 15 and 20% signals, keep next-week target fixed, update counts and provide downloadable data. Include a filterable source index. |
| `#/partnership` | Explain existing services, additions and an evaluation | Show the current OMAFA practice and proposed test side by side. Include federal, local and industry roles, caveats, a 90-day scope and the first meeting questions. |

Pass case, evidence date and product between related views. Reset unrelated selections on switching cases and explain why. A reload of a shared demonstration link should reproduce the scenario and version. Do not place text notes, addresses, confidential values or identifiers in a URL.

## 4. Build a guided decision

Use a plain-language stepper. A visitor can exit at any point. Preserve their place when they open a definition. Provide a quick path that runs defaults and a deeper path where they edit one assumption at a time.

1. **Choose the service.** Start with forage and water. Also offer produce orders, grain drying, dairy collection and northern delivery. Introduce the person who can act and what must arrive.
2. **Review what was known.** For forage start on July 31, 2025. Display only items with `available_from` on or before the selected date. Advancing to August 7 or 22 reveals new evidence. Show later retrospective reports only at their own dates. Rewinding hides all later observations, including tooltip, chart, summary and print content. Offer the 2019 rail sequence in grain. Present a frozen market snapshot in produce. For cases without dated evidence explicitly open a fictional exercise.
3. **Verify the buffer.** Show observed evidence in a separate area from the invented inputs. Display the actual need, stock or committed quantity, eligibility and deadline in compatible units. Explain unknown water access even if the feed buffer is adequate. No live form submissions.
4. **Make the call.** Use the concrete choices in the case, such as keeping the existing plan, reserving a load now or delaying confirmation. Show the order deadline or when stock first falls short. Offer an optional on-device reason. Do not judge the choice solely on a later event.
5. **Reveal outcomes.** Compare unmet service for all three choices. One unit or day strip should make the timing understandable. Include remaining stock, units missed and a text equivalent. A visible switch makes the alternative unavailable if it shares the failed constraint. A separate “unknown” state reports a range. Recalculate after every change.
6. **Ask what should change.** Show one failure mechanism, a possible investment, a beneficiary and a group that could lose access. Link to the appropriate long-term measure. Distinguish a suggested response from action authorized by the ministry.
7. **Print the decision.** Make a one-page brief with the selected case, recorded evidence as of the cutoff, separate assumption block, units, alternatives, remaining uncertainty, next check, role and source links. Mark it as a research exercise. Download the underlying comparison as CSV.

## 5. Calculation rules

Use integer units where appropriate and decimal-safe comparisons. Do not round values before threshold comparisons.

- **Daily stock.** Day 0 begins the simulation. Add an eligible arrival before that day’s need. Serve up to the requirement, carry remaining stock and sum unmet units. Count missed days separately. A later delivery cannot fill an earlier day. Quantities may be fractional only where the unit allows them.
- **Single deadline.** Credit regular confirmed capacity plus a verified incremental backup only when its arrival day is on or before the deadline. Cap credited service at demand. A shared or previously committed load cannot be counted twice.
- **Unknown.** Missing demand or usable stock produces an explanation. Missing backup eligibility produces bounds with and without the alternative. Zero demand makes ratio measures undefined. Reject invalid numbers and negative amounts. Preserve legitimate zeros.
- **Action value.** Provide a separate optional teaching example with a CAD 300 hold, CAD 1,500 conditional net loss avoided and 80% conditional success. The break-even disruption probability is 25%. Show an explicit assumptions panel, alternative success at 40%, payer, harm to others and a no-probability state. Do not convert surveillance scores into event probabilities.
- **Markets.** Show asking prices per matched package. For the test use only adjacent three-week sequences with five weekday quotes per week. Compare the centre week with the prior week. The event is a rise of at least 10% from centre to following week. Use `price_screen.csv`, expose denominators and label the sample as exploratory. Do not infer shortages or assign avoided losses from this result.
- **Geography.** Do not synthesize a province-wide risk map from six profiles. Use a region list and a small locator only with verified, reusable geography. Preserve missing records and show data coverage. If boundaries are added, identify the boundary year, projection and differences between watersheds and counties.

## 6. Interface and technical quality

- Use a restrained Ontario agricultural palette, strong typography, generous spacing and direct chart labels. One primary visual per decision step. Explain the question before showing the chart. Keep secondary methods in accessible expandable sections.
- Represent source observations, calculations, fictional assumptions and unknowns with text plus shape or pattern. Give every visual a matching table or text summary, explanatory units and accessible source link.
- Provide keyboard interaction, visible focus, meaningful headings, high contrast, screen-reader status announcements and reduced motion. At 360 px use a single column and scoped scrolling only for wide tables. Test mobile, tablet, desktop and letter-size printing.
- Keep the public build functional using the supplied local files. No reliance on live third-party calls during a meeting. No tokens, confidential information, unpublished facility dependencies or tracking in the static project. Keep source licences and permissions under review before public distribution.
- Provide original front-end code and visual elements. Use the four design precedents listed in the README as context. Do not assume rights to institutional marks or third-party assets. Keep interface text in a replaceable language file for future reviewed French translation.
- Add unit tests for calculations, data-state formatting and temporal filtering. Add browser walkthroughs for the main routes, each decision and print summary. Test from a subdirectory as well as the root. Make the test and build commands reproducible.

## 7. Completion criteria

Deliver the working site, instructions, automated checks and local preview in the repository. Update the README with development commands, build output, content-update procedure, Pages configuration and known limitations. Keep the report and its original dated evidence available separately. Do not present a second dashboard as the solution if OMAFA already operates a similar system. Make evaluation of the additional decision value the central research question.

In the completion note, list implemented routes, tests run, remaining evidence gaps, screenshots at two sizes and how to demonstrate the forage case. If a data source or case is unavailable, explain exactly what is missing and keep unaffected features working.
