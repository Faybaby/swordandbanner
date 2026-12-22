export {};

// The head script resolves the initial palette before the browser paints.
const root = document.documentElement;
const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
const system = matchMedia("(prefers-color-scheme: dark)");
const key = "sb-theme";
const legacy = "sb-reading-theme";
type Theme = "light" | "dark";
let choice: Theme | undefined;

function render() {
  const theme = choice ?? (system.matches ? "dark" : "light");
  root.dataset.theme = root.style.colorScheme = theme;
  meta.content = meta.dataset[theme]!;
  const dark = theme === "dark";
  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.setAttribute("aria-label", dark ? "Switch to day theme" : "Switch to night theme");
    button.setAttribute("aria-pressed", String(dark));
  });
}

function restore() {
  try {
    const stored = localStorage.getItem(key);
    const saved = [stored, localStorage.getItem(legacy)];
    choice = saved.find((value): value is Theme => value === "dark" || value === "light");
    if (choice && choice !== stored) localStorage.setItem(key, choice);
  } catch { /* Retain the current tab's choice if storage is restricted. */ }
  render();
}

function toggle() {
  choice = root.dataset.theme === "light" ? "dark" : "light";
  try {
    localStorage.setItem(key, choice);
    localStorage.setItem(legacy, choice);
  } catch { /* Theme selection still works in this tab. */ }
  render();
}

restore();
system.addEventListener?.("change", () => { if (!choice) render(); });
window.addEventListener("pageshow", event => { if (event.persisted) restore(); });
window.addEventListener("storage", event => {
  if (event.key === null || event.key === key || event.key === legacy) restore();
});
document.addEventListener("click", event => {
  if (!(event.target instanceof Element && event.target.closest("[data-theme-toggle]"))) return;
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(toggle);
  } else {
    toggle();
  }
});
