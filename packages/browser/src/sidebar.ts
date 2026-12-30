const KEY = "docweave-sidebar-position";

/** Keeps the sidebar where it was when moving from page to page. */
export function keepSidebarPosition(): void {
  const nav = document.querySelector(".dw-sidebar nav");
  if (!nav) return;
  try {
    // A different tab has a different list, so its position means nothing here.
    const list = document.querySelector(".dw-site-tabs [aria-current]")?.textContent ?? "";
    const [savedList, position] = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as [string?, number?];
    if (savedList === list && position !== undefined) nav.scrollTop = position;
    window.addEventListener("pagehide", () => sessionStorage.setItem(KEY, JSON.stringify([list, nav.scrollTop])));
  } catch {
    // Storage can be blocked. The sidebar then starts at the top.
  }
  const current = nav.querySelector("[aria-current]");
  if (!current) return;
  const { top, bottom } = current.getBoundingClientRect();
  const view = nav.getBoundingClientRect();
  if (top < view.top || bottom > view.bottom) current.scrollIntoView({ block: "center" });
}
