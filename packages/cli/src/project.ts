import { readFile, readdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import {
  type Problem,
  type RoutePlan,
  type SiteConfig,
  type SourceDocs,
  parseConfig,
  parseDocs,
  planRoutes,
} from "@docweave/core";
import { type Extensions, startPlugins } from "./plugins/extensions.js";
import { type LoadedPlugin, loadPlugins } from "./plugins/load-plugins.js";
import { runPages } from "./plugins/run-hooks.js";

/** Everything the author wrote, read and parsed. Nothing after this step looks for source files. */
export interface Project {
  /** The full path of the project. */
  root: string;
  config: SiteConfig;
  extensions: Extensions;
  /** The full path of the docs folder. */
  docsFolder: string;
  /** Every file in the docs folder, relative to it, using `/` on every platform. */
  files: ReadonlySet<string>;
  docs: SourceDocs;
  problems: Problem[];
}

export interface LoadOptions {
  /** Plugins that are already in memory, in addition to those in `docweave.yaml`. */
  plugins?: readonly LoadedPlugin[];
  /** Changes whenever a file of a local plugin may have changed. */
  revision?: number;
}

export async function loadProject(folder: string, { plugins = [], revision = 0 }: LoadOptions = {}): Promise<Project> {
  const root = resolve(folder);
  const problems: Problem[] = [];

  // ----- Settings and plugins
  const config = parseConfig(await readConfig(root), basename(root), problems);
  const loaded = [...plugins, ...(await loadPlugins(root, config.plugins, revision, problems))];
  const extensions = await startPlugins(loaded, config.theme, problems);

  // ----- Files, on disk and from plugins. After this they are treated alike
  const docsFolder = resolve(root, config.docs);
  const files = await listFiles(docsFolder);
  const added = await runPages(extensions.plugins, config, files, problems);

  const plan = planRoutes([...files, ...added.keys()], problems);
  if (plan.pages.length === 0) {
    problems.push({ file: config.docs, message: "There are no pages here. Start with index.md" });
  }

  // ----- Contents
  const sources = await readSources(plan, docsFolder, added);
  const docs = parseDocs(plan, sources, extensions.blocks, problems);

  return { root, config, extensions, docsFolder, files, docs, problems };
}

/** The file is optional, and so is everything in it. */
async function readConfig(root: string): Promise<string> {
  try {
    return await readFile(join(root, "docweave.yaml"), "utf8");
  } catch (error) {
    if (isNotFound(error)) return "";
    throw error;
  }
}

async function readSources(
  plan: RoutePlan,
  docsFolder: string,
  added: ReadonlyMap<string, string>,
): Promise<Map<string, string>> {
  const files = [...plan.pages.map(({ file }) => file), ...plan.layouts];
  const read = async (file: string) => added.get(file) ?? (await readFile(join(docsFolder, file), "utf8"));
  return new Map(await Promise.all(files.map(async (file) => [file, await read(file)] as const)));
}

async function listFiles(folder: string): Promise<Set<string>> {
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
    if (isNotFound(error)) throw new Error(`There is no docs folder at ${folder}`);
    throw error;
  }
  return new Set(files.sort());
}

function isNotFound(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}
