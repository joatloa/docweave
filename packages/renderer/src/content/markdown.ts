import { parseFenceInfo } from "@docweave/core";
import MarkdownIt, { type Token } from "markdown-it";
import { escapeHtml } from "../drawing/escape.js";
import { uiIcon } from "../drawing/icons.js";

export interface TocEntry {
  id: string;
  level: 2 | 3;
  text: string;
}

/** One searchable part of a page: a heading and the text under it. */
export interface SearchSection {
  /** Missing for the text above the first heading. */
  id?: string;
  heading: string;
  text: string;
}

export interface MarkdownRenderer {
  render(source: string): string;
  /** Draws a code block and makes it searchable. */
  renderCode(code: string, language: string, title?: string): string;
  readonly toc: TocEntry[];
  readonly sections: SearchSection[];
  /** Makes text that a component draws itself searchable. */
  addText(text: string): void;
  /** Adds a heading that a component draws itself, and returns its ID. */
  addHeading(text: string, level: 2 | 3): string;
}

/** Table cells with more characters than this keep a readable minimum width. */
const LONG_CELL = 24;

/** Returns a Markdown renderer for one page. Heading IDs are unique across its calls. */
export function createMarkdown(
  resolve: (href: string) => string,
  highlight: (code: string, language: string) => string | undefined,
): MarkdownRenderer {
  const toc: TocEntry[] = [];
  const sections: SearchSection[] = [{ heading: "", text: "" }];
  // Raw HTML is shown as text: components are the way to add structure.
  const markdown = new MarkdownIt({ html: false, linkify: true });
  const usedIds = new Set<string>();

  markdown.core.ruler.push("docweave", (state) => {
    state.tokens.forEach((token, index) => {
      if (token.type === "heading_open") {
        const text = plainText(state.tokens[index + 1]);
        const isInToc = token.tag === "h2" || token.tag === "h3";
        token.attrSet("id", isInToc ? addHeading(text, token.tag === "h2" ? 2 : 3) : startSection(text));
      } else if (token.type === "inline" && state.tokens[index - 1]?.type !== "heading_open") {
        addText(plainText(token));
      } else if (token.type === "fence" || token.type === "code_block") {
        addText(token.content);
      }
      if (/^t[hd]_open$/.test(token.type) && plainText(state.tokens[index + 1]).length > LONG_CELL) token.attrJoin("class", "dw-long");
      for (const child of token.children ?? []) {
        const attribute = child.type === "link_open" ? "href" : child.type === "image" ? "src" : undefined;
        const value = attribute && child.attrGet(attribute);
        if (attribute && value) child.attrSet(attribute, resolve(String(value)));
      }
    });
  });

  markdown.renderer.rules.fence = (tokens, index) => {
    const { info, content } = tokens[index]!;
    const { language, title } = parseFenceInfo(info);
    return drawCode(content, language, title);
  };

  function drawCode(content: string, language: string, title?: string): string {
    const copy = `<button type="button" class="dw-copy" data-copy="code" aria-label="Copy code">${uiIcon("copy")}${uiIcon("check")}</button>`;
    const caption = title === undefined ? "" : `<figcaption>${escapeHtml(title)}</figcaption>`;
    return `<figure class="dw-code">${caption}${copy}<pre tabindex="0"><code>${highlight(content, language) ?? escapeHtml(content)}</code></pre></figure>\n`;
  }

  // The wrapper scrolls instead of the table, so the table can fill the width.
  markdown.renderer.rules.table_open = () => '<div class="dw-table" role="region" aria-label="Table" tabindex="0"><table>\n';
  markdown.renderer.rules.table_close = () => "</table></div>\n";

  function addHeading(text: string, level: 2 | 3): string {
    const id = startSection(text);
    toc.push({ id, level, text });
    return id;
  }

  function startSection(heading: string): string {
    const id = uniqueId(heading);
    sections.push({ id, heading, text: "" });
    return id;
  }

  function addText(text: string): void {
    const section = sections.at(-1)!;
    section.text = `${section.text} ${text}`.replace(/\s+/g, " ").trim();
  }

  function uniqueId(text: string): string {
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
    let id = base;
    for (let count = 2; usedIds.has(id); count++) id = `${base}-${count}`;
    usedIds.add(id);
    return id;
  }

  function renderCode(code: string, language: string, title?: string): string {
    addText(code);
    return drawCode(code, language, title);
  }

  return { render: (source) => markdown.render(source), renderCode, toc, sections, addHeading, addText };
}

function plainText(token: Token | undefined): string {
  return (token?.children ?? [])
    .map(({ type, content }) => (type === "text" || type === "code_inline" ? content : type.endsWith("break") ? " " : ""))
    .join("");
}
