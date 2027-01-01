import { type BlockRegistry, type Problem, createBlockRegistry, readOptions, readTheme } from "@docweave/core";
import { type BlockDefinition, type Contributions, PLUGIN_API, type Plugin } from "@docweave/plugin";
import { builtInBlocks } from "@docweave/renderer";
import { checkContributions } from "./contributions.js";
import type { LoadedPlugin } from "./load-plugins.js";

/** Everything plugins add, checked and ready to use. */
export interface Extensions {
  /** In the order the author listed them. */
  plugins: ActivePlugin[];
  /** The built-in components and those of plugins. */
  blocks: BlockRegistry;
  /** CSS properties, with the author's settings over the theme plugin's. */
  themeProperties: Record<string, string>;
}

/** A plugin that started without mistakes. */
export interface ActivePlugin {
  name: string;
  /** How it is written in `docweave.yaml`. */
  use: string;
  line: number;
  contributions: Contributions;
}

export async function startPlugins(
  loaded: readonly LoadedPlugin[],
  themeSettings: Record<string, string>,
  problems: Problem[],
  moreBlocks: readonly BlockDefinition[] = [],
): Promise<Extensions> {
  const plugins: ActivePlugin[] = [];
  for (const item of loaded) {
    const plugin = await startPlugin(item, plugins, problems);
    if (plugin) plugins.push(plugin);
  }

  const added = plugins.map(({ name, contributions }) => ({ plugin: name, blocks: contributions.blocks ?? [] }));
  return {
    plugins,
    blocks: createBlockRegistry([...builtInBlocks, ...moreBlocks], added, problems),
    themeProperties: { ...readPluginTheme(plugins, problems), ...themeSettings },
  };
}

/** Checks a plugin and its options, and asks it what it adds. */
async function startPlugin(
  { setting, plugin: exported }: LoadedPlugin,
  others: readonly ActivePlugin[],
  problems: Problem[],
): Promise<ActivePlugin | undefined> {
  const { use, line } = setting;
  const report = (message: string) => void problems.push({ file: "docweave.yaml", line, message });

  const mistake = shapeMistake(exported, use);
  if (mistake !== undefined) {
    report(mistake);
    return undefined;
  }
  const plugin = exported as Plugin;
  const { name } = plugin;
  if (others.some((other) => other.name === name)) {
    report(`Two plugins are called "${name}"`);
    return undefined;
  }

  const options = readOptions(name, plugin.options ?? {}, setting.options, report);
  if (!options) return undefined;

  try {
    const contributions = await plugin.setup({ options });
    const messages = checkContributions(contributions);
    for (const message of messages) report(`Plugin "${name}": ${message}`);
    return messages.length === 0 ? { name, use, line, contributions } : undefined;
  } catch (error) {
    report(`Plugin "${name}" couldn't start: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}

function shapeMistake(exported: unknown, use: string): string | undefined {
  const plugin = exported as Partial<Plugin> | null;
  if (typeof plugin !== "object" || typeof plugin?.setup !== "function" || typeof plugin.name !== "string") {
    return `"${use}" is not a plugin. Its default export needs a "name", an "api" version and a "setup" function`;
  }

  const { name, api } = plugin;
  if (!/^(@[a-z0-9-]+\/)?[a-z0-9][a-z0-9-]*$/.test(name)) {
    return `"${name}" is not a valid plugin name. Use lowercase letters, numbers and hyphens`;
  }
  if (api !== PLUGIN_API) {
    const isNewer = typeof api === "number" && api > PLUGIN_API;
    const advice = isNewer ? "Update Docweave" : "Update the plugin";
    return `Plugin "${name}" is made for plugin version ${api}, and this Docweave supports ${PLUGIN_API}. ${advice}`;
  }
  return undefined;
}

/** Reads the settings of the one plugin that may be a theme. */
function readPluginTheme(plugins: readonly ActivePlugin[], problems: Problem[]): Record<string, string> {
  const [theme, second] = plugins.filter(({ contributions }) => contributions.theme);
  if (!theme) return {};
  if (second) {
    const message = `Plugins "${theme.name}" and "${second.name}" are both themes. Use one`;
    problems.push({ file: "docweave.yaml", message });
  }

  return readTheme(theme.contributions.theme?.settings, (path, message) => {
    const setting = ["theme", ...path].join(".");
    problems.push({ file: "docweave.yaml", line: theme.line, message: `Plugin "${theme.name}", ${setting}: ${message}` });
  });
}
