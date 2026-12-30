import { type Html, html, raw } from "@docweave/plugin";
import MarkdownIt, { type Token } from "markdown-it";
import type { RenderContext } from "../drawing/context.js";
import { uiIcon } from "../drawing/icons.js";
import { linkTo } from "../drawing/links.js";
import type { Outline } from "./outline.js";

export interface MarkdownRenderer {
  render(source: string): Html;
  /** Draws a code block and makes it searchable. */
  renderCode(code: string, language: string, title?: string): Html;
}

/** Table cells with more characters than this keep a readable minimum width. */
const LONG_CELL = 24;

/** Returns a Markdown renderer for one page. It adds the headings and text it finds to `outline`. */
export function createMarkdown(context: RenderContext, outline: Outline): MarkdownRenderer {
  // Raw HTML is shown as text: components are the way to add structure.
  const markdown = new MarkdownIt({ html: false, linkify: true });
  const { rules } = markdown.renderer;

  // ----- Read and adjust what was parsed
  markdown.core.ruler.push("docweave", ({ tokens }) => {
    tokens.forEach((token, index) => {
      const next = tokens[index + 1];

      if (token.type === "heading_open") {
        const text = plainText(next);
        const isInToc = token.tag === "h2" || token.tag === "h3";
        const level = token.tag === "h2" ? 2 : 3;
        token.attrSet("id", isInToc ? outline.addHeading(text, level) : outline.startSection(text));
      } else if (token.type === "inline" && tokens[index - 1]?.type !== "heading_open") {
        const isLaterCell = /^t[hd]_open$/.test(tokens[index - 1]?.type ?? "") && tokens[index - 2]?.type !== "tr_open";
        outline.addText(plainText(token), isLaterCell);
      } else if (token.type === "fence" || token.type === "code_block") {
        outline.addText(token.content);
      }

      if (/^t[hd]_open$/.test(token.type) && plainText(next).length > LONG_CELL) token.attrJoin("class", "dw-long");

      for (const child of token.children ?? []) {
        if (child.type === "link_open") resolveAttribute(child, "href", context);
        if (child.type === "image") resolveAttribute(child, "src", context);
      }
    });
  });

  // ----- Draw
  const drawCode = (code: string, language: string, title?: string): Html => {
    const colored = context.highlight(code, language);
    const content = colored === undefined ? code : raw(colored);
    const caption = title !== undefined && html`<figcaption>${title}</figcaption>`;
    const icons = [uiIcon("copy"), uiIcon("check")];
    const copy = html`<button type="button" class="dw-copy" data-copy="code" aria-label="Copy code">${icons}</button>`;
    return html`<figure class="dw-code">${caption}${copy}<pre tabindex="0"><code>${content}</code></pre></figure>\n`;
  };

  rules.fence = (tokens, index) => {
    const { info, content } = tokens[index]!;
    const { language, title } = parseFenceInfo(info);
    return drawCode(content, language, title).toString();
  };

  // The wrapper scrolls instead of the table, so the table can fill the width.
  rules.table_open = () => '<div class="dw-table" role="region" aria-label="Table" tabindex="0"><table>\n';
  rules.table_close = () => "</table></div>\n";

  return {
    render: (source) => raw(markdown.render(source)),
    renderCode(code, language, title) {
      outline.addText(code);
      return drawCode(code, language, title);
    },
  };
}

/** Reads what follows the backticks: a language and an optional `title="..."`. */
export function parseFenceInfo(info: string): { language: string; title?: string } {
  const language = /^[\w+#.-]+/.exec(info.trim())?.[0] ?? "text";
  const title = /\btitle="([^"]*)"/.exec(info)?.[1];
  return { language, title };
}

function resolveAttribute(token: Token, name: "href" | "src", context: RenderContext): void {
  const value = token.attrGet(name);
  if (value) token.attrSet(name, linkTo(String(value), context));
}

function plainText(token: Token | undefined): string {
  return (token?.children ?? [])
    .map(({ type, content }) => {
      if (type === "text" || type === "code_inline") return content;
      return type.endsWith("break") ? " " : "";
    })
    .join("");
}
