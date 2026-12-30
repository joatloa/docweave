import type { PluginSetting, Problem, SiteConfig, SiteLink } from "../model.js";
import { Settings } from "./settings.js";
import { readTheme } from "./theme.js";
import { cleanSource, isRecord, parseYaml } from "./yaml.js";

const FILE = "docweave.yaml";

const KEYS = [
  "name",
  "description",
  "url",
  "repository",
  "logo",
  "favicon",
  "stylesheet",
  "theme",
  "plugins",
  "animations",
  "action",
  "links",
  "social",
  "docs",
  "out",
];

const HINTS = {
  accent: '"accent" is now under "theme", in "colors"',
  nav: '"nav" is gone. Pages are found automatically; set their order in layout.yaml',
  hero: '"hero" now goes under "defaults" in docs/layout.yaml',
};

/** Parses `docweave.yaml`. Every setting is optional, and so is the file: its source can be empty. */
export function parseConfig(source: string, defaultName: string, problems: Problem[]): SiteConfig {
  const yaml = parseYaml(cleanSource(source), FILE, problems);
  const settings = Settings.open(yaml, FILE, KEYS, HINTS, problems);
  const url = readSiteUrl(settings);
  const animations = settings.group("animations", ["enabled"]);

  return {
    name: settings.text("name") ?? defaultName,
    description: settings.text("description"),
    url,
    repository: settings.url("repository"),
    logo: settings.url("logo"),
    favicon: settings.url("favicon"),
    stylesheet: settings.url("stylesheet"),
    action: settings.link("action"),
    theme: readTheme(settings.value("theme"), (path, message) => {
      problems.push({ file: FILE, line: yaml.lineOf(["theme", ...path]), message });
    }),
    plugins: settings.list("plugins", readPlugin),
    animations: { enabled: animations?.flag("enabled") ?? true },
    links: settings.list("links", (items, index) => items.link(index)),
    social: settings.list("social", readSocialLink),
    docs: settings.text("docs") ?? "docs",
    out: settings.text("out") ?? "dist",
  };
}

function readSiteUrl(settings: Settings): string | undefined {
  const url = settings.url("url");
  if (url === undefined || /^https?:\/\/[^/]/.test(url)) return url;
  return settings.report("url", '"url" must start with https://');
}

function readPlugin(items: Settings, index: number): PluginSetting | undefined {
  const line = items.lineOf(index);
  const item = items.value(index);
  if (typeof item === "string") return { use: item, options: {}, line };

  const plugin = isRecord(item) ? items.group(index, ["use", "options"]) : undefined;
  const use = plugin?.value("use");
  if (!plugin || typeof use !== "string") {
    return items.report(index, "A plugin is a file or package name, or has a `use`");
  }
  // The plugin itself says which options it has.
  const options = plugin.group("options") ? (plugin.value("options") as Record<string, unknown>) : {};
  return { use, options, line };
}

function readSocialLink(items: Settings, index: number): (SiteLink & { icon: string }) | undefined {
  const item = items.value(index);
  if (!isRecord(item) || typeof item.icon !== "string" || item.href === undefined) {
    return items.report(index, "A social link needs an `icon` and an `href`");
  }

  const settings = items.group(index, ["icon", "href", "label"])!;
  const icon = settings.icon("icon");
  const label = item.label == null ? capitalize(item.icon.replace(/^brand:/, "")) : settings.text("label");
  const href = settings.url("href");
  return icon === undefined || label === undefined || href === undefined ? undefined : { label, href, icon };
}

function capitalize(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}
