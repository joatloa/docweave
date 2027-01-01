import type { Contributions, Hooks, LanguageDefinition, RegionName } from "@docweave/plugin";

// ----- Known names

// Written as records so that TypeScript notices a missing or unknown name.
const PARTS: Record<keyof Contributions, true> = { blocks: true, theme: true, regions: true, hooks: true, languages: true };
const THEME: Record<keyof NonNullable<Contributions["theme"]>, true> = { settings: true, styles: true, files: true };
const HOOKS: Record<keyof Hooks, true> = { pages: true, validate: true, search: true, files: true, done: true };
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

// ----- Checking

/**
 * Finds mistakes in what a plugin's `setup` returned. Unknown names are
 * refused, so a typing mistake isn't silently ignored.
 */
export function checkContributions(value: unknown): string[] {
  if (typeof value !== "object" || value === null) return ['"setup" must return an object'];
  const { blocks, theme, regions, hooks, languages } = value as Contributions;

  const messages = unknownNames(value, PARTS, "part");
  // `createBlockRegistry` checks each block, because it also knows the others.
  if (blocks !== undefined && !Array.isArray(blocks)) messages.push('"blocks" must be a list');
  if (theme !== undefined) messages.push(...unknownNames(theme, THEME, "theme setting"));
  if (regions !== undefined) messages.push(...unknownNames(regions, REGIONS, "region"), ...notFunctions(regions));
  if (hooks !== undefined) messages.push(...unknownNames(hooks, HOOKS, "hook"), ...notFunctions(hooks));
  if (languages !== undefined) messages.push(...languageMistakes(languages));
  return messages;
}

function languageMistakes(languages: unknown): string[] {
  if (!Array.isArray(languages)) return ['"languages" must be a list'];
  return languages.flatMap((language: Partial<LanguageDefinition>) => {
    const isComplete =
      typeof language?.name === "string" && typeof language.extract === "function" && typeof language.kinds === "object";
    return isComplete ? [] : ['a language needs a "name", "kinds" and an "extract" function'];
  });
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

// ----- Describing

/** Names everything a plugin adds, by kind, for `docweave plugins`. */
export function describeContributions({ blocks, theme, regions, hooks, languages }: Contributions): Record<string, string[]> {
  return {
    ...(blocks && { blocks: blocks.map(({ name, replaces }) => (replaces ? `${name} (replaces the built-in one)` : name)) }),
    ...(theme && { theme: [...Object.keys(theme.settings ?? {}), ...(theme.styles ? ["styles"] : [])] }),
    ...(regions && { regions: Object.keys(regions) }),
    ...(hooks && { hooks: Object.keys(hooks) }),
    ...(languages && { languages: languages.map(({ name }) => name) }),
  };
}
