import { encodePath, htmlFile, markdownFile } from "@docweave/core";
import type { FinishedPage, NavigationItem, SiteView } from "@docweave/plugin";

/**
 * Writes llms.txt, an index of the site for AI tools, following version 2.1 of
 * https://llmstxt.org. Links are relative, so the file is right wherever the
 * site is hosted. If the site's address is known, a "Base URL" line keeps the
 * links working when the file is read somewhere else.
 *
 * It is made from the navigation, which has no private or unlisted pages.
 */
export function createLlmsText(site: SiteView, pages: readonly FinishedPage[]): string {
  const { name, description, url, navigation, libraries = [] } = site;
  const pageByRoute = new Map(pages.map((page) => [page.route, page]));
  // Sections with the same title are one section, and empty ones are left out.
  const sections = new Map<string, string[]>();

  function addItems(items: readonly NavigationItem[], section: string, isTop: boolean): void {
    for (const item of items) {
      if ("items" in item) {
        // Folders at the top of a tab are sections. Deeper ones belong to them.
        addItems(item.items, isTop ? item.title : section, false);
        continue;
      }
      const page = pageByRoute.get(item.route);
      if (page) sections.set(section, [...(sections.get(section) ?? []), toLine(page)]);
    }
  }
  for (const { label, items } of navigation) addItems(items, label, true);
  // A section has no room for a folder's library, so all pages of a library are in one.
  for (const library of libraries) {
    for (const { items } of library.navigation) addItems(items, library.name, false);
  }

  const parts = [
    `# ${oneLine(name)}`,
    description !== undefined && `> ${oneLine(description)}`,
    url !== undefined && `Base URL: ${url.replace(/\/*$/, "/")}`,
    ...[...sections].map(([title, lines]) => `## ${oneLine(title)}\n\n${lines.join("\n")}`),
  ];
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

function toLine({ route, title, description, markdown }: FinishedPage): string {
  const file = markdown === undefined ? htmlFile(route).replace(/index\.html$/, "") || "./" : markdownFile(route);
  // Parentheses would end the link early.
  const address = encodePath(file).replaceAll("(", "%28").replaceAll(")", "%29");
  const name = oneLine(title).replace(/[[\]\\]/g, "\\$&");
  return `- [${name}](${address})${description === undefined ? "" : `: ${oneLine(description)}`}`;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
