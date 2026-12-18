import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const BASES = ["/", "/ontario-food-lab/"];
const ROUTES = ["#/", "#/validation", "#/action", "#/system", "#/indicators", "#/threats", "#/timelines", "#/about", "#/regions", "#/case/forage", "#/change", "#/evidence", "#/snapshot", "#/partnership", "#/monitor", "#/ontario", "#/vision"];
/** Providers the site may call from the browser for optional live checks. Tests block them. */
const LIVE_HOSTS = ["api.weather.gc.ca", "www.bankofcanada.ca"];

/** Fail on any request that leaves the local server, and on page errors. */
async function guard(page: Page): Promise<string[]> {
  const problems: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1" && url.protocol !== "data:" && url.protocol !== "blob:") {
      if (!LIVE_HOSTS.includes(url.hostname)) problems.push(`external request: ${url.href}`);
      return route.abort();
    }
    return route.continue();
  });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && problems.push(`console: ${m.text()}`));
  return problems;
}

const main = (page: Page) => page.locator("main");
/** Read the address from the page itself: history.replaceState updates reach page.url() late. */
const here = (page: Page) => page.evaluate(() => location.href);

test.describe("routes", () => {
  for (const base of BASES) {
    for (const r of ROUTES) {
      test(`${base}${r} loads with a heading and no outside calls`, async ({ page }) => {
        const problems = await guard(page);
        await page.goto(base + r);
        await expect(page.locator("h1")).toBeVisible();
        await expect(page.locator(".site-foot")).toContainText("not an official warning service");
        expect(problems).toEqual([]);
      });
    }
  }

  test("unknown route explains itself", async ({ page }) => {
    await page.goto("/#/nowhere");
    await expect(page.locator("h1")).toHaveText("Page not found");
  });

  test("home explains itself and steps through the four sections", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("Can Ontario’s food supply withstand a shock?");
    await expect(page.locator(".site-name")).toContainText("Ontario Food System Resilience Lab");
    await expect(page.locator(".btn.primary")).toHaveText(/Start with step 1/);
    await expect(page.locator(".site-nav a")).toHaveText(["Overview", /The system/, /The indicators/, /The threats/, /Possible timelines/, "Regions", "Evidence", "About the Lab"]);
    await expect(page.locator(".steps-home li")).toHaveCount(4);
    await expect(page.locator(".figures li")).toHaveCount(4);
    await expect(page.locator(".band.why")).toContainText("Why a lab");
    await expect(page.locator(".terms-dl > div")).toHaveCount(5);
    await expect(main(page)).toContainText("Arrell Food Institute at the University of Guelph");
  });

  test("the header carries no status banner and no back, reset or print bar", async ({ page }) => {
    await page.goto("/#/threats");
    await expect(page.locator(".proto")).toHaveCount(0);
    await expect(page.locator(".crumb-bar")).toHaveCount(0);
    await expect(page.getByRole("banner")).not.toContainText("Reset");
  });
});

test.describe("forage replay", () => {
  test("July 31 shows only the crop report; advancing and rewinding hide later reports everywhere", async ({ page }) => {
    await page.goto("/ontario-food-lab/#/case/forage?step=2");
    await expect(page.locator(".ev-card")).toHaveCount(1);
    await expect(main(page)).not.toContainText("Level 1");
    await expect(main(page)).toContainText("4 later reports are hidden");

    await page.getByRole("button", { name: "August 7, 2025" }).click();
    await expect(page.locator(".ev-card")).toHaveCount(2);
    await expect(main(page)).toContainText("Level 1 drought was declared");

    await page.getByRole("button", { name: /Earlier date/ }).click();
    await expect(page.locator(".ev-card")).toHaveCount(1);
    await expect(main(page)).not.toContainText("Level 1");

    // The brief and its source list obey the same cut-off.
    await page.goto("/ontario-food-lab/#/case/forage?step=7&choice=early");
    const brief = page.locator(".brief");
    await expect(brief).toContainText("Information as of: July 31, 2025");
    await expect(brief).not.toContainText("Level 1");
    await expect(brief).not.toContainText("Otonabee Conservation");
    await expect(brief).not.toContainText("Forage summary");
    await expect(brief).toContainText("Ontario Hay Listings");
  });

  test("retrospective reports appear only at their own dates", async ({ page }) => {
    await page.goto("/#/case/forage?step=2&date=2025-08-22");
    await expect(main(page)).not.toContainText("water hauling");
    await page.getByRole("button", { name: "November 13, 2025" }).click();
    await expect(main(page)).toContainText("water hauling");
  });

  test("a shared link reloads to the same scenario, date and choice", async ({ page }) => {
    await page.goto("/#/case/forage?step=5&date=2025-08-07&choice=wait&elig=unknown&v=2026-12-17");
    await page.reload();
    await expect(page.locator("tr.mine th")).toContainText("Wait five days and check again");
    await expect(page.locator("table.outcomes")).toContainText("between 0 and 4 tonnes");
  });

  test("early delivery on day 10, 11 and 14 gives 0, 1 and 4 tonnes unmet", async ({ page }) => {
    await page.goto("/#/case/forage?step=3&edit=1");
    const early = page.locator("#in-early_day");
    for (const [day, unmet] of [["10", "0"], ["11", "1"], ["14", "4"]]) {
      await early.fill(day);
      await page.goto((await here(page)).replace("step=3", "step=5"));
      await expect(page.locator("table.outcomes tbody tr").nth(1)).toContainText(`${unmet} tonne`);
      await page.goBack();
      await expect(page.locator(".eyebrow")).toContainText("Step 3 of 7");
    }
    await page.getByRole("button", { name: "Put the original numbers back" }).click();
    await expect(page.locator("#in-early_day")).toHaveValue("7");
  });

  test("water stays unknown even when feed is adequate", async ({ page }) => {
    await page.goto("/#/case/forage?step=5&choice=early");
    await expect(main(page)).toContainText("Water: not calculated");
  });

  test("Back and Forward move between steps", async ({ page }) => {
    await page.goto("/#/case/forage");
    await page.getByRole("link", { name: /Start this example/ }).click();
    await expect(page.locator(".eyebrow")).toContainText("Step 2 of 7");
    await page.goBack();
    await expect(page.locator(".eyebrow")).toContainText("Step 1 of 7");
    await page.goForward();
    await expect(page.locator(".eyebrow")).toContainText("Step 2 of 7");
  });
});

const EXPECTED: Record<string, [string, string, string]> = {
  forage: ["4 tonnes", "0 tonnes", "2 tonnes"],
  produce: ["200 cartons", "50 cartons", "200 cartons"],
  grain: ["120 tonnes", "0 tonnes", "120 tonnes"],
  dairy: ["1,500 litres", "500 litres", "1,500 litres"],
  north: ["120 units", "0 units", "80 units"],
};

test.describe("all five decisions", () => {
  for (const [id, [routine, early, wait]] of Object.entries(EXPECTED)) {
    test(`${id}: choose, compare, remove the backup, mark unknown, print and export`, async ({ page }) => {
      const problems = await guard(page);
      await page.goto(`/#/case/${id}?step=4`);
      await page.locator("label.choice-card").nth(1).click();
      await page.getByRole("link", { name: /Next: Compare the results/ }).click();
      const rows = page.locator("table.outcomes tbody tr");
      await expect(rows.nth(0)).toContainText(routine);
      await expect(rows.nth(1)).toContainText(early);
      await expect(rows.nth(2)).toContainText(wait);
      await expect(rows.nth(1)).toContainText("Your choice");

      await page.locator('input[value="unavailable"]').check();
      for (let i = 0; i < 3; i++) await expect(rows.nth(i)).toContainText(routine);

      await page.locator('input[value="unknown"]').check();
      await expect(page.locator("table.outcomes")).toContainText("between");

      await page.locator('input[value="verified"]').check();
      await page.getByRole("link", { name: /Next: Longer-term fixes/ }).click();
      await expect(main(page)).toContainText("These are suggestions");
      await page.getByRole("link", { name: /Next: One-page summary/ }).click();
      await expect(page.locator(".brief")).toContainText("Research example. Not an official assessment");
      await expect(page.locator(".assumption-block")).toBeVisible();

      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download the comparison/ }).click()]);
      const csv = await readFile((await download.path())!, "utf8");
      expect(csv.split("\n")[0]).toContain("unmet_low");
      expect(csv).toContain(`${id},early`);

      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".site-head")).toBeHidden();
      await expect(page.locator(".stepper")).toBeHidden();
      await expect(page.locator(".brief")).toBeVisible();
      expect(problems).toEqual([]);
    });
  }

  test("dairy and northern examples say they are invented", async ({ page }) => {
    await page.goto("/#/case/north?step=2");
    await expect(main(page)).toContainText("no dated public reports");
    await page.getByRole("button", { name: "Continue with the example" }).click();
    await expect(main(page)).toContainText("every number is invented");
  });

  test("switching cases clears the previous selections and says why", async ({ page }) => {
    await page.goto("/#/case/forage?step=5&choice=wait&elig=unknown");
    await expect(page.locator(".step-body")).toBeVisible();
    await page.goto("/#/case/grain");
    await expect(main(page)).toContainText("Your choices from the previous example were cleared");
    expect(await here(page)).not.toContain("elig=");
  });

  test("the 2019 grain replay never shows the 2026 crop estimate", async ({ page }) => {
    for (const step of [2, 3, 7]) {
      await page.goto(`/#/case/grain?step=${step}`);
      await expect(main(page)).not.toContainText("10.4 million");
      await expect(main(page)).not.toContainText("2026 grain corn");
    }
  });
});

test.describe("inputs", () => {
  test("produce: a 300-carton backup on day 4 closes the gap; day 5 leaves 200", async ({ page }) => {
    await page.goto("/#/case/produce?step=3&edit=1");
    await page.locator("#in-backup").fill("300");
    await page.locator("#in-early_day").fill("4");
    await page.goto((await here(page)).replace("step=3", "step=5"));
    await expect(page.locator("table.outcomes tbody tr").nth(1)).toContainText("0 cartons");
    await expect(page.locator("table.outcomes tbody tr").nth(1)).toContainText("100.0%");
    const url = await here(page);
    expect(url).toContain("early_day=4");
    await page.goto(url.replace("early_day=4", "early_day=5"));
    await expect(page.locator("table.outcomes tbody tr").nth(1)).toContainText("200 cartons");
  });

  test("rejects negatives, text, fractional cartons and fractional days; keeps zero; explains unknown demand", async ({ page }) => {
    await page.goto("/#/case/produce?step=3&edit=1");
    const backup = page.locator("#in-backup");
    await backup.fill("-5");
    await expect(page.locator("#in-backup-e")).toHaveText("Cannot be negative.");
    await backup.fill("abc");
    await expect(page.locator("#in-backup-e")).toHaveText("Enter a number.");
    await backup.fill("2.5");
    await expect(page.locator("#in-backup-e")).toHaveText("Use a whole number.");
    await expect(page.locator('[data-region="derived"]')).toContainText("Correct the highlighted number");
    await backup.fill("0");
    await expect(page.locator("#in-backup-e")).toHaveCount(0);
    await page.locator("#in-due_day").fill("3.5");
    await expect(page.locator("#in-due_day-e")).toHaveText("Use a whole number.");
    await page.locator("#in-due_day").fill("4");
    await page.locator("#in-demand").fill("");
    await page.goto((await here(page)).replace("step=3", "step=5"));
    await expect(main(page)).toContainText("Cannot work this out: the amount ordered is missing");
  });

  test("zero demand returns zero unmet and no percentage", async ({ page }) => {
    await page.goto("/#/case/dairy?step=5&demand=0&regular=0");
    await expect(page.locator("table.outcomes")).toContainText("0 litres");
    await expect(main(page)).toContainText("Nothing was ordered");
  });

  test("the reason note stays on the device and out of the link", async ({ page }) => {
    await page.goto("/#/case/forage?step=4");
    await page.locator("#reason").fill("Haul times are uncertain");
    expect(await here(page)).not.toContain("Haul");
    await page.goto("/#/case/forage?step=7");
    await expect(page.locator(".brief")).toContainText("Haul times are uncertain");
    await page.getByRole("button", { name: "Start again" }).click();
    await page.goto("/#/case/forage?step=7");
    await expect(page.locator(".brief")).not.toContainText("Haul times");
  });
});

test.describe("evidence, monitoring and regions", () => {
  test("price screen counts update with the threshold", async ({ page }) => {
    await page.goto("/#/evidence");
    const s = page.locator('[data-region="screen"]');
    await expect(s).toContainText("21.1%");
    await expect(s).toContainText("19.0%");
    await expect(s).toContainText("21 of 141");
    await page.locator('label.seg:has-text("15%")').click();
    await expect(page.locator(".screen-summary")).toContainText("raised 12 flags");
    await expect(page.locator('[data-region="screen"]')).toContainText("25.0%");
  });

  test("hold example: break-even 25%, alternative 50%, no-probability state", async ({ page }) => {
    await page.goto("/#/evidence?panel=hold");
    const r = page.locator('[data-region="hold"]');
    await expect(r).toContainText("25.0%");
    await expect(r).toContainText("$0");
    await page.locator('[data-hold="disruption"]').fill("10");
    await expect(r).toContainText("−$180");
    await page.locator('[data-hold="disruption"]').fill("");
    await expect(r).toContainText("No chance of disruption entered");
    await page.locator('[data-hold="success"]').fill("40");
    await expect(r).toContainText("50.0%");
    await page.locator('[data-hold="success"]').fill("0");
    await expect(r).toContainText("Never");
  });

  test("source index filters 60 sources", async ({ page }) => {
    await page.goto("/#/evidence");
    await expect(page.locator(".source-list > li")).toHaveCount(60);
    await page.locator('[data-src="q"]').fill("Otonabee");
    await expect(page.locator(".source-list > li")).toHaveCount(2);
  });

  test("the frozen snapshot shows the latest tomato change and inspects quotes", async ({ page }) => {
    await page.goto("/#/snapshot");
    await expect(page.locator(".observation")).toContainText("+20.5%");
    await expect(page.locator("caption")).toContainText("Daily prices, week of December 7, 2026");
    await page.locator('label.seg:has-text("Red peppers")').click();
    await expect(page.locator(".observation")).toContainText("−2.1%");
    await page.locator('label.seg:has-text("Carrots")').click();
    await expect(page.locator(".observation")).toContainText("+3.0%");
  });

  test("catalogue of 50 measures filters by availability and text", async ({ page }) => {
    await page.goto("/#/about");
    await page.locator(".cat-details summary").click();
    await expect(page.locator(".catalogue tbody tr")).toHaveCount(50);
    await page.locator('[data-filter="a"]').selectOption("partner_required");
    await expect(page.locator(".catalogue tbody tr")).toHaveCount(14);
    await page.locator('[data-filter="a"]').selectOption("");
    await page.locator('[data-filter="q"]').fill("water");
    expect(await page.locator(".catalogue tbody tr").count()).toBeGreaterThan(0);
  });

  test("regions keep Thunder Bay selectable with no imputed corn value", async ({ page }) => {
    await page.goto("/#/regions?p=Peterborough");
    await expect(page.locator(".region-detail")).toContainText("54%");
    await expect(page.locator(".region-detail")).toContainText("41%");
    await expect(page.locator(".region-detail")).toContainText("Counties and watersheds cover different areas");
    await page.getByRole("link", { name: /Thunder Bay/ }).click();
    await expect(page.locator(".region-detail")).toContainText("reports this area under Other");
  });

  test("system stages include an explicit unavailable state", async ({ page }) => {
    await page.goto("/#/system?stage=surplus");
    await expect(page.locator(".measure-card.empty")).toContainText("No checked Ontario figure");
  });

  test("long-term change builds a plan from an option, actor and outcome", async ({ page }) => {
    await page.goto("/#/change?k=backups");
    await page.locator('input[data-pick="opt"]').first().check();
    await page.locator('input[data-pick="a"]').first().check();
    await page.locator('input[data-pick="o"]').first().check();
    await expect(page.locator(".plan")).toContainText("Next season, elevator operators would try");
  });
});

test.describe("access @responsive", () => {
  test("skip link is the first stop and pages do not scroll sideways", async ({ page }) => {
    for (const r of ["#/", "#/system", "#/case/forage?step=5", "#/indicators", "#/threats", "#/timelines", "#/about", "#/validation", "#/action"]) {
      await page.goto("/" + r);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, r).toBeLessThanOrEqual(1);
    }
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.locator(".skip")).toBeFocused();
  });

  test("definitions open in a dialog and return focus to the reader's place", async ({ page }) => {
    await page.goto("/#/case/forage?step=3");
    const term = page.locator("button.term").first();
    await term.click();
    await expect(page.locator("#info-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(term).toBeFocused();
  });
});

test.describe("print", () => {
  test("every decision brief fits one letter page, even at the latest forage date", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "PDF output needs Chromium");
    for (const path of ["forage?step=7&choice=early", "forage?step=7&date=2026-11-12", "produce?step=7", "grain?step=7", "dairy?step=7", "north?step=7"]) {
      await page.goto(`/#/case/${path}`);
      await page.emulateMedia({ media: "print" });
      const pdf = (await page.pdf({ format: "Letter", preferCSSPageSize: true })).toString("latin1");
      const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
      expect(pages, path).toBe(1);
      await page.emulateMedia({ media: "screen" });
    }
  });
});

test.describe("live monitoring layer", () => {
  test("the indicators page groups readings by stage and states sources", async ({ page }) => {
    const problems = await guard(page);
    await page.goto("/#/indicators");
    for (const h of ["Land and water", "Farm costs", "Farms", "Processing and jobs", "Prices and sales", "Households"]) {
      await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
    }
    expect(await page.locator(".ind-card").count()).toBeGreaterThan(10);
    await expect(page.locator(".release-line")).toContainText("sources reported");
    await expect(page.locator("table.rivers tbody tr")).toHaveCount(7);
    await expect(page.locator(".ind-card").first()).toContainText("What it cannot tell you");
    await expect(page.getByRole("heading", { name: "From the world to Canada to Ontario" })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("a blocked live check says so and keeps the daily release", async ({ page }) => {
    await guard(page);
    await page.goto("/#/indicators");
    await page.locator('[data-live="alerts"]').click();
    await expect(page.locator('[data-live-status="alerts"]')).toContainText("did not answer");
    await expect(page.locator('[data-region="alerts"]')).toBeVisible();
  });

  test("home shows Ontario today; the system page shows the three observatories", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".now-list > div")).not.toHaveCount(0);
    await page.goto("/#/system");
    await expect(page.locator(".chain-home li")).toHaveCount(3);
    await expect(page.locator(".flow-node")).toHaveCount(6);
    await expect(page.locator(".site-sub")).toHaveText("Arrell Food Institute · University of Guelph");
  });

  test("evidence lists every source with today's status", async ({ page }) => {
    await page.goto("/#/evidence?panel=sources");
    expect(await page.locator("table.sources-status tbody tr").count()).toBeGreaterThanOrEqual(18);
    await expect(page.locator("#sources")).toContainText("Sources the Lab would add");
  });

  test("the About page shows capability, not a work plan", async ({ page }) => {
    await page.goto("/#/about");
    await expect(page.locator("h1")).toHaveText("What the Lab can do");
    await expect(page.locator(".need li")).toHaveCount(3);
    await expect(main(page)).not.toContainText("90 days");
    await page.goto("/#/partnership");
    await expect(page.locator("h1")).toHaveText("What the Lab can do");
  });

  test("the About page marks partner data as an example", async ({ page }) => {
    await page.goto("/#/about");
    await expect(page.locator(".mock-tag")).toContainText("invented numbers");
    await expect(page.locator(".loop li")).toHaveCount(4);
  });

  test("today's readings appear outside the replay only", async ({ page }) => {
    await page.goto("/#/case/forage");
    await expect(page.locator(".today")).toContainText("What today's figures show");
    await page.goto("/#/case/forage?step=2");
    await expect(page.locator(".today")).toHaveCount(0);
    await page.goto("/#/case/forage?step=7");
    await expect(page.locator(".brief")).not.toContainText("today's release");
    await expect(page.locator(".brief")).not.toContainText("Hay harvest by county");
    await page.goto("/#/case/forage?step=6");
    await expect(page.locator(".today")).toContainText("What to watch next season");
  });

  test("without a release the site still runs the exercises", async ({ page }) => {
    await page.route("**/data/latest.json", (r) => r.fulfill({ status: 404, body: "" }));
    await page.goto("/#/indicators");
    await expect(main(page)).toContainText("could not be loaded");
    await page.goto("/#/threats");
    await expect(page.locator(".threat")).toHaveCount(1);
    await page.locator("#pick-all").click();
    await expect(page.locator(".threat")).toHaveCount(5);
    await page.goto("/#/case/forage?step=5&choice=early");
    await expect(page.locator("table.outcomes tbody tr").nth(1)).toContainText("0 tonnes");
  });
});

test.describe("threats and timelines", () => {
  test("five threats, each with a status, today's signs and links", async ({ page }) => {
    const problems = await guard(page);
    await page.goto("/#/threats");
    await expect(page.locator(".threat")).toHaveCount(1);
    await page.locator("#pick-all").click();
    await expect(page.locator(".threat")).toHaveCount(5);
    await expect(page.locator("#threat-forage")).toContainText("Yes.");
    await expect(page.locator("#threat-produce")).toContainText("Partly.");
    await expect(page.locator("#threat-dairy")).toContainText("No dated public record");
    await expect(page.locator("#threat-grain")).toContainText("booked within 1 day.");
    await expect(page.locator("#threat-forage")).toContainText("the order must go in within 3 days");
    await page.locator("#threat-forage .threat-today summary").click();
    expect(await page.locator("#threat-forage .ind-card").count()).toBeGreaterThan(0);
    await page.locator("#threat-grain").getByRole("link", { name: /See the possible timelines/ }).click();
    expect(await here(page)).toContain("#/timelines?c=grain");
    expect(problems).toEqual([]);
  });

  test("each timeline compares acting early, waiting and a failed backup", async ({ page }) => {
    await page.goto("/#/timelines");
    await expect(page.locator(".tl-case")).toHaveCount(1);
    await page.locator("#pick-all").click();
    await expect(page.locator(".tl-case")).toHaveCount(5);
    const forage = page.locator("#tl-forage");
    await expect(forage.locator(".tl-early .tl-result")).toContainText("no shortfall");
    await expect(forage.locator(".tl-wait .tl-result")).toContainText("2 tonnes short, over 2 days");
    await expect(forage.locator(".tl-fails .tl-result")).toContainText("4 tonnes short, over 4 days");
    await expect(forage.locator(".tl-wait .tl-cell.short")).toHaveCount(2);
    await expect(forage.locator(".tl-day.win")).toHaveText("3");
    await expect(page.locator("#tl-produce .tl-lesson")).toContainText("cuts the shortfall from 200 cartons to 50 cartons");
    await expect(page.locator("#tl-dairy .tl-early .tl-result")).toContainText("500 litres short");
    await forage.locator(".tl-real summary").click();
    await expect(forage.locator(".tl-dates li")).toHaveCount(5);
    await forage.getByRole("link", { name: /Work through this example/ }).click();
    await expect(page.locator(".eyebrow")).toContainText("Step 1 of 7");
  });
});
