import type { Site, SiteConfig, SitePage } from "@docweave/core";
import type { RenderedPage } from "../content/page.js";
import { type Environment, renderRegion } from "../drawing/environment.js";
import { escapeHtml } from "../drawing/escape.js";
import { linkFrom } from "../drawing/output.js";
import { NOT_FOUND_ROUTE } from "./not-found.js";
import { renderShell } from "./shell.js";

export interface DocumentOptions {
  config: SiteConfig;
  siteName: string;
  site: Site;
  page: SitePage;
  rendered: RenderedPage;
  environment: Environment;
  /** CSS files of theme plugins, for every page. */
  themeStyles?: readonly string[];
  /** Keeps every page out of search engines, whatever its own visibility. */
  isInternal?: boolean;
}

/**
 * Runs before anything is drawn. The first line adds the final "/" that some
 * hosts leave out, because the page's relative links depend on it.
 */
const EARLY_SCRIPT = `
if(!/(\\/|\\.html)$/.test(location.pathname)&&!document.documentElement.dataset.notFound)history.replaceState(null,"",location.pathname+"/"+location.search+location.hash);
try{var s=localStorage.getItem("docweave-color-scheme");if(s==="light"||s==="dark")document.documentElement.style.colorScheme=s}catch(e){}`.trim();

/** Renders a complete HTML file. The content and navigation work without JavaScript. */
export function renderDocument({ config, siteName, site, page, rendered, environment, themeStyles = [], isInternal = false }: DocumentOptions): string {
  const { output } = environment;
  const resolve = linkFrom("docweave.yaml", output);
  const isHome = page.route === "/";
  const title = escapeHtml(isHome || page.title === siteName ? siteName : `${page.title} · ${siteName}`);
  const description = page.description ?? (isHome ? config.description : undefined);
  const isNotFound = page.route === NOT_FOUND_ROUTE;
  const markdown = !page.isGenerated && page.file.endsWith(".md") ? output.markdown(page.route) : undefined;
  const url = config.url === undefined || isNotFound ? undefined : pageUrl(config.url, page.route);

  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<script>${EARLY_SCRIPT}</script>`,
    `<title>${title}</title>`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:type" content="website">`,
    description !== undefined && `<meta name="description" content="${escapeHtml(description)}">`,
    description !== undefined && `<meta property="og:description" content="${escapeHtml(description)}">`,
    url !== undefined && `<link rel="canonical" href="${escapeHtml(url)}">`,
    url !== undefined && `<meta property="og:url" content="${escapeHtml(url)}">`,
    (isInternal || page.visibility !== "public" || isNotFound) && '<meta name="robots" content="noindex">',
    // How AI tools find the plain version of this page, and the index of the site.
    markdown !== undefined && `<link rel="alternate" type="text/markdown" href="${escapeHtml(markdown)}">`,
    !isNotFound && `<link rel="describedby" type="text/markdown" href="${escapeHtml(output.root)}llms.txt">`,
    config.favicon !== undefined && `<link rel="icon" href="${escapeHtml(resolve(config.favicon))}">`,
    `<link rel="stylesheet" href="${escapeHtml(output.generated("docweave.css"))}">`,
    ...[...rendered.styles, ...themeStyles].map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`),
    config.stylesheet !== undefined && `<link rel="stylesheet" href="${escapeHtml(resolve(config.stylesheet))}">`,
    `<script defer src="${escapeHtml(output.generated("docweave.js"))}"></script>`,
    renderRegion("head", "", page, environment, {}) || false,
  ].filter((line) => line !== false);

  return `<!doctype html>
<html lang="en"${isNotFound ? " data-not-found" : ""}${config.animations.enabled ? "" : ' data-animations="off"'}>
<head>
${head.join("\n")}
</head>
<body>
${renderShell({ config, siteName, site, page, rendered, environment })}
</body>
</html>
`;
}

/** The full public address of a page. */
export function pageUrl(siteUrl: string, route: string): string {
  const path = route === "/" ? "" : `${route.slice(1).split("/").map(encodeURIComponent).join("/")}/`;
  return `${siteUrl.replace(/\/+$/, "")}/${path}`;
}
