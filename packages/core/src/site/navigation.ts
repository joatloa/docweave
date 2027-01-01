import type { FolderSettings, Inheritable, Library, NavFolder, NavItem, NavTab, Page, Problem, Site } from "../model.js";
import { lastSegment, splitPath, withoutParentheses } from "../routes/routes.js";

/** A folder while its site is being built. */
export interface Folder {
  path: string;
  route: string;
  isGroup: boolean;
  title: string;
  layoutFile: string;
  settings: FolderSettings;
  /** Its own defaults, over those of the folders above it. */
  defaults: Inheritable;
  /** The index, if navigation shows it. */
  index?: Page;
  /** True even if the index is not shown, because it still owns the folder's address. */
  hasIndex: boolean;
  children: Child[];
}

/** A page or folder inside a folder, known by its name on disk, as `order` uses it. */
interface Child {
  name: string;
  isTab: boolean;
  /** Missing if it exists but isn't shown, so that `order` may still mention it. */
  item?: NavItem;
}

/** Every page asks for these, and in a finished navigation they don't change. */
const pagesByItems = new WeakMap<NavItem[], Page[]>();

/** The pages in a tab or folder, in sidebar order. Only for a navigation that is complete. */
export function pagesIn({ items }: { items: NavItem[] }): Page[] {
  const known = pagesByItems.get(items);
  if (known) return known;
  const pages = items.flatMap((item) => (item.kind === "page" ? [item.page] : pagesIn(item.folder)));
  pagesByItems.set(items, pages);
  return pages;
}

/** What the sidebar shows for a folder: its index, and then its children. */
export function shownItems({ index, children }: Folder): NavItem[] {
  const items = children.map(({ item }) => item).filter((item) => item !== undefined);
  return index ? [{ kind: "page", page: index }, ...items] : items;
}

// ----- Folders

/** Puts the children of every folder in order, and adds each folder to the one that contains it. */
export function arrangeFolders(folders: ReadonlyMap<string, Folder>, problems: Problem[]): void {
  // Deepest first, so a folder is complete before its parent uses it.
  for (const folder of [...folders.values()].reverse()) {
    folder.children = inOrder(folder, problems);
    if (folder.path === "") continue;

    const parent = folders.get(splitPath(folder.path).folder)!;
    const items = shownItems(folder);
    parent.children.push({
      name: lastSegment(folder.path),
      isTab: folder.settings.tab === true && parent.path === "",
      item: items.length === 0 ? undefined : { kind: "folder", folder: toNavFolder(folder, items) },
    });
  }
}

function toNavFolder({ path, title, settings, route, isGroup }: Folder, items: NavItem[]): NavFolder {
  return { path, title, icon: settings.icon, route: isGroup ? undefined : route, items };
}

/** Applies `order`. Anything it doesn't mention goes at "...", or at the end. */
function inOrder({ children, settings, layoutFile }: Folder, problems: Problem[]): Child[] {
  const sorted = [...children].sort((a, b) => compareNames(a.name, b.name));
  const rest = new Map(sorted.map((child) => [child.name, child]));
  const before: Child[] = [];
  const after: Child[] = [];
  let target = before;
  const seen = new Set<string>();

  for (const { name, line } of settings.order) {
    const report = (message: string) => problems.push({ file: layoutFile, line, message });
    if (seen.has(name)) {
      report(`"${name}" is in "order" twice`);
      continue;
    }
    seen.add(name);

    const child = rest.get(name);
    if (name === "...") {
      target = after;
    } else if (name === "index") {
      report('The index always comes first, so it isn\'t listed in "order"');
    } else if (child) {
      target.push(child);
      rest.delete(name);
    } else {
      const bare = name.replace(/\/$|\.(md|yaml|json)$/, "");
      report(rest.has(bare) ? `Write "${bare}" without the extension or slash` : `"${name}" is not a page or folder here`);
    }
  }
  return [...before, ...rest.values(), ...after];
}

function compareNames(a: string, b: string): number {
  return withoutParentheses(a).localeCompare(withoutParentheses(b), "en", { numeric: true });
}

// ----- Tabs

/** The homepage and anything with `tab: true` get a tab each. The rest share one. */
export function buildTabs(root: Folder, pages: Page[]): Pick<Library, "tabs"> & Pick<Site, "tabOf"> {
  const home: NavTab = {
    label: root.index?.label ?? "Home",
    items: root.index ? [{ kind: "page", page: root.index }] : [],
  };
  const shared: NavTab = { label: root.title, items: [] };
  const tabs = [home];

  const isHomeHidden = root.hasIndex && !root.index;
  const tabByName = new Map<string, NavTab>([["index", isHomeHidden ? shared : home]]);

  for (const { name, isTab, item } of root.children) {
    if (isTab) {
      if (!item) continue;
      const tab = toTab(item);
      tabByName.set(name, tab);
      tabs.push(tab);
    } else {
      tabByName.set(name, shared);
      if (!item) continue;
      // The shared tab goes where the first of its items is.
      if (shared.items.length === 0) tabs.push(shared);
      shared.items.push(item);
    }
  }

  const tabOf = new Map<Page, NavTab>();
  for (const page of pages) {
    const [first = ""] = page.file.split("/");
    const tab = tabByName.get(page.file.includes("/") ? first : splitPath(page.file).name);
    if (tab) tabOf.set(page, tab);
  }
  return { tabs: tabs.filter((tab) => tab.items.length > 0), tabOf };
}

function toTab(item: NavItem): NavTab {
  if (item.kind === "page") return { label: item.page.label, items: [item] };
  return { label: item.folder.title, items: item.folder.items };
}
