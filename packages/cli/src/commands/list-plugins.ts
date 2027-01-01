import { describeContributions } from "../plugins/contributions.js";
import { loadProject } from "../project.js";
import { printProblems } from "./report.js";

/** Shows which plugins a project uses and what each one adds. */
export async function listPlugins(root: string): Promise<number> {
  const { extensions, problems } = await loadProject(root);
  if (extensions.plugins.length === 0) console.log("No plugins. List them under `plugins` in docweave.yaml");

  for (const { name, use, contributions } of extensions.plugins) {
    console.log(name === use ? name : `${name}  ${use}`);
    for (const [kind, items] of Object.entries(describeContributions(contributions))) {
      console.log(`  ${kind.padEnd(10)}${items.join(", ")}`);
    }
  }

  // Mistakes in pages are for `check`. Here only the plugins matter.
  return printProblems(problems.filter(({ file }) => file === "docweave.yaml")) === 0 ? 0 : 1;
}
