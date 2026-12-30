import type { Problem, SiteLink } from "../model.js";
import { isIconName, isSafeUrl } from "./validate.js";
import { type ParsedYaml, type Path, isRecord } from "./yaml.js";

type Key = string | number;

/**
 * A group of settings in a YAML file, or a list, whose keys are its indexes.
 * Anything unexpected is reported with its line and then treated as missing,
 * so one mistake never hides the rest.
 */
export class Settings {
  private constructor(
    private readonly values: Record<Key, unknown>,
    private readonly path: Path,
    private readonly source: { yaml: ParsedYaml; file: string; problems: Problem[] },
  ) {}

  /** Opens the top level of a file. `hints` explain keys that people might expect to work. */
  static open(
    yaml: ParsedYaml,
    file: string,
    allowed: string[],
    hints: Record<string, string>,
    problems: Problem[],
  ): Settings {
    const settings = new Settings(yaml.data, [], { yaml, file, problems });
    settings.refuseOthers(allowed, hints);
    return settings;
  }

  // ----- Any value

  /** The value as written, without a check. */
  value(key: Key): unknown {
    return this.values[key];
  }

  lineOf(key: Key): number {
    return this.source.yaml.lineOf([...this.path, key]);
  }

  /** Always returns undefined, so a reader can report and give up in one step. */
  report(key: Key, message: string): undefined {
    this.source.problems.push({ file: this.source.file, line: this.lineOf(key), message });
    return undefined;
  }

  // ----- Single values

  text(key: Key): string | undefined {
    const value = this.values[key];
    if (value === undefined || typeof value === "string") return value;
    return this.report(key, `"${key}" must be text`);
  }

  flag(key: Key): boolean | undefined {
    const value = this.values[key];
    if (value === undefined || typeof value === "boolean") return value;
    return this.report(key, `"${key}" must be true or false`);
  }

  oneOf<const T extends string>(key: Key, choices: readonly T[]): T | undefined {
    const value = this.values[key];
    if (value === undefined) return undefined;
    const choice = choices.find((item) => item === value);
    return choice ?? this.report(key, `"${key}" must be one of: ${choices.join(", ")}`);
  }

  icon(key: Key): string | undefined {
    const icon = this.text(key);
    if (icon === undefined || isIconName(icon)) return icon;
    return this.report(key, `"${icon}" is not an icon name`);
  }

  url(key: Key): string | undefined {
    const url = this.text(key);
    if (url === undefined || isSafeUrl(url)) return url;
    return this.report(key, `This link type isn't allowed: ${url}`);
  }

  // ----- Values with parts

  link(key: Key): SiteLink | undefined {
    const value = this.values[key];
    if (value === undefined) return undefined;
    if (!isRecord(value) || value.label === undefined || value.href === undefined) {
      return this.report(key, "A link needs a `label` and an `href`");
    }

    const link = this.group(key, ["label", "href"]);
    const label = link?.text("label");
    const href = link?.url("href");
    return label === undefined || href === undefined ? undefined : { label, href };
  }

  /** Without `allowed`, the group may have any keys. */
  group(key: Key, allowed?: string[]): Settings | undefined {
    const value = this.values[key];
    if (value === undefined) return undefined;
    if (!isRecord(value)) return this.report(key, `"${key}" must be a group of settings`);

    const group = new Settings(value, [...this.path, key], this.source);
    if (allowed) group.refuseOthers(allowed);
    return group;
  }

  /** Reads each item with `read`, and leaves out those for which it returns undefined. */
  list<T>(key: Key, read: (items: Settings, index: number) => T | undefined): T[] {
    const value = this.values[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      this.report(key, `"${key}" must be a list`);
      return [];
    }

    const items = new Settings(value as unknown as Record<Key, unknown>, [...this.path, key], this.source);
    return value.map((_, index) => read(items, index)).filter((item) => item !== undefined);
  }

  private refuseOthers(allowed: string[], hints: Record<string, string> = {}): void {
    for (const key of Object.keys(this.values)) {
      if (!allowed.includes(key)) this.report(key, hints[key] ?? `Unknown setting "${key}"`);
    }
  }
}
