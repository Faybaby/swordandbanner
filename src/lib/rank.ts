/** Common record shape for the existing static index and the Wiki filter. */
export interface Hit {
  title: string;
  url: string;
  description: string;
  category: string;
  keywords: string[];
  id?: string;
  image?: string;
  source?: string;
  ref?: string;
  version?: string;
  review?: boolean;
  intent?: string;
  chain?: string[];
  kind?: "answer" | "guide" | "tool" | "wiki" | "troop" | "building" | "resource" | "settlement" | "system" | "relation" | "item" | "character" | "quest" | "location" | "skill";
}

const synonyms: Record<string, string> = {
  hire: "recruit", hiring: "recruit", recruits: "recruit", recruiting: "recruit", recruitment: "recruit",
  pay: "wage", wages: "wage", salary: "wage", salaries: "wage", payroll: "wage",
  capacity: "limit", capacities: "limit", limits: "limit", max: "limit", maximum: "limit",
  upgrading: "upgrade", upgrades: "upgrade", promote: "upgrade",
  launch: "release", launched: "release", released: "release",
  calculator: "planner", calculation: "planner", calc: "planner", calculate: "planner",
  units: "troop", unit: "troop", troops: "troop", soldiers: "troop", soldier: "troop",
  codex: "wiki", encyclopedia: "wiki", database: "wiki",
  knights: "knight", archers: "archer", peasants: "peasant", swordsmen: "swordsman",
  barrack: "barracks", garrisons: "garrison", settlements: "settlement",
  quest: "job", quests: "job", jobs: "job", bounties: "bounty", locations: "location",
  townships: "town", towns:"town", villages:"village", hamlets:"hamlet", cities:"city",
  promoted:"upgrade", promotion:"upgrade", promotions:"upgrade", advance:"upgrade",
  route:"tree", routes:"tree", paths:"tree", path:"tree", branch:"tree",
  cost:"price", costs:"price", prices:"price", purchase:"buy", bought:"buy", engines:"engine",
  catapults:"catapult", mantlets:"mantlet", mercenaries:"mercenary", contracts:"contract",
  longbowmen:"longbowman", spearmen:"spearman", crossbowmen:"crossbowman", lieutenants:"lieutenant",
  officers:"lieutenant", officer:"lieutenant", desertions:"desertion", starving:"food",
  workers:"worker", men:"troop", experience:"xp", equipment:"gear",
  begin:"start", establish:"found", create:"found",
  bugs:"bug", crashes:"crash", crashing:"crash", fixes:"fix", hotkeys:"controls", shortcuts:"controls",
  morale:"cohesion", money:"silver", heal:"healing", wounded:"wound", wounds:"wound",
  launching:"release", dates:"date", vs:"versus", logs:"log",
};
const ignore = new Set("a an the and of for can do does did i to how when where what which is are in on my your with from will would should could be was at you there any we me it please could has have am been that this into get need want should would let us them per by".split(" "));
function words(text: string) {
  return text.normalize("NFKD").toLowerCase().match(/[a-z0-9]+/g)?.filter(w => !ignore.has(w)) ?? [];
}
const canonical = (word: string) => Object.hasOwn(synonyms, word) ? synonyms[word] : word;

// Allow one missing, extra, swapped or mistyped letter in a significant word.
function near(a: string, b: string): boolean {
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) [a, b] = [b, a];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function match(term: string, tokens: string[], fuzzy = true) {
  if (tokens.includes(term)) return 10;
  if (term.length >= 2 && tokens.some(t => t.startsWith(term))) return 7;
  if (term.length >= 3 && tokens.some(t => t.includes(term))) return 5;
  return fuzzy && tokens.some(t => near(term, t)) ? 4 : 0;
}

const entityKinds = new Set(["troop","building","settlement","resource","system","character","item","location","skill","quest"]);
const literal = (s:string) => (s.normalize("NFKD").toLowerCase().match(/[a-z0-9]+/g) || []).join(" ");
function topic(s:string) {
  const full = words(s).join(" ");
  return full.replace(/\bsword bann?er\b/g, "").trim() || full;
}
const tokens = (p:string) => p ? p.split(" ").map(canonical) : [];

// Do this once per loaded index, including when typing or filtering in the Wiki.
function prepare(hit: Hit) {
  const name = topic(hit.title), aliases = hit.keywords.map(topic);
  const title = tokens(name), keys = aliases.flatMap(tokens);
  const full = [...hit.keywords, ...(hit.chain || [])].flatMap(words);
  return { name, title, aliases, nameKey: title.join(" "), aliasKeys: aliases.map(a=>tokens(a).join(" ")),
    literal:literal(hit.title), titleWords:title.concat(words(hit.title)), keyWords:keys.concat(full,full.map(canonical)),
    extra:words([hit.category,hit.kind,hit.description].join(" ")).map(canonical) };
}
const cache = new WeakMap<Hit,ReturnType<typeof prepare>>();
function prepared(hit: Hit) {
  let entry=cache.get(hit);
  if (!entry) { entry=prepare(hit); cache.set(hit,entry); }
  return entry;
}

// Preserve the action and subject. Removing filler cannot turn an unknown game or item into a hit.
function parse(value: string) {
  const query=value.trim().slice(0,120);
  const phrase=topic(query.replace(/\bget(?:ting)? (?:a |the )?knights?\b/i,"recruit knight"));
  const intent=phrase
    .replace(/\b(?:who |troops? )?upgrade recruit knight\b/,"upgrade knight")
    .replace(/\b(?:obtain|acquire|find|unlock) (?:knight|knights)\b/,"recruit knight")
    .replace(/\b(?:become|make) (?:knight|knights)\b/,"upgrade knight")
    .replace(/\b(?:number|amount) (?:troops|soldiers|men)\b/,"troop")
    .replace(/\b(?:station|hold|holds|store|leave|keep|house|allowed)\b/g,"limit")
    .replace(/\b(?:coming out|come out)\b/,"release")
    .replace(/\b(?:release|released|launch|launched)\b$/,"release")
    .replace(/\b(?:earn|find|make)? *(?:more )?(?:money|silver) early\b/,"early silver")
    .replace(/\brecruit knight without town\b/,"recruit knight")
    .replace(/\b(?:build|start|make|founding) (?:town|settlement|village)\b/,"found settlement")
    .replace(/\bmuch (?:human )?(?:units?|soldiers?|troops?) (?:cost|paid|pay|wages?) (?:each )?day\b/,"troop wages tier")
    .replace(/\b(?:daily|day) (?:unit|troop) (?:wages?|pay)\b/,"daily troop wages")
    .replace(/\bmuch garrison (?:troops?|soldiers?)\b/,"garrison limit")
    .replace(/\b(?:many|fit|size|maximum|cap)\b/g,"limit")
    .replace(/\b(?:how )?much (?:are |does )?(catapult|mantlet)\b/,"$1 price")
    .replace(/\b(archer|peasant|light cavalry) (?:turn|become)\b/,"$1 upgrade")
    .replace(/\b(?:steam|game) (demo release|demo launch)/,"$1")
    .replace(/\b(?:game|steam) (?:called )?sword banner\b/,"")
    .replace(/\b(?:please|best way|actually|exactly|possible|going|able|gameplay|quickly|easily)\b/g," ")
    .replace(/\s+/g," ").trim();
  let terms = [...new Set(tokens(intent))];
  const size=terms.find(t=>["hamlet","village","town","city"].includes(t));
  if (size && terms.includes("limit") && !/\btown size\b/.test(phrase) &&
      terms.every(t=>[size,"troop","garrison","barracks","limit","base"].includes(t)))
    terms=[size,"garrison","limit"];
  if (terms.join(" ")==="release" && /when|date|released/i.test(query)) terms=["full","game","release","date"];
  return {phrase,terms,key:terms.join(" "),full:literal(query),
    question:/[?]$|^(who|what|when|why|where|how|which|can|do|is|does|should|will)\b/i.test(query)};
}

/** Priority is based on matching the player's question, never on Search Console traffic. */
export function rank<T extends Hit>(records: readonly T[], query: string): T[] {
  const {phrase,terms,key,full,question} = parse(query);
  if (!terms.length) return [];
  const results: { hit:T; score:number }[] = [];
  for (const hit of records) {
    const e=prepared(hit);
    const answer=hit.kind==="answer";
    const entity=entityKinds.has(hit.kind || "");
    const exactName = e.name===phrase || e.nameKey===key;
    const alias = e.aliases.includes(phrase) || e.aliasKeys.includes(key);
    const sameWords = e.title.length===terms.length && terms.every(t=>e.title.includes(t));
    let score=0;
    if (answer && full === e.literal) score = 900;
    else if (entity && (e.literal===full || e.name===phrase && !question)) score=800;
    else if (answer && question && (exactName || sameWords || alias)) score=720;
    else if (hit.kind==="wiki" && (exactName || alias)) score=690;
    else if (entity && exactName && !["recruit","payroll"].includes(phrase)) score=670;
    else if (entity && exactName) score=510;
    else if (exactName) score=answer?650:hit.kind==="guide"?485:610;
    else if (alias && hit.kind!=="guide" && hit.kind!=="relation")
      score=hit.kind==="tool"?580:answer?560:520;
    else if (sameWords) score=460;
    else if (alias && hit.kind==="guide") score=180;
    else if (answer && terms.length>1 && e.aliasKeys.some(k=>{
      const parts=k.split(" ");
      return parts.length===terms.length && terms.every((t,i)=>t===parts[i] || near(t,parts[i]));
    })) score=260;
    else if (e.title.length===terms.length && terms.every((t,i)=>t===e.title[i] || near(t,e.title[i]) || (t.length>=3 && e.title[i].startsWith(t))))
      score=entity?275:185;
    if (!score || score<400) {
      let coverage=0, signal=false;
      for (const term of terms) {
        const main=Math.max(5*match(term,e.titleWords),4*match(term,e.keyWords));
        signal ||= main>0;
        const weight=Math.max(main,match(term,e.extra,false));
        if (!weight) { coverage=0; break; }
        coverage+=weight;
      }
      if (!coverage || !signal) continue;
      score+=coverage/terms.length;
    }
    if (answer && question) score+=12;
    if (hit.kind==="relation" && terms.length===1) score-=15;
    if (score>0) results.push({hit,score});
  }
  const seen = new Set<string>();
  return results.sort((a,b)=>b.score-a.score).map(r=>r.hit).filter(hit=>{
    const ids=[hit.url];
    if (hit.intent) ids.push("intent:"+hit.intent);
    if (hit.kind==="answer") ids.push("answer:"+literal(hit.description));
    if (ids.some(id=>seen.has(id))) return false;
    ids.forEach(id=>seen.add(id));
    return true;
  });
}

/** Correct only a spelling mistake in an otherwise matching title/alias; never rewrite an unrelated query. */
export function correctionSuggestions(records: readonly Hit[], query: string): string[] {
  const terms=words(query).map(canonical);
  if (!terms.length) return [];
  const out:string[]=[];
  for (const hit of records.slice(0,12)) {
    for (const candidate of [hit.title,...hit.keywords]) {
      if (candidate.length>70 || candidate.toLowerCase()===query.toLowerCase()) continue;
      const candidateTerms=words(candidate).map(canonical);
      if (candidateTerms.length!==terms.length) continue;
      const changed=terms.some((x,i)=>x!==candidateTerms[i] && near(x,candidateTerms[i]));
      if (changed && terms.every((x,i)=>x===candidateTerms[i] || near(x,candidateTerms[i])) &&
          !out.some(x=>x.toLowerCase()===candidate.toLowerCase())) out.push(candidate);
      if (out.length===3) return out;
    }
  }
  return out;
}
