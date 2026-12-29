import { sitePath } from "./config";
import fs from "node:fs";
import { load } from "js-yaml";
import { entryLabels, wikiUrl, wikiDescription, type EntryKind } from "./directory";
import { siteConfig } from "./config";
import { searchRecords, toolRecords } from "./search-records";
import type { Guide } from "./guides";
import { extractFaqs, extractToc, firstParagraph } from "./markdown";
import { covers } from "./covers";
import { topics } from "./topics";
import { rank, type Hit } from "./rank";
import policy from "../data/search-policy.json";
import data from "../../profiles/sword-banner-mixed/data.json";

const faqAliases: Record<string, string[]> = {
  "what-are-current-human-daily-wages-by-tier": ["troop wages by tier", "human troop pay", "wages by tier", "daily troop wages", "how much do troops cost per day"],
  "does-one-food-still-feed-only-ten-men": ["food per day","how much food do I need","food consumption","how much food per soldier","grain vs bread"],
  "how-do-i-raise-cohesion-fast": ["raise cohesion","improve morale","increase cohesion","low morale"],
  "when-did-the-demo-launch": ["demo release date", "steam demo launch date"],
  "what-do-i-need-to-build-a-barracks": ["build barracks", "barracks requirements"],
  "how-fast-do-garrisons-refill": ["garrison replenishment", "garrison refill rate", "refill garrison"],
  "what-can-a-peasant-upgrade-into": ["peasant tree", "peasant promotion", "upgrade a peasant"],
  "where-does-an-archer-go-next": ["archer upgrades", "archer upgrade tree", "promote archer"],
  "how-do-light-cavalry-upgrades-split": ["light cavalry upgrade", "light cavalry promotion"],
  "what-happens-if-a-garrison-goes-over-the-limit": ["garrison over capacity", "over garrison limit", "garrison penalty"],
  "what-does-field-surgeon-do": ["field surgeon skill", "field surgeon effects"],
  "where-is-the-game-log": ["crash log", "log location"],
  "how-much-does-a-catapult-cost-in-sword-and-banner": ["catapult price", "mantlet price", "how much does a mantlet cost"],
  "does-a-barracks-change-the-garrison-limit": ["barracks bonus", "barracks capacity", "barracks garrison bonus"],
};
const image = (key: string) => sitePath("/images/catalog/" + key + ".webp");
function readGuide(guide: Guide) {
  const path = sitePath(guide.data.slug);
  const leaf = path.split("/").filter(Boolean).at(-1)!;
  const md = guide.body!;
  const headings = extractToc(md);
  const topic = topics[leaf];
  if (!topic || !covers[leaf]) throw Error("Add a question, prerequisites and cover for " + leaf);
  const art = image(covers[leaf]);
  const evidence = { version: guide.data.verifiedVersion || guide.data.game_version, checked: String(guide.data.updated_at).slice(0,10), sources: guide.data.sources || [] };
  const quick = (guide.data.quickAnswer || firstParagraph(md)).replace(/^Quick Answer:\s*/i, "");
  const answer = (anchor: string, title: string, description: string, aliases: string[]) => ({
    id: leaf + "-" + anchor, title, description, kind: "answer" as const, image: art, category: topic.group,
    keywords: [title, ...aliases], url: path + "#" + anchor, anchor, page: path, evidence,
  });
  const main = answer("quick-answer", topic.question, quick, topic.aliases);
  const faqs = extractFaqs(md).map(({heading, text}) => {
    const anchor = headings.find(h => h.text === heading)?.id;
    if (!anchor) throw Error("Missing FAQ anchor for " + heading);
    return answer(anchor, heading, text, faqAliases[anchor] ?? []);
  });
  const table = md.split("\n").filter(line => line.startsWith("|")).map(line =>
    line.slice(1).split("|").map(cell => cell.trim().replaceAll("**", "")));
  const steps = headings.filter(h => /^Step \d+:/.test(h.text)).map(h => ({anchor:h.id, title:h.text.replace(/^Step \d+:\s*/, "")}));
  return { leaf, path, main, faqs, art, topic, table, evidence, steps, headings, md };
}

type Article = ReturnType<typeof readGuide>;
type Entity = Hit & { id: string; kind: EntryKind; source: string; evidence: Article["evidence"]; status: string };
type Edge = Hit & { id: string; from: string; to: string; kind: "relation"; chain: string[]; action: string };

function compile(guides: Guide[]) {
  const pages = guides.map(readGuide);
  const page = (key: string) => {
    // A shared illustration must never decide which article owns a mechanic.
    const owners: Record<string,string> = {
      upgrades: "human-troop-upgrade-routes", recruit: "recruitment-settlement-specialty",
      garrison: "garrison-limits", food: "cohesion-food-desertion", silver: "early-silver-jobs-ransoms",
      pay: "troop-pay-payroll-reserve", contracts: "mercenary-contracts", siege: "siege-prep-engines-costs",
      wounds: "wound-healing-field-surgeon", demo: "demo-vs-full-game",
    };
    const found = pages.find(p => p.leaf === owners[key]);
    if (!found) throw Error("Missing guide for " + key);
    return found;
  };
  const entities: Entity[] = [];
  const edges: Edge[] = [];
  const entry = (id: string, title: string, kind: EntryKind, p: Article, description: string, aliases: string[] = [], anchor = "quick-answer", status = "Guide reference") => {
    entities.push({id, kind, title, category: entryLabels[kind], image: p.art, description,
      keywords: [title, ...aliases], url: wikiUrl(id), source: p.path + "#" + anchor, evidence: p.evidence, status});
  };
  const get = (id: string) => {
    const found = entities.find(e => e.id === id);
    if (!found) throw Error("Unknown entity " + id);
    return found;
  };
  const edge = (from: string, action: string, to: string, p: Article, anchor: string, detail?: string) => {
    const left = get(from), right = get(to);
    edges.push({id: from + "-" + to, from, to, action, chain:[left.title,right.title], kind: "relation", title: [left.title, action, right.title].join(" "),
      keywords: [left.title, right.title, action], category: p.topic.group, image: p.art,
      url: p.path + "#" + anchor, description: detail || left.description});
  };
  const faq = (p: Article, anchor: string) => {
    const row = p.faqs.find(q => q.anchor === anchor);
    if (!row) throw Error("Missing source " + p.path + "#" + anchor);
    return row.description;
  };
  const cell = (p: Article, key: string) => {
    const value = p.table.find(row => row[0]?.toLowerCase() === key.toLowerCase())?.[1];
    if (!value) throw Error("Missing row " + p.leaf + " / " + key);
    return value;
  };
  const slug = (name: string) => name.toLowerCase().replaceAll(" ", "-");
  const list = (p: Article, key: string) => cell(p,key).split(/,\s*(?:or )?| or /);
  const upgrades = page("upgrades"), recruit = page("recruit"), fort = page("garrison");
  // Read the same route and settlement tables a player can inspect in the guides.
  const branches = ["Peasant", "Archer", "Light Cavalry"].map(name => ({name, choices:list(upgrades, name)}));
  const names = new Set(branches.flatMap(b => [b.name, ...b.choices]));
  const roles: Record<string,string> = { Spearman:"infantry", Swordsman:"infantry", Archer:"ranged", Crossbowman:"ranged", Longbowman:"ranged", Knight:"cavalry", "Mounted Archer":"cavalry" };
  for (const name of names) {
    const parent = branches.find(b => b.choices.includes(name));
    const next = branches.find(b => b.name === name);
    const how = [parent && "Upgrade a soldier from the " + parent.name + " line in Army → Units.",
      next && "Upgrade choices include " + new Intl.ListFormat("en",{type:"disjunction"}).format(next.choices) + "."].filter(Boolean).join(" ");
    const unit = slug(name);
    const rate = data.formulas.human_tier_wages;
    const wage = "Human tiers pay " + rate[0] + "–" + rate.at(-1) + " Silver/day. Individual tier unverified.";
    entry(unit, name, "troop", upgrades, how + " " + wage, [roles[name] || "soldier", "Human"],
      ["peasant","archer","light-cavalry","knight"].includes(unit) ? unit : "getting-started", "Human troop");
    get(unit).image = sitePath("/images/units/" + unit + ".svg");
  }
  for (const {name, choices} of branches) {
    for (const unit of choices) edge(slug(name), "upgrades to", slug(unit), upgrades, "getting-started", get(slug(unit)).description);
  }
  const bonus = Number(cell(fort,"barracks"));
  for (const size of ["Hamlet","Village","Town","City"]) {
    const base = Number(cell(fort,size));
    if (!base || !bonus) throw Error("Check garrison table units");
    entry(slug(size), size, "settlement", fort, "Base garrison of " + base + " troops, or " + (base + bonus) + " with a Barracks.", ["garrison", "capacity", size+" garrison limit", size+" garrison capacity"], "getting-started", "Base limit");
  }
  const build = "what-do-i-need-to-build-a-barracks";
  entry("barracks","Barracks","building",fort,"Adds " + bonus + " garrison slots. " + faq(fort,build).split(/(?<=\.) /).slice(0,2).join(" "),["build", "construction"],build);
  entry("silver","Silver","resource",page("silver"),"Earn Silver from town jobs, bounties and prisoner ransoms. Set aside payroll before shopping.",["money","coins"]);
  entry("food","Food","resource",page("food"),"The 0.4.0 estimate was " + data.formulas.men_fed_per_food + " men per food unit per day. In 0.4.11 grain feeds fewer troops than bread. Count wounded troops too.",["grain","bread","rations"]);
  entry("wages","Wages","system",page("pay"),"Use HUD Pay/d for your current army. Human tier rates in Silver per day are " + data.formulas.human_tier_wages.join(", ") + ".",["wage","payroll"]);
  entry("recruitment","Recruitment","system",recruit,"Read the Settlement Recruits tooltip and check the local roster before hiring.",["hiring", "settlement recruits"],"recruiting-by-settlement");
  entry("garrison","Garrison","system",fort,"Start with settlement size and add the Barracks bonus. Check the cap before leaving troops.",["station troops"],"getting-started");
  entry("upgrades","Troop upgrades","system",upgrades,"After combat, check experience and equipment in Your Warband → Army → Units.",["promotion","skill tree"],"getting-started");
  entry("cohesion","Cohesion","system",page("food"),"Keep food and wages covered. Below " + data.formulas.desertion_threshold + " cohesion, men start deserting at night.",["morale","desertion"]);
  entry("siege","Siege","system",page("siege"),page("siege").main.description.split(/(?<=\.) /)[0],["lay siege"]);
  entry("workshop","Siege workshop","building",page("siege"),"Visit a workshop selling siege engines. Check the listed price against your spendable Silver.",["catapult","mantlet"],"getting-started");
  entry("contracts","Mercenary contracts","system",page("contracts"),faq(page("contracts"),"what-does-a-mercenary-contract-pay").split(/(?<=\.) /)[0],["retainer"],"what-does-a-mercenary-contract-pay");
  entry("wounds","Wounds","system",page("wounds"),page("wounds").main.description,["surgeon","rest"]);
  entry("demo","Steam demo","system",page("demo"),page("demo").main.description,["full game", "release date"]);
  for (const [leaf, id, name, related] of [
    ["found-a-settlement","founding","Founding a settlement","garrison"],
    ["lieutenants-promotion","lieutenant","Lieutenants","upgrades"],
    ["controls-hotkeys","controls","Controls","siege"],
    ["demo-crash-fixes","crashes","Crash fixes","demo"],
  ]) {
    const item = pages.find(p => p.leaf === leaf);
    if (item) {
      entry(id, name, "system", item, item.main.description, item.topic.aliases,"getting-started","Source review");
      edge(id, "see also", related, item,"getting-started");
    }
  }
  edge("wounds","affect","food",page("food"),"quick-answer","Wounded soldiers eat too. Include them in your food budget.");
  edge("demo","includes","recruitment",page("demo"),"getting-started");
  edge("barracks","increases","garrison",fort,"getting-started");
  edge("wages","cost","silver",page("pay"),"quick-answer");
  edge("food","affects","cohesion",page("food"),"quick-answer",get("cohesion").description);
  edge("workshop","supplies engines for","siege",page("siege"),"getting-started");
  edge("contracts","help cover","wages",page("contracts"),"what-does-a-mercenary-contract-pay");
  edge("recruitment","precedes","upgrades",recruit,"quick-answer");
  edge("knight","affects","wages",upgrades,"getting-started","Read Pay/d after promoting a soldier to see the daily cost.");
  for (const id of ["hamlet","village","town","city"]) edge(id,"has a","garrison",fort,"getting-started");
  for (const place of ["Thornholt Village", "Linden Town"]) {
    const size = place.split(" ")[1].toLowerCase();
    for (const unit of list(recruit,place)) {
      edge(slug(unit), "seen at", size, recruit, "recruiting-by-settlement",
        "Earlier screenshot at " + place + ". Check the live Recruit list for availability.");
    }
  }
  const quick = pages.map(p => p.main);
  const questions = pages.flatMap(p => p.faqs);
  const guideRows = searchRecords(guides).map((record,i) => ({...record, id: pages[i].leaf,
    kind: "guide" as const, image: pages[i].art, keywords: [...record.keywords, covers[pages[i].leaf]]}));
  const supplemental: Hit[] = [
    { id:"recruit-knight", kind:"answer", image:recruit.art, category:"Recruitment",
      title:"How to recruit Knights", url:recruit.path+"#how-to-recruit-knights", keywords:["recruit knight", "hire a knight","where to recruit knights"],description:recruit.main.description },
    {id:"first-warband",kind:"answer",title:"Tips for your first warband",url:sitePath("/#start"),category:"Economy",
      source:page("silver").path+"#getting-started",image:image("silver"),
      keywords:["tips","beginner tips","first steps","starting tips","beginner guide","getting started","early game tips","beginner walkthrough","new player guide","starting out"],
      description:"Choose nearby Jobs, keep Silver for wages and food, and check your free warband slots before confirming a hire."},
    {id:"payroll",kind:"tool",title:"Troop wage planner",url:sitePath("/#wage-planner"),category:"Economy",
      keywords:["payroll","troop wages","troop pay","payroll calculator","wage calculator","calculate daily payroll","how long will my silver last","army wage calculator","troop upkeep calculator","daily wage planner"],
      description:"Enter HUD Pay/d or Human tier counts to calculate your payroll reserve and spendable Silver."},
    {id:"ledger",kind:"tool",title:"Troop wages & costs ledger",url:sitePath("/#ledger"),category:"Economy",
      keywords:["ledger","tier rates","wage table","costs table","army upkeep","troop upkeep","army maintenance cost","army upkeep costs"],description:"Filter the wage, food and siege cost reference table."},
    {id:"wiki",kind:"wiki",title:"Sword and Banner Wiki",url:wikiUrl("wiki-index"),category:"Reference",image:image("garrison"),
      keywords:["sword and banner","sword and baner","wiki","game database","encyclopedia","what can I find in the Sword and Banner Wiki"],description:wikiDescription},
  ];
  const referencePage = (id: string) => id === "wiki" ? sitePath("/wiki/") : page("pay").path;
  const access = supplemental.map(hit => {
    const [path,anchor] = hit.url.split("#");
    return {...hit, page:path, anchor, evidenceId:hit.kind === "answer" ? (hit.source || path).split("#")[0] : referencePage(hit.id!)};
  });

  // Additional cards point directly into the source article. Never infer a permanent roster from a screenshot.
  const details: Hit[] = [];
  function detail(kind: Hit["kind"], id: string, title:string, p:Article, anchor:string,
    description:string, keywords:string[], art = p.art) {
    if (!p.headings.some(h=>h.id===anchor)) throw Error("Missing detail heading " + anchor);
    details.push({kind,id,title,url:p.path+"#"+anchor,image:art,category:p.topic.group,description,keywords});
  }
  const engines=page("siege"), money=page("silver");
  for (const title of ["Catapult","Mantlet"]) {
    const use=engines.table.find(row=>row[0]===title)?.[2];
    if (!use) throw Error("Missing workshop data for "+title);
    detail("item",slug(title),title,engines,"getting-started",
      "Siege workshop · "+cell(engines,title)+" in 0.4.0. "+use,["buy "+title,"where to get "+title, "siege engine"],sitePath("/images/units/"+slug(title)+".svg"));
  }
  for (const place of ["Thornholt Village","Linden Town"]) {
    detail("location",slug(place),place,recruit,"recruiting-by-settlement",
      "Earlier Recruit panel: "+cell(recruit,place)+". Check today's local roster.",[place.split(" ")[0],"recruit list","available troops","settlement recruits"]);
  }
  detail("quest","bandit-bounty","Bandit bounties",money,"getting-started",
    "Bring troops to a town Jobs board. "+cell(money,"Bounties")+" and check the offered reward.",["bounty","bounties","bandit quest","bandits","bounty jobs"],sitePath("/images/guides/town-jobs-board-seaton.jpg"));
  detail("answer","ransom-prisoners","How do I ransom prisoners?",money,"step-3-ransom-prisoners-after-the-fight",
    cell(money,"Prisoners")+".",["sell prisoners","ransom captives","ransom prisoners"]);
  detail("answer","settlement-recruits","How do I check settlement recruits?",recruit,"check-settlement-recruits",
    "Hover over Settlement Recruits in Recruit and check the available count beside each troop.",["check local roster","see available troops","settlement recruits tooltip"]);
  const surgeon=page("wounds");
  detail("skill","field-surgeon","Field Surgeon",surgeon,"step-3-use-field-surgeon-if-you-have-it",
    faq(surgeon,"what-does-field-surgeon-do"),["surgeon skill","field surgeon I","field surgeon II","healing skill"]);
  const controls=pages.find(p=>p.leaf==="controls-hotkeys");
  if (controls) {
    const binding=(name:string)=>{
      const key=controls.table.find(row=>row[1]===name)?.[2];
      if (!key) throw Error("Missing control for "+name);
      return key;
    };
    detail("answer","shield-wall","How do I form a shield wall?",controls,"getting-started",
      binding("Form a shield wall in place")+" to form a shield wall in place, or "+binding("Place a shield wall").toLowerCase()+" to place it.",
      ["shield wall","shield wall hotkey","shield wall key"]);
    detail("answer","attack-move","How do I attack-move?",controls,"getting-started",
      "Press "+binding("Attack-move")+".",["attack move","attack move hotkey","attack move key"]);
  }
  detail("answer","upgrade-gear","Why can't I upgrade a soldier?",upgrades,"step-2-open-the-units-page",
    "In Army → Units, check combat XP and hover over the promotion to see missing equipment.",
    ["cannot upgrade","can't upgrade","why can't i upgrade","missing gear","promotion requirements","upgrade requirements","upgrade xp"]);
  const example = upgrades.md.match(/Herefrid has \*\*([\d/]+ XP)\*\*/);
  if (!example) throw Error("Recheck the pictured promotion example");
  detail("character","herefrid","Herefrid",upgrades,"step-2-open-the-units-page",
    "Example soldier in Army → Units. The screenshot shows "+example[1]+" but missing Crossbowman gear.",["Herefrid XP","crossbowman gear","why can't I upgrade my crossbowman"],sitePath("/images/units/crossbowman.svg"));
  // Keep the original FAQ anchors in the KB. Merge synonymous FAQ wording into the fuller answer for search.
  const redirects:Record<string,string>={
    "where-do-i-recruit-knights":"recruit-knight",
    "what-is-the-garrison-limit-for-each-settlement-size":fort.main.id,
    "how-do-peasant-upgrades-work":upgrades.leaf+"-what-can-a-peasant-upgrade-into"
  };
  const records: Hit[] = [
    ...guideRows, ...supplemental, ...details,
    ...[...quick, ...questions.filter(q=>!redirects[q.anchor])].map(({anchor, page, evidence, ...hit}) => hit),
    ...entities.map(({evidence, status, ...hit}) => hit),
    ...edges.map(({from, to, action, ...hit}) => {
      // Extend only an unambiguous promotion path documented in the same route table.
      if (action !== "upgrades to") return hit;
      const parents = edges.filter(e => e.action === action && e.to === from && e.url === hit.url);
      return parents.length === 1 ? {...hit, chain:[parents[0].chain[0], ...hit.chain]} : hit;
    }),
  ];
  const aliases = new Map(policy.intents.map(intent=>[intent.question_id,intent.aliases]));
  for (const faq of questions) {
    const id=redirects[faq.anchor];
    if (!id) continue;
    if (!records.some(hit=>hit.id===id)) throw Error("No primary answer for "+faq.title);
    aliases.set(id,[...(aliases.get(id) || []),...faq.keywords]);
  }
  const pending = (leaf:string) => ["found-a-settlement","lieutenants-promotion","controls-hotkeys","demo-crash-fixes"].includes(leaf);
  const refs = new Map(pages.map(p=>[p.path,p]));
  const seen = new Set<string>();
  for (const hit of records) {
    if (!hit.id || seen.has(hit.id)) throw Error("Missing or duplicate record ID " + hit.id);
    seen.add(hit.id);
    const ref = (hit.kind==="tool" ? referencePage(hit.id) : hit.source || hit.url).split("#")[0];
    const p=refs.get(ref);
    if (!p && hit.id!=="wiki") throw Error("Missing source for "+hit.id);
    hit.ref = p?.leaf ?? "wiki";
    hit.version = p?.evidence.version || siteConfig.currentDemoVersion;
    if (p && pending(p.leaf)) hit.review = true;
    hit.keywords = [...new Set([...hit.keywords,...(aliases.get(hit.id)||[])])];
    if (hit.kind==="guide" && p) {
      hit.keywords = [...new Set([...hit.keywords.filter(k=>!["warband","jobs","demo","cohesion","silver","wages","siege",siteConfig.gameName,hit.category].includes(k)),p.topic.group])];
    }
  }
  return {entities, edges, questions, quick, records, pages, access, details, pending};

}

// Markdown and the payroll profile are the editable sources. These deterministic
// snapshots are consumed by Astro templates and checked into the review branch.
export function generateKnowledge() {
  const save = (file: string, text: string) => {
    if (!fs.existsSync(file) || fs.readFileSync(file,"utf8") !== text) fs.writeFileSync(file,text);
  };
  const guides = fs.readdirSync("content").sort().filter(file => file.endsWith(".md")).map(file => {
    const source = fs.readFileSync("content/" + file,"utf8");
    const fm = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!fm) throw Error("Missing frontmatter in " + file);
    const data = load(fm[1]) as Guide["data"];
    if (data.updated_at instanceof Date) data.updated_at = data.updated_at.toISOString();
    data.keywords ??= data.tags ?? [];
    return {data, body:source.slice(fm[0].length)} as Guide;
  }).filter(g => !g.data.draft);
  if (!siteConfig.isMixed) {
    save("public/search-index.json",JSON.stringify(siteConfig.isTool ? toolRecords() : searchRecords(guides)));
    return;
  }
  const { pages, quick, questions, edges, entities, records, access, details, pending } = compile(guides);
  const snapshots = {
    entities: [
      ...entities.map(({evidence,...e}) => ({ ...e, evidenceId:e.source.split("#")[0] })),
      ...details.filter(h=>h.kind!=="answer").map(h=>({...h,source:h.url,status:"Guide example",
        evidenceId:h.url.split("#")[0]}))
    ],
    relations: edges.map(e=>({...e,evidenceId:e.url.split("#")[0]})),
    questions: [...[...quick,...questions].map(({evidence,...q}) => ({...q,evidenceId:q.page})), ...access,
      ...details.filter(h=>h.kind==="answer").map(h=>({...h,page:h.url.split("#")[0],anchor:h.url.split("#")[1],evidenceId:h.url.split("#")[0]}))],
    pages: pages.map(({path,leaf,main,art,topic,steps}) => ({
      path,leaf,answerId:main.id,art,need:topic.need,group:topic.group,steps,
      title:records.find(r=>r.id===leaf)!.title,
      summary:main.description.split(/(?<=[.!?])\s+/)[0]
    })),
    sources: [...pages.map(({path,leaf,evidence}) => ({id:path,ref:leaf,...evidence,
      status:pending(leaf) ? "pending gameplay check" : "source reviewed"})),
      {id:sitePath("/wiki/"),ref:"wiki",version:siteConfig.currentDemoVersion,checked:siteConfig.lastSiteAuditDate,
        status:"source reviewed",sources:pages.map(({path,main})=>({label:main.title,url:path}))}],
  };
  fs.mkdirSync("src/data/kb",{recursive:true});
  for (const [key, value] of Object.entries(snapshots)) {
    save("src/data/kb/" + key + ".json",JSON.stringify(value,null,2)+"\n");
  }
  // Keep complete answers in KB snapshots. The browser only needs one direct sentence per answer.
  const brief:Record<string,string>={
    "recruit-knight":"Check Recruit for a Knight, or promote Light Cavalry with combat XP and gear in Your Warband → Army → Units.",
    "recruitment-settlement-specialty-quick-answer":"Open Recruit at a settlement and check each troop’s available count, your free slots and your Silver.",
    "human-troop-upgrade-routes-quick-answer":"In Army → Units, check XP and equipment before promoting Light Cavalry to Knight or Mounted Archer.",
    "cohesion-food-desertion-does-one-food-still-feed-only-ten-men":records.find(r=>r.id==="food")!.description.split(" Count")[0],
    "wound-healing-field-surgeon-what-does-field-surgeon-do":records.find(r=>r.id==="field-surgeon")!.description
  };
  const index = records.map(r=>{
    const keywords=r.keywords.filter(k=>k!==r.title);
    return {...r,keywords:keywords.length ? keywords : [r.title],description:
      r.kind==="answer" ? (brief[r.id!] ?? r.description.split(/(?<=[.!?])\s+/)[0]) : r.description};
  });
  const config=JSON.parse(fs.readFileSync("src/data/recommended-queries.json","utf8"));
  for (const item of config.recommended_queries) {
    const match=rank(index,item.query)[0];
    const target=sitePath(item.target_url)+"#"+item.anchor;
    if (!match || match.id!==item.question_id || match.review || match.url!==target ||
      !snapshots.questions.some(q=>q.id===match.id && q.url===target))
      throw Error("Recommended term lacks a verified first answer: " + item.label);
  }
  save("public/search-index.json",JSON.stringify(index));
  const origin = "https://" + siteConfig.domain;
  const intro = "# " + siteConfig.siteName + "\n\nIndependent player reference. " + siteConfig.currentDemoVersion +
    ". Sources reviewed " + siteConfig.lastSiteAuditDate + ". The game developer is Bitrot Games.\n\n" +
    ["wiki/","faq/","guides/","#wage-planner","llms-full.txt"].map(route => "- "+origin+"/"+route).join("\n");
  function article(p: Article, detail = false) {
    return "\n\n## "+p.main.title+"\n"+origin+p.main.url+"\n"+p.main.description+"\n"+p.evidence.version+
      " · "+p.evidence.checked+"\n"+p.evidence.sources.slice(0,detail?undefined:1).map(s => "- "+s.label+" "+s.url).join("\n")+
      (detail ? p.faqs.map(q => "\n\n### "+q.title+"\n"+q.description+"\n"+origin+q.url).join("") : "");
  }
  save("public/llms.txt",intro+pages.map(p => article(p)).join("")+"\n");
  save("public/llms-full.txt",intro+pages.map(p => article(p,true)).join("")+"\n");
}
