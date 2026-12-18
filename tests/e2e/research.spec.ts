import { expect, test, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";

const content = (page:Page) => page.locator("main");
async function open(page: Page, path: string) {
  await page.goto("/#/"+path);
  await expect(page.locator("h1")).toBeVisible();
}

test("explore trends, filter, read and export an indicator @responsive",async ({page})=>{
  await open(page,"");
  await page.locator(".switcher a").filter({hasText:"Diesel"}).click();
  await expect(page.locator("#spot-title")).toHaveText("Diesel in Toronto");
  const slider = page.locator("#read-period");
  const before = await slider.getAttribute("aria-valuetext");
  await slider.press("Home");
  await expect(slider).not.toHaveAttribute("aria-valuetext",before!);
  await page.getByText("Read the indicator").click();
  await expect(page.locator("#ind-diesel_tor")).toBeVisible();
  await page.locator("#show-all").click();
  await page.locator("#look").fill("nonesuch");
  await expect(page.locator("#found")).toContainText("No match");
  await page.locator("#look").fill("diesel");
  const card = page.locator("#ind-diesel_tor");
  await card.locator("summary").last().click();
  const [file] = await Promise.all([page.waitForEvent("download"),card.locator("[data-export-series]").click()]);
  expect((await readFile(await file.path(),"utf8"))).toContain("diesel_tor");
  await page.locator("#show-all").click();
  await page.locator("#by-stage").selectOption("land");
  await expect(page.locator("table.rivers")).toBeVisible();
  await expect(card).toBeHidden();
});

test("warning results are reproducible and exportable @responsive", async ({page})=>{
  await open(page,"validation");
  await expect(page.locator(".result-panel")).toContainText("decision months");
  await expect(page.locator(".compare")).toContainText("Simple rule (carry forward)");
  await expect(page.locator(".finding")).toContainText("What we found so far");
  await page.locator("#lead").selectOption("6");
  await expect(page.locator(".rule")).toContainText("6 months");
  await page.locator("#period").selectOption("after");
  await expect(page).toHaveURL(/period=after/);
  await page.locator("#signal").selectOption("quotes");
  await expect(page.locator(".result-panel")).toContainText("4 of 19");
  await expect(page.locator(".result-panel")).toContainText("141 product-weeks");
  await page.locator("#cut").selectOption("5");
  await expect(page.locator(".result-panel")).toContainText("7 of 34");
  await page.reload();
  await expect(page.locator("#cut")).toHaveValue("5");
  const [file] = await Promise.all([page.waitForEvent("download"),page.locator("#pairs-download").click()]);
  expect((await readFile(await file.path(),"utf8")).trim().split("\n")).toHaveLength(142);
});

test("the examples keep empirical comparisons separate from assumed costs @responsive",async({page})=>{
  await open(page,"action");
  await expect(page.locator("#balance")).toContainText("$25.90");
  await page.locator("#later").selectOption("1");
  await expect(page.locator("#balance")).toContainText("$4.20");
  await page.locator("#expense").fill("8");
  await expect(page.locator("#balance")).toContainText("−$3.80");
  await page.locator("#group").selectOption("Nepal");
  await expect(page.locator("#trial .result-panel h3")).toContainText("+8.3");
  await expect(page.locator("#expense")).toHaveValue("8");
  await page.locator("#product").selectOption("peppers-red-on");
  await expect(page.locator("#replay .result-panel")).toContainText("Red peppers");
  await page.locator("#fee").selectOption("2");
  await expect(page).toHaveURL(/fee=2/);
  await expect(content(page)).not.toContainText(/NaN|undefined/);
});

test("each scenario passes the selected timing into the decision",async({page})=>{
  for(const id of ["forage","grain","produce","north","dairy"]){
    await open(page,"timelines?c="+id);
    const slider=page.locator("#arrival-"+id);
    await slider.press("End");
    const day=await slider.inputValue();
    await expect(page.locator("#result-"+id)).toContainText("Day "+day);
    await page.locator("#call-"+id).click();
    await expect(page).toHaveURL(new RegExp("case/"+id+"[?]step=4&late_day="+day));
    await expect(page.locator("[data-choice]")).toHaveCount(3);
  }
});

test("historical evidence remains available offline and invalid parameters are safe", async({page})=>{
  await page.route("**/data/latest.json",r=>r.fulfill({status:404,body:""}));
  await open(page,"validation?signal=__proto__");
  await page.getByText("Open the Toronto test").click();
  await expect(page.locator(".result-panel")).toContainText("141 product-weeks");
  await open(page,"action?group=constructor&later=-1&product=__proto__");
  await expect(page.locator("#group")).toHaveValue("Pooled");
  await open(page,"case/forage?step=2.5");
  await expect(page.locator(".step-body")).toHaveAttribute("data-step","2");
});

test("the opening spread and research exhibits fit small and large screens @responsive",async({page},info)=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  if(process.env.LAB_PREVIEWS) await mkdir("previews",{recursive:true});
  for(const route of ["","indicators","validation","forage","action","timelines","evidence","threats","system","regions","about"]){
    await open(page,route);
    await expect(page.locator("#page-title")).toBeVisible();
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    expect(overflow,route).toBeLessThanOrEqual(1);
    if(process.env.LAB_PREVIEWS && ["","validation","forage","action","indicators","timelines","system","regions","about"].includes(route)){
      await page.screenshot({path:`previews/${route||"home"}-${info.project.name}.jpg`,quality:83});
    }
  }
  expect(errors).toEqual([]);
});

test("the two forage areas use their own years and scores",async({page})=>{
  await open(page,"forage");
  for(const area of ["Peterborough","Thunder Bay"]){
    await page.locator("#area").selectOption(area);
    await expect(page.locator("#area")).toHaveValue(area);
    const panel=page.locator(".result-panel, .notice").first();
    await expect(panel).toBeVisible();
    console.log("Forage replay",area,await panel.innerText());
    const table=page.locator(".years");
    if(await table.count()) await expect(table.locator("caption")).toContainText(area);
  }
});

test("compact navigation and exhibits at 320 pixels",async({page})=>{
  await page.setViewportSize({width:320,height:750});
  await open(page,"");
  const menu=page.locator("#menu");
  await menu.click();
  await page.locator('[data-nav="evidence"]').click();
  await expect(menu).toHaveAttribute("aria-expanded","false");
  await expect(page.locator("#signal")).toBeVisible();
  for (const path of ["","indicators","validation","action","forage","timelines","regions","system","about"]){
    await open(page,path);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),path).toBeLessThanOrEqual(1);
  }
});

test("the selected signal is carried to the paired subset and denominator",async({page})=>{
  for(const key of ["vegetables","farm","diesel"]){
    await open(page,"validation?signal="+key);
    await expect(page.locator("#signal")).toHaveValue(key);
    const panel = page.locator(".result-panel,.notice").first();
    await expect(panel).toBeVisible();
    if(key==="farm" && await page.locator('[data-view="validation"] #revised').count()){
      await expect(page.locator("#revised tbody tr")).toHaveCount(2);
      await expect(content(page)).toContainText("Prospective check");
    }
  }
});
