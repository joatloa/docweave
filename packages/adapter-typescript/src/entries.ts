import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** A file whose exports people can import, and under which name. */
export interface Entry {
  /** What follows the package's name: "" for the package itself, "plugin" for `package/plugin`. */
  name: string;
  file: string;
}

export interface Manifest {
  name: string;
  version?: string;
  description?: string;
  entries: Entry[];
}

type Exports = string | null | Exports[] | { [condition: string]: Exports };

/** Finds what a package exports. `chosen` are the files an author wants to be read instead. */
export function readManifest(folder: string, chosen: readonly string[] | undefined): Manifest {
  const path = resolve(folder, "package.json");
  if (!existsSync(path)) throw new Error(`There is no package.json in ${folder}`);
  const { name, version, description, exports, types, typings, main } = JSON.parse(readFileSync(path, "utf8"));
  if (typeof name !== "string") throw new Error(`${path} has no "name"`);

  const found = chosen ? chosen.map(readChosen) : exportedFiles(exports, types ?? typings, main);
  const entries = found.map((entry) => ({ ...entry, file: toTypes(resolve(folder, entry.file)) }));
  if (entries.length === 0) throw new Error(`${path} exports nothing with types. Set "entries" to the files to document`);
  return { name, version, description, entries };
}

function readChosen(text: string): Entry {
  const split = text.indexOf("=");
  return { name: text.slice(0, Math.max(split, 0)).trim(), file: text.slice(split + 1).trim() };
}

function exportedFiles(exports: Exports | undefined, types: string | undefined, main: string | undefined): Entry[] {
  if (exports === undefined || exports === null) return [{ name: "", file: types ?? main ?? "index.js" }];

  const isMap = typeof exports === "object" && !Array.isArray(exports) && Object.keys(exports).some((key) => key.startsWith("."));
  const entries: Entry[] = [];
  for (const [key, target] of isMap ? Object.entries(exports as Record<string, Exports>) : [[".", exports] as const]) {
    // Patterns and assets have no list of names to document.
    const file = key.includes("*") ? undefined : typesIn(target);
    if (file === undefined || !/\.[cm]?[jt]sx?$/.test(file)) continue;
    entries.push({ name: key.replace(/^\.\/?/, ""), file: key === "." && !/\.ts$/.test(file) && types !== undefined ? types : file });
  }
  return entries;
}

/** The types for a path, or else the code they are beside. */
function typesIn(target: Exports): string | undefined {
  if (target === null) return undefined;
  if (typeof target === "string") return target;
  if (Array.isArray(target)) return target.map(typesIn).find((file) => file !== undefined);
  for (const condition of ["types", "import", "module", "node", "default", "require"]) {
    const file = target[condition] === undefined ? undefined : typesIn(target[condition]);
    if (file !== undefined) return file;
  }
  return undefined;
}

function toTypes(file: string): string {
  const types = /\.[cm]?js$/.test(file) ? file.replace(/js$/, "ts").replace(/\.([cm]?)ts$/, ".d.$1ts") : file;
  const found = [types, file].find((path) => existsSync(path) && !/\.[cm]?jsx?$/.test(path));
  if (found !== undefined) return found.replaceAll("\\", "/");
  const reason = existsSync(file) ? "has no types beside it" : "doesn't exist";
  throw new Error(`${types} ${reason}. Build the package first, or set "entries" to its source files`);
}
