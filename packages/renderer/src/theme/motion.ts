/**
 * All motion in one place. Durations come only from these values, which a
 * theme can change, and so does easing, except where something opens in place.
 * Apart from that, only colour, opacity and small movements are animated.
 */
export const MOTION = `
:root {
  --dw-fast: 120ms;
  --dw-normal: 200ms;
  --dw-ease: cubic-bezier(.2, 0, 0, 1);
}

/* Hover, focus and selection */
a, button, summary, .dw-card {
  transition: color var(--dw-fast), background-color var(--dw-fast), border-color var(--dw-fast), box-shadow var(--dw-fast), opacity var(--dw-fast), text-decoration-color var(--dw-fast);
}
.dw-announcement::after { transition: translate var(--dw-normal) var(--dw-ease); }
.dw-icon-chevron, .dw-accordion summary > .dw-icon { transition: rotate var(--dw-normal) var(--dw-ease); }

/*
 * Sections that open in place. They move far, so they take longer, and start and stop evenly.
 * A grid row grows from 0fr to 1fr, because not every browser (Firefox, for one) can animate to "height: auto".
 */
.dw-nav-section { --dw-open: calc(var(--dw-normal) * 1.75) cubic-bezier(.37, 0, .63, 1); }
.dw-nav-section > summary > .dw-icon-chevron { transition: rotate var(--dw-open); }
.dw-nav-section::details-content { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows var(--dw-open), opacity var(--dw-open), content-visibility var(--dw-open) allow-discrete; }
.dw-nav-section[open]::details-content { grid-template-rows: 1fr; opacity: 1; }
.dw-nav-content { min-height: 0; overflow: hidden; }

/* Panels that open on top of the page */
.dw-search, .dw-search::backdrop { opacity: 0; transition: opacity var(--dw-fast), translate var(--dw-normal) var(--dw-ease), display var(--dw-fast) allow-discrete, overlay var(--dw-fast) allow-discrete; }
.dw-search { translate: 0 -6px; }
.dw-search[open], .dw-search[open]::backdrop { opacity: 1; translate: 0; }
@starting-style {
  .dw-search[open], .dw-search[open]::backdrop { opacity: 0; }
  .dw-search[open] { translate: 0 -6px; }
}
.dw-menu::details-content { transition: content-visibility var(--dw-fast) allow-discrete; }
.dw-menu > div { opacity: 0; translate: 0 -6px; transition: opacity var(--dw-fast), translate var(--dw-normal) var(--dw-ease); }
.dw-menu[open] > div { opacity: 1; translate: 0; }

/* Content */
.dw-toc-bar.dw-ready { transition: top var(--dw-normal) var(--dw-ease), height var(--dw-normal) var(--dw-ease); }
.dw-tabs[data-used] > [role=tabpanel] { transition: opacity var(--dw-normal); }
.dw-copied .dw-icon-check { transition: opacity var(--dw-fast), scale var(--dw-normal) var(--dw-ease); }
@starting-style {
  .dw-tabs[data-used] > [role=tabpanel] { opacity: 0; }
  .dw-copied .dw-icon-check { opacity: 0; scale: .6; }
}
::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: var(--dw-normal); animation-timing-function: var(--dw-ease); }
`;

/** Fades between pages, while the markers of the current page and tab slide to their new place. */
export const PAGE_CHANGES = `
@media (prefers-reduced-motion: no-preference) {
  @view-transition { navigation: auto; }
  .dw-sidebar .dw-nav-list a[aria-current]::before { view-transition-name: dw-current-page; }
  .dw-site-tabs a[aria-current]::after { view-transition-name: dw-current-tab; }
}
`;

/** Stops all motion, including in an author's own CSS. */
export const NO_MOTION = `*, *::before, *::after, *::backdrop, *::details-content { transition: none !important; animation: none !important; }
::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }`;
