import GithubSlugger from "github-slugger";

export interface TocItem {
  depth: 2 | 3;
  text: string;
  id: string;
}

export interface GuideSection {
  heading: string;
  text: string;
}

const IMAGE_TODO = /\[IMAGE_TODO:\s*([^\]]+)\]/g;

function stripInline(markdown: string): string {
  return markdown
    .replace(/\[IMAGE_TODO:\s*[^\]]+\]/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function walkLines(markdown: string): string[] {
  return markdown.replace(/\r\n/g, "\n").split("\n");
}

/** Headings outside fenced code blocks. Matches rehype-slug / github-slugger. */
export function extractToc(markdown: string): TocItem[] {
  const slugger = new GithubSlugger();
  const toc: TocItem[] = [];
  let fence = false;
  for (const line of walkLines(markdown)) {
    if (/^\s*```/.test(line)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    const match = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const depth = match[1].length as 2 | 3;
    const text = stripInline(match[2]);
    if (!text) continue;
    toc.push({ depth, text, id: slugger.slug(text) });
  }
  return toc;
}

function sections(markdown: string): Array<{ level: number; heading: string; body: string }> {
  const lines = walkLines(markdown);
  const found: Array<{ level: number; heading: string; bodyLines: string[] }> = [];
  let fence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      fence = !fence;
      if (found.length) found[found.length - 1].bodyLines.push(line);
      continue;
    }
    const match = !fence ? /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line) : null;
    if (match) {
      found.push({
        level: match[1].length,
        heading: stripInline(match[2]),
        bodyLines: [],
      });
      continue;
    }
    if (found.length) found[found.length - 1].bodyLines.push(line);
  }
  return found.map((section) => ({
    level: section.level,
    heading: section.heading,
    body: stripInline(section.bodyLines.join(" ")),
  }));
}

/** `### Step N:` blocks become HowTo steps. */
export function extractSteps(markdown: string): GuideSection[] {
  const steps: GuideSection[] = [];
  for (const section of sections(markdown)) {
    if (section.level !== 3) continue;
    if (!/^Step\s+\d+\s*:/i.test(section.heading)) continue;
    if (!section.body) continue;
    steps.push({ heading: section.heading, text: section.body });
  }
  return steps;
}

/** Questions under `## Frequently Asked Questions`. */
export function extractFaqs(markdown: string): GuideSection[] {
  const all = sections(markdown);
  const start = all.findIndex(
    (section) => section.level === 2 && /^frequently asked questions$/i.test(section.heading),
  );
  if (start === -1) return [];
  const faqs: GuideSection[] = [];
  for (let i = start + 1; i < all.length; i += 1) {
    const section = all[i];
    if (section.level <= 2) break;
    if (section.level === 3 && section.body) {
      faqs.push({ heading: section.heading, text: section.body });
    }
  }
  return faqs;
}

/** First body paragraph, used when a guide has no `quickAnswer` field. */
export function firstParagraph(markdown: string): string {
  let fence = false;
  const buffer: string[] = [];
  for (const line of walkLines(markdown)) {
    if (/^\s*```/.test(line)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    if (!line.trim()) {
      if (buffer.length) break;
      continue;
    }
    if (/^#{1,6}\s/.test(line) || /^\|/.test(line) || /^\[IMAGE_TODO:/.test(line.trim())) {
      if (buffer.length) break;
      continue;
    }
    buffer.push(line.trim());
  }
  return stripInline(buffer.join(" "));
}

export function listImageTodos(markdown: string): string[] {
  return [...markdown.matchAll(IMAGE_TODO)].map((match) => match[1].trim());
}

/** Escape text, then turn **bold** markers into <strong>. */
export function inlineMarkdownToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
