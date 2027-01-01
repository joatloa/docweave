/**
 * The public plugin contract, imported as `docweave/plugin`. Everything
 * exported here is public. Everything else in Docweave is internal.
 */

// ----- A plugin
export { type Contributions, type Plugin, PLUGIN_API, definePlugin } from "./plugin.js";
export type { OptionSchema, OptionSchemas, OptionValues } from "./options.js";

// ----- What it can add
export { type BlockContext, type BlockDefinition, type ChildBlock, defineBlock } from "./blocks.js";
export type { RegionContext, RegionName, Regions } from "./regions.js";
export type { ThemeColor, ThemeDefinition, ThemeSettings } from "./theme.js";
export type {
  BuildResult,
  FinishedPage,
  Hooks,
  NewFile,
  NewPage,
  PageProblem,
  SearchEntry,
} from "./hooks.js";

export type {
  ApiPackage,
  ApiSymbol,
  ExtractInput,
  LanguageDefinition,
  Signature,
  SymbolKind,
  SymbolReference,
} from "./languages.js";

// ----- What it works with
export type { Example, FileUrl, LibraryView, Navigation, NavigationItem, PageHelpers, PageView, SiteView } from "./context.js";
export { type Html, type HtmlValue, html, isHtml, raw } from "./html.js";
