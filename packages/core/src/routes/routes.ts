import type { Problem } from "../model.js";

/** Which files become pages, and at which address. */
export interface RoutePlan {
  pages: PageRoute[];
  /** Folders that hold at least one page, directly or further down. */
  folders: FolderRoute[];
  /** Paths of `layout.yaml` files. */
  layouts: string[];
}

export interface PageRoute {
  file: string;
  route: string;
}

export interface FolderRoute {
  path: string;
  route: string;
  isGroup: boolean;
}

const PAGE_FILE = /^(.+)\.(md|yaml|json)$/;
const GROUP = /^\(([^()]+)\)$/;

/** Uses only paths, which are relative to the docs folder and use `/`. */
export function planRoutes(paths: string[], problems: Problem[]): RoutePlan {
  const pages: PageRoute[] = [];
  const layouts: string[] = [];

  for (const file of [...paths].sort()) {
    if (isExcluded(file)) continue;

    const name = lastSegment(file);
    if (name === "layout.yaml") {
      layouts.push(file);
      continue;
    }

    const message = nameProblem(file, name);
    if (message !== undefined) {
      problems.push({ file, message });
      continue;
    }

    const route = fileToRoute(file);
    if (route !== undefined) pages.push({ file, route });
  }

  const folders = foldersOf(pages);
  return { pages: withoutConflicts(pages, folders, problems), folders, layouts };
}

/** The address of a page file, or undefined if the file is not a page. */
export function fileToRoute(file: string): string | undefined {
  const segments = file.split("/");
  const last = segments.pop() ?? "";
  const name = PAGE_FILE.exec(last)?.[1];
  if (name === undefined || last === "layout.yaml" || isExcluded(file)) return undefined;

  return folderRoute(name === "index" ? segments : [...segments, name]);
}

/** Where the settings of a folder are. */
export function layoutFileOf(folder: string): string {
  return folder === "" ? "layout.yaml" : `${folder}/layout.yaml`;
}

// ----- Paths

/** Splits "guides/auth.md" into its folder, "guides", and its name, "auth". */
export function splitPath(file: string): { folder: string; name: string } {
  const slash = file.lastIndexOf("/");
  return { folder: file.slice(0, Math.max(slash, 0)), name: file.slice(slash + 1).replace(/\.(md|yaml|json)$/, "") };
}

export function lastSegment(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** "(learn)" is "learn"; other names are unchanged. */
export function withoutParentheses(name: string): string {
  return GROUP.exec(name)?.[1] ?? name;
}

/** `_name` is never a page, and `.name` is ignored. This applies to folders too. */
function isExcluded(file: string): boolean {
  return file.split("/").some((segment) => segment.startsWith("_") || segment.startsWith("."));
}

function folderRoute(segments: string[]): string {
  return `/${segments.filter((segment) => !GROUP.test(segment)).join("/")}`;
}

function foldersOf(pages: PageRoute[]): FolderRoute[] {
  const paths = new Set([""]);
  for (const { file } of pages) {
    const segments = file.split("/").slice(0, -1);
    segments.forEach((_, index) => paths.add(segments.slice(0, index + 1).join("/")));
  }

  // Sorting puts every folder after the one that contains it.
  return [...paths].sort().map((path) => {
    const segments = path === "" ? [] : path.split("/");
    return { path, route: folderRoute(segments), isGroup: GROUP.test(lastSegment(path)) };
  });
}

// ----- Mistakes

function nameProblem(file: string, name: string): string | undefined {
  if (name === "docweave.yaml") return "docweave.yaml belongs next to the docs folder, not inside it";
  if (name === "layout.json") return "Folder settings must be in layout.yaml";
  if (name.endsWith(".yml")) return `Use the .yaml extension: ${name.replace(/yml$/, "yaml")}`;
  if (!PAGE_FILE.test(name)) return undefined;

  const segments = file.split("/");
  const reserved = segments.find((segment) => /^[[@]/.test(segment));
  if (reserved !== undefined) return `Names can't start with "${reserved[0]}"`;

  const folders = segments.slice(0, -1);
  if (folders.includes("index")) return 'A folder can\'t be called "index"';
  if (/^index\./.test(name) && GROUP.test(folders.at(-1) ?? "")) {
    return `A group has no address, so ${folders.at(-1)} can't have an index`;
  }
  return undefined;
}

/**
 * Reports every address with more than one owner, and keeps the first owner so
 * the rest of the site can still be checked. Case is ignored because many
 * file systems and hosts ignore it.
 */
function withoutConflicts(pages: PageRoute[], folders: FolderRoute[], problems: Problem[]): PageRoute[] {
  const folderByRoute = new Map<string, FolderRoute>();
  for (const folder of folders) {
    if (folder.isGroup) continue;
    const key = folder.route.toLowerCase();
    const other = folderByRoute.get(key);
    if (other) {
      const message = `"${other.path}/" and "${folder.path}/" share the address ${folder.route}`;
      problems.push({ file: `${folder.path}/`, message });
    } else {
      folderByRoute.set(key, folder);
    }
  }

  const pageByRoute = new Map<string, PageRoute>();
  for (const page of pages) {
    const { file, route } = page;
    const key = route.toLowerCase();
    const other = pageByRoute.get(key);
    const folder = splitPath(file).name === "index" ? undefined : folderByRoute.get(key);

    if (other) {
      const reason = ", because addresses that differ only in capitals are the same on many hosts";
      const message = `"${other.file}" and "${file}" share the address ${route}${other.route === route ? "" : reason}`;
      problems.push({ file, message });
    } else if (folder) {
      const index = `${folder.path}/index${file.slice(file.lastIndexOf("."))}`;
      const message = `"${file}" and the folder "${folder.path}/" share the address ${route}. Move the page to "${index}"`;
      problems.push({ file, message });
    } else {
      pageByRoute.set(key, page);
    }
  }
  return [...pageByRoute.values()];
}
