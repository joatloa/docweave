import type { BlockRegistry, SitePage } from "@docweave/core";
import type { Contributions, Html, PageView, RegionName, Regions, SiteView } from "@docweave/plugin";
import { isHtml, raw } from "@docweave/plugin";
import { type Output, iconFrom, linkFrom } from "./output.js";

/** Everything drawing needs besides the page itself. */
export interface Environment {
  output: Output;
  blocks: BlockRegistry;
  /** The region functions of each plugin, in the order plugins are listed. */
  regions: readonly { plugin: string; regions: NonNullable<Contributions["regions"]> }[];
  site: SiteView;
}

export function pageView({ route, title, description, template }: SitePage): PageView {
  return { route, title, template, ...(description !== undefined && { description }) };
}

/**
 * Passes a region's default content through every plugin that uses the region.
 * Each one gets the result of the one before, so it can add to it, wrap it or
 * replace it.
 */
export function renderRegion<Name extends RegionName>(
  name: Name,
  content: string,
  page: SitePage,
  { output, regions, site }: Environment,
  extra: Omit<Regions[Name], keyof Regions["footer"]>,
): string {
  let result: Html = raw(content);
  for (const { plugin, regions: functions } of regions) {
    const render = functions[name];
    if (!render) continue;
    const icon = iconFrom(page.file, output);
    const context = { page: pageView(page), site, content: result, link: linkFrom(page.file, output), icon: (id: string) => raw(icon(id)), ...extra };
    try {
      const next = render(context as unknown as Regions[Name]);
      if (!isHtml(next)) throw new Error("it must return html`...`");
      result = next;
    } catch (error) {
      output.failure(`Plugin "${plugin}" failed in the region "${name}": ${messageOf(error)}`, page.file);
    }
  }
  return result.toString();
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
