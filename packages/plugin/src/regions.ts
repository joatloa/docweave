import type { PageHelpers } from "./blocks.js";
import type { Html } from "./html.js";

/** What a plugin can see of a page. It is a copy, so changing it has no effect. */
export interface PageView {
  route: string;
  title: string;
  description?: string;
  template: string;
}

export type NavigationItem =
  | { route: string; label: string; icon?: string }
  | { title: string; icon?: string; route?: string; items: NavigationItem[] };

/** What a plugin can see of the site. Pages left out of this build are never included. */
export interface SiteView {
  name: string;
  description?: string;
  url?: string;
  repository?: string;
  pages: readonly { route: string; title: string; description?: string }[];
  navigation: readonly { label: string; items: NavigationItem[] }[];
}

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

export interface RegionContext extends PageHelpers {
  page: PageView;
  site: SiteView;
  /** What is in the region so far: Docweave's own content, or the result of an earlier plugin. */
  content: Html;
}

/** The parts of a page that plugins can fill, wrap or replace. */
export interface Regions {
  /** The end of `<head>`, for metadata and scripts. */
  head: RegionContext;
  /** The site's name and logo. */
  brand: RegionContext;
  /** After the header tabs. */
  "header-end": RegionContext;
  "sidebar-top": RegionContext;
  /** The list of pages. It is drawn twice: in the sidebar, and in the menu on small screens. */
  navigation: RegionContext;
  "sidebar-bottom": RegionContext;
  /** The text of the introduction panel. */
  hero: RegionContext;
  "content-top": RegionContext;
  /** Below the content, where previous and next links are. */
  "content-bottom": RegionContext;
  /** The list of headings. */
  toc: RegionContext;
  /** The end of every page. */
  footer: RegionContext;
  "not-found": RegionContext;
  /** The row of links on an example. A playground provider adds itself here. */
  "example-actions": RegionContext & { example: Example };
}

export type RegionName = keyof Regions;
