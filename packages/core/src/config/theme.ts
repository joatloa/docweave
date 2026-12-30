import { isRecord } from "./yaml.js";

interface SettingGroup {
  /** Each setting becomes a public CSS property: this and its name. */
  prefix: string;
  names: readonly string[];
  /** Values go into a stylesheet as they are, so nothing that could end a declaration is allowed. */
  pattern: RegExp;
  expected: string;
}

/** Every theme setting. `ThemeSettings` in the plugin contract has the same names as types. */
const GROUPS: Record<string, SettingGroup> = {
  colors: {
    prefix: "--dw-color-",
    names: [
      "background",
      "surface",
      "raised",
      "text",
      "muted",
      "border",
      "accent",
      "info",
      "warning",
      "danger",
      "success",
    ],
    pattern: /^[#\w(),.%/ -]+$/,
    expected: 'must be a colour, or have a "light" and a "dark" colour',
  },
  fonts: {
    prefix: "--dw-font-",
    names: ["body", "code"],
    pattern: /^[\w "',-]+$/,
    expected: "must be one or more font names",
  },
  sizes: {
    prefix: "--dw-size-",
    names: ["text", "space", "corners", "borders", "content", "sidebar"],
    pattern: /^(0|\d*\.?\d+(px|rem|em|ch|vw|%))$/,
    expected: "must be a size, such as 16px or 1rem",
  },
};

type Report = (path: string[], message: string) => void;

/** Checks theme settings from `docweave.yaml` or a plugin, and returns them as CSS properties. */
export function readTheme(value: unknown, report: Report): Record<string, string> {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    report([], '"theme" must be a group of settings');
    return {};
  }

  const properties: Record<string, string> = {};
  for (const [groupName, settings] of Object.entries(value)) {
    const group = Object.hasOwn(GROUPS, groupName) ? GROUPS[groupName] : undefined;
    if (!group) {
      report([groupName], `Unknown setting "${groupName}". A theme has: ${Object.keys(GROUPS).join(", ")}`);
      continue;
    }
    if (!isRecord(settings)) {
      report([groupName], `"${groupName}" must be a group of settings`);
      continue;
    }

    for (const [name, setting] of Object.entries(settings)) {
      if (!group.names.includes(name)) {
        report([groupName, name], `Unknown setting "${name}". ${groupName} has: ${group.names.join(", ")}`);
        continue;
      }
      const css = toCss(groupName, name, setting, group.pattern);
      if (css === undefined) report([groupName, name], `"${name}" ${group.expected}`);
      else properties[`${group.prefix}${name}`] = css;
    }
  }
  return properties;
}

function toCss(group: string, name: string, value: unknown, pattern: RegExp): string | undefined {
  const isValid = (text: unknown): text is string => typeof text === "string" && pattern.test(text);

  if (group === "colors" && isRecord(value)) {
    const { light, dark, ...rest } = value;
    if (!isValid(light) || !isValid(dark) || Object.keys(rest).length > 0) return undefined;
    return `light-dark(${light}, ${dark})`;
  }

  // YAML reads `corners: 0` as a number.
  const text = value === 0 ? "0" : value;
  if (!isValid(text)) return undefined;

  // A fallback keeps text readable if the named font isn't available.
  if (group === "fonts" && !text.includes(",")) return `${text}, ${name === "code" ? "monospace" : "sans-serif"}`;
  return text;
}
