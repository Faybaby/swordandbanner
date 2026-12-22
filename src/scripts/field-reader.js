// Both reading surfaces keep the original article headings, answers and links in HTML.
const root = document.documentElement;
const find = (selector, scope = document) => scope.querySelector(selector);
const all = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const id = value => document.getElementById(value);
function fragment() {
  const hash = location.hash.slice(1);
  try { return decodeURIComponent(hash); } catch { return hash; }
}

function enhanceAnswers(prose) {
  const faq = find('h2[id$="frequently-asked-questions"]', prose);
  if (!faq) return;
  const rows = [];
  for (let h = faq.nextElementSibling; h && h.tagName !== "H2"; h = h.nextElementSibling) {
    const answer = h.nextElementSibling;
    if (h.tagName !== "H3" || answer?.tagName !== "P") continue;
    // Do not replace the heading or break the #question + p relation.
    const button = document.createElement("button");
    button.type = "button";
    button.append(...h.childNodes);
    h.append(button);
    h.classList.add("field-question");
    answer.id ||= h.id + "-answer";
    button.setAttribute("aria-controls", answer.id);
    const show = open => {
      answer.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    };
    show(true);
    button.onclick = () => show(answer.hidden);
    rows.push({h, answer, show, text: (h.textContent + " " + answer.textContent).toLowerCase()});
  }
  if (!rows.length) return;
  const bar = document.createElement("div");
  bar.className = "field-filter";
  const field = document.createElement("input");
  field.type = "search";
  field.placeholder = "Search this FAQ";
  field.setAttribute("aria-label", "Search this guide’s questions and answers");
  const count = document.createElement("output");
  bar.append(field, count);
  faq.after(bar);
  function filter() {
    const words = field.value.trim().toLowerCase().split(/\s+/);
    let found = 0;
    for (const row of rows) {
      const match = words.every(word => row.text.includes(word));
      row.h.hidden = !match;
      row.show(match);
      if (match) found++;
    }
    count.textContent = found ? found + " / " + rows.length : "No matches";
  }
  field.oninput = filter;
  filter();
  function reveal(target) {
    const row = rows.find(({h, answer}) => target === h || target === answer);
    if (!row) return;
    if (row.h.hidden) {
      field.value = "";
      filter();
    }
    row.show(true);
  }
  window.addEventListener("hashchange", () => reveal(id(fragment())));
  if (find(".toc")) document.addEventListener("click", event => {
    const link = event.target.closest('.toc a[href^="#"]');
    if (link) reveal(id(link.hash.slice(1)));
  });
}

function contents() {
  const compact = find("details.toc");
  const rail = find(".toc-sticky");
  if (!compact || !rail) return;
  const links = all("a", rail);
  const headings = links.map(link => id(link.hash.slice(1)));
  const mobileLinks = all("a", compact);
  const summary = find("summary", compact);
  const current = document.createElement("span");
  current.setAttribute("aria-hidden", "true");
  summary.append(current);
  compact.addEventListener("click", event => {
    if (event.target.closest("a")) compact.open = false;
  });
  compact.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      compact.open = false;
      summary.focus();
    }
  });
  let index, scheduled = false;
  const header = find(".site-header");
  function update() {
    scheduled = false;
    const offset = (header?.offsetHeight || 0) + summary.offsetHeight + 32;
    const next = headings.findLastIndex(h => h && !h.hidden && h.getBoundingClientRect().top <= offset);
    if (next === index) return;
    index = next;
    current.textContent = links[index]?.textContent || "";
    for (const group of [links, mobileLinks]) {
      group.forEach((link, i) => {
        if (i === index) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }
    const active = links[index];
    if (active && rail.offsetHeight && !rail.matches(":focus-within")) {
      const target = active.getBoundingClientRect();
      const box = rail.getBoundingClientRect();
      if (target.top < box.top || target.bottom > box.bottom)
        rail.scrollTop += target.top - box.top - box.height / 2;
    }
  }
  function schedule() {
    if (!scheduled) requestAnimationFrame(update);
    scheduled = true;
  }
  window.addEventListener("scroll", schedule, {passive:true});
  new ResizeObserver(schedule).observe(find(".field-guide"));
  update();
}

// Heading IDs are already namespaced at build time by PrefixArticleIds.
function readingMode() {
  const articles = all(".reading-article[data-leaf]");
  const links = all("[data-read-nav]");
  const topbar = find(".reading-topbar");
  const rail = find("[data-reading-rail]");
  const trigger = find("[data-reading-contents-toggle]");
  const backdrop = find("[data-reading-backdrop]");
  const stream = find(".reading-stream");
  const desktop = matchMedia("(min-width: 960px)");
  const text = document.createElement("button");
  text.type = "button";
  text.className = "reading-pill";
  text.dataset.largeType = "";
  text.textContent = "Aa";
  text.setAttribute("aria-label", "Larger text");
  text.title = "Larger text";
  const large = on => {
    root.classList.toggle("large-type", on);
    text.setAttribute("aria-pressed", String(on));
  };
  large(false);
  try { large(localStorage.getItem("sb-large-type") === "1"); } catch {}
  text.onclick = () => {
    large(!root.classList.contains("large-type"));
    try { localStorage.setItem("sb-large-type", root.classList.contains("large-type") ? "1" : "0"); } catch {}
  };
  find(".reading-topbar-actions").prepend(text);
  const title = document.createElement("span");
  title.setAttribute("aria-hidden", "true");
  find(".reading-topbar-inner").prepend(title);
  const progress = () => {
    const extent = root.scrollHeight - innerHeight;
    topbar.style.setProperty("--read", (extent > 0 ? 100 * scrollY / extent : 100) + "%");
  };
  window.addEventListener("scroll", progress, {passive:true});
  new ResizeObserver(progress).observe(stream);

  function drawer(open, restore = false) {
    root.classList.toggle("reading-drawer-open", open);
    backdrop.hidden = !open;
    stream.inert = topbar.inert = open;
    trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      const active = find('a[aria-current="true"]', rail);
      active.focus({preventScroll:true});
      active.scrollIntoView({block:"nearest",behavior:"instant"});
    } else if (restore) trigger.focus({preventScroll:true});
  }
  trigger.onclick = () => drawer(true);
  backdrop.onclick = find("[data-reading-drawer-close]").onclick = () => drawer(false, true);
  desktop.addEventListener("change", () => drawer(false));

  function show(focus = false) {
    const anchor = id(fragment());
    const article = anchor?.closest(".reading-article") || articles[0];
    const heading = find("h1", article);
    for (const item of articles) {
      item.hidden = item !== article;
      item.classList.toggle("is-active", !item.hidden);
    }
    links.forEach(link => {
      if (link.dataset.readNav === article.dataset.leaf) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    if (desktop.matches) {
      const active = find('a[aria-current]', rail);
      const y = active.getBoundingClientRect().top - rail.getBoundingClientRect().top;
      if (y < 0 || y + active.offsetHeight > rail.clientHeight)
        rail.scrollTop += y - rail.clientHeight / 2;
    }
    title.textContent = heading.textContent;
    find('link[rel="canonical"]').href = article.dataset.canonical;
    if (focus) {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
    if (anchor && anchor !== article && article.contains(anchor) && !anchor.classList.contains("reading-slug-anchor"))
      anchor.scrollIntoView({block:"start",behavior:"instant"});
    else window.scrollTo({top:0,behavior:"instant"});
  }

  function exit() {
    let stored;
    try {
      stored = sessionStorage.getItem("sb-reading-from");
      sessionStorage.removeItem("sb-reading-from");
    } catch {}
    for (const path of [stored, document.referrer]) {
      if (!path) continue;
      try {
        const url = new URL(path, location.origin);
        if (url.origin === location.origin && !/\/read\/?$/.test(url.pathname)) {
          location.assign(url.pathname + url.search + url.hash);
          return;
        }
      } catch {}
    }
    location.assign(find("[data-reading-exit]").getAttribute("href"));
  }
  document.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const link = event.target.closest("[data-read-nav], [data-read-goto], [data-reading-exit]");
    if (!link) return;
    event.preventDefault();
    if (link.hasAttribute("data-reading-exit")) return exit();
    drawer(false);
    const leaf = link.dataset.readNav || link.dataset.readGoto;
    if (fragment() !== leaf) history.pushState({reading:articles.findIndex(a => a.dataset.leaf === leaf)}, "", "#" + leaf);
    show(true);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.target.matches("input") || document.querySelector("dialog[open]")) return;
    if (!backdrop.hidden) drawer(false, true);
    else exit();
  });
  root.classList.add("reading-js");
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const navigate = () => { drawer(false); show(); };
  window.addEventListener("popstate", navigate);
  window.addEventListener("hashchange", navigate);
  show();
}

// Only enhance unlinked guide images. A native modal keeps Tab and Escape local.
if (typeof HTMLDialogElement !== "undefined" && HTMLDialogElement.prototype.showModal) {
  for (const img of all("article .prose p > img:only-child, .field-guide figure > img")) {
    if (img.complete && !img.naturalWidth) continue;
    const open = document.createElement("button");
    open.className = "field-zoom";
    open.setAttribute("aria-label", "Enlarge image: " + img.alt);
    open.setAttribute("aria-haspopup", "dialog");
    img.before(open);
    open.append(img);
    img.addEventListener("error", () => open.replaceWith(img), {once:true});
    open.onclick = () => {
      const dialog = document.createElement("dialog");
      dialog.setAttribute("aria-label", img.alt || "Guide image");
      dialog.className = "field-image";
      const close = document.createElement("button");
      close.textContent = "Close image";
      close.onclick = () => dialog.close();
      const zoom = document.createElement("button");
      zoom.textContent = "Actual size";
      const view = document.createElement("div");
      view.setAttribute("role", "region");
      view.setAttribute("aria-label", "Image preview");
      const image = img.cloneNode();
      image.loading = "eager";
      view.append(image);
      zoom.onclick = () => {
        const full = view.classList.toggle("full-size");
        zoom.textContent = full ? "Fit image" : "Actual size";
        view.tabIndex = full ? 0 : -1;
      };
      dialog.append(close, zoom, view);
      document.body.append(dialog);
      dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
      });
      dialog.onclose = () => {
        dialog.remove();
        open.focus({preventScroll:true});
      };
      dialog.showModal();
    };
  }
}

all("article .prose").forEach(enhanceAnswers);
if (find("[data-reading-root]")) readingMode();
else contents();

// Filter the published controls table in place. Keyboard labels remain available without JS.
const bindings = find(".field-guide .prose table");
if (bindings?.tHead?.rows[0]?.cells[0]?.textContent.trim() === "Context") {
  const rows = Array.from(bindings.tBodies[0].rows);
  const bar = document.createElement("div");
  bar.className = "field-filter binding-tools";
  const field = document.createElement("input");
  field.type = "search";
  field.placeholder = "Find a key or action";
  field.setAttribute("aria-label", "Filter hotkeys");
  const context = document.createElement("select");
  context.setAttribute("aria-label", "Control context");
  context.add(new Option("All controls", ""));
  for (const label of new Set(rows.map(row => row.cells[0].textContent.trim()))) context.add(new Option(label, label));
  const output = document.createElement("output");
  const clear = document.createElement("button");
  clear.textContent = "Reset";
  clear.type = "button";
  const update = () => {
    const term = field.value.trim().toLowerCase();
    let count = 0;
    for (const row of rows) {
      row.hidden = (context.value && row.cells[0].textContent.trim() !== context.value) || !row.textContent.toLowerCase().includes(term);
      if (!row.hidden) count++;
    }
    clear.disabled = !field.value && !context.value;
    output.textContent = count ? count + " of " + rows.length : "No matches. Reset to see all controls.";
  };
  clear.onclick = () => { field.value = context.value = ""; update(); field.focus(); };
  field.oninput = context.onchange = update;
  bar.append(field,context,clear,output);
  bindings.parentElement.before(bar);
  update();
}
