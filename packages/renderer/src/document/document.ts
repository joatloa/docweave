import { NOT_FOUND_ROUTE, type RenderedPage, encodePath, libraryOf, markdownFile, pageUrl } from "@docweave/core";
import { type Html, html, raw } from "@docweave/plugin";
import type { RenderContext } from "../drawing/context.js";
import { isEmpty, joinLines } from "../drawing/html.js";
import { linkTo, ownFileLink, pluginFileLink } from "../drawing/links.js";
import { renderRegion } from "../drawing/regions.js";
import { renderShell } from "./shell.js";

/**
 * Runs before anything is drawn. The first line adds the final "/" that some
 * hosts leave out, because the page's relative links depend on it.
 */
const EARLY_SCRIPT = raw(`
if(!/(\\/|\\.html)$/.test(location.pathname)&&!document.documentElement.dataset.notFound)history.replaceState(null,"",location.pathname+"/"+location.search+location.hash);
try{var s=localStorage.getItem("docweave-color-scheme");if(s==="light"||s==="dark")document.documentElement.style.colorScheme=s}catch(e){}`.trim());

/**
 * Lets the browser load a page when the pointer rests on its link. The browser
 * itself ignores a pointer that only passes by, keeps very few pages at a time,
 * and stops when the reader saves data. Those that don't know this skip it.
 * Addresses of pages end with "/", so files and other sites are never loaded.
 */
const PREFETCH_RULES = raw(
  JSON.stringify({
    prefetch: [
      {
        where: {
          and: [
            { href_matches: ["/", "/*/"] },
            { not: { selector_matches: "[href^='#'], [aria-current='page']" } },
          ],
        },
        eagerness: "moderate",
      },
    ],
  }),
);

/** Renders a complete HTML file. The content and navigation work without JavaScript. */
export function renderDocument(context: RenderContext, rendered: RenderedPage): string {
  const { site, page } = context;
  const isNotFound = page.route === NOT_FOUND_ROUTE;
  const head = renderHead(context, rendered, isNotFound);

  return html`<!doctype html>
<html lang="en"${page.library !== "" && html` data-library="${page.library}"`}${isNotFound && html` data-not-found`}${!site.config.animations.enabled && html` data-animations="off"`}>
<head>
${head}
</head>
<body>
${renderShell(context, rendered)}
</body>
</html>
`.toString();
}

function renderHead(context: RenderContext, rendered: RenderedPage, isNotFound: boolean): Html {
  const { site, page, root } = context;
  const { config } = site;

  const library = libraryOf(site, page);
  const { name } = library.config;
  const isHome = page.route === `/${library.address}`;
  const title = isHome || page.title === name ? name : `${page.title} · ${name}`;
  const description = page.description ?? (isHome ? library.config.description : undefined);
  const url = config.url === undefined || isNotFound ? undefined : pageUrl(config.url, page.route);
  const isHidden = site.audience === "internal" || page.visibility !== "public" || !page.isListed;
  const stylesheet = (href: string) => html`<link rel="stylesheet" href="${href}">`;

  const lines: Html[] = [
    // ----- About the page
    html`<meta charset="utf-8">`,
    html`<meta name="viewport" content="width=device-width, initial-scale=1">`,
    html`<script>${EARLY_SCRIPT}</script>`,
    html`<title>${title}</title>`,
    html`<meta property="og:title" content="${title}">`,
    html`<meta property="og:type" content="website">`,
  ];
  if (description !== undefined) {
    lines.push(html`<meta name="description" content="${description}">`);
    lines.push(html`<meta property="og:description" content="${description}">`);
  }
  if (url !== undefined) {
    lines.push(html`<link rel="canonical" href="${url}">`);
    lines.push(html`<meta property="og:url" content="${url}">`);
  }
  if (isHidden) lines.push(html`<meta name="robots" content="noindex">`);

  // ----- How AI tools find the plain version of this page, and the index of the site
  if (page.markdown !== undefined) {
    const source = `${root}${encodePath(markdownFile(page.route))}`;
    lines.push(html`<link rel="alternate" type="text/markdown" href="${source}">`);
  }
  if (!isNotFound) lines.push(html`<link rel="describedby" type="text/markdown" href="${root}llms.txt">`);

  // ----- Files it needs. An author's own CSS comes last
  if (config.favicon !== undefined) {
    lines.push(html`<link rel="icon" href="${linkTo(config.favicon, context, "docweave.yaml")}">`);
  }
  lines.push(stylesheet(ownFileLink("docweave.css", context)));
  lines.push(...rendered.styles.map(stylesheet), ...themeStyles(context).map(stylesheet));
  if (config.stylesheet !== undefined) {
    lines.push(stylesheet(linkTo(config.stylesheet, context, "docweave.yaml")));
  }
  for (const font of usedFonts(context)) {
    lines.push(html`<link rel="preload" href="${ownFileLink(`fonts/${font}`, context)}" as="font" type="font/woff2" crossorigin>`);
  }
  lines.push(html`<script defer src="${ownFileLink("docweave.js", context)}"></script>`);
  lines.push(html`<script type="speculationrules">${PREFETCH_RULES}</script>`);

  const added = renderRegion("head", context);
  if (!isEmpty(added)) lines.push(added);
  return joinLines(lines);
}

/** The theme's own fonts, without those that settings replace. Otherwise they load only after the CSS. */
function usedFonts({ site, plugins }: RenderContext): string[] {
  const isReplaced = (name: "body" | "code") =>
    site.config.theme[`--dw-font-${name}`] !== undefined ||
    plugins.some(({ contributions }) => contributions.theme?.settings?.fonts?.[name] !== undefined);
  return [...(isReplaced("body") ? [] : ["geist.woff2"]), ...(isReplaced("code") ? [] : ["geist-mono.woff2"])];
}

/** Publishes the files of the theme plugin, if there is one, and returns the addresses of its CSS. */
function themeStyles(context: RenderContext): string[] {
  const plugin = context.plugins.find(({ contributions }) => contributions.theme);
  const { files = [], styles } = plugin?.contributions.theme ?? {};
  if (!plugin) return [];
  for (const file of files) context.publishPluginFile(plugin.name, file, "other");
  return styles ? [pluginFileLink(plugin.name, styles, "other", context)] : [];
}
