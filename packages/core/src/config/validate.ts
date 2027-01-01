/** Allows relative links and a few safe schemes, so `javascript:` never reaches the page. */
export function isSafeUrl(url: string): boolean {
  // Browsers ignore control characters and spaces when they read a scheme.
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url.replace(/[\u0000-\u0020]/g, ""))?.[1];
  return scheme === undefined || ["http", "https", "mailto", "tel", "symbol"].includes(scheme.toLowerCase());
}

/** `book-open` is a Lucide icon; `brand:github` is a Simple Icons logo. */
export function isIconName(name: string): boolean {
  return /^(brand:)?[a-z0-9-]+$/.test(name);
}
