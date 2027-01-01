import { copyFile, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import type { Project } from "../project.js";

/** The files of a site, by path inside the output folder. */
export type OutputFiles = Map<string, OutputFile>;

/** The contents of a file to publish, or the file to copy. */
export type OutputFile = string | Uint8Array | { copyFrom: string };

/** Replaces the last build in `out`. */
export async function writeSite(out: string, files: OutputFiles, project: Project): Promise<void> {
  await emptyOutput(out, project);

  // Many files at once, but not so many that the system runs out of open files.
  const queue = [...files];
  const work = async () => {
    for (let next = queue.pop(); next; next = queue.pop()) await writeOutputFile(join(out, next[0]), next[1]);
  };
  await Promise.all(Array.from({ length: 32 }, work));
}

async function writeOutputFile(target: string, file: OutputFile): Promise<void> {
  await mkdir(dirname(target), { recursive: true });
  if (typeof file === "string" || file instanceof Uint8Array) await writeFile(target, file);
  else await copyFile(file.copyFrom, target);
}

/** Clears the last build. Refuses to touch a folder that Docweave didn't make. */
async function emptyOutput(out: string, { root, docsFolders }: Project): Promise<void> {
  if (contains(out, root) || docsFolders.some((docs) => contains(out, docs) || contains(docs, out))) {
    throw new Error(
      `The site can't be written to ${out}, because that folder holds source files or is inside the docs folder`,
    );
  }

  const entries = await readdir(out).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  if (entries.length === 0) return;

  const isOurs = await stat(join(out, "_docweave", "manifest.json")).then(() => true, () => false);
  if (!isOurs) {
    const advice = 'Empty it, or choose another folder with "out" in docweave.yaml or --out';
    throw new Error(`${out} already has files that Docweave didn't create. ${advice}`);
  }
  await rm(out, { recursive: true });
}

function contains(outer: string, inner: string): boolean {
  return `${inner}${sep}`.startsWith(outer.endsWith(sep) ? outer : `${outer}${sep}`);
}
