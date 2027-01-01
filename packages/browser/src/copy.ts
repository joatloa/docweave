/** Handles every copy button inside `root`. */
export function enableCopy(root: HTMLElement): void {
  root.addEventListener("click", async ({ target }) => {
    const button = target instanceof Element ? target.closest<HTMLElement>("[data-copy]") : null;
    if (!button) return;
    try {
      const { source, text: own } = button.dataset;
      const text = source ? await load(source) : (own ?? codeBeside(button));
      await navigator.clipboard.writeText(text);
    } catch {
      // Loading can fail and clipboard access can be refused. The button then doesn't confirm.
      return;
    }
    button.classList.add("dw-copied");
    setTimeout(() => button.classList.remove("dw-copied"), 1500);
  });
}

function codeBeside(button: HTMLElement): string {
  return button.parentElement?.querySelector("code")?.textContent ?? "";
}

async function load(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}
