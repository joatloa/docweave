import MiniSearch, { type SearchResult } from "minisearch";

const MAX_PAGES = 12;
/** A page shows this many matches at first. */
const SHOWN_MATCHES = 3;
const EXCERPT_LENGTH = 160;
/** How much text to show before the first match. */
const LEAD = 40;
/** A line of this length is probably a sentence, and not the header of a table. */
const SENTENCE_LENGTH = 40;

/** One searchable part of a page: a heading and the text under it. Written by the build. */
export interface SearchEntry {
  route: string;
  page: string;
  /** The address of its library, if it is in one. */
  library?: string;
  id?: string;
  heading: string;
  /** The kind of API symbol that the heading, or else the page, is about. */
  symbol?: string;
  /** Every paragraph is a line. */
  text: string;
}

/** A part of a text. The marked parts are why it was found. */
export interface TextPart {
  text: string;
  isMatch: boolean;
}

/** A page that matches, with the places in it that do. */
interface PageResult {
  route: string;
  title: TextPart[];
  /** What it is, if it is an API symbol. */
  symbol?: string;
  /** The best first. Empty if only the title matches. */
  matches: SectionMatch[];
}

interface SectionMatch {
  /** The heading's address. Missing for text above the first heading. */
  id?: string;
  heading: TextPart[];
  excerpt: TextPart[];
}

type Search = (query: string) => {
  /** The best first. */
  pages: PageResult[];
  /** How many pages match, including those left out. */
  pageCount: number;
};

/** The words of a page that a search matched, and what the reader typed to match each one. */
type MatchedWords = ReadonlyMap<string, string>;

interface Range {
  start: number;
  end: number;
}

interface Mark extends Range {
  typed: string;
}

interface Site {
  root: URL;
  search: Search;
  /** The names of the tab and folders that each page is in. */
  paths: ReadonlyMap<string, string[]>;
}

export function enableSearch(root: HTMLElement, siteRoot: URL): void {
  // ----- Dialog
  const dialog = create("dialog", "dw-search");
  dialog.setAttribute("aria-label", "Search");

  const input = create("input");
  input.type = "search";
  input.placeholder = "Search";
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Search");

  const closeButton = create("button", "dw-search-close", "Esc");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close search");

  const bar = create("div", "dw-search-bar");
  bar.append(input, closeButton);

  // Only this line is read out, because the results are too long to hear after every key.
  const status = create("p", "dw-search-status");
  status.setAttribute("role", "status");
  const results = create("div", "dw-search-results");
  dialog.append(bar, status, results);
  document.body.append(dialog);

  // ----- Searching
  let site: Promise<Site> | undefined;

  function open(): void {
    if (dialog.open) return;
    dialog.showModal();
    input.select();
    // Nothing is downloaded for search until someone searches.
    site ??= loadSite(siteRoot);
    void update();
  }

  async function update(): Promise<void> {
    const query = input.value.trim();
    if (query === "") return show("");

    const loading = setTimeout(() => show("Loading…"), 200);
    try {
      const loaded = await site!;
      // Something else was typed in the meantime.
      if (query !== input.value.trim()) return;

      const { pages, pageCount } = loaded.search(query);
      const count = pageCount === 1 ? "1 page" : `${pageCount} pages`;
      if (pageCount === 0) show(`No results for “${query}”`);
      else show(pages.length < pageCount ? `Best ${pages.length} of ${count}` : count, drawResults(pages, loaded));
    } catch {
      site = undefined;
      show("Search couldn't load. Close it and try again.");
    } finally {
      clearTimeout(loading);
    }
  }

  function show(message: string, list?: HTMLElement): void {
    status.textContent = message;
    results.replaceChildren(...(list ? [list] : []));
    results.scrollTop = 0;
  }

  // ----- Mouse and keyboard
  input.addEventListener("input", () => void update());
  closeButton.addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", ({ target }) => {
    if (target === dialog || (target instanceof Element && target.closest("a"))) dialog.close();
  });

  dialog.addEventListener("keydown", (event) => {
    const items = [...results.querySelectorAll<HTMLElement>("a, button")].filter((item) => item.offsetParent);
    if (event.key === "Escape") {
      // In a search field, some browsers would only clear the text.
      event.preventDefault();
      dialog.close();
    } else if (event.key === "Enter" && event.target === input) {
      results.querySelector<HTMLElement>("[data-best]")?.click();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const position = items.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1);
      (position < 0 ? input : items[Math.min(position, items.length - 1)])?.focus();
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

// ----- Loading

async function loadSite(root: URL): Promise<Site> {
  const [entries, manifest] = await Promise.all([
    loadJson<SearchEntry[]>(new URL("_docweave/search.json", root)).catch(() => undefined),
    loadJson<Manifest>(new URL("_docweave/manifest.json", root)).catch(() => undefined),
  ]);
  // Each can do without the other: results without their folders, or only the titles of pages.
  const found = entries ?? manifest?.pages.map(toEntry);
  if (!found) throw new Error("Neither search.json nor manifest.json could be loaded");
  return { root, search: await createSearch(found, document.documentElement.dataset.library), paths: pathsIn(manifest) };
}

async function loadJson<T>(url: URL): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.pathname}: ${response.status}`);
  return (await response.json()) as T;
}

interface Manifest {
  pages: { route: string; title: string; description?: string; library?: string }[];
  tabs: ManifestTab[];
  libraries?: { name: string; tabs: ManifestTab[] }[];
}

interface ManifestTab {
  label: string;
  items: ManifestItem[];
}

type ManifestItem = { route: string; label: string } | { title: string; items: ManifestItem[] };

function toEntry({ route, title, library, description = "" }: Manifest["pages"][number]): SearchEntry {
  return { route, page: title, ...(library !== undefined && { library }), heading: "", text: description };
}

function pathsIn(manifest: Manifest | undefined): Map<string, string[]> {
  const paths = new Map<string, string[]>();
  function add(items: ManifestItem[], path: string[]): void {
    for (const item of items) {
      if ("items" in item) add(item.items, [...path, item.title]);
      else paths.set(item.route, path);
    }
  }
  function addTabs(tabs: ManifestTab[], path: string[]): void {
    for (const { label, items } of tabs) {
      // A tab with a single page has that page's name, which the result shows already.
      const isPage = items.length === 1 && !("items" in items[0]!);
      add(items, isPage ? path : [...path, label]);
    }
  }
  addTabs(manifest?.tabs ?? [], []);
  for (const { name, tabs } of manifest?.libraries ?? []) addTabs(tabs, [name]);
  return paths;
}

// ----- Drawing

function drawResults(pages: PageResult[], site: Site): HTMLElement {
  const list = create("ul");
  list.append(...pages.map((page) => drawPage(page, site)));

  // What Enter opens: the page if its title was meant, or else the best place in it.
  const [first] = pages;
  const isTitle = first!.title.some(({ isMatch }) => isMatch) || first!.matches.length === 0;
  list.querySelector(isTitle ? "a" : ".dw-search-match")?.setAttribute("data-best", "");
  return list;
}

function drawPage({ route, title, symbol, matches }: PageResult, { root, paths }: Site): HTMLElement {
  const item = create("li");
  const link = create("a", "dw-search-page");
  link.href = toUrl(root, route);
  const path = paths.get(route) ?? [];
  if (path.length > 0) link.append(create("span", "dw-search-path", path.join(" › ")));
  const name = drawText("strong", title);
  if (symbol !== undefined) name.append(create("span", "dw-search-kind", symbol.replaceAll("-", " ")));
  link.append(name);
  item.append(link);
  if (matches.length === 0) return item;

  const list = create("ul");
  list.append(...matches.slice(0, SHOWN_MATCHES).map((match) => drawMatch(match, link.href)));
  item.append(list);

  const others = matches.slice(SHOWN_MATCHES);
  if (others.length > 0) {
    const more = create("button", "dw-search-more", `${others.length} more on this page`);
    more.type = "button";
    more.addEventListener("click", () => {
      const added = others.map((match) => drawMatch(match, link.href));
      list.append(...added);
      more.remove();
      added[0]!.querySelector("a")!.focus();
    });
    item.append(more);
  }
  return item;
}

function drawMatch({ id, heading, excerpt }: SectionMatch, pageUrl: string): HTMLElement {
  const link = create("a", "dw-search-match");
  link.href = id === undefined ? pageUrl : `${pageUrl}#${encodeURIComponent(id)}`;
  if (heading.length > 0) link.append(drawText("strong", heading));
  if (excerpt.length > 0) link.append(drawText("span", excerpt));

  const item = create("li");
  item.append(link);
  return item;
}

function drawText(tag: "strong" | "span", parts: TextPart[]): HTMLElement {
  const element = create(tag);
  element.append(...parts.map(({ text, isMatch }) => (isMatch ? create("mark", "", text) : text)));
  return element;
}

function toUrl(root: URL, route: string): string {
  const path = route === "/" ? "" : `${route.slice(1).split("/").map(encodeURIComponent).join("/")}/`;
  return new URL(path, root).href;
}

function create<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = "", text = ""): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className !== "") element.className = className;
  element.textContent = text;
  return element;
}

// ----- Finding pages

/**
 * Prepares a search. It works in small steps, so a large site doesn't freeze the
 * page. `library` is the one the reader is in, if the site has several.
 */
export async function createSearch(entries: readonly SearchEntry[], library?: string): Promise<Search> {
  const isHere = (group: SearchResult[]) => entries[group[0]!.id as number]!.library === library;
  const index = new MiniSearch({
    fields: ["page", "heading", "text"],
    tokenize: wordsToIndex,
    searchOptions: { tokenize: wordsInQuery, prefix: true, boost: { page: 3, heading: 4 } },
  });
  // Only the position is kept in the index, because the entries are in memory already.
  await index.addAllAsync(entries.map((entry, id) => ({ ...entry, id })), { chunkSize: 200 });

  return (query) => {
    const words = new Set(wordsInQuery(query));
    let groups = groupByPage(index.search(query), entries, words, query);
    // Similar words are only a guess, so they are tried when nothing else is found.
    if (groups.length === 0) {
      const fuzzy = (word: string) => (word.length > 3 ? 0.2 : false);
      groups = groupByPage(index.search(query, { fuzzy }), entries, words, query);
    }
    // The best ones are chosen first, so that a weak result here never hides a good one elsewhere.
    const best = groups.slice(0, MAX_PAGES);
    const ordered = [...best.filter(isHere), ...best.filter((group) => !isHere(group))];
    return { pages: ordered.map((group) => toPage(group, entries)), pageCount: groups.length };
  };
}

/**
 * Collects the results of each page, best first. A page must have every word,
 * but not all in one section. Sections with fewer words than the page's best
 * are left out, as they say little about why it was found.
 */
function groupByPage(
  found: SearchResult[],
  entries: readonly SearchEntry[],
  words: ReadonlySet<string>,
  query: string,
): SearchResult[][] {
  // A reader who writes the name of an API symbol wants that symbol, and not every page that uses it.
  const wanted = query.trim().replace(/\(\)$/, "").toLowerCase();
  const results = found
    .map((result) => {
      const { symbol, id, heading, page } = entries[result.id as number]!;
      const name = (id === undefined ? page : heading).toLowerCase();
      const boost = symbol === undefined || name !== wanted ? 1 : id === undefined ? 20 : 10;
      return boost === 1 ? result : { ...result, score: result.score * boost };
    })
    .sort((a, b) => b.score - a.score);

  const groups = new Map<string, SearchResult[]>();
  for (const result of results) {
    const { route } = entries[result.id as number]!;
    const group = groups.get(route);
    if (group) group.push(result);
    else groups.set(route, [result]);
  }
  return [...groups.values()]
    .filter((group) => new Set(group.flatMap(({ queryTerms }) => queryTerms)).size === words.size)
    .map((group) => {
      const most = Math.max(...group.map(({ queryTerms }) => queryTerms.length));
      return group.filter(({ queryTerms }) => queryTerms.length === most);
    })
    .sort((a, b) => scoreOf(b) - scoreOf(a));
}

/** The best section counts most. Others help less and less, so long pages don't always win. */
function scoreOf(results: readonly SearchResult[]): number {
  return results.reduce((total, { score }, index) => total + score / (index + 1) ** 2, 0);
}

function toPage(results: SearchResult[], entries: readonly SearchEntry[]): PageResult {
  const { route, page } = entries[results[0]!.id as number]!;
  const symbol = results.map(({ id }) => entries[id as number]!).find(({ id }) => id === undefined)?.symbol;
  return {
    route,
    ...(symbol !== undefined && { symbol }),
    title: markText(page, matchedWords(results)),
    matches: results
      // The page's title belongs to all its sections, so by itself it says nothing about one.
      .filter(({ match }) => Object.values(match).some((fields) => fields.some((field) => field !== "page")))
      .map((result) => {
        const { id, heading, text } = entries[result.id as number]!;
        const words = matchedWords([result]);
        return { ...(id !== undefined && { id }), heading: markText(heading, words), excerpt: createExcerpt(text, words) };
      }),
  };
}

/** Pairs every word that was found with what was typed. */
function matchedWords(results: readonly SearchResult[]): Map<string, string> {
  const words = new Map<string, string>();
  for (const { terms, queryTerms } of results) {
    // The longest first, so that "tokens" is marked for "token" and not for "to".
    const typed = [...queryTerms].sort((a, b) => b.length - a.length);
    for (const term of terms) words.set(term, typed.find((word) => term.startsWith(word)) ?? term);
  }
  return words;
}

// ----- Words

/** Finds the words in a text. The parts of a name such as `revokeSession` count too. */
function* wordsIn(text: string): Iterable<Range & { word: string }> {
  for (const { 0: whole, index } of text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
    yield { word: whole.toLowerCase(), start: index, end: index + whole.length };
    if (!/\p{Ll}\p{Lu}/u.test(whole)) continue;
    for (const { 0: part, index: offset } of whole.matchAll(/\p{Lu}+(?!\p{Ll})|\p{Lu}?[\p{Ll}\p{M}]+|\p{N}+/gu)) {
      yield { word: part.toLowerCase(), start: index + offset, end: index + offset + part.length };
    }
  }
}

/** The words to find a text by. */
function wordsToIndex(text: string): string[] {
  return [...wordsIn(text)].map(({ word }) => word);
}

/** The words that a reader searches for. */
function wordsInQuery(query: string): string[] {
  return query.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
}

// ----- Marking

/** Marks what the reader typed, or the whole word if they typed something similar. */
function findMarks(text: string, words: MatchedWords): Mark[] {
  const marks: Mark[] = [];
  for (const { word, start, end } of wordsIn(text)) {
    const typed = words.get(word);
    if (typed === undefined) continue;
    const mark = { start, end: word.startsWith(typed) ? start + typed.length : end, typed };
    // A name and its first part begin at the same place.
    const last = marks.at(-1);
    if (last && mark.start < last.end) last.end = Math.max(last.end, mark.end);
    else marks.push(mark);
  }
  return marks;
}

function toParts(text: string, marks: readonly Range[], { start, end }: Range = { start: 0, end: text.length }): TextPart[] {
  const parts: TextPart[] = [];
  let position = start;
  for (const mark of marks) {
    if (mark.start < position || mark.end > end) continue;
    parts.push({ text: text.slice(position, mark.start), isMatch: false }, { text: text.slice(mark.start, mark.end), isMatch: true });
    position = mark.end;
  }
  parts.push({ text: text.slice(position, end), isMatch: false });
  return parts.filter((part) => part.text !== "");
}

function markText(text: string, words: MatchedWords): TextPart[] {
  return toParts(text, findMarks(text, words));
}

// ----- Excerpts

/**
 * Shows the part of a text that matches best: where the most different words
 * are close together. Every line of the text is a paragraph or similar, and an
 * excerpt never crosses from one to another.
 */
export function createExcerpt(text: string, words: MatchedWords): TextPart[] {
  const lines = text.split("\n");
  // If only the heading matches, this says what the section is about.
  const opening = lines.find(({ length }) => length >= SENTENCE_LENGTH) ?? lines[0] ?? "";
  let best = { line: opening, marks: [] as Mark[], first: 0, count: 0 };

  for (const line of lines) {
    const marks = findMarks(line, words);
    for (const [first, { start }] of marks.entries()) {
      const typed = new Set<string>();
      for (let index = first; index < marks.length && marks[index]!.end <= start + EXCERPT_LENGTH - LEAD; index++) {
        typed.add(marks[index]!.typed);
      }
      if (typed.size > best.count) best = { line, marks, first, count: typed.size };
    }
  }

  const { line, marks, first } = best;
  const range = cutAtWords(line, (marks[first]?.start ?? 0) - LEAD);
  const parts = toParts(line, marks, range);
  if (range.start > 0) parts.unshift({ text: "…", isMatch: false });
  if (range.end < line.length) parts.push({ text: "…", isMatch: false });
  return parts;
}

function cutAtWords(line: string, wanted: number): Range {
  const space = wanted <= 0 ? -1 : line.indexOf(" ", wanted);
  // Without a space nearby, as in a long address, it is cut anywhere.
  const start = wanted <= 0 ? 0 : space === -1 || space > wanted + LEAD ? wanted : space + 1;
  const limit = start + EXCERPT_LENGTH;
  if (limit >= line.length) return { start, end: line.length };
  const lastSpace = line.lastIndexOf(" ", limit);
  return { start, end: lastSpace > start + EXCERPT_LENGTH / 2 ? lastSpace : limit };
}
