import { expect, test } from "vitest";
import { type SearchEntry, type TextPart, createExcerpt, createSearch } from "../src/search.js";

const entry = (route: string, page: string, heading: string, text: string): SearchEntry => ({
  route,
  page,
  ...(heading !== "" && { id: heading.toLowerCase() }),
  heading,
  text,
});

const ENTRIES = [
  entry("/auth", "Authentication", "", "How users sign in."),
  entry("/auth", "Authentication", "Sessions", "A session ends after a week.\nCall revokeSession(token) to end it."),
  entry("/auth", "Authentication", "Cookies", "The session cookie is signed."),
  entry("/auth", "Authentication", "Errors", "Nothing about it here."),
  entry("/deploy", "Deployment", "Storage", "Keep each session in a database. Use <Callout> for notes."),
];

/** Writes matches in brackets, so an expectation reads like the result. */
const show = (parts: TextPart[]) => parts.map(({ text, isMatch }) => (isMatch ? `[${text}]` : text)).join("");

async function find(query: string, entries = ENTRIES) {
  const { pages } = (await createSearch(entries))(query);
  return pages.map(({ title, matches }) => [show(title), ...matches.map(({ heading, excerpt }) => `${show(heading)}: ${show(excerpt)}`)]);
}

test("a page is one result, with every section that matches", async () => {
  const pages = await find("session");
  expect(pages).toHaveLength(2);
  const auth = pages.find(([title]) => title === "Authentication")!;
  expect(auth.slice(1).sort()).toEqual(["Cookies: The [session] cookie is signed.", "[Session]s: A [session] ends after a week."]);
});

test("a match in the title alone doesn't list every section", async () => {
  expect(await find("authentication")).toEqual([["[Authentication]"]]);
});

test("a page needs every word, but not all in one section", async () => {
  expect((await find("cookie week")).map(([title]) => title)).toEqual(["Authentication"]);
  expect(await find("cookie database")).toEqual([]);
});

test("a page about the word comes before one that mentions it, and weaker sections are left out", async () => {
  const [first] = await find("session");
  expect(first![0]).toBe("Authentication");
  expect(await find("session cookie")).toEqual([["Authentication", "[Cookie]s: The [session] [cookie] is signed."]]);
});

test("names in code are found by their parts and whole", async () => {
  expect(await find("revoke")).toEqual([["Authentication", "Sessions: Call [revoke]Session(token) to end it."]]);
  expect(await find("revokeSession")).toEqual([["Authentication", "Sessions: Call [revokeSession](token) to end it."]]);
  expect(await find("callout")).toEqual([["Deployment", "Storage: Keep each session in a database. Use <[Callout]> for notes."]]);
});

test("similar words are used only when nothing else is found", async () => {
  expect(await find("databse")).toEqual([["Deployment", "Storage: Keep each session in a [database]. Use <Callout> for notes."]]);
  expect(await find("<>")).toEqual([]);
});

test("results are limited, and say how many there are", async () => {
  const many = Array.from({ length: 30 }, (_, index) => entry(`/p${index}`, `Page ${index}`, "", "word"));
  const { pages, pageCount } = (await createSearch(many))("word");
  expect([pages.length, pageCount]).toEqual([12, 30]);
});

test("an excerpt shows where the most words are together, from one paragraph", () => {
  const words = new Map([["red", "red"], ["blue", "blue"]]);
  const filler = "lorem ".repeat(40);
  const parts = createExcerpt(`red first\n${filler}then red and blue here ${filler}`, words);
  expect(show(parts)).toMatch(/^…(lorem )+then \[red\] and \[blue\] here (lorem ?)+…$/);
  expect(show(createExcerpt("Nothing", words))).toBe("Nothing");
  const sentence = "A sentence that explains the section to its readers.";
  expect(show(createExcerpt(`Value Result\n${sentence}`, words))).toBe(sentence);
});

test("results from the reader's library come first", async () => {
  const entries = [
    { ...entry("/core/a", "Retries", "", "Retries here."), library: "core" },
    { ...entry("/net/a", "Networking", "", "It mentions retries once."), library: "net" },
    entry("/a", "Choosing", "", "It mentions retries too."),
  ];
  const routes = async (library?: string) => (await createSearch(entries, library))("retries").pages.map(({ route }) => route);
  expect((await routes("net"))[0]).toBe("/net/a");
  expect((await routes())[0]).toBe("/a");
  expect(await routes("net")).toHaveLength(3);
});

test("the exact name of an API symbol comes before pages that use it", async () => {
  const entries: SearchEntry[] = [
    entry("/guide", "Spawn", "", "spawn spawn spawn and more about spawn"),
    { ...entry("/api/runtime", "Runtime", "", "struct Runtime"), symbol: "struct" },
    { ...entry("/api/runtime", "Runtime", "spawn", "Starts a task."), symbol: "method" },
    { ...entry("/api/spawn", "spawn", "", "fn spawn()"), symbol: "function" },
    { ...entry("/api/spawner", "Spawner", "", "struct Spawner"), symbol: "struct" },
  ];
  const { pages } = (await createSearch(entries))("spawn()");
  expect(pages.map(({ route }) => route).slice(0, 2)).toEqual(["/api/spawn", "/api/runtime"]);
  expect(pages[0]!.symbol).toBe("function");
});
