/** Where a route's HTML goes. A folder with an index.html works on every static host. */
export function htmlFile(route: string): string {
  return route === "/" ? "index.html" : `${route.slice(1)}/index.html`;
}

/** Where a page's Markdown source goes: `/guides/auth.md`. */
export function markdownFile(route: string): string {
  return route === "/" ? "index.md" : `${route.slice(1)}.md`;
}

/** The way back to the site's root from a page. Relative, so a site works in any subfolder. */
export function rootFrom(route: string): string {
  return route === "/" ? "./" : "../".repeat(route.split("/").length - 1);
}

/** The full public address of a page. */
export function pageUrl(siteUrl: string, route: string): string {
  const path = route === "/" ? "" : `${encodePath(route.slice(1))}/`;
  return `${siteUrl.replace(/\/+$/, "")}/${path}`;
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}
