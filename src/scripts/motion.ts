// Content stays visible without JS, when motion is reduced, and while the page loads.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const easing = "cubic-bezier(.2,.78,.24,1)";
const entrances = new Map<Element, Animation>();

export function reveal(elements: Iterable<Element>) {
  if (reduced.matches || !Element.prototype.animate) return;
  let delay = 0;
  for (const item of elements) {
    entrances.get(item)?.cancel();
    const animation = item.animate(
      [{ opacity: .52, translate: "0 12px" }, { opacity: 1, translate: "0 0" }],
      { duration: 350, delay, easing, fill: "backwards" }
    );
    entrances.set(item, animation);
    const clear = () => {
      if (entrances.get(item) === animation) entrances.delete(item);
    };
    animation.onfinish = animation.oncancel = clear;
    delay = Math.min(delay + 45, 135);
  }
}

export function initMotion() {
  const banner = document.querySelector<HTMLElement>(".campaign");
  const art = banner?.querySelectorAll<HTMLElement>("picture img");
  const pointer = matchMedia("(hover: hover) and (pointer: fine) and (min-width: 761px)");
  function center() {
    art?.forEach(layer => layer.style.removeProperty("translate"));
  }
  if (banner && art) {
    banner.addEventListener("pointermove", event => {
      if (reduced.matches || !pointer.matches || event.pointerType === "touch") return;
      const rect = banner.getBoundingClientRect();
      const x = .5 - (event.clientX - rect.left) / rect.width;
      const y = .5 - (event.clientY - rect.top) / rect.height;
      art.forEach(layer => layer.style.translate = `${x * 14}px ${y * 10}px`);
    });
    banner.addEventListener("pointerleave", center);
    pointer.addEventListener("change", center);
  }

  // Observe once. Never leave cards hidden while waiting for the observer.
  if ("IntersectionObserver" in window) {
    const incoming = new IntersectionObserver(entries => {
      const items = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
      items.forEach(item => incoming.unobserve(item));
      reveal(items);
    });
    document.querySelectorAll(".guide-card").forEach(card => {
      const box = card.getBoundingClientRect();
      if (box.top >= innerHeight || box.bottom < 0 || box.left >= innerWidth) incoming.observe(card);
    });
  }

  // Clip the ink to the control, never the focus outline. No layout changes on press.
  document.addEventListener("pointerdown", event => {
    if (reduced.matches || event.button !== 0 || !event.isPrimary || !Element.prototype.animate) return;
    const button = (event.target as Element).closest<HTMLElement>(".campaign-actions .btn, .catalog-topics .cat-chip");
    if (!button) return;
    const bounds = button.getBoundingClientRect();
    const ink = document.createElement("span");
    ink.setAttribute("aria-hidden", "true");
    ink.className = "press-ink";
    const origin = `${event.clientX - bounds.left}px ${event.clientY - bounds.top}px`;
    button.append(ink);
    const wave = ink.animate(
      [
        { clipPath: `circle(0 at ${origin})`, opacity: .28 },
        { clipPath: `circle(${Math.hypot(bounds.width, bounds.height)}px at ${origin})`, opacity: 0 }
      ],
      { duration: 440, easing: "ease-out" }
    );
    wave.onfinish = wave.oncancel = () => ink.remove();
  });

  reduced.addEventListener("change", () => {
    center();
    entrances.forEach(animation => animation.cancel());
    document.querySelectorAll(".press-ink").forEach(ink => ink.remove());
  });
}
