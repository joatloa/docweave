import { VISIBILITIES } from "../config/page-settings.js";
import type {
  Audience,
  Inheritable,
  Library,
  NavItem,
  NavTab,
  Page,
  Problem,
  Site,
  SiteConfig,
  SourceDocs,
  SourceFolder,
  SourceLibrary,
  SourcePage,
  Visibility,
} from "../model.js";
import { placeRoute } from "../routes/places.js";
import { lastSegment, layoutFileOf, splitPath, withoutParentheses } from "../routes/routes.js";
import { addLibraryCards, overviewPage } from "./generated-pages.js";
import { type Folder, arrangeFolders, buildTabs, shownItems } from "./navigation.js";

export interface SiteOptions {
  audience: Audience;
  /** Shows the author every page, whatever its visibility. Only for a site that nobody else sees. */
  isPreview?: boolean;
}

/**
 * Settles everything the author left open, and leaves out pages that this build
 * may not contain. `sources` has the project's own docs first. Every library is
 * built by itself, so it is the same whatever it is beside.
 */
export function buildSite(
  config: SiteConfig,
  sources: readonly SourceLibrary[],
  options: SiteOptions,
  problems: Problem[],
): Site {
  const libraries: Library[] = [];
  const pages: Page[] = [];
  const tabOf = new Map<Page, NavTab>();

  for (const { docs, ...library } of sources) {
    const found: Problem[] = [];
    const built = buildLibrary(docs, options, found);
    problems.push(...found.map((problem) => ({ ...problem, file: `${library.prefix}${problem.file}` })));
    // A library without pages for this audience isn't mentioned anywhere.
    if (built.pages.length === 0 && library.address !== "") continue;

    if (library.address !== "") placeLibrary(built, library);
    libraries.push({ ...library, tabs: built.tabs });
    pages.push(...built.pages);
    for (const [page, tab] of built.tabOf) tabOf.set(page, tab);
  }
  if (libraries.length > 1) addLibraryCards(libraries, pages);

  return {
    // `url` is where the public site is, so an internal one must not claim it.
    config: options.audience === "internal" ? { ...config, url: undefined } : config,
    audience: options.audience,
    libraries,
    pages,
    tabOf,
  };
}

/** The library that a page is in, or the project itself. */
export function libraryOf({ libraries }: Site, page: Page): Library {
  return libraries.find(({ address }) => address === page.library) ?? libraries[0]!;
}

// ----- One docs folder

type BuiltLibrary = Pick<Site, "pages" | "tabOf"> & Pick<Library, "tabs">;

function buildLibrary(docs: SourceDocs, options: SiteOptions, problems: Problem[]): BuiltLibrary {
  // ----- Folders, each after the one that contains it
  const folders = new Map<string, Folder>();
  for (const source of docs.folders) {
    const parent = source.path === "" ? undefined : folders.get(splitPath(source.path).folder);
    folders.set(source.path, settleFolder(source, parent, problems));
  }

  // ----- Pages
  const pages: Page[] = [];
  for (const source of docs.pages) {
    const folder = folders.get(splitPath(source.file).folder)!;
    const page = settlePage(source, folder, problems);
    const isIncluded = mayContain(page.visibility, options);
    if (isIncluded) pages.push(page);
    addToFolder(folder, page, source.settings.tab === true, isIncluded && page.isListed);
  }

  // ----- Navigation
  arrangeFolders(folders, problems);
  for (const folder of folders.values()) {
    const items = shownItems(folder);
    if (!folder.hasIndex && !folder.isGroup && items.length > 0) pages.push(overviewPage(folder, items));
  }

  return { pages, ...buildTabs(folders.get("")!, pages) };
}

/** Moves a library to its address. Until then it is built as if it were alone. */
function placeLibrary({ pages, tabs }: BuiltLibrary, place: Omit<SourceLibrary, "docs">): void {
  for (const page of pages) {
    page.library = place.address;
    page.route = placeRoute(place, page.route);
    page.file = `${place.prefix}${page.file}`;
    if (page.hero) page.hero = { ...page.hero, file: `${place.prefix}${page.hero.file}` };
  }
  const placeItems = (items: NavItem[]): void => {
    for (const item of items) {
      if (item.kind === "page") continue;
      const { folder } = item;
      folder.path = `${place.prefix}${folder.path}`;
      if (folder.route !== undefined) folder.route = placeRoute(place, folder.route);
      placeItems(folder.items);
    }
  };
  for (const { items } of tabs) placeItems(items);
}

/** The only rule for which pages a build contains. */
function mayContain(visibility: Visibility, { audience, isPreview = false }: SiteOptions): boolean {
  if (isPreview) return true;
  if (visibility === "private") return false;
  return visibility !== "internal" || audience === "internal";
}

function settleFolder(source: SourceFolder, parent: Folder | undefined, problems: Problem[]): Folder {
  const { path, settings } = source;
  const layoutFile = layoutFileOf(path);
  if (settings.tab && parent?.path !== "") {
    problems.push({ file: layoutFile, message: '"tab" only works for folders directly in the docs folder' });
  }

  return {
    ...source,
    layoutFile,
    title: settings.title ?? (parent ? toTitle(withoutParentheses(lastSegment(path))) : "Docs"),
    defaults: inherit(settings.defaults, parent?.defaults ?? {}),
    hasIndex: false,
    children: [],
  };
}

function settlePage({ file, route, source, settings, contents, symbol }: SourcePage, folder: Folder, problems: Problem[]): Page {
  const { name } = splitPath(file);
  const isIndex = name === "index";
  const isInRoot = folder.path === "";

  if (settings.tab && (isIndex || !isInRoot)) {
    const isFolderIndex = isIndex && !isInRoot;
    const advice = '"tab" only works for pages directly in the docs folder';
    problems.push({ file, message: isFolderIndex ? `Set "tab" in ${folder.layoutFile}` : advice });
  }

  const defaultTitle = isIndex ? (isInRoot ? "Home" : folder.title) : toTitle(name);
  const title = settings.title ?? defaultTitle;
  const defaultLabel = isIndex ? (isInRoot ? "Home" : "Overview") : title;
  const { template = "doc", visibility = "public", listed = true, hero } = inherit(settings, folder.defaults);

  return {
    file,
    library: "",
    route,
    title,
    label: settings.label ?? defaultLabel,
    description: settings.description,
    icon: settings.icon,
    template,
    visibility,
    isListed: listed,
    hero,
    contents,
    markdown: file.endsWith(".md") ? source : undefined,
    ...(symbol && { symbol }),
    isGenerated: false,
  };
}

function addToFolder(folder: Folder, page: Page, isTab: boolean, isShown: boolean): void {
  const { name } = splitPath(page.file);
  if (name === "index") {
    folder.hasIndex = true;
    if (isShown) folder.index = page;
    return;
  }
  folder.children.push({
    name,
    isTab: isTab && folder.path === "",
    item: isShown ? { kind: "page", page } : undefined,
  });
}

/** The nearest value wins, except that a page can't be more visible than its folders, or listed if they aren't. */
function inherit(own: Inheritable, inherited: Inheritable): Inheritable {
  const strictness = [own, inherited].map(({ visibility = "public" }) => VISIBILITIES.indexOf(visibility));
  return {
    template: own.template ?? inherited.template,
    visibility: VISIBILITIES[Math.max(...strictness)],
    listed: own.listed === false || inherited.listed === false ? false : undefined,
    hero: own.hero ?? inherited.hero,
  };
}

/** "first-app" becomes "First app". */
function toTitle(name: string): string {
  const words = name.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
