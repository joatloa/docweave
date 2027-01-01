import {
  type Block,
  type Page,
  type SearchSection,
  htmlFile,
  markdownFile,
  notFoundPage,
  omitUndefined,
  rootFrom,
} from "@docweave/core";
import type { FinishedPage, SearchEntry } from "@docweave/plugin";
import { type SiteContext, renderDocument, renderPage } from "@docweave/renderer";
import type { OutputFiles } from "./write.js";

type SettledReference = Awaited<ReturnType<typeof import("../reference.js").settleReference>>;

/** A page that is in the output, and the words on it. */
export interface DrawnPage {
  page: Page;
  sections: SearchSection[];
}

/** Adds the HTML of every page, and the source of those written in Markdown. */
export async function renderPages(files: OutputFiles, context: SiteContext, isPreview = false, reference?: SettledReference): Promise<DrawnPage[]> {
  const draw = async (page: Page, path: string, root: string): Promise<DrawnPage> => {
    const pageContext = { ...context, page, root };
    const rendered = await renderPage(pageContext);
    files.set(path, renderDocument(pageContext, rendered));
    return { page, sections: rendered.sections };
  };

  // Pages of the API reference list where their symbols are mentioned, which is known once all others are drawn.
  const isWritten = ({ symbol }: Page) => symbol === undefined;
  const { pages } = context.site;
  const drawn: DrawnPage[] = [];
  let isReady = false;
  for (const page of [...pages.filter(isWritten), ...pages.filter((page) => !isWritten(page))]) {
    if (!isWritten(page) && !isReady) reference?.addMentions(context.references.mentions);
    isReady ||= !isWritten(page);
    drawn.push(await draw(page, htmlFile(page.route), rootFrom(page.route)));
    if (page.markdown !== undefined) files.set(markdownFile(page.route), page.markdown);
  }

  // Hosts show this page at any depth, so its links can't be relative.
  // A preview is always at the root, wherever the site will be published.
  const { url } = context.site.config;
  await draw(notFoundPage(), "404.html", url === undefined || isPreview ? "/" : `${new URL(url).pathname.replace(/\/+$/, "")}/`);
  return drawn;
}

/** The Markdown in all pages, which is where code to highlight can be. */
export function markdownSources(pages: readonly Page[]): string[] {
  const sourcesIn = (blocks: readonly Block[]): string[] =>
    blocks.flatMap((block) => (block.kind === "markdown" ? [block.source] : sourcesIn(block.children)));
  return pages.flatMap(({ contents }) => sourcesIn(contents));
}

// ----- What the pages say, for search and plugins. Generated pages have nothing of their own

export function searchEntries(pages: readonly DrawnPage[]): SearchEntry[] {
  return pages
    .filter(({ page }) => !page.isGenerated && page.isListed)
    .flatMap(({ page, sections }) =>
      withDescription(page, sections)
        .filter(({ id, text }) => id !== undefined || text !== "" || page.symbol)
        .map(({ id, heading, text, symbol = id === undefined ? page.symbol?.kind : undefined }) => omitUndefined({ route: page.route, page: page.title, library: page.library || undefined, id, heading, symbol, text })),
    );
}

/** The description is on the page too, above its text. Only landing pages don't show it. */
function withDescription({ description, template }: Page, [first, ...others]: SearchSection[]): SearchSection[] {
  if (!first || description === undefined || template === "landing") return first ? [first, ...others] : [];
  return [{ ...first, text: `${description.replace(/\s+/g, " ").trim()}\n${first.text}`.trim() }, ...others];
}

export function finishedPages(pages: readonly DrawnPage[]): FinishedPage[] {
  return pages
    .filter(({ page }) => !page.isGenerated)
    .map(({ page: { file, library, route, title, description, markdown }, sections }) => {
      const lines = sections.map(({ heading, text }) => `${heading} ${text}`.trim()).filter(Boolean);
      return omitUndefined({ file, library: library || undefined, route, title, description, markdown, text: lines.join("\n") });
    });
}
