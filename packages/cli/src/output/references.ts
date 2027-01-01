import { type Problem, type Site, locateFile, placeFile } from "@docweave/core";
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
  const sources = new Map<string, string>();
  for (const { file, source, path } of references.assets.values()) {
    const copyFrom = project.files.get(source);
    const other = sources.get(path);
    if (copyFrom === undefined) {
      const isOutside = source.startsWith("../");
      problems.push({ file, message: `${isOutside ? "Link to a file outside the docs folder" : "Missing file"}: ${source}` });
    } else if (other !== undefined && other !== source) {
      problems.push({ file: source, message: `"${other}" and "${source}" share the address /${path}` });
    } else {
      sources.set(path, source);
      files.set(path, { copyFrom });
    }
  }
}

/** Publishes everything in `_public` at the top of the site, or of the library it is in. */
export function addPublicFiles(files: OutputFiles, site: Site, project: Project, problems: Problem[]): void {
  for (const [file, copyFrom] of project.files) {
    const { place, inside } = locateFile(file, project.libraries);
    // A library that isn't in the site has nothing to publish.
    const isIncluded = site.libraries.some(({ address }) => address === place.address);
    if (!isIncluded || !inside.startsWith("_public/")) continue;
    const path = placeFile(place, inside.slice("_public/".length));
    if (files.has(path)) problems.push({ file, message: `Docweave already creates ${path}` });
    else files.set(path, { copyFrom });
  }
}
