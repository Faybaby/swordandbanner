import { rank, type Hit } from "../lib/rank";
import { track } from "../lib/events";
import { categories, popular } from "../lib/topics";

const base = import.meta.env.BASE_URL;
const groups = {
  answer: "Answers", guide: "Guides", tool: "Tools", relation: "Connections",
  troop: "Troops", settlement: "Settlements", building: "Buildings", resource: "Resources",
  system: "Systems", wiki: "Wiki",
};
const group = ({kind}: Hit) => groups[kind || "guide"];

function highlight(title: HTMLElement, text: string, query: string) {
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || start < 0) return title.append(text);
  const match = document.createElement("mark");
  match.textContent = text.slice(start, start + query.length);
  title.append(text.slice(0, start), match, text.slice(start + query.length));
}

let indexPromise: Promise<Hit[]> | undefined;
function loadIndex() {
  indexPromise ??= fetch(base + "search-index.json").then(response => {
    if (!response.ok) throw new Error("Search index failed");
    return response.json() as Promise<Hit[]>;
  }).catch(error => { indexPromise = undefined; throw error; });
  return indexPromise;
}

export function mount(root: HTMLElement) {
  const input = root.querySelector("input")!;
  const panel = root.querySelector<HTMLElement>("[data-search-panel]")!;
  const status = root.querySelector<HTMLElement>("[data-search-status]")!;
  const clear = root.querySelector<HTMLButtonElement>(".finder-clear")!;
  const filter = panel.querySelector("select")!;
  const list = panel.querySelector("ul")!;
  const more = panel.querySelector<HTMLButtonElement>(".finder-more")!;
  const all = panel.querySelector<HTMLAnchorElement>(".finder-all")!;
  const help = panel.querySelector<HTMLElement>(".finder-help")!;
  const retry = panel.querySelector<HTMLButtonElement>(".finder-retry")!;
  const template = root.querySelector("template")!;
  const header = !!root.closest("header");
  const fullPage = !!root.closest(".finder-page");
  const planner = root.closest(".answer-search") && document.getElementById("wage-planner");
  if (fullPage) all.remove();
  const pageSize = fullPage ? 12 : 4;
  let hits: Hit[] = [];
  let active = -1;
  let request = 0;
  let timer = 0;
  let lastTerm = "";
  let links: HTMLAnchorElement[] = [];

  function close() {
    request++;
    clearTimeout(timer);
    panel.hidden = true;
    filter.hidden = help.hidden = more.hidden = all.hidden = retry.hidden = true;
    list.replaceChildren();
    links = [];
    hits = [];
    active = -1;
    status.textContent = "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function reset() {
    lastTerm = input.value = "";
    clear.hidden = true;
    input.focus({preventScroll: true});
    close();
    if (fullPage && location.search) history.replaceState(history.state, "", location.pathname);
  }

  function select(index: number, scroll = true) {
    if (active >= 0) links[active]?.setAttribute("aria-selected", "false");
    active = index;
    const link = links[index];
    link.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", link.id);
    if (scroll) link.scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  function report() {
    const query = input.value.trim();
    if (!query || lastTerm === query) return;
    lastTerm = query;
    const params = {search_term: query, result_count: hits.length};
    track("view_search_results", params);
    if (!hits.length) track("zero_result", params);
  }

  function follow(link: HTMLAnchorElement, hit: Hit) {
    link.addEventListener("click", event => {
      report();
      track("card_click", {content_type: hit.kind || "guide", item_id: hit.id || hit.url, search_term: input.value.trim(), result_count: hits.length});
      if (!header && link.pathname !== location.pathname && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        history.replaceState({...history.state, finder: { query: input.value, type: filter.value }}, "");
      }
      if (!fullPage) close();
    });
  }

  function result(hit: Hit) {
    const item = template.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
    const link = item.querySelector("a")!;
    const type = hit.kind || "guide";
    item.dataset.kind = type;
    link.href = hit.url;
    const index = links.length;
    link.id = list.id + "-" + index;
    link.setAttribute("aria-selected", "false");
    link.addEventListener("pointermove", event => {
      if (event.pointerType === "mouse" && active !== index) select(index, false);
    });
    const art = link.querySelector<HTMLElement>(".finder-art")!;
    if (type === "relation") art.remove();
    else if (type !== "tool") {
      art.textContent = hit.title[0];
      if (hit.image) {
        const img = new Image(104, 76);
        img.alt = "";
        img.loading = "lazy";
        img.onerror = () => { art.textContent = hit.title[0]; };
        img.src = hit.image;
        art.replaceChildren(img);
      }
    }
    const category = hit.category.toLowerCase();
    const promotion = hit.chain && hit.keywords.includes("upgrades to") ? hit.chain : null;
    const labelType = promotion ? "Upgrade route" : type;
    link.querySelector("small")!.textContent = category === type || category === group(hit).toLowerCase()
      ? labelType : labelType + " · " + hit.category;
    highlight(link.querySelector("strong")!, promotion ? promotion.join(" → ") : hit.title, input.value.trim());
    const answer = link.querySelector(".finder-answer")!;
    if (promotion) answer.remove();
    else answer.textContent = hit.description;
    const label = hit.id === "payroll" ? "Open planner" : type === "tool" ? "Open tool" : type === "answer" ? "View steps"
      : hit.url.includes("/wiki/") ? "Open Wiki" : "Read guide";
    link.querySelector(".finder-action")!.textContent = label + " →";
    follow(link, hit);
    if (hit.source && ["building", "settlement", "troop"].includes(type)) {
      const source = document.createElement("a");
      source.className = "finder-source";
      source.textContent = "View guide →";
      source.href = hit.source;
      source.setAttribute("aria-label", hit.title + " guide");
      follow(source, hit);
      item.append(source);
    }
    links.push(link);
    list.append(item);
  }

  function show(append = false) {
    const rows = hits.filter(hit => !filter.value || filter.value === group(hit));
    if (!append) {
      list.replaceChildren();
      links = [];
      active = -1;
      input.removeAttribute("aria-activedescendant");
      panel.scrollTop = 0;
    }
    const start = links.length;
    rows.slice(start, start + pageSize).forEach(result);
    more.hidden = rows.length <= links.length;
    more.textContent = "Show more results (" + (rows.length - links.length) + ")";
    status.textContent = rows.length + (rows.length === 1 ? " result" : " results");
    if (append) {
      input.focus({ preventScroll: true });
      select(start);
    } else if (header && links.length) {
      select(0, false);
    }
  }

  function fit() {
    if (panel.hidden || fullPage) return;
    const viewport = window.visualViewport;
    const bottom = viewport ? viewport.height + viewport.offsetTop : innerHeight;
    const top = panel.getBoundingClientRect().top;
    const room = Math.max(136, bottom - top - 12);
    const limit = planner ? Math.min(room, planner.getBoundingClientRect().top - top - 12) : room;
    panel.style.setProperty("--finder-room", Math.max(0, limit) + "px");
  }

  async function run(type = "", opening = false) {
    close();
    clear.hidden = !input.value;
    const query = input.value.trim();
    if (!query && !opening) return;
    const ticket = request;
    panel.hidden = false;
    panel.scrollTop = 0;
    input.setAttribute("aria-expanded", "true");
    if (!header && !fullPage && input.getBoundingClientRect().bottom > innerHeight * .55) {
      input.scrollIntoView({block:"center", behavior:"instant"});
    }
    fit();
    help.hidden = !!query;
    status.textContent = query ? "Searching…" : "Popular searches";
    try {
      const data = await loadIndex();
      if (request !== ticket || !query) return;
      hits = rank(data, query);
      timer = window.setTimeout(report, 750);
      if (!hits.length) {
        status.textContent = "No matching results. Try a shorter name or browse by topic.";
        help.hidden = false;
        return;
      }
      const types = [...new Set(hits.map(group))];
      filter.replaceChildren(new Option("All types", ""), ...types.map(type => new Option(type, type)));
      filter.hidden = types.length < 2;
      if (types.includes(type)) filter.value = type;
      all.hidden = fullPage;
      all.href = base + "search/?q=" + encodeURIComponent(query);
      show();
    } catch {
      if (request !== ticket) return;
      status.textContent = "Search couldn’t load. Check your connection and try again.";
      help.hidden = retry.hidden = false;
    }
  }

  if (root.hasAttribute("data-mixed")) {
    const suggestions = document.createElement("div");
    for (const [label, query] of popular) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        input.value = query;
        input.focus({preventScroll:true});
        void run();
      });
      suggestions.append(button);
    }
    retry.after(suggestions);
    const nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Browse Wiki by topic");
    for (const [hash, label] of categories) {
      const a = document.createElement("a");
      a.href = base + "wiki/#" + hash;
      a.textContent = label + " →";
      nav.append(a);
    }
    help.append(nav);
  }
  clear.addEventListener("click", reset);
  retry.addEventListener("click", () => { input.focus(); void run("", true); });
  more.addEventListener("click", () => show(true));
  filter.addEventListener("change", () => show());
  input.addEventListener("input", () => void run());
  input.addEventListener("focus", () => { if (panel.hidden && (!fullPage || input.value)) void run("", true); });
  input.addEventListener("click", () => { if (panel.hidden && !fullPage) void run("", true); });
  input.form!.addEventListener("submit", async event => {
    event.preventDefault();
    if (!links.length) await run();
    input.focus();
    if (links.length) select(0);
  });
  root.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape" && header && !panel.hidden) {
      event.preventDefault();
      input.focus({preventScroll:true});
      close();
    } else if (event.key === "Escape" && (!panel.hidden || input.value)) {
      event.preventDefault();
      reset();
    } else if (event.target === input && links.length) {
      if (event.key === "Enter") {
        event.preventDefault();
        links[Math.max(0, active)].click();
      } else if (["ArrowDown","ArrowUp"].includes(event.key)) {
        event.preventDefault();
        const next = event.key === "ArrowDown" ? active + 1 : active <= 0 ? links.length - 1 : active - 1;
        select(next % links.length);
      }
    }
  });
  if (!fullPage) {
    for (const type of ["pointerdown", "focusin"]) document.addEventListener(type, event => {
      const target = event.target as Element;
      if (!panel.hidden && !root.contains(target) && !target.closest(".find-toggle")) close();
    });
    window.visualViewport?.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, {passive:true});
  }
  const saved = !header && history.state?.finder;
  if (saved?.query) {
    history.replaceState({...history.state, finder: null}, "");
    lastTerm = input.value = saved.query;
    void run(saved.type);
  } else if (input.value || input === document.activeElement) void run("", true);
}
