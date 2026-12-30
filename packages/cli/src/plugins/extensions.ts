import { type BlockRegistry, type PluginSetting, type Problem, createBlockRegistry, readOptions, readTheme } from "@docweave/core";
import { type Contributions, type FileUrl, type Hooks, PLUGIN_API, type Plugin } from "@docweave/plugin";
import { builtInBlocks } from "@docweave/renderer";
import { checkContributions, listContributions } from "./contribution-points.js";
import type { LoadedPlugin } from "./load-plugins.js";

type RegionFunctions = NonNullable<Contributions["regions"]>;

/** Everything plugins add, checked and ready to use. */
export interface Extensions {
  /** What is loaded, for people to read. */
  plugins: { name: string; use: string; contributions: Record<string, string[]> }[];
  blocks: BlockRegistry;
  regions: { plugin: string; regions: RegionFunctions }[];
  hooks: { plugin: string; hooks: Hooks }[];
  /** CSS properties, with the author's settings over the theme plugin's. */
  themeProperties: Record<string, string>;
  themeFiles: { plugin: string; styles?: FileUrl; files: readonly FileUrl[] }[];
}

export async function registerPlugins(
  loaded: readonly LoadedPlugin[],
  themeSettings: Record<string, string>,
  problems: Problem[],
): Promise<Extensions> {
  const contributions: { plugin: string; setting: PluginSetting; parts: Contributions }[] = [];

  for (const { setting, plugin } of loaded) {
    const report = (message: string) => void problems.push({ file: "docweave.yaml", line: setting.line, message });
    const checked = checkPlugin(plugin, setting.use, report);
    if (!checked) continue;
    if (contributions.some((other) => other.plugin === checked.name)) {
      report(`Two plugins are called "${checked.name}"`);
      continue;
    }
    const options = readOptions(checked.name, checked.options ?? {}, setting.options);
    options.messages.forEach(report);
    if (options.messages.length > 0) continue;
    try {
      const parts = await checked.setup({ options: options.values });
      const messages = checkContributions(parts);
      for (const message of messages) report(`Plugin "${checked.name}": ${message}`);
      if (messages.length === 0) contributions.push({ plugin: checked.name, setting, parts });
    } catch (error) {
      report(`Plugin "${checked.name}" couldn't start: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const { blocks, messages } = createBlockRegistry(
    builtInBlocks,
    contributions.map(({ plugin, parts }) => ({ plugin, blocks: parts.blocks ?? [] })),
  );
  problems.push(...messages.map((message) => ({ file: "docweave.yaml", message })));

  const themes = contributions.filter(({ parts }) => parts.theme);
  const [theme, secondTheme] = themes;
  if (theme && secondTheme) {
    problems.push({ file: "docweave.yaml", message: `Plugins "${theme.plugin}" and "${secondTheme.plugin}" are both themes. Use one` });
  }
  const themeProperties = theme
    ? readTheme(theme.parts.theme!.settings, (path, message) =>
        problems.push({ file: "docweave.yaml", line: theme.setting.line, message: `Plugin "${theme.plugin}", ${["theme", ...path].join(".")}: ${message}` }),
      )
    : {};

  return {
    plugins: contributions.map(({ plugin, setting, parts }) => ({ name: plugin, use: setting.use, contributions: listContributions(parts) })),
    blocks,
    regions: contributions.flatMap(({ plugin, parts }) => (parts.regions ? { plugin, regions: parts.regions } : [])),
    hooks: contributions.flatMap(({ plugin, parts }) => (parts.hooks ? { plugin, hooks: parts.hooks } : [])),
    themeProperties: { ...themeProperties, ...themeSettings },
    themeFiles: theme
      ? [{ plugin: theme.plugin, files: theme.parts.theme!.files ?? [], ...(theme.parts.theme!.styles && { styles: theme.parts.theme!.styles }) }]
      : [],
  };
}

function checkPlugin(value: unknown, use: string, report: (message: string) => void): Plugin | undefined {
  const plugin = value as Partial<Plugin> | null;
  if (typeof plugin !== "object" || plugin === null || typeof plugin.setup !== "function" || typeof plugin.name !== "string") {
    report(`"${use}" is not a plugin. Its default export needs a "name", an "api" version and a "setup" function`);
  } else if (!/^(@[a-z0-9-]+\/)?[a-z0-9][a-z0-9-]*$/.test(plugin.name)) {
    report(`"${plugin.name}" is not a valid plugin name. Use lowercase letters, numbers and hyphens`);
  } else if (plugin.api !== PLUGIN_API) {
    const isNewer = typeof plugin.api === "number" && plugin.api > PLUGIN_API;
    const advice = isNewer ? "Update Docweave" : "Update the plugin";
    report(`Plugin "${plugin.name}" is made for plugin version ${plugin.api}, and this Docweave supports ${PLUGIN_API}. ${advice}`);
  } else {
    return plugin as Plugin;
  }
  return undefined;
}
