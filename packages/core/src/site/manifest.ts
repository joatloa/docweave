import type { SiteView } from "@docweave/plugin";

/**
 * A description of the site for scripts and tools, published as
 * `manifest.json`. It is never read back when building a site, and no page
 * needs it to be displayed.
 */
export interface Manifest {
  /** Changes with the format. */
  version: 1;
  name: string;
  /** Listed pages only, in reading order. */
  pages: SiteView["pages"];
  tabs: SiteView["navigation"];
}

export function createManifest({ name, pages, navigation }: SiteView): Manifest {
  return { version: 1, name, pages, tabs: navigation };
}
