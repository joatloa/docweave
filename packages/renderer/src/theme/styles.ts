/** Two sets of threads crossing over and under. Used as the landing page's artwork. */
const weave = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="none" stroke="#000"><path d="${[0, 32]
    .flatMap((x) =>
      [0, 32].map((y) =>
        x === y
          ? `M${x + 6} ${y}v32M${x + 16} ${y}v32M${x + 26} ${y}v32M${x} ${y + 6}h6M${x + 26} ${y + 6}h6M${x} ${y + 16}h6M${x + 26} ${y + 16}h6M${x} ${y + 26}h6M${x + 26} ${y + 26}h6`
          : `M${x} ${y + 6}h32M${x} ${y + 16}h32M${x} ${y + 26}h32M${x + 6} ${y}v6M${x + 6} ${y + 26}v6M${x + 16} ${y}v6M${x + 16} ${y + 26}v6M${x + 26} ${y}v6M${x + 26} ${y + 26}v6`,
      ),
    )
    .join("")}"/></svg>`,
)}")`;

export const FONTS = `
@font-face { font-family: "Geist"; src: url(fonts/geist.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url(fonts/geist-mono.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
`;

/** The look of every site, without motion. Public properties are documented for theme authors. */
export const STYLES = `
:root {
  color-scheme: light dark;
  /* Public. Every property here is documented and can be set by themes and authors. */
  --dw-color-background: light-dark(#fff, #000);
  --dw-color-surface: light-dark(#fafafa, #0a0a0a);
  --dw-color-raised: light-dark(#f2f2f2, #171717);
  --dw-color-text: light-dark(#171717, #ededed);
  --dw-color-muted: light-dark(#666, #999);
  --dw-color-border: light-dark(#e5e5e5, #212121);
  --dw-color-accent: var(--dw-color-text);
  --dw-color-info: #3b82f6;
  --dw-color-warning: #d97706;
  --dw-color-danger: #ef4444;
  --dw-color-success: #16a34a;
  --dw-font-body: "Geist", system-ui, sans-serif;
  --dw-font-code: "Geist Mono", ui-monospace, Consolas, monospace;
  --dw-size-text: 16px;
  --dw-size-space: 24px;
  --dw-size-corners: 0px;
  --dw-size-borders: 1px;
  --dw-size-content: 786px;
  --dw-size-sidebar: 300px;
  /* Internal. */
  --dw-header: 45px;
  --dw-side: var(--dw-size-sidebar);
  --dw-line: var(--dw-size-borders) solid var(--dw-color-border);
}
* { box-sizing: border-box; }
html { scroll-padding-top: calc(var(--dw-header) + 32px); scrollbar-color: var(--dw-color-border) transparent; }
body { margin: 0; background: var(--dw-color-background); color: var(--dw-color-text); font: var(--dw-size-text)/1.75 var(--dw-font-body); -webkit-font-smoothing: antialiased; }
a { color: inherit; }
button { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--dw-color-accent); outline-offset: 2px; }
main:focus { outline: none; }
.dw-icon { flex: none; width: 16px; height: 16px; }

/* Header */
.dw-site { min-height: 100vh; }
.dw-landing { --dw-side: 40%; }
.dw-header { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: var(--dw-side) minmax(0, 1fr) auto; height: var(--dw-header); background: var(--dw-color-background); border-bottom: var(--dw-line); }
.dw-brand { display: flex; align-items: center; gap: 10px; padding: 0 16px; border-right: var(--dw-line); font-weight: 600; letter-spacing: -.01em; text-decoration: none; }
.dw-brand img { height: 20px; }
.dw-brand-area { display: flex; min-width: 0; border-right: var(--dw-line); }
.dw-brand-area .dw-brand { min-width: 0; padding-right: 8px; border: 0; white-space: nowrap; }
.dw-libraries { position: relative; display: flex; min-width: 0; margin-left: auto; }
.dw-libraries summary { display: flex; align-items: center; gap: 6px; height: 100%; padding: 0 12px; color: var(--dw-color-muted); font-size: 14px; white-space: nowrap; list-style: none; cursor: pointer; }
.dw-libraries summary::-webkit-details-marker { display: none; }
.dw-libraries summary:hover, .dw-libraries[open] summary { color: var(--dw-color-text); }
.dw-libraries summary:focus-visible, .dw-libraries a:focus-visible { outline-offset: -2px; }
.dw-libraries ul { position: absolute; top: 100%; right: 0; width: max-content; min-width: 200px; max-width: min(320px, calc(100vw - 32px)); max-height: 70vh; overflow-y: auto; margin: 0; padding: 6px 0; border: var(--dw-line); background: var(--dw-color-background); list-style: none; }
.dw-libraries a { display: block; padding: 8px 16px; font-size: 14px; line-height: 20px; text-decoration: none; }
.dw-libraries a:hover { background: var(--dw-color-raised); }
.dw-libraries a[aria-current] { box-shadow: inset 2px 0 var(--dw-color-accent); font-weight: 500; }
.dw-libraries small { display: block; color: var(--dw-color-muted); font-size: 13px; font-weight: 400; }
.dw-site-tabs { display: flex; overflow-x: auto; scrollbar-width: none; }
.dw-header-end { display: flex; }
.dw-site-tabs a, .dw-header-action { display: grid; place-items: center; padding: 0 20px; font: 12px var(--dw-font-code); letter-spacing: .04em; text-transform: uppercase; text-decoration: none; white-space: nowrap; }
.dw-site-tabs a { position: relative; flex: 1; border-right: var(--dw-line); color: var(--dw-color-muted); }
.dw-site-tabs a:hover { color: var(--dw-color-text); }
.dw-site-tabs a[aria-current] { color: var(--dw-color-text); }
.dw-site-tabs a[aria-current]::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--dw-color-accent); }
.dw-site-tabs a:focus-visible { outline-offset: -2px; }
.dw-header-action { background: var(--dw-color-text); color: var(--dw-color-background); }
.dw-menu { display: none; }

/* Landing */
.dw-landing { display: grid; grid-template-columns: var(--dw-side) minmax(0, 1fr); grid-template-rows: auto 1fr; }
.dw-landing .dw-header { grid-column: 1 / -1; }
.dw-hero { position: sticky; top: var(--dw-header); display: flex; flex-direction: column; justify-content: center; height: calc(100vh - var(--dw-header)); padding: 0 28px 64px; border-right: var(--dw-line); overflow: hidden; isolation: isolate; }
.dw-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--dw-color-text); opacity: .3; mask: ${weave}, radial-gradient(ellipse 62% 65% at 100% 40%, #000, transparent); mask-composite: intersect; }
.dw-hero h1 { margin: 0; max-width: 16ch; font-size: clamp(32px, 2.9vw, 46px); font-weight: 450; line-height: 1.15; letter-spacing: -.035em; text-wrap: balance; }
.dw-hero-text > p { max-width: 26em; margin: 16px 0 0; color: var(--dw-color-muted); line-height: 1.6; text-wrap: balance; }
.dw-announcement { display: inline-flex; align-items: center; gap: 8px; margin-bottom: 20px; padding: 4px 14px; border-radius: 99px; background: var(--dw-color-raised); font-size: 14px; line-height: 20px; text-decoration: none; }
.dw-announcement::after { content: "→"; color: var(--dw-color-muted); }
.dw-announcement:hover::after { translate: 3px; }
.dw-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
.dw-button { border-radius: var(--dw-size-corners); display: inline-block; padding: 7px 20px; border: var(--dw-line); background: var(--dw-color-background); font-size: 14px; font-weight: 500; line-height: 20px; text-decoration: none; }
.dw-button:hover { background: var(--dw-color-raised); }
.dw-button.dw-primary { border-color: var(--dw-color-text); background: var(--dw-color-text); color: var(--dw-color-background); }
.dw-button.dw-primary:hover { opacity: .85; }
.dw-hero-footer { position: absolute; inset: auto 16px 20px 28px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.dw-links { display: flex; flex-wrap: wrap; font: 12px/20px var(--dw-font-code); color: var(--dw-color-muted); }
.dw-links a { text-decoration: none; }
.dw-links a + a::before { content: "/"; margin: 0 12px; opacity: .5; }
.dw-links a:hover, .dw-social a:hover, .dw-social button:hover { color: var(--dw-color-text); }
.dw-social { display: flex; align-items: center; margin-left: auto; color: var(--dw-color-muted); }
.dw-social a, .dw-social button { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; background: none; cursor: pointer; }
.dw-landing main { width: 100%; max-width: 960px; padding: 32px 32px 96px; }
.dw-landing main > h2 { display: flex; align-items: center; gap: 16px; margin: 48px 0 20px; font-size: 18px; font-weight: 500; }
.dw-landing main > h2::after { content: ""; flex: 1; height: 1px; background: var(--dw-color-border); }
.dw-landing main > h2.dw-landing-title { margin-top: 0; font: 14px/24px var(--dw-font-code); text-transform: uppercase; }

/* Not found */
[data-not-found] .dw-page main { position: relative; display: grid; place-content: center; max-width: none; min-height: calc(100dvh - var(--dw-header)); padding-block: 48px; isolation: isolate; text-align: center; }
[data-not-found] .dw-page main::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--dw-color-text); opacity: .25; mask: ${weave}, radial-gradient(ellipse 60% 75% at 50% 50%, transparent 45%, #000); mask-composite: intersect; }
.dw-not-found h1 { margin: 0; font-weight: 450; letter-spacing: -.03em; }
.dw-not-found p { margin: 12px 0 0; color: var(--dw-color-muted); text-wrap: balance; }
.dw-not-found .dw-not-found-code { margin: 0 0 12px; color: var(--dw-color-text); font: 500 clamp(80px, 18vw, 144px)/1 var(--dw-font-code); letter-spacing: -.06em; }
.dw-not-found .dw-actions { justify-content: center; }
.dw-not-found button { cursor: pointer; }

/* Docs layout */
.dw-doc { display: grid; grid-template-columns: var(--dw-side) minmax(0, 1fr) 268px; grid-template-rows: auto 1fr; }
.dw-doc .dw-header { grid-column: 1 / -1; }
.dw-sidebar { position: sticky; top: var(--dw-header); display: flex; flex-direction: column; height: calc(100vh - var(--dw-header)); border-right: var(--dw-line); }
/* The scrollbar always has its space, so that nothing moves aside when a section opens. */
.dw-sidebar nav { flex: 1; overflow-y: auto; scrollbar-width: thin; scrollbar-gutter: stable; }
.dw-sidebar .dw-social { width: 100%; padding: 8px; border-top: var(--dw-line); }
.dw-sidebar .dw-social button { margin-left: auto; }
.dw-doc main { width: 100%; max-width: calc(var(--dw-size-content) + 64px); margin: 0 auto; padding: 56px 32px 96px; }
.dw-page main { max-width: 760px; margin: 0 auto; padding: 56px 32px 96px; }

.dw-search-open { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 16px; border: 0; border-bottom: var(--dw-line); background: none; color: var(--dw-color-muted); font-size: 14px; text-align: left; cursor: pointer; }
.dw-search-open:hover { color: var(--dw-color-text); }
.dw-search-open span { flex: 1; }
.dw-search-open:focus-visible, .dw-nav-section summary:focus-visible, .dw-nav-list a:focus-visible { outline-offset: -2px; }
kbd { padding: 1px 6px; border: var(--dw-line); font: 11px/16px var(--dw-font-code); }

/* Only the section that holds the current page is at full strength. */
.dw-nav-section summary { display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: var(--dw-color-muted); font-size: 14px; font-weight: 500; line-height: 20px; list-style: none; cursor: pointer; }
.dw-nav-section summary::-webkit-details-marker { display: none; }
.dw-nav-section summary:hover { background: var(--dw-color-surface); color: var(--dw-color-text); }
.dw-nav-section.dw-active > summary { color: var(--dw-color-text); }
.dw-icon-chevron { margin-left: auto; color: var(--dw-color-muted); }
[open] > summary > .dw-icon-chevron { rotate: 180deg; }
.dw-nav-list { list-style: none; margin: 0; padding: 0; }
.dw-nav-list a { position: relative; display: flex; align-items: center; gap: 12px; padding: 5px 16px 5px calc(20px + var(--dw-depth, 0) * 14px); color: var(--dw-color-muted); font-size: 14px; line-height: 20px; text-decoration: none; }
.dw-nav-list .dw-icon { width: 14px; height: 14px; }
.dw-nav-list a:hover { color: var(--dw-color-text); }
.dw-nav-list a[aria-current] { background: var(--dw-color-raised); color: var(--dw-color-text); font-weight: 500; }
.dw-nav-list a[aria-current]::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 2px; background: var(--dw-color-accent); }
/* The top level is divided by lines, and deeper levels are indented. */
.dw-nav-top > .dw-nav-section { border-bottom: var(--dw-line); }
/* Space inside the content, so that it opens and closes with it. */
.dw-nav-top > .dw-nav-section > .dw-nav-content::after { content: ""; display: block; height: 10px; }
.dw-nav-top > .dw-nav-list { padding: 10px 0; }
.dw-nav-top > .dw-nav-list:not(:last-child) { border-bottom: var(--dw-line); }
.dw-nav-section .dw-nav-section summary { gap: 12px; padding: 5px 16px 5px calc(20px + var(--dw-depth) * 14px); font-weight: 400; }
.dw-nav-section .dw-nav-section summary:hover { background: none; }
.dw-nav-section .dw-nav-section summary .dw-icon { width: 14px; height: 14px; }

/* Table of contents: the bar covers every heading that is in view. */
.dw-toc { position: sticky; top: var(--dw-header); align-self: start; max-height: calc(100vh - var(--dw-header)); overflow-y: auto; scrollbar-width: none; padding: 60px 16px 32px 8px; font-size: 14px; line-height: 20px; }
.dw-toc p { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; color: var(--dw-color-muted); }
.dw-toc-list { position: relative; margin-left: 7px; box-shadow: inset 1px 0 var(--dw-color-border); }
.dw-toc-bar { position: absolute; left: 0; width: 1px; height: 0; background: var(--dw-color-accent); }
.dw-toc ul { list-style: none; margin: 0; padding: 0; }
.dw-toc a { display: block; padding: 6px 0 6px 14px; color: var(--dw-color-muted); text-decoration: none; }
.dw-toc .dw-nested a { padding-left: 28px; }
.dw-toc a:hover, .dw-toc a.dw-active { color: var(--dw-color-text); }

.dw-pager { display: flex; gap: 16px; margin-top: 64px; }
.dw-pager a { border-radius: var(--dw-size-corners); flex: 1; max-width: calc(50% - 8px); padding: 14px 16px; border: var(--dw-line); font-size: 14px; font-weight: 500; line-height: 22px; text-decoration: none; }
.dw-edit { margin: 48px 0 0; font-size: 14px; }
.dw-edit a { color: var(--dw-color-muted); text-decoration: none; }
.dw-edit a:hover { color: var(--dw-color-text); }
.dw-edit + .dw-pager { margin-top: 16px; }
.dw-pager a:hover { background: var(--dw-color-surface); }
.dw-pager span { display: block; color: var(--dw-color-muted); font-weight: 400; }
.dw-next { margin-left: auto; text-align: right; }

/* Content */
.dw-heading { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 16px; margin-bottom: 40px; }
.dw-heading h1 { margin: 0; }
.dw-description { grid-column: 1 / -1; margin: 0; color: var(--dw-color-muted); font-size: 18px; line-height: 28px; }
.dw-copy-page { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border: 0; background: none; color: var(--dw-color-muted); font: 11px/16px var(--dw-font-code); text-transform: uppercase; cursor: pointer; }
.dw-copy-page .dw-icon { width: 13px; height: 13px; }
.dw-copy-page:hover, .dw-copy:hover { color: var(--dw-color-text); }
[data-copy] .dw-icon-check, [data-copy].dw-copied .dw-icon-copy { display: none; }
[data-copy].dw-copied .dw-icon-check { display: inline; }
h1, h2, h3, h4 { font-weight: 600; line-height: 1.35; letter-spacing: -.02em; }
h1 { margin: 0 0 var(--dw-size-space); font-size: 28px; }
h2 { margin: 48px 0 16px; font-size: 22px; }
h3 { margin: 32px 0 12px; font-size: 18px; }
main { overflow-wrap: break-word; }
main p, main ul, main ol { margin: 0 0 20px; }
main li { margin: 6px 0; padding-left: 4px; }
main li::marker { color: var(--dw-color-muted); }
main img { max-width: 100%; }
main p a, main li a, main td a { font-weight: 500; text-decoration-color: var(--dw-color-accent); text-underline-offset: 4px; }
main p a:hover, main li a:hover, main td a:hover { text-decoration-thickness: 2px; }
code { padding: 2px 5px; border: var(--dw-line); border-radius: calc(var(--dw-size-corners) / 2 + 4px); background: var(--dw-color-raised); font: .84em var(--dw-font-code); overflow-wrap: break-word; }
/* Long text wraps, but not into a column of single words. After that, only the table scrolls. */
.dw-table { overflow-x: auto; margin: 0 0 var(--dw-size-space); scrollbar-width: thin; }
table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 24px; }
th { color: var(--dw-color-muted); font-weight: 500; }
th, td { padding: 10px 24px 10px 0; border-bottom: var(--dw-line); text-align: left; vertical-align: top; }
.dw-long { min-width: 170px; }
th:last-child, td:last-child { padding-right: 0; }
blockquote { margin: 24px 0; padding-left: 16px; border-left: var(--dw-line); color: var(--dw-color-muted); }

.dw-code { border-radius: var(--dw-size-corners); position: relative; margin: 0 0 var(--dw-size-space); border: var(--dw-line); background: var(--dw-color-surface); }
.dw-code figcaption { padding: 9px 48px 9px 16px; border-bottom: var(--dw-line); color: var(--dw-color-muted); font: 13px/20px var(--dw-font-code); }
.dw-code pre { overflow-x: auto; margin: 0; padding: 16px; font: 13px/21px var(--dw-font-code); scrollbar-width: thin; }
.dw-code code { padding: 0; border: 0; background: none; font: inherit; }
.dw-copy { position: absolute; top: 5px; right: 8px; display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; background: var(--dw-color-surface); color: var(--dw-color-muted); cursor: pointer; }

.dw-callout { border-radius: var(--dw-size-corners); --tone: var(--dw-color-info); display: flex; gap: 12px; margin: 0 0 var(--dw-size-space); padding: 14px 16px; border: var(--dw-size-borders) dashed var(--dw-color-border); background: var(--dw-color-surface); color: var(--dw-color-muted); font-size: 14px; line-height: 22px; }
.dw-callout > .dw-icon { margin-top: 3px; color: var(--tone); }
.dw-callout > div { flex: 1; min-width: 0; }
.dw-warning { --tone: var(--dw-color-warning); }
.dw-danger { --tone: var(--dw-color-danger); }
.dw-success { --tone: var(--dw-color-success); }
.dw-callout p { margin: 0 0 8px; }
.dw-callout .dw-callout-title, .dw-callout strong, .dw-callout a { color: var(--dw-color-text); }
.dw-callout-title, .dw-card-title { font-weight: 500; }
.dw-callout .dw-callout-title { margin: 0; }
.dw-callout > div > :last-child, .dw-card > :last-child { margin-bottom: 0; }

.dw-tabs { border-radius: var(--dw-size-corners); margin: 0 0 var(--dw-size-space); border: var(--dw-line); }
.dw-tabs [role=tablist] { display: flex; gap: 20px; overflow-x: auto; padding: 0 16px; border-bottom: var(--dw-line); scrollbar-width: none; }
.dw-tabs [role=tab] { display: flex; align-items: center; gap: 8px; padding: 9px 0; border: 0; background: none; color: var(--dw-color-muted); font-size: 14px; line-height: 20px; white-space: nowrap; box-shadow: inset 0 -1px transparent; cursor: pointer; }
.dw-tabs [role=tab]:hover { color: var(--dw-color-text); }
.dw-tabs [aria-selected=true] { color: var(--dw-color-text); box-shadow: inset 0 -1px var(--dw-color-accent); }
.dw-tabs [role=tab]:focus-visible { outline-offset: -2px; }
.dw-tabs [role=tabpanel]:not(:has(> .dw-code:only-child)) { padding: 16px; }
.dw-tabs [role=tabpanel] > :last-child { margin-bottom: 0; }
.dw-tabs [role=tabpanel] > .dw-code:only-child { border: 0; }

/* Three in a row, or two or one where there is less room. The last row always fills the width. */
.dw-cards { overflow: clip; border-radius: var(--dw-size-corners); display: flex; flex-wrap: wrap; gap: 1px; margin: 0 0 var(--dw-size-space); padding: 1px; counter-reset: card; }
.dw-card { position: relative; flex: 1 1 min(max(210px, (100% - 4px) / 3), 100%); min-width: 0; padding: 20px; box-shadow: 0 0 0 1px var(--dw-color-border); background: var(--dw-color-background); color: var(--dw-color-muted); font-size: 14px; line-height: 22px; counter-increment: card; }
.dw-card > .dw-icon { display: block; margin-bottom: 12px; }
main .dw-card-title { margin: 0 0 4px; color: var(--dw-color-text); }
main .dw-card-title a { text-decoration: none; }
.dw-card-title a::after { content: ""; position: absolute; inset: 0; }
.dw-card:has(.dw-card-title a):hover { background: var(--dw-color-surface); }
.dw-landing .dw-card:not(:has(> .dw-icon))::before { content: counter(card, decimal-leading-zero); font: 12px/20px var(--dw-font-code); opacity: .7; }

.dw-steps { margin: 0 0 var(--dw-size-space); counter-reset: step; }
.dw-step { position: relative; padding: 0 0 24px 45px; counter-increment: step; }
.dw-step::before { content: counter(step); position: absolute; left: 0; top: 0; z-index: 1; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--dw-color-raised); font-size: 14px; line-height: 1; }
.dw-step:not(:last-child)::after { content: ""; position: absolute; left: 16px; top: 0; bottom: 0; width: 1px; background: var(--dw-color-border); }
.dw-step h3 { margin: 0 0 12px; font-size: 20px; line-height: 32px; }
.dw-step > :last-child { margin-bottom: 0; }

.dw-terminal .dw-command::before { content: "$ "; color: var(--dw-color-muted); user-select: none; }
.dw-terminal code { color: var(--dw-color-muted); }
.dw-terminal .dw-command { color: var(--dw-color-text); }

.dw-accordion { margin: 0 0 var(--dw-size-space); border-top: var(--dw-line); }
.dw-accordion details { border-bottom: var(--dw-line); }
.dw-accordion summary { display: flex; align-items: center; gap: 16px; padding: 14px 0; font-weight: 500; list-style: none; cursor: pointer; }
.dw-accordion summary::-webkit-details-marker { display: none; }
.dw-accordion summary > .dw-icon { margin-left: auto; color: var(--dw-color-muted); }
.dw-accordion [open] > summary > .dw-icon { rotate: 180deg; }
.dw-accordion details > div { padding-bottom: 2px; color: var(--dw-color-muted); }

.dw-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(140px, 100%), 1fr)); gap: 24px; margin: 0 0 var(--dw-size-space); }
.dw-stats > div { display: flex; flex-direction: column-reverse; }
.dw-stats dd { margin: 0; font-size: 32px; font-weight: 600; line-height: 44px; letter-spacing: -.02em; }
.dw-stats dt { color: var(--dw-color-muted); font-size: 14px; line-height: 20px; }

.dw-logos { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 32px; margin: 0 0 var(--dw-size-space); padding: 0; list-style: none; }
main .dw-logos li { margin: 0; padding: 0; color: var(--dw-color-muted); font-weight: 500; }
main .dw-logos a { text-decoration: none; }
.dw-logos li, .dw-logos a { display: flex; align-items: center; gap: 10px; }
.dw-logos a:hover { color: var(--dw-color-text); }
.dw-logos .dw-icon { width: 20px; height: 20px; }
.dw-logos img { height: 24px; }

.dw-example { margin: 0 0 var(--dw-size-space); border: var(--dw-line); border-radius: var(--dw-size-corners); overflow: clip; }
.dw-example > header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 9px 16px; border-bottom: var(--dw-line); font-size: 14px; line-height: 22px; }
.dw-example > header p { margin: 0; font-weight: 500; }
.dw-example > header div { display: flex; gap: 16px; color: var(--dw-color-muted); }
.dw-example > header a { display: flex; align-items: center; gap: 4px; text-decoration: none; }
.dw-example > header a:hover { color: var(--dw-color-text); }
.dw-example > header .dw-icon { width: 14px; height: 14px; }
.dw-example-text { padding: 14px 16px; border-bottom: var(--dw-line); color: var(--dw-color-muted); font-size: 14px; line-height: 22px; }
.dw-example-text > :last-child { margin-bottom: 0; }
.dw-example .dw-code { margin: 0; border: 0; border-radius: 0; }
.dw-example .dw-code + .dw-code, .dw-example-output { border-top: var(--dw-line); }
.dw-example-output > p { margin: 0; padding: 10px 16px 0; background: var(--dw-color-surface); color: var(--dw-color-muted); font: 12px/20px var(--dw-font-code); }
.dw-example .dw-example-symbols { margin: 0; padding: 9px 16px; border-top: var(--dw-line); color: var(--dw-color-muted); font-size: 13px; }
main footer { margin-top: 64px; padding-top: 20px; border-top: var(--dw-line); color: var(--dw-color-muted); font-size: 14px; }


/* API reference */
.dw-signature { margin: 0 0 var(--dw-size-space); border: var(--dw-line); border-radius: var(--dw-size-corners); background: var(--dw-color-surface); }
.dw-signature figcaption { display: flex; justify-content: space-between; padding: 8px 16px; border-bottom: var(--dw-line); color: var(--dw-color-muted); font: 12px/18px var(--dw-font-code); }
.dw-signature figcaption span, .dw-api-list dt span { color: var(--dw-color-warning); font: 12px/18px var(--dw-font-code); }
.dw-signature pre { margin: 0; padding: 12px 16px; overflow-x: auto; font: 13px/22px var(--dw-font-code); }
.dw-signature pre + pre { border-top: var(--dw-line); }
.dw-signature code, .dw-api-lines code { padding: 0; border: 0; background: none; font: inherit; }
.dw-signature a, .dw-api-lines a { text-decoration-color: var(--dw-color-muted); text-underline-offset: 4px; }
.dw-signature a:hover, .dw-api-lines a:hover { text-decoration-color: var(--dw-color-text); }
.dw-api-member { padding-top: 8px; }
.dw-api-member + .dw-api-member { margin-top: 32px; border-top: var(--dw-line); }
.dw-api-member > h3 { margin-top: 16px; font-family: var(--dw-font-code); overflow-wrap: anywhere; }
.dw-api-member > h3 a { text-decoration: none; }
.dw-api-lines { margin: 0 0 var(--dw-size-space); padding: 0; list-style: none; font: 13px/22px var(--dw-font-code); }
main .dw-api-lines li { margin: 0; padding: 6px 0; border-bottom: var(--dw-line); overflow-wrap: anywhere; white-space: pre-wrap; }
.dw-api-list { margin: 0 0 var(--dw-size-space); }
.dw-api-list > div { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 4px 24px; padding: 10px 0; border-bottom: var(--dw-line); }
.dw-api-list dt { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; min-width: 0; }
.dw-api-list dt a { min-width: 0; text-decoration: none; }
.dw-api-list dt a:hover code { border-color: var(--dw-color-text); }
.dw-api-list dd { margin: 0; color: var(--dw-color-muted); font-size: 15px; line-height: 24px; }
.dw-api-list dd p { margin: 0; }
.dw-nav-more { font-style: italic; }
.dw-problems { position: fixed; z-index: 3; right: 16px; bottom: 16px; width: min(520px, calc(100vw - 32px)); max-height: 40vh; overflow-y: auto; padding: 14px 16px; border: 1px solid var(--dw-color-danger); background: var(--dw-color-background); font-size: 14px; }
.dw-problems ul { margin: 6px 0 0; }

/* Search. Matches hang under their page on a thread, like the table of contents. */
.dw-search { border-radius: var(--dw-size-corners); width: min(680px, calc(100vw - 32px)); max-height: 76dvh; margin: 10dvh auto auto; padding: 0; border: var(--dw-line); background: var(--dw-color-background); color: var(--dw-color-text); }
.dw-search[open] { display: flex; flex-direction: column; }
.dw-search::backdrop { background: rgb(0 0 0 / .6); }
.dw-search-bar { display: flex; align-items: center; flex: none; padding-right: 16px; border-bottom: var(--dw-line); }
.dw-search input { flex: 1; min-width: 0; padding: 16px; border: 0; outline: 0; background: none; color: inherit; font: 16px/24px var(--dw-font-body); }
.dw-search input::-webkit-search-cancel-button { display: none; }
.dw-search-close { padding: 3px 8px; border: var(--dw-line); background: none; color: var(--dw-color-muted); font: 11px/16px var(--dw-font-code); cursor: pointer; }
.dw-search-close:hover { color: var(--dw-color-text); }
.dw-search-status { flex: none; margin: 0; padding: 10px 16px 4px; color: var(--dw-color-muted); font: 12px/20px var(--dw-font-code); }
.dw-search-status:empty { display: none; }
.dw-search-status:has(+ .dw-search-results:empty) { padding-bottom: 12px; }
.dw-search-results { overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.dw-search-results ul { list-style: none; margin: 0; padding: 0; }
.dw-search-results > ul > li { padding: 6px 0 10px; }
.dw-search-results > ul > li + li { border-top: var(--dw-line); }
.dw-search-results a { display: block; font-size: 14px; line-height: 21px; text-decoration: none; }
.dw-search-page { padding: 6px 16px; }
.dw-search-kind { margin-left: 8px; color: var(--dw-color-muted); font: 12px/18px var(--dw-font-code); }
.dw-search-path { display: block; color: var(--dw-color-muted); font: 12px/18px var(--dw-font-code); }
.dw-search-results strong { display: block; font-weight: 500; }
.dw-search-page strong { font-size: 15px; font-weight: 600; }
.dw-search li ul { margin-left: 16px; box-shadow: inset 1px 0 var(--dw-color-border); }
.dw-search-match { padding: 6px 16px 6px 14px; }
.dw-search-match span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; color: var(--dw-color-muted); overflow-wrap: anywhere; }
.dw-search-more { margin: 4px 0 0 16px; padding: 4px 14px; border: 0; background: none; color: var(--dw-color-muted); font: 12px/20px var(--dw-font-code); cursor: pointer; }
.dw-search-more:hover { color: var(--dw-color-text); }
.dw-search-results a:hover, .dw-search-results :focus, .dw-search:has(input:focus) [data-best] { outline: 0; background: var(--dw-color-raised); }
.dw-search li li a:focus, .dw-search:has(input:focus) li li [data-best] { box-shadow: inset 1px 0 var(--dw-color-accent); }
.dw-search mark { background: none; color: var(--dw-color-text); font-weight: 500; text-decoration: underline; text-decoration-color: var(--dw-color-accent); text-decoration-thickness: 2px; text-underline-offset: 3px; }

@media (max-width: 1150px) {
  .dw-doc { grid-template-columns: var(--dw-side) minmax(0, 1fr); }
  .dw-toc { display: none; }
}
/* The introduction moves above the content, and is only as tall as what it says. A short window can't hold the tall panel either. */
@media (max-width: 1024px), (max-height: 520px) {
  .dw-landing { --dw-side: var(--dw-size-sidebar); grid-template-columns: var(--dw-side) minmax(0, 1fr); }
  .dw-hero, .dw-landing main { grid-column: 1 / -1; }
  .dw-hero { position: relative; top: 0; flex-direction: row; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 24px 48px; height: auto; padding: clamp(32px, 5vw, 48px) 32px; border-right: 0; border-bottom: var(--dw-line); }
  .dw-hero::before { mask-image: ${weave}, radial-gradient(ellipse 45% 110% at 100% 40%, #000, transparent); }
  .dw-hero-text { flex: 1 1 320px; }
  .dw-hero h1 { max-width: 24ch; font-size: clamp(27px, 3.4vw, 34px); }
  .dw-hero-text > p { max-width: 36em; margin-top: 10px; font-size: 15px; }
  .dw-announcement { margin-bottom: 14px; font-size: 13px; }
  .dw-actions { margin-top: 20px; }
  .dw-hero-footer { position: static; flex-wrap: wrap; gap: 4px 16px; margin-left: auto; }
  .dw-landing main { padding-top: 28px; }
}
@media (max-width: 640px) {
  .dw-api-list > div { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 860px) {
  .dw-landing, .dw-doc { display: block; }
  .dw-header { display: flex; justify-content: space-between; }
  .dw-brand, .dw-brand-area { border: 0; }
  .dw-libraries { position: static; margin: 0; }
  .dw-libraries ul { left: 16px; right: auto; }
  .dw-site-tabs, .dw-header-end, .dw-sidebar { display: none; }
  .dw-menu { display: block; }
  .dw-menu summary { display: grid; place-items: center; width: 45px; height: 44px; list-style: none; cursor: pointer; }
  .dw-menu summary::-webkit-details-marker { display: none; }
  .dw-menu > div { position: absolute; inset: 100% 0 auto; max-height: calc(100vh - var(--dw-header)); overflow-y: auto; padding-bottom: 12px; background: var(--dw-color-background); border-block: var(--dw-line); }
  .dw-menu .dw-nav-section summary { display: flex; width: auto; height: auto; }
  .dw-menu > div > nav { border-bottom: var(--dw-line); }
  .dw-menu .dw-links { padding: 16px 16px 4px; }
  .dw-menu .dw-social { padding: 8px 8px 0; }
  .dw-menu-tabs { display: flex; flex-wrap: wrap; gap: 4px 20px; padding: 12px 16px; border-bottom: var(--dw-line); }
  .dw-menu-tabs a { color: var(--dw-color-muted); font: 12px/28px var(--dw-font-code); text-transform: uppercase; text-decoration: none; }
  .dw-menu-tabs a[aria-current] { color: var(--dw-color-text); }
  .dw-hero { padding-inline: 20px; }
  .dw-hero::before { opacity: .2; }
  /* The menu has the same links. */
  .dw-hero-footer { display: none; }
  .dw-doc main, .dw-page main { padding: 36px 20px 72px; }
  .dw-landing main { padding: 24px 20px 72px; }
  .dw-search { width: calc(100vw - 16px); max-height: calc(100dvh - 16px); margin-top: 8px; }
}
`;
