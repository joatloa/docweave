import { encodePath, resolveLink } from "@docweave/core";
import type { FileUrl } from "@docweave/plugin";
import type { PluginFileKind, RenderContext } from "./context.js";

/** Turns a link that an author wrote in `fromFile` into the address to use on this page. */
export function linkTo(href: string, context: RenderContext, fromFile = context.page.file): string {
  if (href.startsWith("symbol:")) return symbolLink(decode(href.slice("symbol:".length)), context, fromFile);
  // Docweave's own pages know where others are on the site, and not their files.
  if (href.startsWith("route:")) return pageLink(href.slice("route:".length), context, undefined, fromFile);

  const target = resolveLink(href, fromFile, context.places);
  switch (target.kind) {
    case "external":
      return target.url;
    case "page":
      return pageLink(target.route, context, target.anchor, fromFile);
    case "asset":
      context.references.addAsset(fromFile, target.file, target.path);
      return `${context.root}${encodePath(target.path)}`;
  }
}

/** Links to the documentation of an API symbol, and remembers that the page mentions it. */
export function symbolLink(name: string, context: RenderContext, fromFile = context.page.file): string {
  const { symbols, references, page } = context;
  const found = symbols?.find(name) ?? { mistake: `The link to the API symbol "${name}" needs an API reference, and this site has none` };
  if ("mistake" in found) {
    references.failures.push({ file: fromFile, message: found.mistake });
    return "#";
  }
  if (!page.symbol) references.addMention(found.key, page);
  return pageLink(found.route, context, found.anchor, fromFile);
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Links to a page by its route. */
export function pageLink(
  route: string,
  { root, page, references }: RenderContext,
  anchor?: string,
  fromFile = page.file,
): string {
  references.addLink(fromFile, route, anchor);
  const hash = anchor === undefined ? "" : `#${encodeURIComponent(anchor)}`;
  if (route === page.route && hash) return hash;
  return `${route === "/" ? root : `${root}${encodePath(route.slice(1))}/`}${hash}`;
}

/** Links to a file that Docweave adds to every site. */
export function ownFileLink(name: string, { root }: RenderContext): string {
  return `${root}_docweave/${name}`;
}

export function pluginFileLink(plugin: string, file: FileUrl, kind: PluginFileKind, context: RenderContext): string {
  return ownFileLink(encodePath(context.publishPluginFile(plugin, file, kind)), context);
}
