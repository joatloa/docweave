import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { type Site, pageUrl } from "@docweave/core";
import { renderTheme } from "@docweave/renderer";
import { ownFiles } from "../own-files.js";
import type { OutputFiles } from "./write.js";

const FONTS = {
  "geist.woff2": "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  "geist-mono.woff2": "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
};

/** Adds the theme, the script and the other files that every site has. */
export async function addSiteFiles(files: OutputFiles, site: Site, themeProperties: Record<string, string>): Promise<void> {
  files.set("_docweave/docweave.css", renderTheme(site.config, themeProperties));
  files.set("_docweave/docweave.js", await readFile(fileURLToPath(ownFiles.browserScript), "utf8"));
  for (const [name, source] of Object.entries(FONTS)) {
    files.set(`_docweave/fonts/${name}`, { copyFrom: fileURLToPath(import.meta.resolve(source)) });
  }

  // Without this, GitHub Pages drops folders that start with "_". Other hosts ignore it.
  files.set(".nojekyll", "");

  const { url } = site.config;
  if (url !== undefined && !files.has("sitemap.xml")) files.set("sitemap.xml", sitemap(url, site));
}

function sitemap(url: string, { pages }: Site): string {
  const entries = pages
    .filter((page) => page.visibility === "public" && page.isListed)
    .map((page) => `<url><loc>${pageUrl(url, page.route).replaceAll("&", "&amp;")}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;
}
