/** Highlights every heading in view, and stretches the bar beside them. */
export function trackHeadings(root: HTMLElement): void {
  let scheduled = false;

  function update(): void {
    scheduled = false;
    const bar = root.querySelector<HTMLElement>(".dw-toc-bar");
    if (!bar) return;
    const entries = [...root.querySelectorAll<HTMLElement>(".dw-toc a[data-heading]")].flatMap((link) => {
      const heading = document.getElementById(link.dataset.heading ?? "");
      // Headings inside a closed tab have no position.
      return heading?.offsetParent ? [{ link, top: heading.getBoundingClientRect().top }] : [];
    });

    const headerHeight = root.querySelector("header")?.offsetHeight ?? 0;
    const visible = entries.filter(({ top }) => top >= headerHeight && top < window.innerHeight - 40);
    // Between two headings, the section being read is the last one passed.
    const passed = entries.filter(({ top }) => top < headerHeight).at(-1);
    const active = (visible.length > 0 ? visible : passed ? [passed] : []).map(({ link }) => link);

    for (const { link } of entries) link.classList.toggle("dw-active", active.includes(link));
    const first = active[0];
    const last = active.at(-1);
    const list = bar.parentElement!.getBoundingClientRect();
    const top = first ? first.getBoundingClientRect().top - list.top : 0;
    bar.style.top = `${top}px`;
    bar.style.height = `${last ? last.getBoundingClientRect().bottom - list.top - top : 0}px`;

    // The bar appears in place first, and only slides after that.
    requestAnimationFrame(() => bar.classList.add("dw-ready"));

    // Keep the current entry in view when the list itself scrolls.
    const toc = bar.closest<HTMLElement>(".dw-toc")!;
    if (first && toc.scrollHeight > toc.clientHeight) toc.scrollTop = first.offsetTop - toc.clientHeight / 3;
  }

  function schedule(): void {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  window.addEventListener("scroll", schedule, { passive: true });
  // Also runs when content changes height: a tab, loaded fonts.
  new ResizeObserver(schedule).observe(root);
}
