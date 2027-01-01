import { type Block, type ComponentBlock, type RegisteredBlock, viewPage } from "@docweave/core";
import { type BlockContext, type ChildBlock, type Html, html, isHtml, raw } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { EMPTY, joinLines, lazy } from "../drawing/html.js";
import { drawIcon } from "../drawing/icons.js";
import { linkTo, pluginFileLink, symbolLink } from "../drawing/links.js";
import { messageOf, renderRegionWith } from "../drawing/regions.js";
import type { ExampleContext } from "./example.js";
import { createMarkdown } from "./markdown.js";
import type { Outline } from "./outline.js";

/** Draws a tree of blocks. Adds their headings and text to `outline`, and the CSS files they need to `styles`. */
export async function renderBlocks(
  blocks: Block[],
  context: RenderContext,
  outline: Outline,
  styles: Set<string>,
): Promise<Html> {
  const { page, references } = context;
  const markdown = createMarkdown(context, outline);
  const pending = new PendingHtml();
  let idCount = 0;

  // ----- Any block

  const drawAll = (children: Block[]): Html => joinLines(children.map(draw));

  function draw(block: Block): Html {
    return block.kind === "markdown" ? markdown.render(block.source) : drawComponent(block);
  }

  function drawComponent(block: ComponentBlock): Html {
    const entry = context.blocks.get(block.name)!;
    const { definition, plugin, original } = entry;

    const finish = (result: unknown): Html => {
      if (!isHtml(result)) throw new Error("render must return html`...`");
      // Placing it in a string draws everything inside now, while `fail` can still report it.
      return withClient(block, entry, raw(result.toString()));
    };
    const fail = (error: unknown): Html => {
      const owner = plugin === undefined ? "" : ` from plugin "${plugin}"`;
      const message = `Block "${block.name}"${owner} failed: ${messageOf(error)}`;
      references.failures.push({ file: page.file, line: block.line, message });
      return EMPTY;
    };

    try {
      const describe = definition.text ?? original?.definition.text;
      const words = describe?.(block.options);
      if (words !== undefined) outline.addText(words);
      if (plugin !== undefined && definition.styles) {
        styles.add(pluginFileLink(plugin, definition.styles, "other", context));
      }

      const result = definition.render(contextFor(block, original));
      return result instanceof Promise ? pending.add(result.then(finish).catch(fail)) : finish(result);
    } catch (error) {
      return fail(error);
    }
  }

  /** Marks the element that a block's browser code should be started on. */
  function withClient({ options }: ComponentBlock, { definition, plugin }: RegisteredBlock, content: Html): Html {
    if (plugin === undefined || !definition.client) return content;
    const url = pluginFileLink(plugin, definition.client, "client", context);
    return html`<div data-dw-client="${url}" data-dw-options="${JSON.stringify(options)}">${content}</div>`;
  }

  // ----- What a block's `render` receives

  function contextFor(block: ComponentBlock, original: RegisteredBlock | undefined): BlockContext {
    const blockContext: BlockContext = {
      // `checkBlocks` has already converted these to the promised types.
      options: block.options as BlockContext["options"],
      children: lazy(() => drawAll(block.children)),
      childBlocks: block.children.map(childBlock),
      link: (href) => linkTo(href, context),
      icon: (name) => drawIcon(name, context),
      heading(text, level, wantedId) {
        const id = outline.addHeading(text, level, wantedId);
        if (block.name === "api-member") outline.sections.at(-1)!.symbol = String(block.options.kind);
        return id;
      },
      uniqueId: () => `dw-block-${++idCount}`,
      page: viewPage(page),
      renderDefault() {
        if (!original) throw new Error("renderDefault only works in a block that replaces another");
        return original.definition.render(blockContext) as Html;
      },
    };
    return block.name === "example" ? Object.assign(blockContext, exampleHelpers(block)) : blockContext;
  }

  function childBlock(block: Block): ChildBlock {
    const children = lazy(() => draw(block));
    // The contract shows Markdown as a block with its source as an option.
    if (block.kind === "markdown") return { name: "markdown", options: { text: block.source }, children };
    return { name: block.name, options: block.options, children };
  }

  function exampleHelpers({ children }: ComponentBlock): Omit<ExampleContext, keyof BlockContext> {
    return {
      source: children.map((child) => (child.kind === "markdown" ? child.source : "")).join("\n\n"),
      renderMarkdown: markdown.render,
      renderCode: markdown.renderCode,
      symbolLink: context.symbols && ((name) => symbolLink(name, context)),
      exampleActions: (example, content) => renderRegionWith("example-actions", context, content, { example }),
    };
  }

  return pending.fill(drawAll(blocks));
}

/** Blocks that draw asynchronously leave a marker, which is filled in at the end. */
class PendingHtml {
  private readonly promises: Promise<Html>[] = [];

  add(promise: Promise<Html>): Html {
    return raw(`<!--dw:${this.promises.push(promise) - 1}-->`);
  }

  async fill(draft: Html): Promise<Html> {
    const finished: string[] = [];
    // Waiting for one block can start others inside it, so the list may grow.
    for (let index = 0; index < this.promises.length; index++) {
      finished.push((await this.promises[index]!).toString());
    }
    const fillIn = (content: string): string =>
      content.replace(/<!--dw:(\d+)-->/g, (_, index) => fillIn(finished[Number(index)] ?? ""));
    return raw(fillIn(draft.toString()));
  }
}
