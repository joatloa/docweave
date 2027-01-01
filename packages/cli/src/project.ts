import { readFile, readdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import {
  type DocsPlace,
  type LibraryConfig,
  type MadeDocs,
  type Problem,
  type RoutePlan,
  type SiteConfig,
  type SourceLibrary,
  checkLibraryAddresses,
  locateFile,
  normalizePath,
  parseConfig,
  parseDocs,
  parseLibraryConfig,
  planRoutes,
} from "@docweave/core";
import { type Extensions, startPlugins } from "./plugins/extensions.js";
import { type LoadedPlugin, loadPlugins } from "./plugins/load-plugins.js";
import { runPages } from "./plugins/run-hooks.js";
import { type Reference, loadReference, referenceBlocksFor } from "./reference.js";

/** Everything the author wrote, read and parsed. Nothing after this step looks for source files. */
export interface Project {
  /** The full path of the project. */
  root: string;
  config: SiteConfig;
  extensions: Extensions;
  /** The project's own docs, and then those of its libraries. */
  libraries: SourceLibrary[];
  /** The API reference, if a library has one. */
  reference?: Reference;
  /** The full path of every docs folder. */
  docsFolders: string[];
  /** The full path of every folder that can have a `docweave.yaml`. */
  configFolders: string[];
  /** The full path of every file in the docs folders, by its name in the project. */
  files: ReadonlyMap<string, string>;
  problems: Problem[];
}

export interface LoadOptions {
  /** Plugins that are already in memory, in addition to those in `docweave.yaml`. */
  plugins?: readonly LoadedPlugin[];
  /** Changes whenever a file of a local plugin may have changed. */
  revision?: number;
}

/** `folder` is the library's own, which its settings are relative to. */
type Place = DocsPlace & { config: LibraryConfig; folder: string };

export async function loadProject(folder: string, { plugins = [], revision = 0 }: LoadOptions = {}): Promise<Project> {
  const root = resolve(folder);
  const problems: Problem[] = [];

  // ----- Settings and plugins
  const config = parseConfig(await readConfig(root), basename(root), problems);
  const loaded = [...plugins, ...(await loadPlugins(root, config.plugins, revision, problems))];
  const places = await findPlaces(root, config, problems);
  const extensions = await startPlugins(loaded, config.theme, problems, await referenceBlocksFor(places));
  const reference = await loadReference(root, places, extensions.plugins, problems);

  // ----- Files, on disk and from plugins. After this they are treated alike
  const files = new Map<string, string>();
  for (const { prefix, docsFolder, address, config: library } of places) {
    const path = resolve(root, docsFolder);
    const names = await listFiles(path);
    // With libraries, the project needs no docs of its own.
    if (!names && address === "" && places.length === 1) throw new Error(`There is no docs folder at ${path}`);
    // A library can be only its API.
    if (!names && address !== "" && !library.reference) problems.push({ file: docsFolder, message: "There is no docs folder here" });
    for (const name of names ?? []) files.set(`${prefix}${name}`, join(path, name));
  }
  const added = await runPages(extensions.plugins, config, places, files, problems);

  // ----- Contents, one docs folder at a time
  const filesIn = new Map<string, string[]>(places.map(({ prefix }) => [prefix, []]));
  for (const file of [...files.keys(), ...added.keys()]) {
    const { place, inside } = locateFile(file, places);
    filesIn.get(place.prefix)!.push(inside);
  }

  const libraries: SourceLibrary[] = [];
  for (const place of places) {
    const { prefix, address, docsFolder } = place;
    // Their names are only completed in messages, so each folder is read as if it were alone.
    const found: Problem[] = [];
    const made = withoutReplaced(reference?.docs.get(address), new Set(filesIn.get(prefix)));
    const plan = planRoutes([...filesIn.get(prefix)!, ...(made?.pages.keys() ?? [])], found);
    if (address === "") checkLibraryAddresses(plan, places.slice(1), found);

    const read = async (name: string) => added.get(`${prefix}${name}`) ?? (await readFile(files.get(`${prefix}${name}`)!, "utf8"));
    const docs = parseDocs(plan, await readSources(plan, read, made), extensions.blocks, found, made);
    problems.push(...found.map((problem) => ({ ...problem, file: `${prefix}${problem.file}` })));

    const isOptional = address === "" && places.length > 1;
    if (plan.pages.length === 0 && !isOptional && !place.config.reference) {
      problems.push({ file: docsFolder, message: "There are no pages here. Start with index.md" });
    }
    const { folder: _, ...library } = place;
    libraries.push({ ...library, docs });
  }

  const docsFolders = places.map(({ docsFolder }) => resolve(root, docsFolder));
  const configFolders = [root, ...config.libraries.map(({ folder }) => resolve(root, folder))];
  return { root, config, extensions, libraries, ...(reference && { reference }), docsFolders, configFolders, files, problems };
}

/** An author can write the page of a package or module. Any other page of a reference can't be replaced. */
function withoutReplaced(made: MadeDocs | undefined, files: ReadonlySet<string>): MadeDocs | undefined {
  if (!made) return undefined;
  const isReplaced = (file: string) => file.endsWith("/index.md") && [file, file.replace(/md$/, "yaml"), file.replace(/md$/, "json")].some((name) => files.has(name));
  return { ...made, pages: new Map([...made.pages].filter(([file]) => !isReplaced(file))) };
}

/** The project's own docs, and those of its libraries with the settings of each. */
async function findPlaces(root: string, config: SiteConfig, problems: Problem[]): Promise<Place[]> {
  const places: Place[] = [{ address: "", docsFolder: config.docs, prefix: "", configFile: "docweave.yaml", config, folder: "." }];

  for (const { folder, address, line } of config.libraries) {
    const configFile = `${folder}/docweave.yaml`;
    const library = parseLibraryConfig(await readConfig(join(root, folder)), configFile, basename(folder), problems);
    const docsFolder = normalizePath(`${folder}/${library.docs}`);

    const other = places.find((place) => isNested(normalizePath(place.docsFolder), docsFolder));
    if (other) {
      const message = `The docs folders "${normalizePath(other.docsFolder)}" and "${docsFolder}" overlap. Every library needs its own`;
      problems.push({ file: "docweave.yaml", line, message });
      continue;
    }
    places.push({ address, docsFolder, prefix: `${docsFolder}/`, configFile, config: library, folder });
  }
  return places;
}

function isNested(a: string, b: string): boolean {
  return `${a}/`.startsWith(`${b}/`) || `${b}/`.startsWith(`${a}/`);
}

/** The file is optional, and so is everything in it. */
async function readConfig(root: string): Promise<string> {
  try {
    return await readFile(join(root, "docweave.yaml"), "utf8");
  } catch (error) {
    if (isNotFound(error)) return "";
    throw error;
  }
}

async function readSources(
  plan: RoutePlan,
  read: (file: string) => Promise<string>,
  made: MadeDocs | undefined,
): Promise<Map<string, string>> {
  const files = [...plan.pages.map(({ file }) => file).filter((file) => !made?.pages.has(file)), ...plan.layouts];
  return new Map(await Promise.all(files.map(async (file) => [file, await read(file)] as const)));
}

/** Every file in a folder, with `/` on every platform, or undefined if there is no such folder. */
async function listFiles(folder: string): Promise<string[] | undefined> {
  const files: string[] = [];

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(join(folder, directory), { withFileTypes: true });
    await Promise.all(
      entries.map(async (entry) => {
        if (entry.name.startsWith(".")) return;
        const path = directory === "" ? entry.name : `${directory}/${entry.name}`;
        if (entry.isDirectory()) await walk(path);
        else if (entry.isFile()) files.push(path);
      }),
    );
  }

  try {
    await walk("");
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
  return files.sort();
}

function isNotFound(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}
