/**
 * What plugins see of a site. These are copies, limited to what the contract
 * promises, so Docweave's own model can change without breaking a plugin.
 */
import type { Navigation, NavigationItem, PageView, SiteView } from "@docweave/plugin";
import type { Library, NavItem, NavTab, Page, Site, SiteConfig } from "../model.js";
import { pagesIn } from "./navigation.js";

/**
 * Leaves out missing values. In the contract an optional value is absent, never
 * present as undefined, so plugins may use `"icon" in item`.
 */
export function omitUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}

export function viewSite({ config, libraries }: Site): SiteView {
  const [project, ...others] = libraries;
  // One whose pages are all unlisted is as hidden as they are.
  const listed = others.filter(({ tabs }) => tabs.length > 0);
  return omitUndefined({
    ...viewSettings(config),
    // Only listed pages, in reading order.
    pages: libraries.flatMap(({ tabs }) => tabs.flatMap(pagesIn)).map(({ route, title, description, library }) =>
      omitUndefined({ route, title, description, library: library || undefined }),
    ),
    navigation: viewTabs(project!.tabs),
    libraries: listed.length === 0 ? undefined : listed.map(viewLibrary),
  });
}

function viewLibrary({ address, tabs, config: { name, description, repository } }: Library) {
  return omitUndefined({ name, description, repository, address, navigation: viewTabs(tabs) });
}

function viewTabs(tabs: readonly NavTab[]): Navigation {
  return tabs.map(({ label, items }) => ({ label, items: items.map(viewItem) }));
}

export function viewSettings({ name, description, url, repository }: SiteConfig): Omit<SiteView, "pages" | "navigation"> {
  return omitUndefined({ name, description, url, repository });
}

export function viewPage({ route, title, template, description }: Page): PageView {
  return omitUndefined({ route, title, template, description });
}

function viewItem(item: NavItem): NavigationItem {
  if (item.kind === "page") {
    const { route, label, icon } = item.page;
    return omitUndefined({ route, label, icon });
  }
  const { title, icon, route, items } = item.folder;
  return omitUndefined({ title, icon, route, items: items.map(viewItem) });
}
