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

let isPrepared = false;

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

export function isLocalPlugin(use: string): boolean {
  return /^\.{1,2}\//.test(use);
}

/**
 * Imports the plugins listed in `docweave.yaml`, in order. Node keeps every
 * module it has loaded, so `dev` passes a new `revision` to load files again.
 */
export async function loadPlugins(root: string, settings: readonly PluginSetting[], problems: Problem[], revision = 0): Promise<LoadedPlugin[]> {
  const loaded: LoadedPlugin[] = [];
  if (settings.length > 0) await prepareLoader();

  for (const setting of settings) {
    const { use, line } = setting;
    const report = (message: string) => problems.push({ file: "docweave.yaml", line, message });
    try {
      let url: string;
      if (isLocalPlugin(use)) {
        const file = resolve(root, use);
        const modified = await stat(file).then((info) => info.mtimeMs, () => undefined);
        if (modified === undefined) {
          report(`There is no plugin at ${use}`);
          continue;
        }
        url = `${pathToFileURL(file).href}?v=${modified}-${revision}`;
      } else {
        url = `docweave-project:?${new URLSearchParams({ use, from: pathToFileURL(join(root, "docweave.yaml")).href })}`;
      }
      const module = (await import(url)) as { default?: unknown };
      if (module.default === undefined) report(`Plugin "${use}" has no default export`);
      else loaded.push({ setting, plugin: module.default });
    } catch (error) {
      const { code, message } = error as NodeJS.ErrnoException;
      const isMissing = !isLocalPlugin(use) && code === "ERR_MODULE_NOT_FOUND" && message.includes(`'${use}'`);
      if (code === "ERR_UNKNOWN_FILE_EXTENSION" && /\.[cm]?ts"/.test(message)) {
        report(`Plugin "${use}" is TypeScript, which needs Node 22.18 or newer. This is ${process.versions.node}. Browser code can be TypeScript in any version`);
        continue;
      }
      report(isMissing ? `Plugin "${use}" isn't installed. Run: npm install --save-dev ${use}` : `Plugin "${use}" couldn't be loaded: ${message}`);
    }
  }
  return loaded;
}
