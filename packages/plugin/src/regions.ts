import type { Example, PageHelpers, PageView, SiteView } from "./context.js";
import type { Html } from "./html.js";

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
