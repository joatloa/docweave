/** False if the site turned animations off or the reader asked for less motion. */
export function isMotionAllowed(): boolean {
  return document.documentElement.dataset.animations !== "off" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Makes a change to the whole page, fading from the old look to the new one. */
export function fadePage(change: () => void): void {
  if (isMotionAllowed() && "startViewTransition" in document) document.startViewTransition(change);
  else change();
}
