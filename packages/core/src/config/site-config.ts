import type { Problem } from "../problem.js";
import { SettingsReader, type SiteLink, defined } from "./settings-reader.js";
import { readTheme } from "./theme.js";
import { cleanSource, isRecord, parseYaml } from "./yaml.js";

export type { SiteLink };

/** A plugin to load: a file that starts with `./`, or a package. */
export interface PluginSetting {
  use: string;
  options: Record<string, unknown>;
  line: number;
}

/** What the site is. Paths and links are relative to the docs folder. */
export interface SiteConfig {
  name?: string;
  description?: string;
  /** The public address, used for the sitemap and link previews. */
  url?: string;
  repository?: string;
  logo?: string;
  favicon?: string;
  stylesheet?: string;
  /** CSS properties from the `theme` settings. */
  theme: Record<string, string>;
  plugins: PluginSetting[];
  /** The highlighted link at the end of the header. */
  action?: SiteLink;
  /** A group, so that settings for single kinds of animation can join `enabled` later. */
  animations: { enabled: boolean };
  links: SiteLink[];
  social: (SiteLink & { icon: string })[];
  docs: string;
  out: string;
}

const KEYS = "name description url repository logo favicon stylesheet theme plugins animations action links social docs out".split(" ");
const HINTS = {
  accent: '"accent" is now under "theme", in "colors"',
  nav: '"nav" is gone. Pages are found automatically; set their order in layout.yaml',
  hero: '"hero" now goes under "defaults" in docs/layout.yaml',
};

/** Parses `docweave.yaml`. It can describe the site, but never its pages. */
export function parseConfig(source: string): { config: SiteConfig; problems: Problem[] } {
  const file = "docweave.yaml";
  const problems: Problem[] = [];
  const yaml = parseYaml(cleanSource(source), file, problems);
  const read = new SettingsReader(yaml, file, problems);
  const data = read.group(yaml.data, [], KEYS, HINTS) ?? {};

  let url = read.url(data, "url");
  if (url !== undefined && !/^https?:\/\/[^/]/.test(url)) url = read.report(["url"], '"url" must start with https://');

  const animations = read.group(data.animations, ["animations"], ["enabled"]) ?? {};

  const config: SiteConfig = {
    ...defined<Omit<SiteConfig, "theme" | "plugins" | "animations" | "links" | "social" | "docs" | "out">>({
      name: read.text(data, "name"),
      description: read.text(data, "description"),
      url,
      repository: read.url(data, "repository"),
      logo: read.url(data, "logo"),
      favicon: read.url(data, "favicon"),
      stylesheet: read.url(data, "stylesheet"),
      action: read.link(data.action, ["action"]),
    }),
    theme: readTheme(data.theme, (path, message) => read.report(["theme", ...path], message)),
    plugins: read.list(data, "plugins", (item, path) => {
      const entry = typeof item === "string" ? { use: item } : isRecord(item) ? read.group(item, path, ["use", "options"]) : undefined;
      if (!entry || typeof entry.use !== "string") return read.report(path, "A plugin is a file or package name, or has a `use`");
      const options = read.group(entry.options, [...path, "options"], Object.keys(isRecord(entry.options) ? entry.options : {}));
      return { use: entry.use, options: options ?? {}, line: read.lineOf(path) };
    }),
    animations: { enabled: read.flag(animations, "enabled", ["animations"]) ?? true },
    links: read.list(data, "links", (item, path) => read.link(item, path)),
    social: read.list(data, "social", (item, path) => {
      if (!isRecord(item) || typeof item.icon !== "string" || item.href === undefined) {
        return read.report(path, "A social link needs an `icon` and an `href`");
      }
      read.group(item, path, ["icon", "href", "label"]);
      const icon = read.icon(item, path);
      const name = item.icon.replace(/^brand:/, "");
      const link = read.link({ href: item.href, label: item.label ?? name.charAt(0).toUpperCase() + name.slice(1) }, path);
      return icon === undefined || !link ? undefined : { ...link, icon };
    }),
    docs: read.text(data, "docs") ?? "docs",
    out: read.text(data, "out") ?? "dist",
  };
  return { config, problems };
}
