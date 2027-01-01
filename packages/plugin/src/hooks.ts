import type { SiteView } from "./context.js";

/** A page or `layout.yaml` made by a plugin. It is treated exactly like a file in the docs folder. */
export interface NewPage {
  /** Inside the docs folder, such as `changelog/index.md`. For a library, from the project: `packages/core/docs/changelog.md`. */
  file: string;
  source: string;
}

/** A page after it has been drawn. */
export interface FinishedPage {
  /** Inside the docs folder. For a page of a library, from the project's folder. */
  file: string;
  /** The address of its library, if it is in one. */
  library?: string;
  route: string;
  title: string;
  description?: string;
  /** The Markdown source, if the page was written in Markdown. */
  markdown?: string;
  /** The words on the page, without formatting. */
  text: string;
}

export interface PageProblem {
  file: string;
  line?: number;
  message: string;
}

export interface SearchEntry {
  route: string;
  page: string;
  /** The address of its library, if it is in one. */
  library?: string;
  /** The heading's ID. Missing for text above the first heading. */
  id?: string;
  heading: string;
  /** The kind of API symbol that the heading, or else the page, is about. */
  symbol?: string;
  /** Every paragraph, table row or piece of code is a line. An excerpt in the results is part of one line. */
  text: string;
}

export interface NewFile {
  /** Inside the output folder, such as `llms.txt`. */
  path: string;
  contents: string | Uint8Array;
}

export interface BuildResult {
  /** The full path of the output folder. */
  folder: string;
  /** Every file written, inside that folder. */
  files: readonly string[];
}

type Result<T> = T | Promise<T>;

/**
 * The moments when a plugin can take part in a build, in the order they
 * happen. For each one, plugins run one at a time, in the order they are
 * listed. Inputs are copies. Only what is returned has an effect.
 */
export interface Hooks {
  /** Before anything is planned: add pages. They get the same checks as files on disk. */
  pages?(input: { site: Pick<SiteView, "name" | "description" | "url" | "repository"> }): Result<readonly NewPage[]>;
  /** After drawing: report mistakes. Any problem stops a build. */
  validate?(input: { site: SiteView; pages: readonly FinishedPage[] }): Result<readonly PageProblem[]>;
  /** Before the search index is written: change, remove or add entries. */
  search?(input: { site: SiteView; entries: readonly SearchEntry[] }): Result<readonly SearchEntry[]>;
  /** Before the site is written: add files. Existing files can't be replaced. */
  files?(input: { site: SiteView; pages: readonly FinishedPage[] }): Result<readonly NewFile[]>;
  /** After `docweave build` has written the site. Not used by `dev` or `check`. */
  done?(result: BuildResult): Result<void>;
}
