// One Search Console property. The four joint dimensions must never be reconstructed by joining totals.
const daysBefore = (iso, n) => new Date(Date.parse(iso) - n * 86400000).toISOString().slice(0, 10);
const dimensions = ["query.page.country.device", "query.page", "query", "page", "date"];
export const periods = [1, 2, 7, 28];
export const property = "sc-domain:swordandbannerguide.com";
const timezone = "America/Los_Angeles";
const pacific = date => new Intl.DateTimeFormat("sv-SE", {timeZone:timezone}).format(date);

export function validate(data) {
  if (data.property !== property || data.state !== "final" || data.timezone !== timezone ||
      data.scope !== "overall" || data.type !== "web" || data.end >= pacific(new Date(data.retrievedUTC)) ||
      daysBefore(data.end, 0) !== data.end) throw Error("Expected final web data for " + property);
  function rows(input, dimension, start, end) {
    const seen = new Set();
    if (!Array.isArray(input)) throw Error("Missing breakdown " + dimension);
    const names = dimension.split(".");
    for (const r of input) {
      const key = JSON.stringify(r.keys);
      if (!Array.isArray(r.keys) || names.length !== r.keys.length || seen.has(key) ||
          r.keys.some(v=>typeof v!=="string" || !v.trim()) ||
          !Number.isSafeInteger(r.impressions) || !Number.isSafeInteger(r.clicks) ||
          r.clicks < 0 || r.clicks > r.impressions || r.impressions <= 0 ||
          !Number.isFinite(r.position) || r.position < 1 || !Number.isFinite(r.ctr) || r.ctr < 0 || r.ctr > 1)
        throw Error("Invalid or duplicate row for " + dimension);
      seen.add(key);
      if (names.includes("date") && (r.keys[0] < start || r.keys[0] > end)) throw Error("Date outside window");
      if (names.includes("page")) {
        const u = new URL(r.keys[names.indexOf("page")]);
        if (!["https:","http:"].includes(u.protocol) || !("sc-domain:" + u.hostname === property || u.hostname.endsWith(".swordandbannerguide.com"))) throw Error("Unexpected landing domain");
      }
    }
  }
  rows(data.daily, "date.query.page", daysBefore(data.end,55), data.end);
  if (data.windows.length !== periods.length*2) throw Error("Expected paired GSC windows");
  for (const n of periods) for (const prior of [false,true]) {
    const w = data.windows.find(x => x.days === n && x.prior === prior);
    const end = daysBefore(data.end, prior ? n : 0);
    if (!w || w.end !== end || w.start !== daysBefore(end,n-1)) throw Error("Mismatched GSC window");
    for (const dim of dimensions) rows(w[dim], dim, w.start, end);
    rows(w.usDates, "date", w.start, end);
    if (!prior && !w.date.some(r => r.keys[0] === end)) throw Error("Missing latest final day");
  }
  return data;
}

// A CLI can use an OAuth token with webmasters.readonly. OpenSEO can inject its own read function.
export async function googleRead(args) {
  const token = process.env.GSC_ACCESS_TOKEN;
  if (!token) throw Error("Pass --input FILE or set GSC_ACCESS_TOKEN outside the repository");
  const endpoint = "https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(property) + "/searchAnalytics/query";
  const {filters, ...body} = args;
  if (filters?.length) body.dimensionFilterGroups = [{groupType:"and",filters}];
  const response = await fetch(endpoint, {method:"POST",redirect:"error",signal:AbortSignal.timeout(45000),
    headers:{"Content-Type":"application/json", Authorization:"Bearer " + token},body:JSON.stringify(body)});
  if (!response.ok) throw Error("Search Console returned " + response.status);
  const result = await response.json();
  return {rows:result.rows || [], hasMore:result.rows?.length === args.rowLimit};
}

export async function collect(get = googleRead, now = new Date()) {
  const today = pacific(now);
  async function read(startDate, endDate, dimension, filters=[]) {
    let startRow = 0;
    const rows = [];
    for (;;) {
      const res = await get({startDate,endDate,dimensions:dimension.split("."),filters,
        type:"web",dataState:"final",rowLimit:1000,startRow});
      const d = res.structuredContent ?? res;
      if (d.ok === false || (d.siteUrl && d.siteUrl !== property) ||
          (d.dimensions && d.dimensions.join(".") !== dimension) ||
          (d.startDate && d.startDate !== startDate) || (d.endDate && d.endDate !== endDate))
        throw Error("Search Console returned a different scope");
      rows.push(...d.rows);
      if (!d.hasMore) return rows;
      const next = d.nextStartRow ?? rows.length;
      if (next <= startRow || next >= 25000) throw Error("Split the interval before publishing partial results");
      startRow = next;
    }
  }
  const probe = await read(daysBefore(today, 34), daysBefore(today, 1), "date");
  const end = probe.map(r => r.keys[0]).sort().pop();
  if (!end || end >= today) throw Error("No final Search Console day available");
  const daily = await read(daysBefore(end,55),end,"date.query.page");
  const windows = [];
  for (const days of periods) for (const prior of [false,true]) {
    const stop=daysBefore(end, prior?days:0), start=daysBefore(stop,days-1);
    const w={days,prior,start,end:stop};
    for (const group of dimensions) w[group]=await read(start,stop,group);
    w.usDates=await read(start,stop,"date",[{dimension:"country",operator:"equals",expression:"usa"}]);
    windows.push(w);
  }
  return validate({property,source:"Google Search Console",state:"final",type:"web",scope:"overall",
    retrievedUTC:now.toISOString(),timezone,end,daily,windows});
}
