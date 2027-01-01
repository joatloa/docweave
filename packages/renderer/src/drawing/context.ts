import type { BlockRegistry, DocsPlace, Page, Site } from "@docweave/core";
import type { Contributions, FileUrl, SiteView } from "@docweave/plugin";
import type { References } from "./references.js";

/** What drawing needs, and is the same for every page. */
export interface SiteContext {
  site: Site;
  /** The same site, as plugins see it. */
  siteView: SiteView;
  blocks: BlockRegistry;
  /** Every docs folder of the project, including those that this site leaves out, so that links to them are understood. */
  places?: readonly DocsPlace[];
  /** The files that an author wrote. Pages from plugins and code have none. */
  sources?: { has(file: string): boolean };
  /** In the order they are listed, which is the order they fill regions in. */
  plugins: readonly { name: string; contributions: Contributions }[];
  /** Collects what the pages refer to. */
  references: References;
  /** Finds API symbols by name, if the site has a reference. */
  symbols?: SymbolFinder;
  /** Returns coloured HTML, or undefined to show the code plain. */
  highlight(code: string, language: string): string | undefined;
  /** Adds a plugin's file to the site, and returns its path inside `_docweave`. */
  publishPluginFile(plugin: string, file: FileUrl, kind: PluginFileKind): string;
}

/** `key` is the full name of a symbol, and the rest is where it is documented. */
export interface SymbolFinder {
  find(name: string): { key: string; route: string; anchor?: string } | { mistake: string };
}

/** Browser code is bundled. Other files are published as they are. */
export type PluginFileKind = "client" | "other";

/** What drawing one page needs. */
export interface RenderContext extends SiteContext {
  page: Page;
  /** The way from this page to the top of the site. It ends with "/". */
  root: string;
}
