/** Handles every tab group inside `root`, including ones rendered later. */
export function enableTabs(root: HTMLElement): void {
  root.addEventListener("click", ({ target }) => {
    const tab = target instanceof Element ? target.closest<HTMLElement>("[role=tab]") : null;
    if (tab) select(tab);
  });

  root.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step === undefined || !(event.target instanceof HTMLElement) || event.target.role !== "tab") return;
    const tabs = siblings(event.target);
    const next = tabs[(tabs.indexOf(event.target) + step + tabs.length) % tabs.length];
    if (!next) return;
    event.preventDefault();
    select(next);
    next.focus();
  });
}

function siblings(tab: HTMLElement): HTMLElement[] {
  return [...(tab.parentElement?.querySelectorAll<HTMLElement>("[role=tab]") ?? [])];
}

function select(selected: HTMLElement): void {
  // Panels fade in only after a choice, so the first one doesn't fade while the page loads.
  selected.closest(".dw-tabs")?.setAttribute("data-used", "");
  for (const tab of siblings(selected)) {
    const isSelected = tab === selected;
    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
    if (panel) panel.hidden = !isSelected;
  }
}
