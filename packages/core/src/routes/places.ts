/**
 * Where each docs folder of a project is, on disk and on the site.
 *
 * Every file has one name in the whole project. Files of the project's own docs
 * are named from that folder: `guides/auth.md`. Those of a library are named
 * from the project: `packages/core/docs/guides/auth.md`.
 */
import type { DocsPlace, Problem } from "../model.js";
import type { RoutePlan } from "./routes.js";

/** The docs of a project without libraries. */
export const PROJECT_PLACE: DocsPlace = { address: "", docsFolder: "docs", prefix: "", configFile: "docweave.yaml" };

/** Finds whose docs a file is in, and its name inside them. */
export function locateFile<P extends DocsPlace>(file: string, places: readonly P[]): { place: P; inside: string } {
  for (const place of places) {
    if (place.prefix === "") continue;
    // Links in its settings start from the docs folder, as in the project's.
    if (file === place.configFile) return { place, inside: "docweave.yaml" };
    if (file.startsWith(place.prefix)) return { place, inside: file.slice(place.prefix.length) };
  }
  return { place: places.find(({ prefix }) => prefix === "")!, inside: file };
}

/** The address on the site of a route inside one of its docs folders. */
export function placeRoute({ address }: DocsPlace, route: string): string {
  if (address === "") return route;
  return route === "/" ? `/${address}` : `/${address}${route}`;
}

/** Where a file that isn't a page goes in the output. */
export function placeFile({ address }: DocsPlace, file: string): string {
  return address === "" ? file : `${address}/${file}`;
}

/** Resolves "." and "..", and keeps any ".." that leads out of the project. */
export function normalizePath(path: string): string {
  const segments: string[] = [];
  for (const segment of path.split(/[\\/]/)) {
    if (segment === "" || segment === ".") continue;
    if (segment === ".." && segments.length > 0 && segments.at(-1) !== "..") segments.pop();
    else segments.push(segment);
  }
  return segments.join("/");
}

/** Nothing in the project's own docs can be at the address of a library, or below it. */
export function checkLibraryAddresses(plan: RoutePlan, libraries: readonly DocsPlace[], problems: Problem[]): void {
  for (const { address, docsFolder } of libraries) {
    const owned = `/${address}`.toLowerCase();
    const page = plan.pages.find(({ route }) => `${route.toLowerCase()}/`.startsWith(`${owned}/`));
    if (!page) continue;
    const message = `"${page.file}" has the address ${page.route}, which belongs to the library in "${docsFolder}". Move the page, or give the library another "address"`;
    problems.push({ file: page.file, message });
  }
}
