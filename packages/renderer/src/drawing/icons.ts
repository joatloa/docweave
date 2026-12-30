import { type Html, raw } from "@docweave/plugin";
import { icons as brands } from "@iconify-json/simple-icons";
import { icons as lucide } from "@iconify-json/lucide";
import { getIconData } from "@iconify/utils";
import type { RenderContext } from "./context.js";
import { EMPTY } from "./html.js";

/** Draws an icon that an author or plugin chose. A name that doesn't exist is reported. */
export function drawIcon(name: string | undefined, context: RenderContext, fromFile = context.page.file): Html {
  if (name === undefined) return EMPTY;
  const svg = findIcon(name);
  if (!svg) context.references.addMissingIcon(fromFile, name);
  return svg ?? EMPTY;
}

const UI_ICONS = {
  check: "check",
  chevron: "chevron-down",
  copy: "copy",
  menu: "menu",
  search: "search",
  theme: "sun-moon",
  toc: "text-align-start",
} as const;

/** Draws an icon that the theme itself uses. */
export function uiIcon(name: keyof typeof UI_ICONS): Html {
  const svg = findIcon(UI_ICONS[name], `dw-icon-${name}`);
  if (!svg) throw new Error(`Missing theme icon: ${UI_ICONS[name]}`);
  return svg;
}

/** Returns an icon as inline SVG, or undefined if there is no icon with that name. */
function findIcon(name: string, className = ""): Html | undefined {
  const isBrand = name.startsWith("brand:");
  const data = getIconData(isBrand ? brands : lucide, name.replace(/^brand:/, ""));
  if (!data) return undefined;
  const size = `0 0 ${data.width ?? 24} ${data.height ?? 24}`;
  return raw(`<svg class="dw-icon${className && ` ${className}`}" viewBox="${size}" aria-hidden="true">${data.body}</svg>`);
}
