import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { type LibraryConfig, type DocsPlace, type Problem, readOptions } from "@docweave/core";
import type { ApiPackage, BlockDefinition, LanguageDefinition } from "@docweave/plugin";
import type { ActivePlugin } from "./plugins/extensions.js";

/** The package is loaded only here, and only for a site with an API reference. */
const loadApi = () => import("@docweave/api");

export type Reference = import("@docweave/api").Reference;
type PackageSource = import("@docweave/api").PackageSource;
type Place = DocsPlace & { config: LibraryConfig; folder: string };

/** The blocks that reference pages are made of, if any library has a reference. */
export async function referenceBlocksFor(places: readonly Place[]): Promise<readonly BlockDefinition[]> {
  return places.some(({ config }) => config.reference) ? (await loadApi()).referenceBlocks : [];
}

export const settleReference = async (...input: Parameters<Awaited<ReturnType<typeof loadApi>>["settleReference"]>) =>
  (await loadApi()).settleReference(...input);

/** Asks the languages to read every package that a library documents, and plans their pages. */
export async function loadReference(
  root: string,
  places: readonly Place[],
  plugins: readonly ActivePlugin[],
  problems: Problem[],
): Promise<Reference | undefined> {
  if (!places.some(({ config }) => config.reference)) return undefined;

  // ----- Languages
  const languages = new Map<string, LanguageDefinition>();
  for (const { name, line, contributions } of plugins) {
    for (const language of contributions.languages ?? []) {
      if (!languages.has(language.name)) languages.set(language.name, language);
      else problems.push({ file: "docweave.yaml", line, message: `Plugin "${name}" reads ${language.name}, as another plugin does. Use one` });
    }
  }

  // ----- Packages. They don't depend on each other, so they are read at the same time
  const work = places.flatMap((place) =>
    (place.config.reference?.packages ?? []).map(async (setting): Promise<PackageSource | undefined> => {
      const report = (message: string) => void problems.push({ file: place.configFile, line: setting.line, message });
      const language = languages.get(setting.language);
      if (!language) {
        report(`No plugin reads "${setting.language}". Add one to "plugins" in the project's docweave.yaml, such as docweave-typescript or docweave-rust`);
        return undefined;
      }
      const options = readOptions(language.name, language.options ?? {}, setting.options, report);
      if (!options) return undefined;
      try {
        const data = await read(language, resolve(root, place.folder, setting.folder), options);
        return { library: place, reference: place.config.reference!, setting, language, data };
      } catch (error) {
        report(`The API in "${setting.folder}" couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
        return undefined;
      }
    }),
  );
  const sources = (await Promise.all(work)).filter((source) => source !== undefined);
  return (await loadApi()).planReference(sources, problems);
}

// ----- Reading a package only when its files have changed, as most changes in `dev` are to pages

const cache = new Map<string, { language: LanguageDefinition; data: ApiPackage; times: Map<string, number> }>();

async function read(language: LanguageDefinition, folder: string, options: Record<string, unknown>): Promise<ApiPackage> {
  const key = JSON.stringify([language.name, folder, options]);
  const last = cache.get(key);
  if (last && last.language.extract === language.extract && (await isUnchanged(last.times))) return last.data;

  const data = await language.extract({ folder, options });
  const times = await Promise.all(data.sources.map(async (file) => [file, await timeOf(file)] as const));
  cache.set(key, { language, data, times: new Map(times) });
  return data;
}

async function isUnchanged(times: ReadonlyMap<string, number>): Promise<boolean> {
  const checks = await Promise.all([...times].map(async ([file, time]) => (await timeOf(file)) === time));
  return checks.every(Boolean);
}

const timeOf = (file: string) => stat(file).then(({ mtimeMs }) => mtimeMs, () => 0);
