import { fileToRoute } from "./routes.js";

export type LinkTarget =
  | { kind: "external"; url: string }
  | { kind: "page"; route: string; anchor?: string }
  /** A path inside the docs folder. It starts with `../` if it points outside. */
  | { kind: "asset"; path: string };

/**
 * Works out what a link in a page points to. `./install.md` and `/install` both
 * work; the first also works when the file is read on a code host.
 */
export function resolveLink(href: string, fromFile: string): LinkTarget {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return { kind: "external", url: href };

  const [beforeAnchor = "", anchor] = href.split("#", 2);
  const [path = ""] = beforeAnchor.split("?", 1);
  const page = (route: string): LinkTarget => ({ kind: "page", route, anchor: anchor ? decode(anchor) : undefined });
  if (path === "") return page(fileToRoute(fromFile) ?? "/");

  // ----- Follow the path from the folder of the file
  const segments = path.startsWith("/") ? [] : fromFile.split("/").slice(0, -1);
  const steps = decode(path).split("/");
  for (const [index, segment] of steps.entries()) {
    if (segment === "..") {
      if (segments.length === 0) return { kind: "asset", path: steps.slice(index).join("/") };
      segments.pop();
    } else if (segment !== "" && segment !== ".") {
      segments.push(segment);
    }
  }

  // ----- Decide what is there
  const target = segments.join("/");
  const route = fileToRoute(target);
  if (route !== undefined) return page(route);
  // "/v1.2" is an address, while "logo.svg" is a file.
  if (/\.[a-z][a-z0-9]*$/i.test(target)) return { kind: "asset", path: target };
  // A folder's address is its index's address, which also handles groups.
  return page(fileToRoute([...segments, "index.md"].join("/")) ?? `/${target}`);
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
