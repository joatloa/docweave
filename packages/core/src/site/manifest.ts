import type { SiteView } from "@docweave/plugin";
import { omitUndefined } from "./plugin-views.js";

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
  /** The navigation of the project's own pages. */
  tabs: SiteView["navigation"];
  /** Only if the project has libraries, each with its own `tabs`. */
  libraries?: { name: string; description?: string; address: string; tabs: SiteView["navigation"] }[];
}

export function createManifest({ name, pages, navigation, libraries }: SiteView): Manifest {
  return omitUndefined({
    version: 1,
    name,
    pages,
    tabs: navigation,
    libraries: libraries?.map(({ name, description, address, navigation: tabs }) =>
      omitUndefined({ name, description, address, tabs }),
    ),
  });
}
