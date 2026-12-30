import { type Problem, fileToRoute } from "@docweave/core";
import type { BuildResult, FinishedPage, Hooks, NewFile, NewPage, SearchEntry, SiteView } from "@docweave/plugin";
import type { Extensions } from "./extensions.js";

type HookList = Extensions["hooks"];

/**
 * Runs one hook for each plugin in turn. Every plugin gets its own copy of the
 * input, so changing it can't affect Docweave or another plugin.
 */
async function forEach<Name extends keyof Hooks>(
  list: HookList,
  name: Name,
  problems: Problem[],
  call: (hook: NonNullable<Hooks[Name]>, report: (message: string) => void) => Promise<void>,
): Promise<void> {
  for (const { plugin, hooks } of list) {
    const hook = hooks[name];
    if (!hook) continue;
    const report = (message: string) => void problems.push({ file: "docweave.yaml", message: `Plugin "${plugin}", ${name}: ${message}` });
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

/** A path that stays inside the folder it is meant for. */
function isInside(path: unknown): path is string {
  return typeof path === "string" && path !== "" && !/^[/\\]|\\|:/.test(path) && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

export async function runPages(
  list: HookList,
  site: Pick<SiteView, "name" | "description" | "url" | "repository">,
  existing: ReadonlySet<string>,
  problems: Problem[],
): Promise<Map<string, string>> {
  const added = new Map<string, string>();
  await forEach(list, "pages", problems, async (hook, report) => {
    const pages: readonly NewPage[] = expectList(await hook({ site: { ...site } }));
    for (const { file, source } of pages) {
      const isLayout = typeof file === "string" && /(^|\/)layout\.yaml$/.test(file);
      if (!isInside(file) || (fileToRoute(file) === undefined && !isLayout)) report(`"${file}" is not the path of a page or layout.yaml`);
      else if (typeof source !== "string") report(`"${file}" has no "source" text`);
      else if (existing.has(file) || added.has(file)) report(`"${file}" already exists`);
      else added.set(file, source);
    }
  });
  return added;
}

export async function runValidate(list: HookList, site: SiteView, pages: FinishedPage[], problems: Problem[]): Promise<void> {
  await forEach(list, "validate", problems, async (hook) => {
    for (const { file, line, message } of expectList(await hook(structuredClone({ site, pages })))) {
      problems.push({ file: String(file), message: String(message), ...(typeof line === "number" && { line }) });
    }
  });
}

export async function runSearch(list: HookList, site: SiteView, entries: SearchEntry[], problems: Problem[]): Promise<SearchEntry[]> {
  const routes = new Set(entries.map(({ route }) => route));
  let result = entries;
  await forEach(list, "search", problems, async (hook, report) => {
    const next = expectList(await hook(structuredClone({ site, entries: result })));
    // Results can only lead to pages that search already contained.
    const unknown = next.find(({ route }) => !routes.has(route));
    if (unknown) report(`"${unknown.route}" is not a page in search`);
    else result = [...next];
  });
  return result;
}

export async function runFiles(list: HookList, site: SiteView, pages: FinishedPage[], problems: Problem[], add: (file: NewFile) => string | undefined): Promise<void> {
  await forEach(list, "files", problems, async (hook, report) => {
    for (const file of expectList(await hook(structuredClone({ site, pages })))) {
      if (!isInside(file.path)) report(`"${file.path}" is not a path inside the site`);
      else if (typeof file.contents !== "string" && !(file.contents instanceof Uint8Array)) report(`"${file.path}" has no "contents"`);
      else {
        const problem = add(file);
        if (problem !== undefined) report(problem);
      }
    }
  });
}

export async function runDone(list: HookList, result: BuildResult, problems: Problem[]): Promise<void> {
  await forEach(list, "done", problems, async (hook) => {
    await hook(structuredClone(result));
  });
}
