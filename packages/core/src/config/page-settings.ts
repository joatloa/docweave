import type { Hero, Inheritable, PageSettings, Problem, Template, Visibility } from "../model.js";
import { Settings } from "./settings.js";
import type { ParsedYaml } from "./yaml.js";

const TEMPLATES: readonly Template[] = ["doc", "landing", "page"];

/** From the least to the most restrictive. */
export const VISIBILITIES: readonly Visibility[] = ["public", "internal", "private"];

export const INHERITABLE = ["template", "visibility", "listed", "hero"];

const KEYS = ["title", "label", "description", "icon", "tab", ...INHERITABLE];
const HINTS = { order: '"order" goes in the folder\'s layout.yaml' };

/** Reads what a page says about itself. In a YAML or JSON page, `contents` is beside the settings. */
export function readPageSettings(yaml: ParsedYaml, file: string, isMarkdown: boolean, problems: Problem[]): PageSettings {
  const settings = Settings.open(yaml, file, isMarkdown ? KEYS : [...KEYS, "contents"], HINTS, problems);
  return {
    title: settings.text("title"),
    label: settings.text("label"),
    description: settings.text("description"),
    icon: settings.icon("icon"),
    tab: settings.flag("tab"),
    ...readInheritable(settings, file),
  };
}

/** Reads the settings that a page has itself and a folder has under `defaults`. */
export function readInheritable(settings: Settings, file: string): Inheritable {
  const hero = settings.group("hero", ["title", "description", "announcement", "actions"]);
  return {
    template: settings.oneOf("template", TEMPLATES),
    visibility: settings.oneOf("visibility", VISIBILITIES),
    listed: settings.flag("listed"),
    hero: hero && readHero(hero, file),
  };
}

function readHero(settings: Settings, file: string): Hero {
  return {
    title: settings.text("title"),
    description: settings.text("description"),
    announcement: settings.link("announcement"),
    actions: settings.list("actions", (items, index) => items.link(index)),
    file,
  };
}
