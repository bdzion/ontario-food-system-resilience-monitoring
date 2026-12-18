import { test, expect, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";

test("cartography covers the provincial divisions and configured stations",async()=>{
  const geo = JSON.parse(await readFile("data/ontario-map.json","utf8")) as typeof import("../../data/ontario-map.json");
  const config = JSON.parse(await readFile("pipeline/config.json","utf8")) as typeof import("../../pipeline/config.json");
  expect(Object.keys(geo.divisions)).toHaveLength(49);
  expect(Object.keys(geo.stations).sort()).toEqual(config.rivers.map(r=>r.station).sort());
  for (const [key,area] of Object.entries(geo.divisions)){
    expect(key).toMatch(/^35\d{2}$/);
    expect(area.label.length).toBeGreaterThan(0);
    expect(area.d).toMatch(/^M[-0-9, MZ]+Z$/);
  }
});

async function fit(page:Page){
  const crowded = await page.locator(".map-field").evaluate(root=>{
    const labels = [...root.querySelectorAll(".map-label,.map-fact")].map(el=>el.getBoundingClientRect());
    const field = root.getBoundingClientRect();
    return labels.some((a,i)=>a.left<field.left-1 || a.right>field.right+1 || a.bottom>field.bottom+1 ||
      labels.slice(i+1).some(b=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1 && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1));
  });
  expect(crowded).toBe(false);
}

test("region, crop, station and trend selections can be shared @responsive",async({page},info)=>{
  const shot = async (name:string,selector:string) => {
    if(!process.env.LAB_PREVIEWS) return;
    await mkdir("previews",{recursive:true});
    await page.locator(selector).screenshot({path:`previews/${name}-${info.project.name}.jpg`,quality:85});
  };
  await page.goto("/#/");
  await expect(page.locator(".map-label")).toHaveCount(6);
  await fit(page);
  await page.locator("#loc-Thunder-Bay").click();
  await expect(page.locator(".map-fact")).toContainText("150 farms");
  await expect(page.locator(".brief-body")).toHaveAttribute("data-example","north");
  await page.getByRole("link",{name:"Hay yield",exact:true}).click();
  await expect(page.locator(".map-fact")).toContainText("yield vs");
  await expect(page.locator(".map-question")).toContainText("tons per acre");
  await fit(page);
  await shot("hay",".atlas");
  await page.getByRole("link",{name:"River flow",exact:true}).click();
  await expect(page.locator(".map-label")).toHaveCount(7);
  await page.locator("#loc-02AB006").press("Enter");
  await expect(page.locator("#loc-02AB006")).toBeFocused();
  await expect(page.locator(".map-question a").first()).toHaveAttribute("href",/#\/forage\?area=Thunder\+Bay/);
  await fit(page);
  await shot("rivers",".atlas");
  await page.reload();
  await expect(page.locator("#loc-02AB006")).toHaveAttribute("aria-pressed","true");
  await page.getByRole("link",{name:"Groceries",exact:true}).click();
  await expect(page.locator("#spot-title")).toBeVisible();
  await shot("topic",".spread");
  await page.locator(".focus-strip a").first().click();
  await expect(page.locator("#loc-02AB006")).toHaveAttribute("aria-pressed","true");
  await page.getByRole("link",{name:"Places",exact:true}).click();
  await page.locator("#map-select").selectOption({label:"Huron"});
  await expect(page.locator("#loc-Huron")).toHaveAttribute("aria-pressed","true");
  await page.locator(".map-question a").first().click();
  await expect(page.locator("#region-title")).toHaveText("Huron");
  await page.locator("#loc-Essex").click();
  await expect(page.locator("#region-title")).toHaveText("Essex");
});

test("all five demonstrations lead to matching exercises and timelines @responsive",async({page},info)=>{
  await page.goto("/#/");
  const demo=page.locator(".decision-demo");
  await expect(demo).toContainText("Confirm by day 3");
  if(process.env.LAB_PREVIEWS){
    await mkdir("previews",{recursive:true});
    await demo.screenshot({path:`previews/decision-${info.project.name}.jpg`,quality:85});
  }
  for(const [i,id] of ["forage","grain","produce","dairy","north"].entries()){
    await page.locator("#example").selectOption({index:i});
    await expect(demo.locator(".brief-body")).toHaveAttribute("data-example",id);
    await expect(demo.locator(".demo-bar")).toHaveCount(3);
    await expect(demo.getByText("Make the call")).toHaveAttribute("href","#/case/"+id+"?step=4");
    await expect(demo.getByText("Change the arrival day")).toHaveAttribute("href","#/timelines?c="+id);
    await expect(demo).not.toContainText(/undefined|NaN/);
  }
  await demo.getByText("Make the call").click();
  await expect(page.locator("[data-choice]")).toHaveCount(3);
  await page.goBack();
  await expect(demo.locator(".brief-body")).toHaveAttribute("data-example","north");
  await demo.getByText("Change the arrival day").click();
  await expect(page.locator(".tl-case")).toHaveCount(1);
  await expect(page.locator("#arrival-north")).toBeVisible();
  await page.locator("#pick-dairy").click();
  await page.getByText("Read the threat and its indicators").click();
  await expect(page.locator("#threat-dairy")).toBeVisible();
  await expect(page.locator("#threat-forage")).toHaveCount(0);
});

test("system diagram links a stage with the data and example @responsive",async({page})=>{
  await page.goto("/#/system");
  await page.locator("#node-handling").click();
  await expect(page.locator(".stage-readout")).toContainText("Grain drying");
  await expect(page.locator("#stage-title")).toContainText(/processing/i);
  await page.getByText("Explore a reading",{exact:false}).first().click();
  await expect(page.locator("#ind-foodmfg_on")).toBeVisible();
});

test("small map and unavailable release retain an explicit missing state",async({page})=>{
  await page.route("**/data/latest.json",r=>r.fulfill({status:404,body:""}));
  await page.setViewportSize({width:320,height:680});
  for(const layer of ["places","hay","flow"]){
    await page.goto("/#/?layer="+layer+"&p=constructor&gauge=bogus");
    await expect(page.locator(".map-fact")).toContainText(layer==="places" ? "863 farms" : layer==="hay" ? "No estimate" : "No reading");
    await fit(page);
    await expect(page.locator(".brief-body")).toContainText("No recent comparison");
  }
});

test("readings and profiles open the matching historical test, threat and timeline",async({page},info)=>{
  await page.goto("/#/?topic=diesel_tor");
  await page.getByText("Test past warnings").click();
  await expect(page.locator("#signal")).toHaveValue("diesel");
  await page.goto("/#/indicators?item=diesel_tor");
  const paths = page.locator("#ind-diesel_tor .ind-case a");
  await expect(paths).toHaveCount(2);
  await paths.last().click();
  await expect(page.locator("#threat-north")).toBeVisible();
  await page.goto("/#/?layer=hay&p=Thunder+Bay");
  await page.locator(".map-question").getByText("Test the July warning").click();
  await expect(page.locator("#area")).toHaveValue("Thunder Bay");
  await page.getByText("Open regional profile").click();
  await expect(page.locator("#region-title")).toHaveText("Thunder Bay");
  await page.getByText("See a related timeline").click();
  await expect(page.locator("#tl-north")).toBeVisible();
  await page.goto("/#/about");
  await page.getByText("See a sample briefing").click();
  await expect(page.locator(".pilot i")).toHaveCount(36);
  await expect(page.locator(".pilot .gap")).toHaveCount(9);
  if(process.env.LAB_PREVIEWS){
    await mkdir("previews",{recursive:true});
    await page.locator(".mock").screenshot({path:`previews/pilot-${info.project.name}.jpg`,quality:85});
  }
});

test("an older station reading stays dated and explicitly labelled",async({page})=>{
  await page.route("**/data/latest.json",async route=>{
    const response=await route.fetch();
    const data=await response.json();
    const st = { station:"02HJ001", name:"Jackson Creek at Peterborough", area:"Peterborough",
      latest_day:"2025-07-31", current_7day_m3s:1.2, median_m3s:1.6, class:"below", retained:true };
    data.rivers={latest_period:st.latest_day,stations:[st]};
    await route.fulfill({response,json:data});
  });
  await page.goto("/#/?layer=flow");
  await expect(page.locator(".map-fact")).toContainText("Retained");
  await expect(page.locator(".map-fact")).toContainText("2025");
  await expect(page.locator(".map-question")).toContainText("Retained reading");
});

test("a one-tonne shortfall and changed arrival follow the choice through the brief @responsive",async({page})=>{
  await page.goto("/#/timelines?c=forage");
  await page.locator("#arrival-forage").press("ArrowLeft");
  await expect(page.locator("#result-forage")).toContainText("Day 11 · 1 tonne short, over 1 day");
  await page.locator("#call-forage").click();
  const choice = "Wait for delivery on day 11";
  await page.getByRole("radio",{name:choice}).check();
  await page.locator('.stepper a[href*="step=5"]').click();
  await expect(page.locator("table.outcomes tr.mine th")).toContainText(choice);
  await expect(page.locator("table.outcomes tr.mine td").first()).toHaveText("1 tonne");
  await expect(page.locator("table.outcomes tr.mine td").last()).toHaveText("1 tonne");
  await expect(page.locator(".step-body")).not.toContainText("1 tonnes");
  await page.locator('.stepper a[href*="step=7"]').click();
  await expect(page.locator(".brief-table tr.mine")).toContainText(choice);
  await expect(page.locator(".brief-table tr.mine td")).toHaveText("1 tonne");
  await page.goto("/#/case/dairy?step=4&late_day=4");
  await expect(page.getByRole("radio",{name:"Wait for receiving space on day 4"})).toBeVisible();
});
