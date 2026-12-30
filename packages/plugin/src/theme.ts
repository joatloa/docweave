import type { FileUrl } from "./file-url.js";

/** One colour, or one for each colour scheme. */
export type ThemeColor = string | { light: string; dark: string };

/** The same settings as `theme` in `docweave.yaml`. */
export interface ThemeSettings {
  colors?: Partial<
    Record<"background" | "surface" | "raised" | "text" | "muted" | "border" | "accent" | "info" | "warning" | "danger" | "success", ThemeColor>
  >;
  fonts?: Partial<Record<"body" | "code", string>>;
  sizes?: Partial<Record<"text" | "space" | "corners" | "borders" | "content" | "sidebar", string>>;
}

export interface ThemeDefinition {
  settings?: ThemeSettings;
  /** A CSS file, loaded on every page. */
  styles?: FileUrl;
  /** Files that the CSS uses, such as fonts. They are published in the same folder as the CSS. */
  files?: readonly FileUrl[];
}
