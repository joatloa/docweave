import { parseLayout } from "../config/layout.js";
import type { FolderSettings, Problem, SourceDocs, SourcePage } from "../model.js";
import { type RoutePlan, layoutFileOf } from "../routes/routes.js";
import type { BlockRegistry } from "./block-registry.js";
import { parsePage } from "./page.js";

/** What Docweave adds to a docs folder from code, in the shape that files have after parsing. */
export interface MadeDocs {
  pages: ReadonlyMap<string, Omit<SourcePage, "file" | "route">>;
  /** Settings of folders, by path. An author's `layout.yaml` is used instead. */
  folders: ReadonlyMap<string, FolderSettings>;
}

/** Parses every page and `layout.yaml` in the plan. `sources` has the text of each file. */
export function parseDocs(
  plan: RoutePlan,
  sources: ReadonlyMap<string, string>,
  registry: BlockRegistry,
  problems: Problem[],
  made?: MadeDocs,
): SourceDocs {
  const pages = plan.pages.map((page) => {
    const ready = made?.pages.get(page.file);
    return ready ? { ...page, ...ready } : parsePage(page, sources.get(page.file) ?? "", registry, problems);
  });

  // Layouts in folders without pages are read too, only to find mistakes in them.
  const layouts = new Map<string, FolderSettings>();
  for (const file of plan.layouts) layouts.set(file, parseLayout(file, sources.get(file) ?? "", problems));

  const folders = plan.folders.map((folder) => ({
    ...folder,
    settings: layouts.get(layoutFileOf(folder.path)) ?? made?.folders.get(folder.path) ?? { order: [], defaults: {} },
  }));
  return { pages, folders };
}
