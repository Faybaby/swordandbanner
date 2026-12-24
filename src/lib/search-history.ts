// Recent confirmed searches: device-local, no network, no private-looking queries.
const KEY = "sb-search-recent-v22";
const valid = (term: string) => /^[a-z0-9 &'.?-]{2,80}$/i.test(term) && !/(?:\d[ .-]*){5}|www\.|\.[a-z]{2,}/i.test(term);
export function recentSearches(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(x => typeof x === "string" && valid(x)).slice(0,8) : [];
  } catch { return []; }
}
export function rememberSearch(value: string) {
  const term=value.trim().replace(/\s+/g," ");
  if (!valid(term)) return;
  try { localStorage.setItem(KEY,JSON.stringify([term,...recentSearches().filter(t=>t.toLowerCase()!==term.toLowerCase())].slice(0,8))); } catch {}
}
export function clearRecentSearches() { try { localStorage.removeItem(KEY); } catch {} }
