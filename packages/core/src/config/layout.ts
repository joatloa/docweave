import type { Problem } from "../problem.js";
import { type Settings, SettingsReader, type SiteLink, defined } from "./settings-reader.js";
import { cleanSource, parseYaml } from "./yaml.js";

const TEMPLATES = ["doc", "landing", "page"] as const;
/** From the least to the most restrictive. */
export const VISIBILITIES = ["public", "unlisted", "internal", "private"] as const;

/** `doc` has a sidebar and TOC, `page` is one column, `landing` sits beside the introduction panel. */
export type Template = (typeof TEMPLATES)[number];
export type Visibility = (typeof VISIBILITIES)[number];

/** The introduction panel beside landing pages. */
export interface Hero {
  title?: string;
  description?: string;
  announcement?: SiteLink;
  actions: SiteLink[];
  /** The file it was written in, which its links are relative to. */
  file: string;
}

/** Settings that a page can set itself or inherit from the folders above it. */
export interface Inheritable {
  template?: Template;
  visibility?: Visibility;
  hero?: Hero;
}

export interface FolderSettings {
  title?: string;
  icon?: string;
  tab?: boolean;
  order: { name: string; line: number }[];
  defaults: Inheritable;
}

export const INHERITABLE = ["template", "visibility", "hero"];

/** Parses a `layout.yaml`. */
export function parseLayout(file: string, source: string): { settings: FolderSettings; problems: Problem[] } {
  const problems: Problem[] = [];
  const yaml = parseYaml(cleanSource(source), file, problems);
  const read = new SettingsReader(yaml, file, problems);
  const isRoot = !file.includes("/");

  const hints = Object.fromEntries(INHERITABLE.map((key) => [key, `"${key}" goes under "defaults", because it applies to the pages below`]));
  const data = read.group(yaml.data, [], ["title", "icon", "tab", "order", "defaults"], hints) ?? {};
  if (isRoot) {
    for (const key of ["icon", "tab"]) {
      if (data[key] !== undefined) read.report([key], `"${key}" has no effect in the docs folder itself`);
    }
  }
  const defaults = read.group(data.defaults, ["defaults"], INHERITABLE) ?? {};

  return {
    settings: {
      ...defined<Pick<FolderSettings, "title" | "icon" | "tab">>({
        title: read.text(data, "title"),
        icon: read.icon(data),
        tab: isRoot ? undefined : read.flag(data, "tab"),
      }),
      order: read.list(data, "order", (name, path) =>
        typeof name === "string"
          ? { name, line: read.lineOf(path) }
          : read.report(path, '"order" lists names of files and folders'),
      ),
      defaults: readInheritable(read, defaults, file, ["defaults"]),
    },
    problems,
  };
}

export function readInheritable(read: SettingsReader, settings: Settings, file: string, path: string[] = []): Inheritable {
  const heroPath = [...path, "hero"];

  const hero = read.group(settings.hero, heroPath, ["title", "description", "announcement", "actions"]);

  return defined<Inheritable>({
    template: read.oneOf(settings, "template", TEMPLATES, path),
    visibility: read.oneOf(settings, "visibility", VISIBILITIES, path),
    hero: hero && {
      ...defined<Pick<Hero, "title" | "description" | "announcement">>({
        title: read.text(hero, "title", heroPath),
        description: read.text(hero, "description", heroPath),
        announcement: read.link(hero.announcement, [...heroPath, "announcement"]),
      }),
      actions: read.list(hero, "actions", (item, itemPath) => read.link(item, itemPath), heroPath),
      file,
    },
  });
}
