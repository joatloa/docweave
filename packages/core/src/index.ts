// ----- The data
export type * from "./model.js";

// ----- Files and addresses
export { encodePath, htmlFile, markdownFile, pageUrl, rootFrom } from "./routes/addresses.js";
export { type LinkTarget, resolveLink } from "./routes/links.js";
export { checkLibraryAddresses, locateFile, normalizePath, placeFile, placeRoute } from "./routes/places.js";
export { type RoutePlan, fileToRoute, layoutFileOf, planRoutes } from "./routes/routes.js";

// ----- Settings
export { readOptions } from "./config/options.js";
export { parseConfig, parseLibraryConfig } from "./config/site-config.js";
export { readTheme } from "./config/theme.js";

// ----- Contents
export { type BlockRegistry, type RegisteredBlock, createBlockRegistry } from "./content/block-registry.js";
export { type MadeDocs, parseDocs } from "./content/parse-docs.js";

// ----- The site
export { type SiteOptions, buildSite, libraryOf } from "./site/build-site.js";
export { NOT_FOUND_ROUTE, notFoundPage } from "./site/generated-pages.js";
export { type Manifest, createManifest } from "./site/manifest.js";
export { pagesIn } from "./site/navigation.js";
export { omitUndefined, viewPage, viewSettings, viewSite } from "./site/plugin-views.js";
