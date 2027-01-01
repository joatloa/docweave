import { type Problem, type Site, type SiteOptions, buildSite, createManifest, viewSite } from "@docweave/core";
import type { FinishedPage } from "@docweave/plugin";
import { References } from "@docweave/renderer";
import { runFiles, runSearch, runValidate } from "../plugins/run-hooks.js";
import type { Project } from "../project.js";
import { settleReference } from "../reference.js";
import { createHighlight } from "./highlight.js";
import { createLlmsText } from "./llms.js";
import { finishedPages, markdownSources, renderPages, searchEntries } from "./pages.js";
import { PluginFiles } from "./plugin-files.js";
import { addPublicFiles, addReferencedFiles, checkReferences } from "./references.js";
import { addSiteFiles } from "./site-files.js";
import type { OutputFiles } from "./write.js";

export interface GeneratedSite {
  site: Site;
  files: OutputFiles;
  /** Every mistake, including those in the project. */
  problems: Problem[];
  /** Advice that doesn't stop a build. */
  warnings: string[];
}

/** Produces the complete website in memory. `build` writes it, and `dev` serves it. */
export async function generateSite(project: Project, options: SiteOptions): Promise<GeneratedSite> {
  const { plugins, blocks, themeProperties } = project.extensions;
  const problems = [...project.problems];
  const files: OutputFiles = new Map();

  // ----- Settle what the site contains
  const site = buildSite(project.config, project.libraries, options, problems);
  const siteView = viewSite(site);
  const reference = project.reference && (await settleReference(project.reference, site, options));

  // ----- Draw every page
  const references = new References();
  const pluginFiles = new PluginFiles();
  const pages = await renderPages(files, {
    site,
    siteView,
    blocks,
    places: project.libraries,
    sources: project.files,
    plugins,
    references,
    ...(reference && { symbols: reference }),
    highlight: await createHighlight(markdownSources(site.pages)),
    publishPluginFile: (plugin, file, kind) => pluginFiles.add(plugin, file, kind),
  }, options.isPreview, reference);
  const finished = finishedPages(pages);

  // ----- Check what the pages refer to
  checkReferences(references, pages, problems);
  addReferencedFiles(files, references, project, problems);
  addPublicFiles(files, site, project, problems);
  await runValidate(plugins, siteView, finished, problems);

  // ----- Add everything around the pages
  const manifest = createManifest(siteView);
  files.set("_docweave/manifest.json", JSON.stringify(manifest));
  const search = await runSearch(plugins, siteView, searchEntries(pages), problems);
  files.set("_docweave/search.json", JSON.stringify(search));
  if (reference) files.set("_docweave/api.json", JSON.stringify(reference.exports));
  await addSiteFiles(files, site, themeProperties);
  await pluginFiles.addTo(files, problems);

  const finishedByRoute = new Map(finished.map((page) => [page.route, page]));
  const listed = siteView.pages.flatMap(({ route }) => finishedByRoute.get(route) ?? []);
  // Like the sitemap, an author's own version in `_public` is used instead.
  if (!files.has("llms.txt")) files.set("llms.txt", createLlmsText(siteView, withoutSymbols(listed, site)));

  // Last, so a plugin can't take the place of a file that Docweave makes.
  const add = ({ path, contents }: { path: string; contents: string | Uint8Array }) => {
    const isTaken = [...files.keys()].some((name) => name.toLowerCase() === path.toLowerCase());
    if (isTaken || path.startsWith("_docweave/")) return `"${path}" belongs to Docweave or already exists`;
    files.set(path, contents);
    return undefined;
  };
  await runFiles(plugins, siteView, listed, add, problems);

  return { site, files, problems, warnings: reference?.warnings ?? [] };
}

/** An index with every symbol would be too long to read. The pages of modules lead to them. */
function withoutSymbols(pages: readonly FinishedPage[], site: Site): FinishedPage[] {
  const symbols = new Set(site.pages.filter(({ symbol }) => symbol && !symbol.isModule).map(({ route }) => route));
  return pages.filter(({ route }) => !symbols.has(route));
}
