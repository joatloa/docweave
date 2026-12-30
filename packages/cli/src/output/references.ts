import { join } from "node:path";
import type { Problem } from "@docweave/core";
import type { References } from "@docweave/renderer";
import type { Project } from "../project.js";
import type { DrawnPage } from "./pages.js";
import type { OutputFiles } from "./write.js";

/** Checks every link to a page or heading, and reports what else went wrong while drawing. */
export function checkReferences(references: References, pages: readonly DrawnPage[], problems: Problem[]): void {
  const headingIds = new Map(pages.map(({ page, sections }) => [page.route, new Set(sections.map(({ id }) => id))]));

  for (const { file, route, anchor } of references.links.values()) {
    const ids = headingIds.get(route);
    if (!ids) {
      problems.push({ file, message: `Link to ${route}, which is not a page on this site` });
    } else if (anchor !== undefined && !ids.has(anchor)) {
      problems.push({ file, message: `Link to ${route}#${anchor}, but that page has no such heading` });
    }
  }
  problems.push(...references.missingIcons.values(), ...references.failures);
}

/** Publishes the files that pages use, and no others, so forgotten drafts stay private. */
export function addReferencedFiles(
  files: OutputFiles,
  references: References,
  project: Project,
  problems: Problem[],
): void {
  for (const { file, path } of references.assets.values()) {
    if (project.files.has(path)) {
      files.set(path, { copyFrom: join(project.docsFolder, path) });
    } else {
      const isOutside = path.startsWith("../");
      problems.push({ file, message: `${isOutside ? "Link to a file outside the docs folder" : "Missing file"}: ${path}` });
    }
  }
}

/** Publishes everything in `_public` at the top of the site. */
export function addPublicFiles(files: OutputFiles, project: Project, problems: Problem[]): void {
  for (const file of project.files) {
    if (!file.startsWith("_public/")) continue;
    const path = file.slice("_public/".length);
    if (files.has(path)) problems.push({ file, message: `Docweave already creates ${path}` });
    else files.set(path, { copyFrom: join(project.docsFolder, file) });
  }
}
