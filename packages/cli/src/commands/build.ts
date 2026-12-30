import { copyFile, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import type { Problem, Visibility } from "@docweave/core";
import { type Generated, type OutputFile, generate } from "../output/generate.js";
import { runDone } from "../plugins/run-hooks.js";
import { type Project, loadProject } from "../project.js";
import { printProblems, warningsFor } from "./report.js";

export interface BuildOptions {
  out?: string;
  internal?: boolean;
}

/** Checks the project exactly as a build would, without writing anything. */
export async function check(root: string, options: BuildOptions = {}): Promise<number> {
  const { exitCode } = await prepare(root, options);
  return exitCode;
}

/** Writes the website. Nothing is written if there is a mistake anywhere. */
export async function build(root: string, options: BuildOptions = {}): Promise<number> {
  const { project, generated, exitCode } = await prepare(root, options);
  if (exitCode !== 0) return exitCode;

  // Never the public site's folder, which a host may publish as it is.
  const out = resolve(root, options.out ?? (options.internal ? `${project.config.out}-internal` : project.config.out));
  await emptyOutput(out, project);
  await writeAll(out, generated.files);
  console.log(`Wrote the site to ${relative(process.cwd(), out) || out}`);
  const problems: Problem[] = [];
  await runDone(project.extensions.hooks, { folder: out, files: [...generated.files.keys()] }, problems);
  return printProblems(problems) === 0 ? 0 : 1;
}

async function prepare(root: string, { internal = false }: BuildOptions): Promise<{ project: Project; generated: Generated; exitCode: number }> {
  const isIncluded = (visibility: Visibility) => visibility !== "private" && (internal || visibility !== "internal");
  const project = await loadProject(root);
  const generated = await generate(project, { isIncluded, isInternal: internal });
  for (const warning of warningsFor(project)) console.warn(`Warning: ${warning}`);
  const count = printProblems(generated.problems);
  console.log(`${generated.site.pages.length} pages, ${count} problems`);
  return { project, generated, exitCode: count === 0 ? 0 : 1 };
}

/** Writes many files at once, but not so many that the system runs out of open files. */
async function writeAll(out: string, files: ReadonlyMap<string, OutputFile>): Promise<void> {
  const queue = [...files];
  async function work(): Promise<void> {
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [path, file] = next;
      const target = join(out, path);
      await mkdir(dirname(target), { recursive: true });
      if (typeof file === "object" && "copyFrom" in file) await copyFile(file.copyFrom, target);
      else await writeFile(target, file);
    }
  }
  await Promise.all(Array.from({ length: 32 }, work));
}

/** Clears the last build. Refuses to touch a folder that Docweave didn't make. */
async function emptyOutput(out: string, { root, docsFolder }: Project): Promise<void> {
  const contains = (outer: string, inner: string) => `${inner}${sep}`.startsWith(outer.endsWith(sep) ? outer : `${outer}${sep}`);
  if (contains(out, root) || contains(out, docsFolder) || contains(docsFolder, out)) {
    throw new Error(`The site can't be written to ${out}, because that folder holds source files or is inside the docs folder`);
  }
  const entries = await readdir(out).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  if (entries.length === 0) return;
  const isOurs = await stat(join(out, "_docweave", "manifest.json")).then(() => true, () => false);
  if (!isOurs) {
    throw new Error(`${out} already has files that Docweave didn't create. Empty it, or choose another folder with "out" in docweave.yaml or --out`);
  }
  await rm(out, { recursive: true });
}
