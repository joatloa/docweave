/**
 * Where Docweave's own files are. The published package has a different
 * layout, so `scripts/pack.mjs` replaces this module and nothing else.
 */
export const ownFiles = {
  /** The script on every page of a site. */
  browserScript: import.meta.resolve("@docweave/browser/script"),
  /** What `docweave/plugin` means to a plugin. */
  pluginContract: import.meta.resolve("@docweave/plugin"),
  /** Runs inside Node's module loader when plugins are imported. */
  resolveHooks: new URL("../bin/resolve-hooks.js", import.meta.url).href,
};
