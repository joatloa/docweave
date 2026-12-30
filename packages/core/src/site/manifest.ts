import type { NavigationItem } from "@docweave/plugin";
import { type NavItem, type Site, pagesIn } from "./build-site.js";

/**
 * A description of the site for scripts and tools. It is made from the site
 * and never read back when building one, and no page needs it to be displayed.
 */
export interface Manifest {
  version: 1;
  name: string;
  /** Listed pages only, in reading order. */
  pages: { route: string; title: string; description?: string }[];
  tabs: { label: string; items: ManifestItem[] }[];
}

export type ManifestItem = NavigationItem;

export function createManifest(name: string, { tabs }: Site): Manifest {
  return {
    version: 1,
    name,
    pages: tabs.flatMap(pagesIn).map(({ route, title, description }) => ({ route, title, ...(description !== undefined && { description }) })),
    tabs: tabs.map(({ label, items }) => ({ label, items: items.map(toItem) })),
  };
}

function toItem(item: NavItem): ManifestItem {
  if (item.type === "folder") {
    const { path: _, items, ...folder } = item.folder;
    return { ...folder, items: items.map(toItem) };
  }
  const { route, label, icon } = item.page;
  return { route, label, ...(icon !== undefined && { icon }) };
}
