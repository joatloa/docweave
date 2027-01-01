import { type DocsPlace, type Problem, type SiteConfig, fileToRoute, locateFile, viewSettings } from "@docweave/core";
import type { BuildResult, FinishedPage, Hooks, NewFile, NewPage, SearchEntry, SiteView } from "@docweave/plugin";
import type { ActivePlugin } from "./extensions.js";

type Plugins = readonly ActivePlugin[];

// ----- Hooks, in the order they run

/** Returns the sources of the added files, by path. `existing` has the paths that are taken. */
export async function runPages(
  plugins: Plugins,
  config: SiteConfig,
  places: readonly DocsPlace[],
  existing: ReadonlyMap<string, string>,
  problems: Problem[],
): Promise<Map<string, string>> {
  const added = new Map<string, string>();
  await forEachPlugin(plugins, "pages", problems, async (hook, report) => {
    const pages: readonly NewPage[] = expectList(await hook({ site: viewSettings(config) }));
    for (const { file, source } of pages) {
      if (!isPageOrLayout(file, places)) report(`"${file}" is not the path of a page or layout.yaml`);
      else if (typeof source !== "string") report(`"${file}" has no "source" text`);
      else if (existing.has(file) || added.has(file)) report(`"${file}" already exists`);
      else added.set(file, source);
    }
  });
  return added;
}

export async function runValidate(
  plugins: Plugins,
  site: SiteView,
  pages: readonly FinishedPage[],
  problems: Problem[],
): Promise<void> {
  await forEachPlugin(plugins, "validate", problems, async (hook) => {
    for (const { file, line, message } of expectList(await hook(structuredClone({ site, pages })))) {
      problems.push({ file: String(file), line: typeof line === "number" ? line : undefined, message: String(message) });
    }
  });
}

/** Returns the entries after every plugin has changed them. */
export async function runSearch(
  plugins: Plugins,
  site: SiteView,
  entries: SearchEntry[],
  problems: Problem[],
): Promise<SearchEntry[]> {
  const routes = new Set(entries.map(({ route }) => route));
  let result = entries;
  await forEachPlugin(plugins, "search", problems, async (hook, report) => {
    const next = expectList(await hook(structuredClone({ site, entries: result })));
    // Results can only lead to pages that search already contained.
    const unknown = next.find(({ route }) => !routes.has(route));
    if (unknown) report(`"${unknown.route}" is not a page in search`);
    else result = [...next];
  });
  return result;
}

/** Calls `add` for each new file. It returns what is wrong, if the file can't be added. */
export async function runFiles(
  plugins: Plugins,
  site: SiteView,
  pages: readonly FinishedPage[],
  add: (file: NewFile) => string | undefined,
  problems: Problem[],
): Promise<void> {
  await forEachPlugin(plugins, "files", problems, async (hook, report) => {
    for (const file of expectList(await hook(structuredClone({ site, pages })))) {
      const message = newFileMistake(file) ?? add(file);
      if (message !== undefined) report(message);
    }
  });
}

export async function runDone(plugins: Plugins, result: BuildResult, problems: Problem[]): Promise<void> {
  await forEachPlugin(plugins, "done", problems, async (hook) => {
    await hook(structuredClone(result));
  });
}

// ----- Shared by all of them

/**
 * Runs one hook for each plugin in turn. Every plugin gets its own copy of the
 * input, so changing it can't affect Docweave or another plugin.
 */
async function forEachPlugin<Name extends keyof Hooks>(
  plugins: Plugins,
  name: Name,
  problems: Problem[],
  call: (hook: NonNullable<Hooks[Name]>, report: (message: string) => void) => Promise<void>,
): Promise<void> {
  for (const plugin of plugins) {
    const { hooks } = plugin.contributions;
    const hook = hooks?.[name];
    if (!hook) continue;

    const report = (message: string) => {
      problems.push({ file: "docweave.yaml", message: `Plugin "${plugin.name}", ${name}: ${message}` });
    };
    try {
      await call(hook.bind(hooks) as NonNullable<Hooks[Name]>, report);
    } catch (error) {
      report(error instanceof Error ? error.message : String(error));
    }
  }
}

function expectList<T>(value: readonly T[]): readonly T[] {
  if (!Array.isArray(value)) throw new Error("it must return a list");
  return value;
}

function newFileMistake({ path, contents }: NewFile): string | undefined {
  if (!isInside(path)) return `"${path}" is not a path inside the site`;
  if (typeof contents !== "string" && !(contents instanceof Uint8Array)) return `"${path}" has no "contents"`;
  return undefined;
}

function isPageOrLayout(file: unknown, places: readonly DocsPlace[]): boolean {
  if (!isInside(file)) return false;
  const { inside } = locateFile(file, places);
  return fileToRoute(inside) !== undefined || /(^|\/)layout\.yaml$/.test(inside);
}

/** Whether a path stays inside the folder it is meant for. */
function isInside(path: unknown): path is string {
  if (typeof path !== "string" || path === "" || /^[/\\]|\\|:/.test(path)) return false;
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}
