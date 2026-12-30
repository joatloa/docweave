import type { Manifest, ManifestItem } from "@docweave/core";
import type { FinishedPage } from "@docweave/plugin";
import { encodePath, htmlFile, markdownFile } from "./urls.js";

/**
 * Writes llms.txt, an index of the site for AI tools, following version 2.1 of
 * https://llmstxt.org. Links are relative, so the file is right wherever the
 * site is hosted. If the site's address is known, a "Base URL" line keeps the
 * links working when the file is read somewhere else.
 *
 * It is made from the manifest, which has no private or unlisted pages.
 */
export function createLlmsText(manifest: Manifest, description: string | undefined, url: string | undefined, pages: readonly FinishedPage[]): string {
  const pageByRoute = new Map(pages.map((page) => [page.route, page]));
  // Sections with the same title are one section, and empty ones are left out.
  const sections = new Map<string, string[]>();

  function add(items: readonly ManifestItem[], section: string, isTop: boolean): void {
    for (const item of items) {
      if ("items" in item) {
        // Folders at the top of a tab are sections. Deeper ones belong to them.
        add(item.items, isTop ? item.title : section, false);
        continue;
      }
      const page = pageByRoute.get(item.route);
      if (!page) continue;
      const link = page.markdown === undefined ? htmlFile(page.route).replace(/index\.html$/, "") || "./" : markdownFile(page.route);
      const note = page.description === undefined ? "" : `: ${oneLine(page.description)}`;
      const lines = sections.get(section) ?? [];
      lines.push(`- [${oneLine(page.title).replace(/[[\]\\]/g, "\\$&")}](${encodePath(link).replace(/[()]/g, (character) => (character === "(" ? "%28" : "%29"))})${note}`);
      sections.set(section, lines);
    }
  }
  for (const tab of manifest.tabs) add(tab.items, tab.label, true);

  const parts = [
    `# ${oneLine(manifest.name)}`,
    description !== undefined && `> ${oneLine(description)}`,
    url !== undefined && `Base URL: ${url.replace(/\/*$/, "/")}`,
    ...[...sections].map(([title, lines]) => `## ${oneLine(title)}\n\n${lines.join("\n")}`),
  ];
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
