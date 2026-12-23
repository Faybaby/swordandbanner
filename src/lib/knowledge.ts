import rawEntities from "../data/kb/entities.json";
import allQuestions from "../data/kb/questions.json";
import edges from "../data/kb/relations.json";
import pages from "../data/kb/pages.json";
import evidence from "../data/kb/sources.json";
export { wikiUrl, wikiDescription, entryLabels } from "./directory";

const sourceFor = (id: string) => evidence.find(s => s.id === id)!;
// Guide-only examples are indexed at their source. They do not represent permanent Wiki entries.
const entities = rawEntities.filter(e=>e.url!==e.source).map(e => ({ ...e, evidence:sourceFor(e.evidenceId) }));
const get = (id: string) => entities.find(e => e.id === id)!;
const quick = allQuestions.filter(q => q.anchor === "quick-answer");
const questions = allQuestions.filter(q => q.kind === "answer" && q.anchor !== "quick-answer");
export const guideInfo = (path: string) => {
  const row = pages.find(p => p.path === path);
  return row && {...row, main:quick.find(q => q.id === row.answerId)!, evidence:sourceFor(path)};
};
export const knowledge = () => ({ entities, edges, get, questions, quick, pages });

// Curated decision points. Article headings remain the stable answer IDs.
const shortlist: Record<string, string[]> = {
  "Recruitment & Upgrades": ["where-do-i-recruit-knights", "does-each-settlement-offer-the-same-troops", "what-can-a-peasant-upgrade-into", "where-does-an-archer-go-next", "how-do-light-cavalry-upgrades-split"],
  "Wages & Economy": ["what-are-current-human-daily-wages-by-tier", "when-do-troops-start-deserting-from-bad-pay", "does-one-food-still-feed-only-ten-men", "how-do-i-make-silver-early-in-sword-and-banner", "what-does-a-mercenary-contract-pay"],
  "Garrisons & Settlements": ["what-is-the-garrison-limit-for-each-settlement-size", "what-happens-if-a-garrison-goes-over-the-limit", "what-do-i-need-to-build-a-barracks", "how-fast-do-garrisons-refill"],
  "Sieges & Combat": ["how-much-does-a-catapult-cost-in-sword-and-banner", "how-many-hits-does-it-take-to-break-a-wall", "what-should-i-do-before-lay-siege", "how-long-do-wounds-take-to-heal", "what-does-field-surgeon-do"],
  "Demo & Release": ["when-did-the-demo-launch", "is-the-full-game-of-sword-and-banner-out", "what-changed-in-demo-0411"],
};
export const faqGroups = Object.entries(shortlist).map(([name, ids]) => ({
  name, items:ids.map(id => {
    const q = questions.find(row => row.anchor === id);
    if (!q) throw Error("Review FAQ selection for " + id);
    const sentences = q.description.split(/(?<=[.!?])\s+/);
    const description = sentences.slice(0,2).join(" ");
    if (description.split(/\s+/).length > 50) throw Error("Shorten answer " + id);
    return { ...q, description, evidence:sourceFor(q.evidenceId) };
  }),
}));
export const featuredFaqs = faqGroups.flatMap(g => g.items);
