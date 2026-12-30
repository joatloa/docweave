import MiniSearch from "minisearch";

/** One searchable part of a page: a heading and the text under it. Written by the build. */
interface SearchEntry {
  route: string;
  page: string;
  id?: string;
  heading: string;
  text: string;
}

export function enableSearch(root: HTMLElement, siteRoot: URL): void {
  const dialog = document.createElement("dialog");
  dialog.className = "dw-search";
  dialog.setAttribute("aria-label", "Search");
  const input = document.createElement("input");
  input.type = "search";
  input.placeholder = "Search";
  input.setAttribute("aria-label", "Search");
  const results = document.createElement("div");
  results.className = "dw-search-results";
  results.setAttribute("aria-live", "polite");
  dialog.append(input, results);
  document.body.append(dialog);

  let index: Promise<MiniSearch> | undefined;

  async function buildIndex(): Promise<MiniSearch> {
    const search = new MiniSearch({
      idField: "url",
      fields: ["page", "heading", "text"],
      storeFields: ["page", "heading", "text"],
      searchOptions: { prefix: true, fuzzy: (term) => (term.length > 3 ? 0.2 : false), boost: { page: 3, heading: 4 }, combineWith: "AND" },
    });
    search.addAll((await loadEntries(siteRoot)).map((entry) => ({ ...entry, url: toUrl(siteRoot, entry) })));
    return search;
  }

  function open(): void {
    if (dialog.open) return;
    dialog.showModal();
    input.select();
    // Nothing is downloaded for search until someone searches.
    index ??= buildIndex();
    index.then(update, () => {
      index = undefined;
      showMessage("Search couldn't load. Try again.");
    });
  }

  async function update(): Promise<void> {
    const query = input.value.trim();
    if (query === "") return results.replaceChildren();
    const search = await index;
    if (!search || query !== input.value.trim()) return;
    const found = search.search(query).slice(0, 20);
    if (found.length === 0) return showMessage("No results");
    results.replaceChildren(
      ...found.map((result) => {
        const link = document.createElement("a");
        link.href = String(result.id);
        const summary = document.createElement("span");
        summary.textContent = excerpt(result.text, result.queryTerms);
        link.append(result.heading ? `${result.page} › ${result.heading}` : result.page, summary);
        return link;
      }),
    );
  }

  function showMessage(text: string): void {
    const message = document.createElement("p");
    message.textContent = text;
    results.replaceChildren(message);
  }

  input.addEventListener("input", () => void update().catch(() => {}));
  results.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest("a")) dialog.close();
  });
  dialog.addEventListener("click", ({ target }) => {
    if (target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    const links = [...results.querySelectorAll("a")];
    if (event.key === "Enter" && event.target === input) {
      links[0]?.click();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const position = links.indexOf(document.activeElement as HTMLAnchorElement) + (event.key === "ArrowDown" ? 1 : -1);
      (position < 0 ? input : links[Math.min(position, links.length - 1)])?.focus();
    }
  });

  root.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest("[data-search-open]")) open();
  });
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      open();
    }
  });
}

/** Loads the full text, or only page titles from the manifest if that fails. */
async function loadEntries(siteRoot: URL): Promise<SearchEntry[]> {
  try {
    return await loadJson<SearchEntry[]>(new URL("_docweave/search.json", siteRoot));
  } catch {
    const { pages } = await loadJson<{ pages: { route: string; title: string; description?: string }[] }>(
      new URL("_docweave/manifest.json", siteRoot),
    );
    return pages.map(({ route, title, description = "" }) => ({ route, page: title, heading: "", text: description }));
  }
}

async function loadJson<T>(url: URL): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.pathname}: ${response.status}`);
  return (await response.json()) as T;
}

function toUrl(siteRoot: URL, { route, id }: SearchEntry): string {
  const path = route === "/" ? "" : `${route.slice(1).split("/").map(encodeURIComponent).join("/")}/`;
  return `${siteRoot.pathname}${path}${id === undefined ? "" : `#${encodeURIComponent(id)}`}`;
}

/** The part of the text around the first match. */
function excerpt(text: string, terms: string[]): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();
  const positions = terms.map((term) => lower.indexOf(term)).filter((position) => position !== -1);
  const start = positions.length === 0 ? 0 : Math.max(0, Math.min(...positions) - 30);
  return `${start > 0 ? "…" : ""}${clean.slice(start, start + 140)}`;
}
