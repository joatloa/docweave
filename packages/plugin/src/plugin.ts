import type { BlockDefinition } from "./blocks.js";
import type { Hooks } from "./hooks.js";
import type { LanguageDefinition } from "./languages.js";
import type { Html } from "./html.js";
import type { OptionSchemas, OptionValues } from "./options.js";
import type { Regions } from "./regions.js";
import type { ThemeDefinition } from "./theme.js";

/** The contract version. It changes only when existing plugins would stop working. */
export const PLUGIN_API = 1;

/** Everything a plugin can add. Every part is optional. */
export interface Contributions {
  blocks?: readonly BlockDefinition[];
  theme?: ThemeDefinition;
  /** Each function receives a region's content so far and returns its new content. */
  regions?: { [Name in keyof Regions]?: (context: Regions[Name]) => Html };
  hooks?: Hooks;
  /** Languages whose packages can have an API reference. */
  languages?: readonly LanguageDefinition[];
}

export interface Plugin<S extends OptionSchemas = any> {
  /** Unique, and the same as the package name if it is published. */
  name: string;
  api: typeof PLUGIN_API;
  /** Settings that authors can give under `options` in `docweave.yaml`. */
  options?: S;
  setup(input: { options: OptionValues<S> }): Contributions | Promise<Contributions>;
}

/** Returns the plugin unchanged. In TypeScript it gives `options` exact types. */
export function definePlugin<const S extends OptionSchemas = {}>(plugin: Plugin<S>): Plugin<S> {
  return plugin;
}
