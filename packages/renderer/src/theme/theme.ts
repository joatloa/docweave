import type { SiteConfig } from "@docweave/core";
import { MOTION, NO_MOTION, PAGE_CHANGES } from "./motion.js";
import { FONTS, STYLES } from "./styles.js";

/**
 * The default theme, published as one stylesheet. Fonts sit in a folder beside
 * it. The theme is in a cascade layer, so an author's own CSS always wins
 * without needing stronger selectors. `properties` come from theme settings and
 * are outside the layer for the same reason. Their values were checked when
 * they were read, because nothing is escaped here.
 */
export function renderTheme({ animations }: Pick<SiteConfig, "animations">, properties: Record<string, string> = {}): string {
  const motion = animations.enabled ? `${MOTION}\n@media (prefers-reduced-motion: reduce) {\n${NO_MOTION}\n}` : NO_MOTION;
  const settings = Object.entries(properties).map(([name, value]) => `  ${name}: ${value};\n`);

  return `${FONTS}
@layer docweave, docweave-plugins;
@layer docweave {
${STYLES}
${motion}
}
${animations.enabled ? PAGE_CHANGES : ""}
${settings.length === 0 ? "" : `:root {\n${settings.join("")}}\n`}`;
}
