import { viewPage } from "@docweave/core";
import { type Html, type RegionContext, type RegionName, type Regions, isHtml } from "@docweave/plugin";
import type { RenderContext } from "./context.js";
import { EMPTY } from "./html.js";
import { drawIcon } from "./icons.js";
import { linkTo } from "./links.js";

/** What a region has beyond the parts that every region has. */
type Extra<Name extends RegionName> = Omit<Regions[Name], keyof RegionContext>;

/** Draws a region of the page's frame. */
export function renderRegion(name: Exclude<RegionName, "example-actions">, context: RenderContext, content = EMPTY): Html {
  return renderRegionWith(name, context, content, {});
}

/**
 * Passes a region's default content through every plugin that uses the region.
 * Each one gets the result of the one before, so it can add to it, wrap it or
 * replace it.
 */
export function renderRegionWith<Name extends RegionName>(
  name: Name,
  context: RenderContext,
  content: Html,
  extra: Extra<Name>,
): Html {
  const { page, siteView, plugins, references } = context;
  let result = content;

  for (const plugin of plugins) {
    const { regions } = plugin.contributions;
    if (!regions?.[name]) continue;
    const regionContext: RegionContext = {
      page: viewPage(page),
      site: siteView,
      content: result,
      link: (href) => linkTo(href, context),
      icon: (icon) => drawIcon(icon, context),
      ...extra,
    };
    try {
      const next = regions[name](regionContext as Regions[Name]);
      if (!isHtml(next)) throw new Error("it must return html`...`");
      result = next;
    } catch (error) {
      const message = `Plugin "${plugin.name}" failed in the region "${name}": ${messageOf(error)}`;
      references.failures.push({ file: page.file, message });
    }
  }
  return result;
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
