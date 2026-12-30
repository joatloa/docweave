import { icons as brands } from "@iconify-json/simple-icons";
import { icons as lucide } from "@iconify-json/lucide";
import { getIconData } from "@iconify/utils";

/** Returns an icon as inline SVG, or undefined if there is no icon with that name. */
export function renderIcon(name: string, className = ""): string | undefined {
  const isBrand = name.startsWith("brand:");
  const data = getIconData(isBrand ? brands : lucide, name.replace(/^brand:/, ""));
  if (!data) return undefined;
  const size = `0 0 ${data.width ?? 24} ${data.height ?? 24}`;
  return `<svg class="dw-icon${className && ` ${className}`}" viewBox="${size}" aria-hidden="true">${data.body}</svg>`;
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

/** An icon the theme itself uses. */
export function uiIcon(name: keyof typeof UI_ICONS): string {
  const svg = renderIcon(UI_ICONS[name], `dw-icon-${name}`);
  if (svg === undefined) throw new Error(`Missing theme icon: ${UI_ICONS[name]}`);
  return svg;
}
