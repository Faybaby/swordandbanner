// A local event is observable in QA. No queue, storage or network when analytics is absent.
export function track(name: string, params: Record<string, string | number>) {
  const clean = { ...params };
  if ("search_term" in clean) {
    const term = String(clean.search_term).trim().toLowerCase().replace(/\s+/g, " ");
    if (!/^[a-z0-9 &'.?-]{2,80}$/.test(term) || /(?:\d[ .-]*){5}|www\.|\.[a-z]{2,}/i.test(term)) {
      delete clean.search_term;
    } else clean.search_term = term;
  }
  window.dispatchEvent(new CustomEvent("guide:event", { detail: { name, params: clean } }));
  const site = window as Window & { gtag?: (type: string, event: string, fields: typeof clean) => void };
  // GA4 is optional and disabled for this deployment. Never forward search events without consent.
  try { if (localStorage.getItem("sgf_cookie_consent_v1") === "all") site.gtag?.("event", name, clean); } catch {}
}
