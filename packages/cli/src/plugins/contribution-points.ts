import type { Contributions, Hooks, RegionName } from "@docweave/plugin";

/**
 * One kind of thing that a plugin can add. Everything Docweave needs to know
 * about a kind, apart from using it, is here. A new kind is a new entry.
 */
interface ContributionPoint<Part> {
  /** Finds mistakes in the shape of a contribution. */
  check(part: Part): string[];
  /** Names what is contributed, for `docweave plugins`. */
  list(part: Part): string[];
}

// Written as records so that TypeScript notices a missing or unknown name.
const REGIONS: Record<RegionName, true> = {
  head: true,
  brand: true,
  "header-end": true,
  "sidebar-top": true,
  navigation: true,
  "sidebar-bottom": true,
  hero: true,
  "content-top": true,
  "content-bottom": true,
  toc: true,
  footer: true,
  "not-found": true,
  "example-actions": true,
};
const HOOKS: Record<keyof Hooks, true> = { pages: true, validate: true, search: true, files: true, done: true };

export const contributionPoints: { [Name in keyof Contributions]-?: ContributionPoint<NonNullable<Contributions[Name]>> } = {
  blocks: {
    check: (blocks) => (Array.isArray(blocks) ? [] : ['"blocks" must be a list']),
    list: (blocks) => blocks.map(({ name, replaces }) => (replaces ? `${name} (replaces the built-in one)` : name)),
  },
  theme: {
    check: (theme) => unknownNames(theme, { settings: true, styles: true, files: true }, "theme setting"),
    list: ({ settings, styles }) => [...Object.keys(settings ?? {}), ...(styles ? ["styles"] : [])],
  },
  regions: {
    check: (regions) => [...unknownNames(regions, REGIONS, "region"), ...notFunctions(regions)],
    list: Object.keys,
  },
  hooks: {
    check: (hooks) => [...unknownNames(hooks, HOOKS, "hook"), ...notFunctions(hooks)],
    list: Object.keys,
  },
};

/** Checks everything a plugin returned. Unknown names are refused, so a typing mistake isn't silently ignored. */
export function checkContributions(parts: unknown): string[] {
  if (typeof parts !== "object" || parts === null) return ['"setup" must return an object'];
  const messages = unknownNames(parts, contributionPoints, "part");
  forEachPart(parts as Contributions, (point, part) => messages.push(...point.check(part)));
  return messages;
}

/** Describes what a plugin adds, by kind. */
export function listContributions(parts: Contributions): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  forEachPart(parts, (point, part, name) => {
    result[name] = point.list(part);
  });
  return result;
}

function forEachPart(parts: Contributions, visit: (point: ContributionPoint<unknown>, part: unknown, name: string) => void): void {
  for (const [name, point] of Object.entries(contributionPoints)) {
    const part = parts[name as keyof Contributions];
    if (part !== undefined) visit(point as ContributionPoint<unknown>, part, name);
  }
}

function unknownNames(value: object, known: object, kind: string): string[] {
  return Object.keys(value)
    .filter((name) => !Object.hasOwn(known, name))
    .map((name) => `there is no ${kind} called "${name}". Known: ${Object.keys(known).join(", ")}`);
}

function notFunctions(value: object): string[] {
  return Object.entries(value)
    .filter(([, item]) => typeof item !== "function")
    .map(([name]) => `"${name}" must be a function`);
}
