import { parseLayout } from "../config/layout.js";
import type { FolderSettings, Problem, SourceDocs } from "../model.js";
import { type RoutePlan, layoutFileOf } from "../routes/routes.js";
import type { BlockRegistry } from "./block-registry.js";
import { parsePage } from "./page.js";

/** Parses every page and `layout.yaml` in the plan. `sources` has the text of each file. */
export function parseDocs(
  plan: RoutePlan,
  sources: ReadonlyMap<string, string>,
  registry: BlockRegistry,
  problems: Problem[],
): SourceDocs {
  const pages = plan.pages.map((page) => parsePage(page, sources.get(page.file) ?? "", registry, problems));

  // Layouts in folders without pages are read too, only to find mistakes in them.
  const layouts = new Map<string, FolderSettings>();
  for (const file of plan.layouts) layouts.set(file, parseLayout(file, sources.get(file) ?? "", problems));

  const folders = plan.folders.map((folder) => ({
    ...folder,
    settings: layouts.get(layoutFileOf(folder.path)) ?? { order: [], defaults: {} },
  }));
  return { pages, folders };
}
