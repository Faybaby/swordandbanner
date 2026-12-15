// Inspect the HTML already downloaded by the monitor. Never fetch a discovered link.
function* anchors(node) {
  if (node.tagName === 'a') yield node;
  for (const child of node.childNodes ?? []) yield* anchors(child);
}

export function navigation(document, pageUrl) {
  const { origin } = new URL(pageUrl);
  const aliases = new Set(), guides = new Set();
  for (const a of anchors(document)) {
    const href = a.attrs.find(attr => attr.name === 'href')?.value;
    if (!href || href.startsWith('#')) continue;
    const url = new URL(href, pageUrl);
    if (url.origin !== origin) continue;
    const path = decodeURIComponent(url.pathname);
    const directory = path.replace(/\/index\.html$/, '/');
    if (path !== directory) aliases.add(path);
    if (/^\/guides\/[^/]+\/$/.test(directory)) guides.add(directory);
  }
  return { indexLinks: [...aliases].sort(), guideTargets: [...guides].sort() };
}
