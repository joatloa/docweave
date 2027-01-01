import type { DocsPlace } from "../model.js";
import { PROJECT_PLACE, locateFile, normalizePath, placeFile, placeRoute } from "./places.js";
import { fileToRoute } from "./routes.js";

export type LinkTarget =
  | { kind: "external"; url: string }
  | { kind: "page"; route: string; anchor?: string }
  /** `file` starts with `../` if it is in no docs folder. `path` is where it goes in the output. */
  | { kind: "asset"; file: string; path: string };

/**
 * Works out what a link in a page points to. `./install.md` and `/install` both
 * work; the first also works when the file is read on a code host. It can lead
 * to another library, while `/install` always stays in the same one.
 */
export function resolveLink(href: string, fromFile: string, places: readonly DocsPlace[] = [PROJECT_PLACE]): LinkTarget {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return { kind: "external", url: href };

  const [beforeAnchor = "", anchor] = href.split("#", 2);
  const [path = ""] = beforeAnchor.split("?", 1);
  const from = locateFile(fromFile, places);
  const page = (route: string, place = from.place): LinkTarget => {
    return { kind: "page", route: placeRoute(place, route), anchor: anchor ? decode(anchor) : undefined };
  };
  if (path === "") return page(fileToRoute(from.inside) ?? "/");

  // ----- Follow the path from the folder of the file
  const segments = path.startsWith("/") ? [] : from.inside.split("/").slice(0, -1);
  const steps = decode(path).split("/");
  for (const [index, segment] of steps.entries()) {
    if (segment === "..") {
      if (segments.length === 0) return resolveOutside(steps.slice(index).join("/"));
      segments.pop();
    } else if (segment !== "" && segment !== ".") {
      segments.push(segment);
    }
  }
  return resolveInside(segments, from.place);

  // ----- Decide what is there
  function resolveOutside(rest: string): LinkTarget {
    const file = normalizePath(`${from.place.docsFolder}/${rest}`);
    const other = places.find(({ docsFolder }) => `${file}/`.startsWith(`${normalizePath(docsFolder)}/`));
    if (!other) return { kind: "asset", file: rest, path: rest };
    const inside = file.slice(normalizePath(other.docsFolder).length + 1);
    return resolveInside(inside === "" ? [] : inside.split("/"), other);
  }

  function resolveInside(segments: string[], place: DocsPlace): LinkTarget {
    const target = segments.join("/");
    const route = fileToRoute(target);
    if (route !== undefined) return page(route, place);
    // "/v1.2" is an address, while "logo.svg" is a file.
    if (/\.[a-z][a-z0-9]*$/i.test(target)) {
      return { kind: "asset", file: `${place.prefix}${target}`, path: placeFile(place, target) };
    }
    // A folder's address is its index's address, which also handles groups.
    return page(fileToRoute([...segments, "index.md"].join("/")) ?? `/${target}`, place);
  }
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
