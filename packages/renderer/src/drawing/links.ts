import { encodePath, resolveLink } from "@docweave/core";
import type { FileUrl } from "@docweave/plugin";
import type { PluginFileKind, RenderContext } from "./context.js";

/** Turns a link that an author wrote in `fromFile` into the address to use on this page. */
export function linkTo(href: string, context: RenderContext, fromFile = context.page.file): string {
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
