import { rank, correctionSuggestions, type Hit } from "../lib/rank";
import { track } from "../lib/events";
import { recentSearches, rememberSearch, clearRecentSearches } from "../lib/search-history";
import { categories } from "../lib/topics";

const base=import.meta.env.BASE_URL;
const groups={
  answer:"Answers", guide:"Guides", tool:"Tools", relation:"Connections", troop:"Troops", settlement:"Settlements",
  building:"Buildings", resource:"Resources", system:"Systems", wiki:"Wiki", item:"Items", character:"Characters",
  quest:"Quests", location:"Locations", skill:"Skills"
};
const group = ({kind}:Hit) => groups[kind || "guide"];
const entity = new Set(["troop","building","settlement","character","location","item","resource","skill","system"]);
const local = (v:unknown) => typeof v==="string" && v.startsWith("/") && !/^\/[\/\\]/.test(v) && !/[\x00-\x1f]/.test(v);
let pending: Promise<Hit[]> | undefined;
let index: Hit[] | undefined;
function loadIndex() {
  return pending ??= fetch(base+"search-index.json").then(async response=>{
    if (!response.ok) throw Error("Index unavailable");
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length || !rows.every(r=>r && local(r.url) &&
      (!r.image || local(r.image)) && (!r.source || local(r.source)) &&
      typeof r.title==="string" && typeof r.description==="string" && typeof r.category==="string" &&
      Array.isArray(r.keywords) && r.keywords.every((v:unknown)=>typeof v==="string") &&
      (!r.chain || Array.isArray(r.chain) && r.chain.every((v:unknown)=>typeof v==="string")) &&
      (!r.kind || Object.hasOwn(groups,r.kind)))) throw Error("Invalid search index");
    return index=rows as Hit[];
  }).catch(error=>{pending=undefined;throw error});
}

function el<K extends keyof HTMLElementTagNameMap>(name:K, className="", text="") {
  const out=document.createElement(name);
  if (className) out.className=className;
  if (text) out.textContent=text;
  return out;
}
function highlight(target:HTMLElement, value:string, term:string) {
  const start=value.toLowerCase().indexOf(term.toLowerCase());
  if (start<0) { target.textContent=value;return; }
  target.append(value.slice(0,start),el("mark","",value.slice(start,start+term.length)),value.slice(start+term.length));
}
function illustration(hit:Hit) {
  const art=el("span","finder-art");
  art.setAttribute("aria-hidden","true");
  if (hit.kind==="tool") {
    const icon=el("span","pay-art");
    icon.style.setProperty("--items","url("+base+"images/pay-items.png)");
    icon.style.setProperty("--pos",hit.id==="ledger"?"4.16667%":"12.5%");
    art.append(icon);
  } else if (hit.image) {
    const img=new Image(100,80);
    img.alt="";
    img.loading="lazy";
    img.onerror=()=>{art.textContent=hit.title[0];};
    img.src=hit.image;
    art.append(img);
  } else art.textContent=hit.title[0];
  return art;
}
function action(hit: Hit) {
  if (hit.kind==="tool") return hit.id==="payroll"?"Open planner":"Open ledger";
  if (hit.kind==="wiki") return "Open Wiki";
  if (hit.kind==="answer" || hit.kind==="quest") return "View steps";
  if (hit.kind==="character") return "See example";
  if (hit.kind==="skill") return "View skill";
  return hit.url.includes("/wiki/")?"View entry":"Read guide";
}
function label(hit:Hit) {
  const type = hit.kind || "guide";
  if (type==="character") return "Example soldier";
  if (type==="relation" && hit.keywords.includes("upgrades to")) return "Upgrade route";
  if (group(hit).toLowerCase()===hit.category.toLowerCase() || type==="wiki") return type;
  return type+" · "+hit.category;
}

export function mount(root:HTMLElement) {
  const input=root.querySelector("input")!;
  const dialog=root.closest("dialog");
  const panel=root.querySelector<HTMLElement>("[data-search-panel]")!;
  const status=panel.querySelector<HTMLElement>("[data-search-status]")!;
  const clear=root.querySelector<HTMLButtonElement>(".finder-clear")!;
  const filter=panel.querySelector("select")!;
  const list=panel.querySelector("ul")!;
  const more=panel.querySelector<HTMLButtonElement>(".finder-more")!;
  const all=panel.querySelector<HTMLAnchorElement>(".finder-all")!;
  const help=panel.querySelector<HTMLElement>(".finder-help")!;
  const retry=help.querySelector<HTMLButtonElement>(".finder-retry")!;
  const suggest=panel.querySelector<HTMLElement>(".completions")!;
  const popular=root.querySelector<HTMLElement>("[data-suggestions]");
  const fullPage=!!root.closest(".finder-page");
  const pageSize=4;
  const historyPanel=el("section","finder-history");
  historyPanel.hidden=true;
  historyPanel.setAttribute("aria-label","Recent searches on this device");
  (popular || input.form!).after(historyPanel);
  function hideHistory() { historyPanel.hidden=true; }
  function showHistory() {
    const terms=recentSearches();
    if (input.value.trim() || !terms.length || (dialog && !dialog.open)) { hideHistory(); return; }
    historyPanel.replaceChildren();
    const head=el("div","finder-history-head");
    head.append(el("strong","","Recent searches"));
    const erase=el("button","finder-history-clear","Clear history");
    erase.type="button";
    erase.addEventListener("click",()=>{
      clearRecentSearches(); hideHistory(); input.focus({preventScroll:true});
    });
    head.append(erase); historyPanel.append(head);
    const recent=el("div","finder-history-items");
    for (const value of terms) {
      const button=el("button","finder-history-term",value);
      button.type="button";
      button.addEventListener("click",()=>{
        input.value=value; rememberSearch(value); input.focus({preventScroll:true}); void run();
      });
      recent.append(button);
    }
    historyPanel.append(recent); historyPanel.hidden=false;
  }
  root.addEventListener("focusout",()=>setTimeout(()=>{
    if (!root.contains(document.activeElement)) hideHistory();
  },0));
  input.addEventListener("pointerdown",()=>{ if (!input.value.trim()) showHistory(); });

  let active=-1, ticket=0, timer=0;
  let term="", searchId="", reported=false, waitingForEnter=false;
  let hits: Hit[]=[], links: HTMLAnchorElement[]=[];
  if (root.hasAttribute("data-mixed")) {
    const nav=el("nav");
    nav.setAttribute("aria-label","Browse Wiki by topic");
    for (const [id,name] of categories) {
      const link=el("a","",name+" →");
      link.href=base+"wiki/#"+id;
      nav.append(link);
    }
    help.append(nav);
  }

  function resetList() {
    list.replaceChildren();
    links=[];
    active=-1;
    input.removeAttribute("aria-activedescendant");
  }
  function close() {
    hideHistory();
    ++ticket;
    clearTimeout(timer);
    root.removeAttribute("aria-busy");
    if (popular) popular.hidden=false;
    panel.hidden=filter.hidden=help.hidden=more.hidden=all.hidden=retry.hidden=suggest.hidden=true;
    input.setAttribute("aria-expanded","false");
    status.textContent="";
    resetList();
    hits=[];
  }
  function reset() {
    waitingForEnter=false;
    input.value=term=searchId="";
    clear.hidden=true;
    close();
    if (fullPage && location.search) history.replaceState(history.state,"",location.pathname);
    if (input===document.activeElement && (!dialog || dialog.open)) showHistory();
  }
  function select(i:number,scroll=true) {
    if (active>=0) links[active]?.setAttribute("aria-selected","false");
    active=i;
    const link=links[i];
    link.setAttribute("aria-selected","true");
    input.setAttribute("aria-activedescendant",link.id);
    if (scroll) link.scrollIntoView({block:"nearest",behavior:"instant"});
  }
  // A paused query or a result activation counts once. Paging and filtering keep the same search ID.
  function report() {
    if (!term || reported || !searchId) return;
    reported=true;
    const params={search_term:term, result_count:hits.length, search_id:searchId, origin:dialog?"header":fullPage?"search":"inline"};
    track("view_search_results",params);
    if (!hits.length) track("zero_result",params);
  }
  function follow(link:HTMLAnchorElement, hit:Hit) {
    link.addEventListener("click", event=>{
      rememberSearch(term);
      report();
      track("card_click",{search_term:term,search_id:searchId,result_count:hits.length,
        item_id:hit.id || hit.url,content_type:hit.kind || "guide",target_url:link.getAttribute("href")!});
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!dialog && link.pathname!==location.pathname) {
        history.replaceState({...history.state,finder:{query:term,type:filter.value,searchId}},"");
      }
      if (dialog) dialog.close();
      else if (!fullPage) close();
    });
  }
  function result(hit:Hit) {
    const row=el("li"), link=el("a","finder-result");
    const type=hit.kind || "guide";
    row.dataset.kind=type;
    row.setAttribute("role","presentation");
    link.href=hit.url;
    const i=links.length;
    link.id=list.id+"-"+i;
    link.tabIndex=-1;
    link.setAttribute("role","option");
    link.setAttribute("aria-selected","false");
    link.addEventListener("pointermove",event=>{
      if (event.pointerType==="mouse" && active!==i) select(i,false);
    });
    if (type!=="relation" && type!=="answer") link.append(illustration(hit));
    const promotion=hit.chain && hit.keywords.includes("upgrades to");
    const heading=el("strong");
    highlight(heading,promotion?hit.chain!.join(" → "):hit.title,term);
    const kind=el("small","",label(hit));
    if (hit.review) kind.append(" · Check in game");
    link.append(kind,heading);
    if (!promotion) link.append(el("span","finder-answer",hit.description));
    link.append(el("span","finder-action",action(hit)+" →"));
    follow(link,hit);
    row.append(link);
    if (hit.source && entity.has(type)) {
      const source=el("a","finder-source","View guide →");
      source.href=hit.source;
      source.setAttribute("aria-label",hit.title+" guide");
      follow(source,hit);
      row.append(source);
    }
    links.push(link);
    list.append(row);
  }
  function show(append=false) {
    const rows=hits.filter(r=>!filter.value || filter.value===group(r));
    if (!append) {
      resetList();
      panel.scrollTop=0;
    }
    const start=links.length;
    rows.slice(start,start+pageSize).forEach(result);
    more.hidden=rows.length<=links.length;
    more.textContent="Show more ("+(rows.length-links.length)+")";
    status.textContent=rows.length+(rows.length===1?" result":" results")+" for “"+term+"”";
    input.setAttribute("aria-expanded",String(!!links.length));
    if (append) {
      input.focus({preventScroll:true});
      select(start);
    }
  }
  function completions() {
    suggest.replaceChildren();
    if (term.length<2 || !hits.length) return;
    const lower=term.toLowerCase();
    const seen=new Set<string>();
    for (const hit of hits) {
      const candidate=[hit.title,...hit.keywords].find(text=>text.length>term.length &&
        text.length<=44 && text.toLowerCase().startsWith(lower) && !seen.has(text.toLowerCase()));
      if (!candidate || candidate.toLowerCase()===lower+"s") continue;
      const button=el("button","",candidate);
      button.type="button";
      button.addEventListener("click",()=>{
        input.value=candidate;
        rememberSearch(candidate);
        input.focus({preventScroll:true});
        void run();
      });
      suggest.append(button);
      seen.add(candidate.toLowerCase());
      if (seen.size===3) break;
    }
    for (const candidate of correctionSuggestions(hits,term)) {
      if (seen.size===3 || seen.has(candidate.toLowerCase())) continue;
      const button=el("button","finder-correction",candidate);
      button.type="button";
      button.setAttribute("aria-label","Search instead for "+candidate);
      button.addEventListener("click",()=>{
        input.value=candidate; rememberSearch(candidate); input.focus({preventScroll:true}); void run();
      });
      suggest.append(button); seen.add(candidate.toLowerCase());
    }
    suggest.hidden=!seen.size;
  }
  function fallback(message:string,error=false) {
    panel.hidden=help.hidden=false;
    retry.hidden=!error;
    if (popular) popular.hidden=false;
    status.textContent=message;
  }

  async function run(type="",restore=false) {
    close();
    const request=ticket;
    const query=input.value.trim();
    clear.hidden=!input.value;
    if (term!==query) { term=query; reported=false;searchId=""; }
    if (popular) popular.hidden=!!query;
    if (dialog && !dialog.open) return;
    if (!index) {
      root.setAttribute("aria-busy","true");
      const delay=window.setTimeout(()=>{
        if (!query || request!==ticket) return;
        panel.hidden=false;
        status.textContent="Searching…";
      },125);
      try { await loadIndex(); }
      catch {
        if (request===ticket) {
          waitingForEnter=false;
          fallback("Search couldn't load. Check your connection.",true);
        }
        return;
      } finally {
        clearTimeout(delay);
        if (request===ticket) root.removeAttribute("aria-busy");
      }
    }
    if (!query || request!==ticket || !index) {
      if (!query && request===ticket && input===document.activeElement) showHistory();
      return;
    }
    hits=rank(index,query);
    if (!searchId) searchId=crypto.randomUUID?.() || Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
    if (restore) reported=true;
    timer=window.setTimeout(report,750);
    if (!hits.length) {
      waitingForEnter=false;
      fallback("No matching results for “"+query+"”. Try a shorter term or browse by topic.");
    } else {
      const types=[...new Set(hits.map(group))];
      filter.replaceChildren(new Option("All types",""), ...types.map(t=>new Option(t+" ("+hits.filter(h=>group(h)===t).length+")",t)));
      filter.hidden=types.length<2;
      if (types.includes(type)) filter.value=type;
      all.hidden=fullPage || hits.length<=pageSize;
      all.href=base+"search/?q="+encodeURIComponent(query);
      completions();
      panel.hidden=false;
      show();
      if (waitingForEnter) {
        waitingForEnter=false;
        links[0]?.click();
        return;
      }
    }
    if (!dialog && !fullPage && !restore) {
      const view=window.visualViewport;
      if (input.getBoundingClientRect().bottom>(view ? view.height+view.offsetTop : innerHeight)*.55)
        root.scrollIntoView({block:"start",behavior:"instant"});
    }
  }

  root.addEventListener("finder:reset",reset);
  dialog?.addEventListener("finder:close",reset);
  retry.addEventListener("click",()=>{input.focus({preventScroll:true});void run();});
  more.addEventListener("click",()=>show(true));
  filter.addEventListener("change",()=>show());
  input.addEventListener("input",e=>{
    if ((e as InputEvent).isComposing) return;
    waitingForEnter=false;
    if (fullPage && location.search) history.replaceState(history.state,"",location.pathname);
    void run();
  });
  input.addEventListener("focus",()=>{ if (!input.value.trim()) showHistory(); if (panel.hidden && (!index || input.value)) void run(); });
  input.addEventListener("click",()=>{ if (!input.value.trim()) showHistory(); if (panel.hidden && input.value) void run(); });
  input.form!.addEventListener("submit",event=>{
    event.preventDefault();
    rememberSearch(input.value);
    if (links.length) links[Math.max(0,active)].click();
    else if (input.value.trim()) { waitingForEnter=true;void run(); }
  });
  root.addEventListener("keydown",event=>{
    if (event.isComposing) return;
    if (event.key==="Escape") {
      event.preventDefault();
      if (dialog) dialog.close();
      else {reset();input.focus({preventScroll:true});hideHistory();}
    } else if (event.key==="ArrowDown" && event.target===input && !historyPanel.hidden) {
      event.preventDefault();
      historyPanel.querySelector<HTMLButtonElement>(".finder-history-term")?.focus({preventScroll:true});
    } else if (["ArrowDown","ArrowUp"].includes(event.key) && historyPanel.contains(document.activeElement)) {
      event.preventDefault();
      const buttons=Array.from(historyPanel.querySelectorAll<HTMLButtonElement>("button"));
      const at=buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next=event.key==="ArrowDown"?at+1:at-1;
      if (next<0 || next>=buttons.length) input.focus({preventScroll:true});
      else buttons[next].focus({preventScroll:true});
    } else if (event.target===input && links.length) {
      if (event.key==="Enter") {
        event.preventDefault();
        links[Math.max(0,active)].click();
      } else if (["ArrowDown","ArrowUp"].includes(event.key)) {
        event.preventDefault();
        const next=event.key==="ArrowDown"?active+1:active<=0?links.length-1:active-1;
        select(next%links.length);
      }
    }
  });
  if (!fullPage && !dialog) {
    // A pointer press must not move a tool button before its click fires.
    document.addEventListener("click",e=>{
      if (!e.composedPath().includes(root)) { if (!panel.hidden) reset(); hideHistory(); }
    });
  }
  const saved=!dialog && history.state?.finder;
  waitingForEnter=root.dataset.submit==="true";
  delete root.dataset.submit;
  if (saved?.query) {
    history.replaceState({...history.state,finder:null},"");
    term=input.value=saved.query;
    searchId=saved.searchId;
    void run(saved.type,true);
  } else if (input.value || input===document.activeElement) void run();
  else root.removeAttribute("aria-busy");
}
