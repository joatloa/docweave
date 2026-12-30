import type { FolderSettings, Problem } from "../model.js";
import { INHERITABLE, readInheritable } from "./page-settings.js";
import { Settings } from "./settings.js";
import { cleanSource, parseYaml } from "./yaml.js";

const KEYS = ["title", "icon", "tab", "order", "defaults"];
const HINTS = Object.fromEntries(
  INHERITABLE.map((key) => [key, `"${key}" goes under "defaults", because it applies to the pages below`]),
);

/** Parses a `layout.yaml`. */
export function parseLayout(file: string, source: string, problems: Problem[]): FolderSettings {
  const yaml = parseYaml(cleanSource(source), file, problems);
  const settings = Settings.open(yaml, file, KEYS, HINTS, problems);

  const isRoot = !file.includes("/");
  if (isRoot) {
    for (const key of ["icon", "tab"]) {
      if (settings.value(key) !== undefined) settings.report(key, `"${key}" has no effect in the docs folder itself`);
    }
  }

  const defaults = settings.group("defaults", INHERITABLE);
  return {
    title: settings.text("title"),
    icon: settings.icon("icon"),
    tab: isRoot ? undefined : settings.flag("tab"),
    order: settings.list("order", readOrderedName),
    defaults: defaults ? readInheritable(defaults, file) : {},
  };
}

function readOrderedName(items: Settings, index: number): FolderSettings["order"][number] | undefined {
  const name = items.value(index);
  if (typeof name !== "string") return items.report(index, '"order" lists names of files and folders');
  return { name, line: items.lineOf(index) };
}
