import { type Block, MARKDOWN, type RegisteredBlock, type SitePage } from "@docweave/core";
import { type BlockContext, type ChildBlock, type Html, isHtml, raw } from "@docweave/plugin";
import { type Environment, messageOf, pageView, renderRegion } from "../drawing/environment.js";
import { escapeHtml } from "../drawing/escape.js";
import { uiIcon } from "../drawing/icons.js";
import { iconFrom, linkFrom } from "../drawing/output.js";
import type { ExampleContext } from "./built-in-blocks.js";
import { type SearchSection, type TocEntry, createMarkdown } from "./markdown.js";

export type { SearchSection, TocEntry };

export interface RenderedPage {
  html: string;
  toc: TocEntry[];
  sections: SearchSection[];
  /** CSS files of the blocks on this page. */
  styles: string[];
}

export async function renderPage(page: SitePage, environment: Environment): Promise<RenderedPage> {
  const { output, blocks } = environment;
  const link = linkFrom(page.file, output);
  const icon = iconFrom(page.file, output);
  const markdown = createMarkdown(link, output.highlight);
  const styles = new Set<string>();
  // Blocks that draw asynchronously leave a marker, which is filled in at the end.
  const pending: Promise<string>[] = [];
  let ids = 0;

  const renderAll = (contents: Block[]): string => contents.map(renderBlock).join("\n");

  function renderBlock(block: Block): string {
    if (block.type === MARKDOWN) return markdown.render(String(block.props.text ?? ""));
    const entry = blocks.get(block.type)!;
    const { definition, plugin, original } = entry;
    const fail = (error: unknown): string => {
      const owner = plugin === undefined ? "" : ` from plugin "${plugin}"`;
      output.failure(`Block "${block.type}"${owner} failed: ${messageOf(error)}`, page.file, block.line);
      return "";
    };
    const finish = (result: unknown): string => {
      if (!isHtml(result)) throw new Error("render must return html`...`");
      return wrap(block, entry, result.toString());
    };

    try {
      const words = (definition.text ?? original?.definition.text)?.(block.props);
      if (words !== undefined) markdown.addText(words);
      if (plugin !== undefined && definition.styles) styles.add(output.pluginFile(plugin, definition.styles));

      const result = definition.render(contextFor(block, original));
      if (!(result instanceof Promise)) return finish(result);
      return `<!--dw:${pending.push(result.then(finish).catch(fail)) - 1}-->`;
    } catch (error) {
      return fail(error);
    }
  }

  function contextFor(block: Block, original: RegisteredBlock | undefined): BlockContext {
    const childBlocks = block.contents.map((child): ChildBlock => ({ name: child.type, options: child.props, children: lazy(() => renderBlock(child)) }));
    const context: BlockContext = {
      // Validation has already converted these to the promised types.
      options: block.props as BlockContext["options"],
      children: lazy(() => renderAll(block.contents)),
      childBlocks,
      link,
      icon: (name) => raw(icon(name)),
      heading: markdown.addHeading,
      uniqueId: () => `dw-block-${++ids}`,
      page: pageView(page),
      renderDefault() {
        if (!original) throw new Error("renderDefault only works in a block that replaces another");
        return original.definition.render(context) as Html;
      },
    };
    if (block.type === "example") {
      const extra: Omit<ExampleContext, keyof BlockContext> = {
        source: block.contents.map((child) => String(child.props.text ?? "")).join("\n\n"),
        renderMarkdown: (source) => raw(markdown.render(source)),
        renderCode: (code, language, title) => raw(markdown.renderCode(code, language, title)),
        exampleActions: (example, content) => raw(renderRegion("example-actions", content.toString(), page, environment, { example })),
      };
      Object.assign(context, extra);
    }
    return context;
  }

  /** Marks the element that a block's browser module should be started on. */
  function wrap(block: Block, { definition, plugin }: RegisteredBlock, content: string): string {
    if (plugin === undefined || !definition.client) return content;
    const url = output.pluginClient(plugin, definition.client);
    return `<div data-dw-client="${escapeHtml(url)}" data-dw-options="${escapeHtml(JSON.stringify(block.props))}">${content}</div>`;
  }

  const draft = renderAll(page.contents);
  const finished: string[] = [];
  // Waiting for one block can start others inside it, so the list may grow.
  for (let index = 0; index < pending.length; index++) finished.push(await pending[index]!);
  const fill = (content: string): string => content.replace(/<!--dw:(\d+)-->/g, (_, index) => fill(finished[Number(index)] ?? ""));
  const body = fill(draft);
  const { toc, sections } = markdown;
  return { html: renderHeading(page, /<h1[ >]/.test(body), environment) + body, toc, sections, styles: [...styles] };
}

/**
 * HTML that is drawn when it is placed in other HTML, and only once. A block
 * can then unpack `children` first and still have its own heading come before
 * the headings inside.
 */
function lazy(draw: () => string): Html {
  let html: string | undefined;
  return Object.assign(Object.create(raw("")), { toString: () => (html ??= draw()) });
}

/** The title becomes the main heading unless the content brings its own. */
function renderHeading(page: SitePage, hasHeading: boolean, { output }: Environment): string {
  if (hasHeading) return "";
  const title = escapeHtml(page.title);
  // The panel beside a landing page already holds the main heading.
  if (page.template === "landing") return `<h2 class="dw-landing-title">${title}</h2>\n`;

  const copy = !page.isGenerated && page.file.endsWith(".md")
    ? `<button type="button" class="dw-copy-page" data-copy="page" data-source="${escapeHtml(output.markdown(page.route))}">${uiIcon("copy")}${uiIcon("check")}Copy MD</button>`
    : "";
  const description = page.description === undefined ? "" : `<p class="dw-description">${escapeHtml(page.description)}</p>`;
  return `<div class="dw-heading"><h1>${title}</h1>${copy}${description}</div>\n`;
}
