import type { Problem } from "../problem.js";
import { isIconName, isSafeUrl } from "./validate.js";
import { type ParsedYaml, isRecord } from "./yaml.js";

export type Path = (string | number)[];
export type Settings = Record<string, unknown>;

export interface SiteLink {
  label: string;
  href: string;
}

/**
 * Reads settings of a known shape. Anything unexpected is reported with its
 * line and then treated as missing, so one mistake never hides the rest.
 */
export class SettingsReader {
  constructor(
    private readonly yaml: ParsedYaml,
    private readonly file: string,
    private readonly problems: Problem[],
  ) {}

  report(path: Path, message: string): undefined {
    this.problems.push({ file: this.file, line: this.yaml.lineOf(path), message });
    return undefined;
  }

  lineOf(path: Path): number {
    return this.yaml.lineOf(path);
  }

  /** Checks that `value` is a group of settings with only `allowed` keys. */
  group(value: unknown, path: Path, allowed: string[], hints: Record<string, string> = {}): Settings | undefined {
    if (value === undefined) return undefined;

    if (!isRecord(value)) return this.report(path, `"${path.at(-1)}" must be a group of settings`);

    for (const key of Object.keys(value)) {
      if (!allowed.includes(key)) this.report([...path, key], hints[key] ?? `Unknown setting "${key}"`);
    }

    return value;
  }

  text(settings: Settings, key: string, path: Path = []): string | undefined {
    const value = settings[key];

    if (value === undefined || typeof value === "string") return value;

    return this.report([...path, key], `"${key}" must be text`);
  }

  flag(settings: Settings, key: string, path: Path = []): boolean | undefined {
    const value = settings[key];

    if (value === undefined || typeof value === "boolean") return value;

    return this.report([...path, key], `"${key}" must be true or false`);
  }

  oneOf<const T extends string>(settings: Settings, key: string, values: readonly T[], path: Path = []): T | undefined {
    const value = settings[key];

    if (value === undefined) return undefined;

    const known = values.find((item) => item === value);

    return known ?? this.report([...path, key], `"${key}" must be one of: ${values.join(", ")}`);
  }

  icon(settings: Settings, path: Path = []): string | undefined {
    const icon = this.text(settings, "icon", path);

    if (icon === undefined || isIconName(icon)) return icon;

    return this.report([...path, "icon"], `"${icon}" is not an icon name`);
  }

  url(settings: Settings, key: string, path: Path = []): string | undefined {
    const url = this.text(settings, key, path);

    if (url === undefined || isSafeUrl(url)) return url;

    return this.report([...path, key], `This link type isn't allowed: ${url}`);
  }

  list<T>(settings: Settings, key: string, read: (item: unknown, path: Path) => T | undefined, path: Path = []): T[] {
    const value = settings[key];

    if (value === undefined) return [];

    if (!Array.isArray(value)) {
      this.report([...path, key], `"${key}" must be a list`);
      return [];
    }

    return value.map((item: unknown, index) => read(item, [...path, key, index])).filter((item) => item !== undefined);
  }

  link(value: unknown, path: Path): SiteLink | undefined {
    if (value === undefined) return undefined;

    if (!isRecord(value) || value.label === undefined || value.href === undefined) {
      return this.report(path, "A link needs a `label` and an `href`");
    }

    const settings = this.group(value, path, ["label", "href"])!;
    const label = this.text(settings, "label", path);
    const href = this.url(settings, "href", path);

    return label === undefined || href === undefined ? undefined : { label, href };
  }
}

/** Drops missing values, so optional settings are absent rather than undefined. */
export function defined<T extends object>(values: { [K in keyof T]: T[K] | undefined }): T {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as T;
}
