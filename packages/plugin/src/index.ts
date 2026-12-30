/**
 * The public plugin contract, imported as `docweave/plugin`. Everything
 * exported here is public. Everything else in Docweave is internal.
 */
export type { BlockContext, BlockDefinition, ChildBlock, PageHelpers } from "./blocks.js";
export { defineBlock } from "./blocks.js";
export type { FileUrl } from "./file-url.js";
export type {
  BuildResult,
  FinishedPage,
  Hooks,
  NewFile,
  NewPage,
  PageProblem,
  SearchEntry,
} from "./hooks.js";
export { type Html, type HtmlValue, html, isHtml, raw } from "./html.js";
export type { OptionSchema, OptionSchemas, OptionValues } from "./options.js";
export { type Contributions, type Plugin, PLUGIN_API, definePlugin } from "./plugin.js";
export type { Example, NavigationItem, PageView, RegionContext, RegionName, Regions, SiteView } from "./regions.js";
export type { ThemeColor, ThemeDefinition, ThemeSettings } from "./theme.js";
