import { type FolderSettings, type Hero, type Inheritable, type Template, VISIBILITIES, type Visibility } from "../config/layout.js";
import type { Block } from "../content/blocks.js";
import type { ParsedPage } from "../content/page.js";
import type { Problem } from "../problem.js";
import { type FolderRoute, type RoutePlan, splitPath, withoutParentheses } from "./routes.js";

/** A page with every setting worked out. */
export interface SitePage {
  /** Links in the page are relative to this file. */
  file: string;
  route: string;
  title: string;
  label: string;
  description?: string;
  icon?: string;
  template: Template;
  visibility: Visibility;
  hero?: Hero;
  contents: Block[];
  /** True for the overview of a folder that has no index. */
  isGenerated: boolean;
}

export interface NavFolder {
  /** Inside the docs folder. */
  path: string;
  title: string;
  icon?: string;
  /** Groups have no address. */
  route?: string;
  items: NavItem[];
}

export type NavItem = { type: "page"; page: SitePage } | { type: "folder"; folder: NavFolder };

/** One area of the site, shown in the header. The sidebar shows its items. */
export interface NavTab {
  label: string;
  items: NavItem[];
}

export interface Site {
  /** Every page that gets an address, including unlisted and generated ones. */
  pages: SitePage[];
  tabs: NavTab[];
  /** The tab a page belongs to, even if the page isn't listed in it. */
  tabOf: Map<SitePage, NavTab>;
  problems: Problem[];
}

interface Child {
  name: string;
  isTab: boolean;
  /** Undefined when the item exists but isn't shown. */
  item: NavItem | undefined;
}

interface Folder extends FolderRoute {
  layoutFile: string;
  title: string;
  settings: FolderSettings;
  defaults: Inheritable;
  index?: SitePage;
  children: Child[];
}

const NO_SETTINGS: FolderSettings = { order: [], defaults: {} };

/**
 * Combines planned routes with page and folder settings. `isIncluded` decides
 * which visibilities this output may contain; other pages leave no trace.
 */
export function buildSite(
  plan: RoutePlan,
  parsedPages: Map<string, ParsedPage>,
  layouts: Map<string, FolderSettings>,
  isIncluded: (visibility: Visibility) => boolean,
): Site {
  const problems: Problem[] = [];
  const pages: SitePage[] = [];
  const folders = new Map<string, Folder>();

  for (const route of plan.folders) {
    const parent = route.path === "" ? undefined : folders.get(splitPath(route.path).folder);
    const layoutFile = route.path === "" ? "layout.yaml" : `${route.path}/layout.yaml`;
    const settings = layouts.get(layoutFile) ?? NO_SETTINGS;
    const name = withoutParentheses(route.path.slice(route.path.lastIndexOf("/") + 1));
    folders.set(route.path, {
      ...route,
      layoutFile,
      settings,
      title: settings.title ?? (route.path === "" ? "Docs" : toTitle(name)),
      defaults: inherit(settings.defaults, parent?.defaults ?? {}),
      children: [],
    });
    if (settings.tab && splitPath(route.path).folder !== "") {
      problems.push({ file: layoutFile, message: '"tab" only works for folders directly in the docs folder' });
    }
  }

  for (const { file, route } of plan.pages) {
    const { folder: path, name } = splitPath(file);
    const folder = folders.get(path)!;
    const { settings = {}, contents = [] } = parsedPages.get(file) ?? {};
    const isIndex = name === "index";
    const { template = "doc", visibility = "public", hero } = inherit(settings, folder.defaults);
    const title = settings.title ?? (isIndex ? (path === "" ? "Home" : folder.title) : toTitle(name));
    const page: SitePage = {
      file,
      route,
      title,
      label: settings.label ?? (isIndex ? (path === "" ? "Home" : "Overview") : title),
      template,
      visibility,
      contents,
      isGenerated: false,
      ...(settings.description !== undefined && { description: settings.description }),
      ...(settings.icon !== undefined && { icon: settings.icon }),
      ...(hero && { hero }),
    };
    if (settings.tab && (path !== "" || isIndex)) {
      const message = isIndex && path !== "" ? `Set "tab" in ${folder.layoutFile}` : '"tab" only works for pages directly in the docs folder';
      problems.push({ file, message });
    }

    const included = isIncluded(visibility);
    if (included) pages.push(page);
    const item: NavItem | undefined = included && visibility !== "unlisted" ? { type: "page", page } : undefined;
    if (!isIndex) folder.children.push({ name, isTab: settings.tab === true && path === "", item });
    else if (item) folder.index = page;
    // An index that exists but isn't shown still owns the folder's address.
    if (isIndex && !item) folder.children.push({ name: "index", isTab: false, item: undefined });
  }

  // Deepest first, so a folder's own items are complete before its parent uses them.
  for (const folder of [...folders.values()].reverse()) {
    folder.children = arrange(folder, problems);
    if (folder.path === "") continue;
    const items = shownItems(folder);
    const { folder: parentPath } = splitPath(folder.path);
    folders.get(parentPath)!.children.push({
      name: folder.path.slice(folder.path.lastIndexOf("/") + 1),
      isTab: folder.settings.tab === true && parentPath === "",
      item: items.length === 0 ? undefined : { type: "folder", folder: toNavFolder(folder, items) },
    });
  }

  for (const folder of folders.values()) {
    const items = shownItems(folder);
    const hasIndex = folder.index !== undefined || folder.children.some((child) => child.name === "index");
    if (!hasIndex && !folder.isGroup && items.length > 0) pages.push(overview(folder, items));
  }

  return { pages, ...buildTabs(folders.get("")!, pages), problems };
}

/** The pages in a tab or folder, in sidebar order. */
export function pagesIn({ items }: { items: NavItem[] }): SitePage[] {
  return items.flatMap((item) => (item.type === "page" ? [item.page] : pagesIn(item.folder)));
}

/** The nearest value wins, except that a page can't be more visible than its folders. */
function inherit(own: Inheritable, inherited: Inheritable): Inheritable {
  const strictest = Math.max(VISIBILITIES.indexOf(own.visibility ?? "public"), VISIBILITIES.indexOf(inherited.visibility ?? "public"));
  const result: Inheritable = { visibility: VISIBILITIES[strictest]! };
  const template = own.template ?? inherited.template;
  const hero = own.hero ?? inherited.hero;
  if (template) result.template = template;
  if (hero) result.hero = hero;
  return result;
}

/** Applies `order`. Anything it doesn't mention goes at "...", or at the end. */
function arrange(folder: Folder, problems: Problem[]): Child[] {
  const rest = new Map(
    [...folder.children].sort((a, b) => compareNames(a.name, b.name)).map((child) => [child.name, child] as const),
  );
  const before: Child[] = [];
  const after: Child[] = [];
  let target = before;
  const seen = new Set<string>();

  for (const { name, line } of folder.settings.order) {
    const report = (message: string) => problems.push({ file: folder.layoutFile, line, message });
    if (seen.has(name)) {
      report(`"${name}" is in "order" twice`);
      continue;
    }
    seen.add(name);
    const child = rest.get(name);
    if (name === "...") {
      target = after;
    } else if (name === "index") {
      report("The index always comes first, so it isn't listed in \"order\"");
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

function shownItems(folder: Folder): NavItem[] {
  const children = folder.children.map(({ item }) => item).filter((item) => item !== undefined);
  return folder.index ? [{ type: "page", page: folder.index }, ...children] : children;
}

function toNavFolder({ path, title, route, isGroup, settings }: Folder, items: NavItem[]): NavFolder {
  return { path, title, items, ...(settings.icon !== undefined && { icon: settings.icon }), ...(!isGroup && { route }) };
}

/** The page shown at the address of a folder without an index. */
function overview(folder: Folder, items: NavItem[]): SitePage {
  const card = (title: string, href: string | undefined, icon?: string, text?: string): Block => ({
    type: "card",
    line: 1,
    props: { title, ...(href !== undefined && { href }), ...(icon !== undefined && { icon }) },
    contents: text === undefined ? [] : [{ type: "markdown", props: { text }, contents: [], line: 1 }],
  });
  return {
    file: folder.path === "" ? "index.md" : `${folder.path}/index.md`,
    route: folder.route,
    title: folder.path === "" ? "Home" : folder.title,
    label: "Overview",
    template: "doc",
    visibility: "public",
    isGenerated: true,
    contents: [
      {
        type: "cards",
        props: {},
        line: 1,
        contents: items.map((item) =>
          item.type === "page"
            ? card(item.page.title, item.page.route, item.page.icon, item.page.description)
            : card(item.folder.title, item.folder.route ?? pagesIn(item.folder)[0]?.route, item.folder.icon),
        ),
      },
    ],
  };
}

/** The homepage and anything with `tab: true` get a tab each. The rest share one. */
function buildTabs(root: Folder, pages: SitePage[]): Pick<Site, "tabs" | "tabOf"> {
  const shared: NavTab = { label: root.title, items: [] };
  const home: NavTab = { label: root.index?.label ?? "Home", items: root.index ? [{ type: "page", page: root.index }] : [] };
  const tabs = [home];
  const tabByName = new Map<string, NavTab>([["index", home]]);

  for (const { name, isTab, item } of root.children) {
    if (!isTab) {
      tabByName.set(name, shared);
      if (item && shared.items.push(item) === 1) tabs.push(shared);
      continue;
    }
    if (!item) continue;
    const tab: NavTab =
      item.type === "page" ? { label: item.page.label, items: [item] } : { label: item.folder.title, items: item.folder.items };
    tabByName.set(name, tab);
    tabs.push(tab);
  }

  const tabOf = new Map<SitePage, NavTab>();
  for (const page of pages) {
    const [first = ""] = page.file.split("/");
    const tab = tabByName.get(page.file.includes("/") ? first : splitPath(page.file).name);
    if (tab) tabOf.set(page, tab);
  }
  return { tabs: tabs.filter((tab) => tab.items.length > 0), tabOf };
}

/** "first-app" becomes "First app". */
function toTitle(name: string): string {
  const words = name.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function compareNames(a: string, b: string): number {
  return withoutParentheses(a).localeCompare(withoutParentheses(b), "en", { numeric: true });
}
