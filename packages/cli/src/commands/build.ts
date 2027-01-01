import { relative, resolve } from "node:path";
import type { Problem } from "@docweave/core";
import { type GeneratedSite, generateSite } from "../output/generate.js";
import { writeSite } from "../output/write.js";
import { runDone } from "../plugins/run-hooks.js";
import { type Project, loadProject } from "../project.js";
import { printProblems, warningsFor } from "./report.js";

export interface BuildOptions {
  out?: string;
  internal?: boolean;
}

/** Checks the project exactly as a build would, without writing anything. */
export async function check(root: string, options: BuildOptions = {}): Promise<number> {
  const { isValid } = await prepare(root, options);
  return isValid ? 0 : 1;
}

/** Writes the website. Nothing is written if there is a mistake anywhere. */
export async function build(root: string, options: BuildOptions = {}): Promise<number> {
  const { project, generated, isValid } = await prepare(root, options);
  if (!isValid) return 1;

  // An internal site never goes to the public one's folder, which a host may publish as it is.
  const { config, extensions } = project;
  const out = resolve(root, options.out ?? (options.internal ? `${config.out}-internal` : config.out));
  await writeSite(out, generated.files, project);
  console.log(`Wrote the site to ${relative(process.cwd(), out) || out}`);

  const problems: Problem[] = [];
  await runDone(extensions.plugins, { folder: out, files: [...generated.files.keys()] }, problems);
  return printProblems(problems) === 0 ? 0 : 1;
}

async function prepare(
  root: string,
  { internal = false }: BuildOptions,
): Promise<{ project: Project; generated: GeneratedSite; isValid: boolean }> {
  const project = await loadProject(root);
  const generated = await generateSite(project, { audience: internal ? "internal" : "public" });

  for (const warning of [...warningsFor(project), ...generated.warnings]) console.warn(`Warning: ${warning}`);
  const count = printProblems(generated.problems);
  console.log(`${generated.site.pages.length} pages, ${count} problems`);
  return { project, generated, isValid: count === 0 };
}
