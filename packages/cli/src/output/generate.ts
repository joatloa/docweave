import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Problem, type Site, type SiteConfig, type SitePage, type Visibility, buildSite, createManifest } from "@docweave/core";
import type { FinishedPage, SearchEntry, SiteView } from "@docweave/plugin";
import { type Environment, NOT_FOUND_ROUTE, type Output, type SearchSection, pageUrl, renderDocument, renderPage, renderTheme } from "@docweave/renderer";
import { ownFiles } from "../own-files.js";
import { runFiles, runSearch, runValidate } from "../plugins/run-hooks.js";
import type { Project } from "../project.js";
import { createHighlight } from "./highlight.js";
import { createLlmsText } from "./llms.js";
import { PluginFiles } from "./plugin-files.js";
import { encodePath, htmlFile, markdownFile, rootFrom } from "./urls.js";

/** A file to publish: its contents, or the file to copy. */
export type OutputFile = string | Uint8Array | { copyFrom: string };

export interface Generated {
  site: Site;
  /** By path inside the output folder. */
  files: Map<string, OutputFile>;
  problems: Problem[];
}

export interface GenerateOptions {
  isIncluded: (visibility: Visibility) => boolean;
  /** A build with internal pages. No page in it is for search engines. */
  isInternal?: boolean;
}

interface UsedLink {
  file: string;
  route: string;
  anchor: string | undefined;
}

/** Produces the complete website in memory. `build` writes it, and `dev` serves it. */
export async function generate(project: Project, { isIncluded, isInternal = false }: GenerateOptions): Promise<Generated> {
  const { siteName, extensions } = project;
  // `url` is where the public site is, so an internal one must not claim it.
  const { url, ...withoutUrl } = project.config;
  const config: SiteConfig = isInternal || url === undefined ? withoutUrl : { ...withoutUrl, url };
  const site = buildSite(project.plan, project.pages, project.layouts, isIncluded);
  const problems = [...project.problems, ...site.problems];
  const files = new Map<string, OutputFile>();
  const highlight = await createHighlight(blockTexts(site.pages));

  // Keyed by content, because every page repeats the links in the navigation.
  const links = new Map<string, UsedLink>();
  const assets = new Map<string, { file: string; path: string }>();
  const missingIcons = new Map<string, Problem>();
  const headingIds = new Map<string, Set<string>>();
  let search: SearchEntry[] = [];
  const finished: FinishedPage[] = [];
  const pluginFiles = new PluginFiles();
  const failures: Problem[] = [];

  // Made from the manifest, so plugins only ever see pages that this build lists.
  const manifest = createManifest(siteName, site);
  const siteView: SiteView = {
    name: siteName,
    ...(config.description !== undefined && { description: config.description }),
    ...(config.url !== undefined && { url: config.url }),
    ...(config.repository !== undefined && { repository: config.repository }),
    pages: manifest.pages,
    navigation: manifest.tabs,
  };

  const outputFor = (route: string, root: string): Output => ({
    root,
    page(target, anchor, file) {
      links.set([file, target, anchor].join("\n"), { file, route: target, anchor });
      const hash = anchor === undefined ? "" : `#${encodeURIComponent(anchor)}`;
      if (target === route && hash) return hash;
      return `${target === "/" ? root : `${root}${encodePath(target.slice(1))}/`}${hash}`;
    },
    asset(path, file) {
      assets.set(`${file}\n${path}`, { file, path });
      return `${root}${encodePath(path)}`;
    },
    markdown: (target) => `${root}${encodePath(markdownFile(target))}`,
    generated: (name) => `${root}_docweave/${name}`,
    pluginFile: (plugin, file) => `${root}_docweave/${encodePath(pluginFiles.add(plugin, file))}`,
    pluginClient: (plugin, file) => `${root}_docweave/${encodePath(pluginFiles.addClient(plugin, file))}`,
    highlight,
    failure: (message, file, line) => void failures.push({ file, message, ...(line !== undefined && { line }) }),
    missingIcon(name, file) {
      missingIcons.set(`${file}\n${name}`, { file, message: `There is no icon called "${name}"` });
    },
  });

  async function addPage(page: SitePage, path: string, root: string): Promise<void> {
    const output = outputFor(page.route, root);
    const environment: Environment = { output, blocks: extensions.blocks, regions: extensions.regions, site: siteView };
    const rendered = await renderPage(page, environment);
    const themeStyles = extensions.themeFiles.flatMap(({ plugin, styles, files: used }) => {
      used.forEach((file) => pluginFiles.add(plugin, file));
      return styles ? output.pluginFile(plugin, styles) : [];
    });
    files.set(path, renderDocument({ config, siteName, site, page, rendered, environment, themeStyles, isInternal }));
    if (page.route === NOT_FOUND_ROUTE) return;
    headingIds.set(page.route, new Set(rendered.sections.flatMap(({ id }) => id ?? [])));
    if (page.isGenerated) return;
    finished.push(finishedPage(page, rendered.sections, project.sources.get(page.file)));
    if (page.visibility === "unlisted") return;
    for (const { id, heading, text } of rendered.sections) {
      if (id !== undefined || text !== "") search.push({ route: page.route, page: page.title, ...(id !== undefined && { id }), heading, text });
    }
  }

  for (const page of site.pages) {
    await addPage(page, htmlFile(page.route), rootFrom(page.route));
    const source = project.sources.get(page.file);
    if (source !== undefined && !page.isGenerated && page.file.endsWith(".md")) files.set(markdownFile(page.route), source);
  }
  // Hosts show this page at any depth, so its links can't be relative.
  await addPage(notFoundPage(), "404.html", config.url === undefined ? "/" : `${new URL(config.url).pathname.replace(/\/+$/, "")}/`);

  for (const { file, route, anchor } of links.values()) {
    const ids = headingIds.get(route);
    if (!ids) problems.push({ file, message: `Link to ${route}, which is not a page on this site` });
    else if (anchor !== undefined && !ids.has(anchor)) {
      problems.push({ file, message: `Link to ${route}#${anchor}, but that page has no such heading` });
    }
  }
  problems.push(...missingIcons.values(), ...failures);

  // Only files that pages use are published, so forgotten drafts stay private.
  for (const { file, path } of assets.values()) {
    if (project.files.has(path)) files.set(path, { copyFrom: join(project.docsFolder, path) });
    else problems.push({ file, message: path.startsWith("../") ? `Link to a file outside the docs folder: ${path}` : `Missing file: ${path}` });
  }
  for (const file of project.files) {
    if (!file.startsWith("_public/")) continue;
    const path = file.slice("_public/".length);
    if (files.has(path)) problems.push({ file, message: `Docweave already creates ${path}` });
    else files.set(path, { copyFrom: join(project.docsFolder, file) });
  }

  files.set("_docweave/manifest.json", JSON.stringify(manifest));
  await runValidate(extensions.hooks, siteView, finished, problems);
  search = await runSearch(extensions.hooks, siteView, search, problems);
  files.set("_docweave/search.json", JSON.stringify(search));
  files.set("_docweave/docweave.css", renderTheme(config, extensions.themeProperties));
  files.set("_docweave/docweave.js", await readFile(fileURLToPath(ownFiles.browserScript), "utf8"));
  files.set("_docweave/fonts/geist.woff2", { copyFrom: packageFile("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2") });
  files.set("_docweave/fonts/geist-mono.woff2", {
    copyFrom: packageFile("@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2"),
  });
  // Without this, GitHub Pages drops folders that start with "_". Other hosts ignore it.
  files.set(".nojekyll", "");
  if (config.url !== undefined && !files.has("sitemap.xml")) files.set("sitemap.xml", sitemap(config.url, site));
  problems.push(...(await pluginFiles.write(files)));

  const viewByRoute = new Map(finished.map((view) => [view.route, view]));
  const listed = manifest.pages.map(({ route }) => viewByRoute.get(route)).filter((view) => view !== undefined);
  // Like the sitemap, an author's own version in `_public` is used instead.
  if (!files.has("llms.txt")) files.set("llms.txt", createLlmsText(manifest, config.description, config.url, listed));

  // Last, so a plugin can't take the place of a file that Docweave makes.
  await runFiles(extensions.hooks, siteView, listed, problems, ({ path, contents }) => {
    const exists = [...files.keys()].some((name) => name.toLowerCase() === path.toLowerCase());
    if (exists || path.startsWith("_docweave/")) return `"${path}" belongs to Docweave or already exists`;
    files.set(path, contents);
    return undefined;
  });

  return { site, files, problems };
}

function finishedPage({ file, route, title, description }: SitePage, sections: SearchSection[], source: string | undefined): FinishedPage {
  return {
    file,
    route,
    title,
    ...(description !== undefined && { description }),
    ...(source !== undefined && file.endsWith(".md") && { markdown: source }),
    text: sections.map(({ heading, text }) => `${heading} ${text}`.trim()).filter(Boolean).join("\n"),
  };
}

function packageFile(name: string): string {
  return fileURLToPath(import.meta.resolve(name));
}

function* blockTexts(pages: SitePage[]): Iterable<string> {
  const blocks = pages.flatMap((page) => page.contents);
  for (const block of blocks) {
    if (typeof block.props.text === "string") yield block.props.text;
    blocks.push(...block.contents);
  }
}

function notFoundPage(): SitePage {
  const text = "There is no page at this address. [Go to the homepage](/).";
  return {
    file: "404.md",
    route: NOT_FOUND_ROUTE,
    title: "Page not found",
    label: "Page not found",
    template: "page",
    visibility: "public",
    isGenerated: true,
    contents: [{ type: "markdown", props: { text }, contents: [], line: 1 }],
  };
}

function sitemap(url: string, { pages }: Site): string {
  const entries = pages
    .filter((page) => page.visibility === "public")
    .map((page) => `<url><loc>${pageUrl(url, page.route).replaceAll("&", "&amp;")}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
}
