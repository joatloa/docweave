import type { Problem } from "@docweave/core";
import type { Project } from "../project.js";

export function formatProblem({ file, line, message }: Problem): string {
  return `${file}${line === undefined ? "" : `:${line}`}: ${message}`;
}

/** Prints each problem once and returns how many there are. */
export function printProblems(problems: readonly Problem[]): number {
  const lines = new Set(problems.map(formatProblem));
  for (const line of lines) console.error(line);
  return lines.size;
}

/** Advice that doesn't stop a build. */
export function warningsFor({ docs: { pages } }: Project): string[] {
  const warnings: string[] = [];
  if (pages.length > 0 && !pages.some(({ route }) => route === "/")) {
    warnings.push("There is no index.md, so the homepage is a generated list of pages");
  }
  for (const { file, route } of pages) {
    if (/[\sA-Z]/.test(route)) {
      warnings.push(`${file} has spaces or capitals in its address. Lowercase with hyphens is easier to share`);
    }
    if (file.split("/").length > 5) {
      warnings.push(`${file} is more than four folders deep, which is hard to find in a sidebar`);
    }
  }
  return warnings;
}
