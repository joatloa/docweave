import type { OptionSchemas, OptionValues } from "./options.js";

/**
 * Reads the public API of packages written in one language. It only says what
 * the code says. Docweave chooses addresses, checks links, leaves out what an
 * audience may not see, and draws the pages.
 */
export interface LanguageDefinition<S extends OptionSchemas = any> {
  /** As authors write it in `docweave.yaml`, such as `typescript`. */
  name: string;
  /** What code blocks of this language are called, for colours. */
  code: string;
  /** Every kind of symbol, in the order readers see them. */
  kinds: Readonly<Record<string, SymbolKind>>;
  /** Settings for each package, which authors give under `options`. */
  options?: S;
  /** Reads one package. An error's message is shown to the author. */
  extract(input: ExtractInput<S>): ApiPackage | Promise<ApiPackage>;
}

export interface SymbolKind {
  /** The heading above several of them, such as "Functions". */
  title: string;
  /**
   * - `module`: a folder with a page that lists what is in it.
   * - `page`: a page of its own.
   * - `member`: a heading on the page of the symbol it belongs to.
   * - `line`: only its signature, in a list on that page.
   */
  shownAs: "module" | "page" | "member" | "line";
}

export interface ExtractInput<S extends OptionSchemas = any> {
  /** The full path of the package. */
  folder: string;
  options: OptionValues<S>;
}

export interface ApiPackage {
  /** As its users install it. */
  name: string;
  /** What code calls it, if that is something else. Other packages refer to it by this. */
  importName?: string;
  version?: string;
  /** The package itself. Its name is the package's, and its kind is a module. */
  root: ApiSymbol;
  /** The full path of every file that was read, so that a preview notices changes. */
  sources: readonly string[];
}

/** Something that users of a package can name, or a part of it. */
export interface ApiSymbol {
  /** Unique in its package, and the same in every version: `Runtime.spawn` or `time::Sleep`. */
  id: string;
  name: string;
  /** One of the language's `kinds`. */
  kind: string;
  /** How it is declared. Overloads have several. */
  signatures?: readonly Signature[];
  /** The ID that other packages know it by, if that is something else. */
  definedAs?: string;
  /** Markdown. `[text](symbol:id)` links to another symbol, with the ID encoded as in a web address. */
  docs?: string;
  /** What the code says about who it is for. Parts of something hidden are hidden too. */
  visibility?: "public" | "internal" | "private";
  /** Why not to use it any more, or empty text if the code doesn't say. */
  deprecated?: string;
  /** Where it is, from the package's folder. */
  source?: { file: string; line: number };
  /** If this is only another name for a symbol, that symbol's ID. Nothing but the name is used then. */
  aliasOf?: string;
  members?: readonly ApiSymbol[];
}

/** Code, in which some names are links. */
export type Signature = readonly (string | SymbolReference)[];

export interface SymbolReference {
  text: string;
  /** The ID of the symbol it names. */
  symbol: string;
  /** The package it is in, if it is another one. */
  package?: string;
  /** Where that package documents it, if the code's tools know. */
  url?: string;
}
