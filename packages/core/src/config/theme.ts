import type { ThemeSettings } from "@docweave/plugin";
import { isRecord } from "./yaml.js";

/** Every theme setting, and the public CSS property that it sets. */
export const THEME_PROPERTIES = {
  colors: ["background", "surface", "raised", "text", "muted", "border", "accent", "info", "warning", "danger", "success"],
  fonts: ["body", "code"],
  sizes: ["text", "space", "corners", "borders", "content", "sidebar"],
} as const;

const PREFIX = { colors: "--dw-color-", fonts: "--dw-font-", sizes: "--dw-size-" } as const;
const COLOR = /^[#\w(),.%/ -]+$/;
const FONT = /^[\w "',-]+$/;
const SIZE = /^(0|\d*\.?\d+(px|rem|em|ch|vw|%))$/;

type Report = (path: string[], message: string) => void;

/** Checks theme settings from `docweave.yaml` or a plugin, and returns them as CSS properties. */
export function readTheme(value: unknown, report: Report): Record<string, string> {
  const properties: Record<string, string> = {};

  if (value === undefined) return properties;

  if (!isRecord(value)) {
    report([], '"theme" must be a group of settings');
    return properties;
  }

  for (const [group, settings] of Object.entries(value)) {
    if (!isGroup(group)) {
      report([group], `Unknown setting "${group}". A theme has: ${Object.keys(THEME_PROPERTIES).join(", ")}`);
    } else if (!isRecord(settings)) {
      report([group], `"${group}" must be a group of settings`);
    } else {
      for (const [name, setting] of Object.entries(settings)) {
        if (!(THEME_PROPERTIES[group] as readonly string[]).includes(name)) {
          report([group, name], `Unknown setting "${name}". ${group} has: ${THEME_PROPERTIES[group].join(", ")}`);
          continue;
        }

        const css = toCss(group, name, setting);

        if (css === undefined) {
          report([group, name], EXPECTED[group](name));
        } else {
          properties[`${PREFIX[group]}${name}`] = css;
        }
      }
    }
  }

  return properties;
}

const EXPECTED = {
  colors: (name: string) => `"${name}" must be a colour, or have a "light" and a "dark" colour`,
  fonts: (name: string) => `"${name}" must be one or more font names`,
  sizes: (name: string) => `"${name}" must be a size, such as 16px or 1rem`,
};

function toCss(group: keyof ThemeSettings, name: string, value: unknown): string | undefined {
  if (group === "colors" && isRecord(value)) {
    const { light, dark, ...rest } = value;

    if (!isMatch(COLOR, light) || !isMatch(COLOR, dark) || Object.keys(rest).length > 0) return undefined;

    return `light-dark(${light}, ${dark})`;
  }

  // YAML reads `corners: 0` as a number.
  const text = value === 0 ? "0" : value;
  const pattern = { colors: COLOR, fonts: FONT, sizes: SIZE }[group];

  if (!isMatch(pattern, text)) return undefined;

  // A fallback keeps text readable if the named font isn't available.
  return group === "fonts" && !text.includes(",") ? `${text}, ${name === "code" ? "monospace" : "sans-serif"}` : text;
}

function isMatch(pattern: RegExp, value: unknown): value is string {
  return typeof value === "string" && pattern.test(value);
}

function isGroup(name: string): name is keyof typeof THEME_PROPERTIES {
  return Object.hasOwn(THEME_PROPERTIES, name);
}
