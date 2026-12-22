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
  chain?: string[];
  kind?: "answer" | "guide" | "tool" | "wiki" | "troop" | "building" | "resource" | "settlement" | "system" | "relation";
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
  quest: "job", quests: "job", jobs: "job",
};
const ignore = new Set("a an the and of for can do does did i to how when where what which is are in on my your with from will would should could be was at".split(" "));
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

/** Require every meaningful term. Titles and specific aliases outweigh incidental mentions. */
export function rank<T extends Hit>(records: readonly T[], query: string): T[] {
  const raw = words(query.slice(0, 120));
  if (!raw.length) return [];
  const specific = raw.join(" ").replace(/\bsword banner\b/g, "").trim();
  const phrase = specific || raw.join(" ");
  const terms = [...new Set(phrase.split(/ +/).map(canonical))];
  const exact = terms.join(" ");
  const results: { hit: T; score: number }[] = [];

  for (const hit of records) {
    const name = words(hit.title);
    const aliases = hit.keywords.map(words);
    const title = name.map(canonical);
    const keys = aliases.flat().concat((hit.chain || []).flatMap(words));
    const extra = words([hit.category, hit.kind, hit.description].join(" ")).map(canonical);
    const literal = name.join(" ");
    let score = literal === phrase ? 120
      : aliases.some(a => a.join(" ") === phrase) ? 100
      : hit.kind === "answer" && title.length === terms.length && terms.every(word => title.includes(word)) ? 95
      : title.join(" ") === exact ? 80
      : aliases.some(a => a.map(canonical).join(" ") === exact) ? 65 : 0;
    // Keep original spellings too, so “payr” still completes “payroll”.
    const titleWords = title.concat(name);
    const keyWords = keys.concat(keys.map(canonical));
    if (score && hit.kind === "answer") score += 12;
    if ((literal === phrase || literal + "s" === phrase) && hit.kind && ["troop","building","settlement","resource","system"].includes(hit.kind)) score += 60;
    if (score && hit.kind === "tool") score += 16;
    // Related topic tags are weaker than a title that actually covers the whole question.
    if (hit.kind === "guide" && !terms.every(word => title.includes(word))) score = 0;
    if (!score && name.length === terms.length && terms.every((word, i) =>
      word === title[i] || near(word, title[i]) || (word.length >= 3 && title[i].startsWith(word)))) {
      score = 35;
    }
    for (const term of terms) {
      const weight = Math.max(4 * match(term, titleWords), 3 * match(term, keyWords), match(term, extra, false));
      if (!weight) { score = 0; break; }
      score += weight / terms.length;
    }
    if (score > 0) results.push({hit, score});
  }
  const seen = new Set<string>();
  const answers = new Set<string>();
  return results.sort((a, b) => b.score - a.score).map(r => r.hit).filter(hit => {
    if (seen.has(hit.url)) return false;
    if (hit.kind === "answer") {
      // A quick answer and a FAQ heading can describe the same question on one guide.
      const question = hit.url.split("#")[0] + "#" + words(hit.title).map(canonical).join(" ");
      const text = hit.description.trim().toLowerCase();
      if (answers.has(question) || answers.has(text)) return false;
      answers.add(question);
      answers.add(text);
    }
    seen.add(hit.url);
    return true;
  });
}
