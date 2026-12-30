type Client = { default?: (element: HTMLElement, options: unknown) => unknown };

/**
 * Starts the browser code of plugin blocks. The page is already complete, so a
 * block whose code fails simply stays as the build drew it.
 */
export function startClients(root: HTMLElement): void {
  for (const element of root.querySelectorAll<HTMLElement>("[data-dw-client]")) {
    start(element).catch((error: unknown) => console.error("A block's browser code failed", element, error));
  }
}

async function start(element: HTMLElement): Promise<void> {
  const { dwClient = "", dwOptions = "{}" } = element.dataset;
  const module = (await import(new URL(dwClient, document.baseURI).href)) as Client;
  if (typeof module.default !== "function") throw new Error(`${dwClient} has no default export to call`);
  await module.default(element, JSON.parse(dwOptions));
}
