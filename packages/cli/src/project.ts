import { readFile, readdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { type FolderSettings, type ParsedPage, type Problem, type RoutePlan, type SiteConfig, parseConfig, parseLayout, parsePage, planRoutes } from "@docweave/core";
import { type Extensions, registerPlugins } from "./plugins/extensions.js";
import { type LoadedPlugin, loadPlugins } from "./plugins/load-plugins.js";
import { runPages } from "./plugins/run-hooks.js";

/** Everything read from disk. Nothing after this step looks for source files. */
export interface Project {
  root: string;
  docsFolder: string;
  config: SiteConfig;
  siteName: string;
  /** Every file in the docs folder, relative to it, using `/` on every platform. */
  files: Set<string>;
  plan: RoutePlan;
  pages: Map<string, ParsedPage>;
  sources: Map<string, string>;
  layouts: Map<string, FolderSettings>;
  extensions: Extensions;
  problems: Problem[];
}

export interface LoadOptions {
  /** Plugins that are already in memory, in addition to those in `docweave.yaml`. */
  plugins?: readonly LoadedPlugin[];
  /** Changes whenever a file of a local plugin may have changed. */
  revision?: number;
}

export async function loadProject(root: string, { plugins = [], revision }: LoadOptions = {}): Promise<Project> {
  const problems: Problem[] = [];
  const configSource = await readFile(join(root, "docweave.yaml"), "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const { config, problems: configProblems } = parseConfig(configSource);
  problems.push(...configProblems);

  const siteName = config.name ?? basename(resolve(root));
  const loaded = [...plugins, ...(await loadPlugins(root, config.plugins, problems, revision))];
  const extensions = await registerPlugins(loaded, config.theme, problems);

  const docsFolder = resolve(root, config.docs);
  const filesOnDisk = await listFiles(docsFolder);
  const { description, url, repository } = config;
  const site = { name: siteName, ...(description !== undefined && { description }), ...(url !== undefined && { url }), ...(repository !== undefined && { repository }) };
  // From here on, pages from plugins are treated exactly like files.
  const added = await runPages(extensions.hooks, site, new Set(filesOnDisk), problems);
  const files = [...filesOnDisk, ...added.keys()].sort();
  const plan = planRoutes(files);
  problems.push(...plan.problems);
  if (plan.pages.length === 0) problems.push({ file: config.docs, message: "There are no pages here. Start with index.md" });

  const read = async (file: string) => added.get(file) ?? readFile(join(docsFolder, file), "utf8");
  const sources = new Map(await Promise.all(plan.pages.map(async ({ file }) => [file, await read(file)] as const)));
  const pages = new Map([...sources].map(([file, source]) => [file, parsePage(file, source, extensions.blocks)]));
  for (const page of pages.values()) problems.push(...page.problems);

  const layouts = new Map<string, FolderSettings>();
  for (const [file, source] of await Promise.all(plan.layouts.map(async (file) => [file, await read(file)] as const))) {
    const layout = parseLayout(file, source);
    layouts.set(file, layout.settings);
    problems.push(...layout.problems);
  }

  return { root: resolve(root), docsFolder, config, siteName, files: new Set(filesOnDisk), plan, pages, sources, layouts, extensions, problems };
}

async function listFiles(folder: string): Promise<string[]> {
  const files: string[] = [];
  async function walk(directory: string): Promise<void> {
    const entries = await readdir(join(folder, directory), { withFileTypes: true });
    await Promise.all(
      entries.map(async (entry) => {
        if (entry.name.startsWith(".")) return;
        const path = directory === "" ? entry.name : `${directory}/${entry.name}`;
        if (entry.isDirectory()) await walk(path);
        else if (entry.isFile()) files.push(path);
      }),
    );
  }
  try {
    await walk("");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new Error(`There is no docs folder at ${folder}`);
    throw error;
  }
  return files.sort();
}
