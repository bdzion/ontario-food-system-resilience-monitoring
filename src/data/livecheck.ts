/**
 * Optional checks made from the visitor's own browser, straight to the
 * provider. They only add to the daily release; if a check fails or is
 * blocked, the page keeps showing the release and says the check failed.
 * Nothing here is required for a meeting without internet access.
 */

const GEOMET = "https://api.weather.gc.ca/collections";

async function getJson(url: string, timeoutMs = 8000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export interface LiveAlerts {
  checkedAt: string;
  alerts: { name: string; type: string; areas: string[] }[];
}

export async function liveAlerts(): Promise<LiveAlerts> {
  const data = (await getJson(`${GEOMET}/weather-alerts/items?f=json&lang=en&limit=2000`)) as { features?: { properties: Record<string, string> }[] };
  if (!data.features) throw new Error("no features");
  const now = Date.now();
  const groups = new Map<string, { name: string; type: string; areas: Set<string> }>();
  for (const f of data.features) {
    const p = f.properties;
    if (p.province !== "ON") continue;
    if (p.expiration_datetime && Date.parse(p.expiration_datetime) < now) continue;
    const key = `${p.alert_name_en}|${p.alert_type}`;
    const g = groups.get(key) ?? { name: p.alert_name_en || "alert", type: p.alert_type || "", areas: new Set<string>() };
    if (p.feature_name_en) g.areas.add(p.feature_name_en);
    groups.set(key, g);
  }
  return { checkedAt: new Date().toISOString(), alerts: [...groups.values()].map((g) => ({ ...g, areas: [...g.areas].sort() })) };
}

export interface LiveFlow {
  station: string;
  checkedAt: string;
  latestDay: string | null;
  mean7: number | null;
}

/** Mean of the last seven daily means of provisional discharge. */
export async function liveFlow(station: string): Promise<LiveFlow> {
  const since = new Date(Date.now() - 8 * 86400000).toISOString().slice(0, 19) + "Z";
  const url = `${GEOMET}/hydrometric-realtime/items?f=json&STATION_NUMBER=${encodeURIComponent(station)}&datetime=${since}/..&limit=5000&properties=DATETIME_LST,DISCHARGE`;
  const data = (await getJson(url)) as { features?: { properties: { DATETIME_LST: string; DISCHARGE: number | null } }[] };
  const byDay = new Map<string, number[]>();
  for (const f of data.features ?? []) {
    const q = f.properties.DISCHARGE;
    if (q === null || q === undefined) continue;
    const d = f.properties.DATETIME_LST.slice(0, 10);
    byDay.set(d, [...(byDay.get(d) ?? []), q]);
  }
  const days = [...byDay.keys()].sort().slice(-7);
  const means = days.map((d) => byDay.get(d)!.reduce((a, b) => a + b, 0) / byDay.get(d)!.length);
  return {
    station,
    checkedAt: new Date().toISOString(),
    latestDay: days.at(-1) ?? null,
    mean7: means.length === 7 && Date.parse(days[6])-Date.parse(days[0])===6*86400000 ? means.reduce((a, b) => a + b, 0) / means.length : null,
  };
}

export async function liveFx(): Promise<{ checkedAt: string; t: string; v: number }> {
  const data = (await getJson("https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=1")) as { observations?: { d: string; FXUSDCAD?: { v: string } }[] };
  const o = data.observations?.[0];
  if (!o?.FXUSDCAD?.v) throw new Error("no observation");
  return { checkedAt: new Date().toISOString(), t: o.d, v: Number(o.FXUSDCAD.v) };
}
