import type { LibraryConfig, LibrarySetting, PackageSetting, PluginSetting, Problem, ReferenceSetting, SiteConfig, SiteLink } from "../model.js";
import { normalizePath } from "../routes/places.js";
import { Settings } from "./settings.js";
import { readTheme } from "./theme.js";
import { cleanSource, isRecord, parseYaml } from "./yaml.js";

const FILE = "docweave.yaml";

/** What a library can say about itself. */
const LIBRARY_KEYS = ["name", "description", "url", "repository", "edit", "links", "docs", "reference"];

/** What is the same in the whole site. */
const PROJECT_KEYS = [
  "logo",
  "favicon",
  "stylesheet",
  "theme",
  "plugins",
  "animations",
  "action",
  "social",
  "out",
  "libraries",
];

const HINTS = {
  accent: '"accent" is now under "theme", in "colors"',
  nav: '"nav" is gone. Pages are found automatically; set their order in layout.yaml',
  hero: '"hero" now goes under "defaults" in docs/layout.yaml',
};

/** Parses `docweave.yaml`. Every setting is optional, and so is the file: its source can be empty. */
export function parseConfig(source: string, defaultName: string, problems: Problem[]): SiteConfig {
  const yaml = parseYaml(cleanSource(source), FILE, problems);
  const settings = Settings.open(yaml, FILE, [...LIBRARY_KEYS, ...PROJECT_KEYS], HINTS, problems);
  const animations = settings.group("animations", ["enabled"]);

  return {
    ...readLibrary(settings, defaultName),
    libraries: readLibraries(settings),
    logo: settings.url("logo"),
    favicon: settings.url("favicon"),
    stylesheet: settings.url("stylesheet"),
    action: settings.link("action"),
    theme: readTheme(settings.value("theme"), (path, message) => {
      problems.push({ file: FILE, line: yaml.lineOf(["theme", ...path]), message });
    }),
    plugins: settings.list("plugins", readPlugin),
    animations: { enabled: animations?.flag("enabled") ?? true },
    social: settings.list("social", readSocialLink),
    out: settings.text("out") ?? "dist",
  };
}

/** Parses the `docweave.yaml` of a library. It is optional too. `file` is its name in messages. */
export function parseLibraryConfig(source: string, file: string, defaultName: string, problems: Problem[]): LibraryConfig {
  const hints = Object.fromEntries(
    PROJECT_KEYS.map((key) => [key, `"${key}" applies to the whole site, so it goes in the project's docweave.yaml`]),
  );
  hints.libraries = "A library can't have libraries of its own. List them in the project's docweave.yaml";
  const yaml = parseYaml(cleanSource(source), file, problems);
  return readLibrary(Settings.open(yaml, file, LIBRARY_KEYS, hints, problems), defaultName);
}

function readLibrary(settings: Settings, defaultName: string): LibraryConfig {
  return {
    name: settings.text("name") ?? defaultName,
    description: settings.text("description"),
    url: readWebAddress(settings, "url"),
    repository: settings.url("repository"),
    edit: readWebAddress(settings, "edit"),
    links: settings.list("links", (items, index) => items.link(index)),
    docs: settings.text("docs") ?? "docs",
    reference: readReference(settings),
  };
}

function readReference(settings: Settings): ReferenceSetting | undefined {
  const reference = settings.group("reference", ["address", "packages", "external"]);
  if (!reference) return undefined;

  const packages = reference.list("packages", readPackage);
  if (packages.length === 0 && !Array.isArray(reference.value("packages"))) {
    return settings.report("reference", '"reference" needs `packages`, a list of what to document');
  }
  const address = reference.text("address") ?? "api";
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(address) || address === "index") {
    return reference.report("address", `"${address}" can't be an address. Use letters, numbers and hyphens`);
  }

  const external: Record<string, string> = {};
  const others = reference.group("external");
  for (const name of Object.keys((reference.value("external") as object | undefined) ?? {})) {
    const url = others?.url(name);
    if (url !== undefined) external[name] = url;
  }
  return { address, packages, external };
}

function readPackage(items: Settings, index: number): PackageSetting | undefined {
  const group = isRecord(items.value(index)) ? items.group(index, ["language", "folder", "address", "options"]) : undefined;
  const language = group?.text("language");
  if (!group || language === undefined) return items.report(index, "A package needs a `language`, and a `folder` if it isn't this one");

  const address = group.text("address");
  if (address !== undefined && !/^[a-z0-9][a-z0-9-]*$/i.test(address)) {
    return group.report("address", `"${address}" can't be an address. Use letters, numbers and hyphens`);
  }
  // The language itself says which options it has.
  const options = group.group("options") ? (group.value("options") as Record<string, unknown>) : {};
  return { language, folder: group.text("folder") ?? ".", address, options, line: items.lineOf(index) };
}

function readLibraries(settings: Settings): LibrarySetting[] {
  const taken = new Set<string>();
  return settings.list("libraries", (items, index) => {
    const item = items.value(index);
    const group = isRecord(item) ? items.group(index, ["folder", "address"]) : undefined;
    const written = group ? group.value("folder") : item;
    if (typeof written !== "string" || (group && group.value("folder") === undefined)) {
      return items.report(index, "A library is a folder, or has a `folder` and an `address`");
    }

    const folder = normalizePath(written);
    if (folder === "" || /^[/\\]|^[a-z]:/i.test(written)) {
      return items.report(index, `"${written}" must be a folder below or beside the project, relative to docweave.yaml`);
    }
    const address = group?.text("address") ?? folder.slice(folder.lastIndexOf("/") + 1);
    // The same rules as for the name of a folder in docs.
    if (!/^[^\s/\\._[(@#?%][^\s/\\#?%]*$/.test(address) || address === "index") {
      return items.report(index, `"${address}" can't be an address. Set "address" to a name such as "core"`);
    }
    if (taken.has(address.toLowerCase())) {
      return items.report(index, `Two libraries have the address "${address}". Give one of them another "address"`);
    }
    taken.add(address.toLowerCase());
    return { folder, address, line: items.lineOf(index) };
  });
}

function readWebAddress(settings: Settings, key: "url" | "edit"): string | undefined {
  const url = settings.url(key);
  if (url === undefined || /^https?:\/\/[^/]/.test(url)) return url;
  return settings.report(key, `"${key}" must start with https://`);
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
