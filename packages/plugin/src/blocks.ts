import type { Html } from "./html.js";
import type { OptionSchemas, OptionValues } from "./options.js";
import type { FileUrl } from "./file-url.js";
import type { PageView } from "./regions.js";

/** Tools for drawing. Links and icons made with them are checked by the build. */
export interface PageHelpers {
  /** Turns a link to a page or file, written as in Markdown, into its final address. */
  link(href: string): string;
  /** Draws an icon. */
  icon(name: string): Html;
}

/** A block directly inside another one. */
export interface ChildBlock {
  name: string;
  options: Readonly<Record<string, unknown>>;
  readonly children: Html;
}

export interface BlockContext<S extends OptionSchemas = OptionSchemas> extends PageHelpers {
  options: OptionValues<S>;
  /** Everything inside the block. It is drawn when it is placed in `html`. */
  readonly children: Html;
  /** The same content as separate blocks, for a block that arranges them itself. */
  readonly childBlocks: readonly ChildBlock[];
  /** Adds a heading to "On this page" and to search, before any content of the block. Returns its ID. */
  heading(text: string, level: 2 | 3): string;
  /** An ID that is unique on the page. */
  uniqueId(): string;
  page: PageView;
  /** When replacing a built-in block, draws the original. */
  renderDefault(): Html;
}

/**
 * A content block. `price-table` is `<PriceTable>` in Markdown and
 * `type: price-table` in YAML and JSON.
 */
export interface BlockDefinition<S extends OptionSchemas = any> {
  name: string;
  /** Set this to take the place of a built-in block. Its options are kept, and can be added to. */
  replaces?: boolean;
  options?: S;
  /** If set, only these blocks may be directly inside. An empty list allows no content. */
  children?: readonly string[];
  /** If set, the block may only be directly inside this one. */
  parent?: string;
  /** Checks that options can't describe. Returns what is wrong, if anything. */
  validate?(options: OptionValues<S>): string | undefined;
  /** Draws the block while the site is built. */
  render(context: BlockContext<S>): Html | Promise<Html>;
  /** Extra words for search, such as a title option. The content is always searchable. */
  text?(options: OptionValues<S>): string | undefined;
  /** A CSS file, loaded only on pages that use the block. */
  styles?: FileUrl;
  /**
   * Code for the browser, loaded only on pages that use the block. Its default
   * export is called with the block's element and options. Docweave bundles it,
   * so it can be TypeScript or JSX and can import packages. The HTML from
   * `render` must make sense without it.
   */
  client?: FileUrl;
}

/** Returns the definition unchanged. In TypeScript it gives `options` exact types. */
export function defineBlock<const S extends OptionSchemas>(definition: BlockDefinition<S>): BlockDefinition<S> {
  return definition;
}
