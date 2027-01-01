import type { Block, ComponentBlock, Library, NavItem, Page } from "../model.js";
import { type Folder, pagesIn } from "./navigation.js";
import { omitUndefined } from "./plugin-views.js";

/** The page at the address of a folder without an index: a card for each item. */
export function overviewPage(folder: Folder, items: NavItem[]): Page {
  const isRoot = folder.path === "";
  return {
    file: isRoot ? "index.md" : `${folder.path}/index.md`,
    library: "",
    route: folder.route,
    title: isRoot ? "Home" : folder.title,
    label: "Overview",
    template: "doc",
    visibility: "public",
    isListed: true,
    contents: [component("cards", {}, items.map(toCard))],
    isGenerated: true,
  };
}

/** Lists the libraries on the homepage, if the author didn't write one. */
export function addLibraryCards([project, ...libraries]: readonly Library[], pages: Page[]): void {
  const home = pages.find(({ route }) => route === "/");
  if (home && !home.isGenerated) return;

  const cards = libraries
    .filter(({ tabs }) => tabs.length > 0)
    .map(({ address, config: { name, description } }) =>
      component("card", { title: name, href: `/${address}` }, description === undefined ? [] : [markdown(description)]),
    );
  if (home) {
    home.contents.push(component("cards", {}, cards));
    return;
  }
  const { name: title, description } = project!.config;
  const page = { file: "index.md", library: "", route: "/", title, label: "Home", description, template: "page", visibility: "public" } as const;
  pages.unshift({ ...page, isListed: true, contents: [component("cards", {}, cards)], isGenerated: true });
}

function toCard(item: NavItem): ComponentBlock {
  if (item.kind === "page") {
    const { title, route, icon, description } = item.page;
    return component("card", { title, href: route, icon }, description === undefined ? [] : [markdown(description)]);
  }
  const { title, route, icon } = item.folder;
  return component("card", { title, href: route ?? pagesIn(item.folder)[0]?.route, icon }, []);
}

export const NOT_FOUND_ROUTE = "/404.html";

/** The renderer draws its text, which is part of the design. */
export function notFoundPage(): Page {
  return {
    file: "404.md",
    library: "",
    route: NOT_FOUND_ROUTE,
    title: "Page not found",
    label: "Page not found",
    template: "page",
    visibility: "public",
    isListed: false,
    contents: [],
    isGenerated: true,
  };
}

function component(name: string, options: Record<string, unknown>, children: Block[]): ComponentBlock {
  return { kind: "component", name, options: omitUndefined(options), children, line: 1 };
}

function markdown(source: string): Block {
  return { kind: "markdown", source, line: 1 };
}
