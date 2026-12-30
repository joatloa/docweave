import { expect, test } from "vitest";
import { renderTheme } from "@docweave/renderer";

const on = renderTheme({ animations: { enabled: true } });
const off = renderTheme({ animations: { enabled: false } });

test("every duration comes from the shared values", () => {
  expect(on.match(/(?<![\w.-])\d*\.?\d+m?s\b/g)).toEqual(["120ms", "200ms"]);
});

test("turning animations off leaves no motion and blocks added motion", () => {
  expect(off).not.toMatch(/view-transition-name|@view-transition|@starting-style|--dw-fast/);
  expect(off).toContain("transition: none !important; animation: none !important;");
});

test("less motion is respected when animations are on", () => {
  expect(on).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\*,[^}]*transition: none !important/);
});

test("author styles win over the theme", () => {
  expect(on).toContain("@layer docweave {");
});
