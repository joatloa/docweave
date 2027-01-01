import type { Html } from "./html.js";

/** A file beside the plugin. Write it as `new URL("./styles.css", import.meta.url)`. */
export type FileUrl = { readonly href: string };

/** Tools for drawing. Links and icons made with them are checked by the build. */
export interface PageHelpers {
  /** Turns a link to a page or file, written as in Markdown, into its final address. */
  link(href: string): string;
  /** Draws an icon. */
  icon(name: string): Html;
}

// ----- What a plugin can see

/** What a plugin can see of a page. It is a copy, so changing it has no effect. */
export interface PageView {
  route: string;
  title: string;
  description?: string;
  template: string;
}

/** What a plugin can see of the site. Pages left out of this build are never included. */
export interface SiteView {
  name: string;
  description?: string;
  url?: string;
  repository?: string;
  /** `library` is the address of the library a page is in, if it is in one. */
  pages: readonly { route: string; title: string; description?: string; library?: string }[];
  /** The project's own pages. Those of a library are in its own navigation. */
  navigation: Navigation;
  /** Missing if the project has no libraries. */
  libraries?: readonly LibraryView[];
}

/** A library with its own part of the site. */
export interface LibraryView {
  name: string;
  description?: string;
  repository?: string;
  /** The first part of its addresses: `core` for pages at `/core`. */
  address: string;
  navigation: Navigation;
}

export type Navigation = readonly { label: string; items: NavigationItem[] }[];

export type NavigationItem =
  | { route: string; label: string; icon?: string }
  | { title: string; icon?: string; route?: string; items: NavigationItem[] };

/** A code example, whatever the page format it was written in. It is never assumed to be runnable. */
export interface Example {
  title?: string;
  files: readonly { name?: string; language: string; code: string }[];
  output?: string;
  /** Names of the API symbols it shows. */
  symbols: readonly string[];
  /** Where the author says it can be tried. */
  playground?: string;
}
