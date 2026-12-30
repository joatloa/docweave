import { stat } from "node:fs/promises";
import * as nodeModule from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { PluginSetting, Problem } from "@docweave/core";
import { ownFiles } from "../own-files.js";

/** What a plugin file exports, not checked yet. */
export interface LoadedPlugin {
  setting: PluginSetting;
  plugin: unknown;
}

export function isLocalPlugin(use: string): boolean {
  return /^\.{1,2}\//.test(use);
}

/**
 * Imports the plugins listed in `docweave.yaml`, in order. Node keeps every
 * module it has loaded, so `dev` passes a new `revision` to load files again.
 */
export async function loadPlugins(
  root: string,
  settings: readonly PluginSetting[],
  revision: number,
  problems: Problem[],
): Promise<LoadedPlugin[]> {
  const loaded: LoadedPlugin[] = [];
  if (settings.length > 0) await prepareLoader();

  for (const setting of settings) {
    const { use, line } = setting;
    const report = (message: string) => void problems.push({ file: "docweave.yaml", line, message });

    const url = isLocalPlugin(use) ? await fileAddress(root, use, revision) : packageAddress(root, use);
    if (url === undefined) {
      report(`There is no plugin at ${use}`);
      continue;
    }
    try {
      const { default: plugin } = (await import(url)) as { default?: unknown };
      if (plugin === undefined) report(`Plugin "${use}" has no default export`);
      else loaded.push({ setting, plugin });
    } catch (error) {
      report(explainFailure(use, error as NodeJS.ErrnoException));
    }
  }
  return loaded;
}

// ----- Addresses that Node can import

async function fileAddress(root: string, use: string, revision: number): Promise<string | undefined> {
  const file = resolve(root, use);
  const modified = await stat(file).then((info) => info.mtimeMs, () => undefined);
  return modified === undefined ? undefined : `${pathToFileURL(file).href}?v=${modified}-${revision}`;
}

/** `bin/resolve-hooks.js` finds the package as if a file of the project imported it. */
function packageAddress(root: string, use: string): string {
  const from = pathToFileURL(join(root, "docweave.yaml")).href;
  return `docweave-project:?${new URLSearchParams({ use, from })}`;
}

let isPrepared = false;

/** Adds Docweave's own rules for finding modules to Node, once. */
async function prepareLoader(): Promise<void> {
  if (isPrepared) return;
  isPrepared = true;
  const data = { pluginUrl: ownFiles.pluginContract };

  // Newer versions of Node replace `register` with `registerHooks`.
  const { registerHooks } = nodeModule as { registerHooks?: (hooks: object) => void };
  if (registerHooks) {
    const { initialize, resolve: resolveHook } = await import(ownFiles.resolveHooks);
    initialize(data);
    registerHooks({ resolve: resolveHook });
  } else {
    nodeModule.register(ownFiles.resolveHooks, { data });
  }
}

// ----- Mistakes

function explainFailure(use: string, { code, message }: NodeJS.ErrnoException): string {
  if (code === "ERR_UNKNOWN_FILE_EXTENSION" && /\.[cm]?ts"/.test(message)) {
    const version = `needs Node 22.18 or newer. This is ${process.versions.node}`;
    return `Plugin "${use}" is TypeScript, which ${version}. Browser code can be TypeScript in any version`;
  }
  // The missing package can also be one that the plugin itself imports.
  if (!isLocalPlugin(use) && code === "ERR_MODULE_NOT_FOUND" && message.includes(`'${use}'`)) {
    return `Plugin "${use}" isn't installed. Run: npm install --save-dev ${use}`;
  }
  return `Plugin "${use}" couldn't be loaded: ${message}`;
}
