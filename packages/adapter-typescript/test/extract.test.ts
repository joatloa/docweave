import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { ApiPackage, ApiSymbol, Signature } from "@docweave/plugin";
import { afterEach, beforeEach, expect, test } from "vitest";
import { extract } from "../src/extract.js";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "docweave-ts-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

async function read(files: Record<string, string>, entries?: string[]): Promise<ApiPackage> {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), text);
  }
  return extract(root, entries);
}
/** Names that are links are in double brackets. */
const show = (signature: Signature) => signature.map((part) => (typeof part === "string" ? part : `[[${part.text}]]`)).join("");
const all = (symbol: ApiSymbol): ApiSymbol[] => [symbol, ...(symbol.members ?? []).flatMap(all)];
const signatures = ({ root }: ApiPackage) => Object.fromEntries(all(root).flatMap(({ id, signatures: found }) => (found ? [[id, found.map(show)]] : [])));
const find = ({ root }: ApiPackage, id: string) => all(root).find((symbol) => symbol.id === id)!;

const PACKAGE = JSON.stringify({ name: "@a/lib", version: "1.0.0", description: "About it.", exports: { ".": { types: "./dist/index.d.ts", default: "./dist/index.js" }, "./time": "./dist/time.js", "./package.json": "./package.json", "./assets/*": "./assets/*" } });

test("reads what a published package exports, and nothing else", async () => {
  const found = await read({
    "package.json": PACKAGE,
    "dist/index.d.ts": `import { Task } from "./time.js";
interface Base<T> {
  /** From the base. */
  shared: T;
}
export interface Runtime<T = string> extends Base<T> { spawn(task: Task): Promise<void>; spawn(task: Task, count: number): Promise<void>; readonly name?: string; [key: string]: unknown }
export declare class Store extends Map<string, Task> { constructor(size?: number); private secret; protected _mine: number; static open(): Store; open(): void; get size(): number; }
export declare function html(strings: TemplateStringsArray, ...values: unknown[]): string;
export type Html = { a: Runtime["name"] } | keyof Runtime;
export declare const LIMIT = 10;
export declare enum Level { Low = 0, High = 1 }
declare function inner(): void;
export { inner as outer };
export { Task as Job } from "./time.js";
export * as clock from "./time.js";
export declare namespace util { function pad(text: string): string; }
declare const main: Runtime;
export default main;
`,
    "dist/time.d.ts": "export interface Task { run(): Hidden }\ninterface Hidden {}\nexport {};\n",
  });
  expect([found.name, found.version, found.root.docs]).toEqual(["@a/lib", "1.0.0", "About it."]);
  expect(signatures(found)).toEqual({
    Runtime: ["interface Runtime<T = string> extends Base<T>"],
    "Runtime.spawn": ["spawn(task: [[Task]]): [[Promise]]<void>", "spawn(task: [[Task]], count: number): [[Promise]]<void>"],
    "Runtime.name": ["readonly name?: string"],
    "Runtime.[key: string]": ["[key: string]: unknown"],
    "Runtime.shared": ["shared: T"],
    Store: ["class Store extends [[Map]]<string, [[Task]]>"],
    "Store.constructor": ["constructor(size?: number)"],
    "Store._mine": ["protected _mine: number"],
    "Store.static.open": ["static open(): [[Store]]"],
    "Store.open": ["open(): void"],
    "Store.size": ["get size(): number"],
    html: ["function html(strings: TemplateStringsArray, ...values: unknown[]): string"],
    Html: ['type Html = { a: [[Runtime]]["name"] } | keyof [[Runtime]]'],
    LIMIT: ["const LIMIT = 10"],
    Level: ["enum Level"],
    "Level.Low": ["Low = 0"],
    "Level.High": ["High = 1"],
    outer: ["function outer(): void"],
    Job: ["interface Job"],
    "Job.run": ["run(): Hidden"],
    "util.pad": ["function pad(text: string): string"],
    main: ["const main: [[Runtime]]"],
  });
  expect(find(found, "time/Task")).toMatchObject({ aliasOf: "Job" });
  expect(find(found, "clock")).toMatchObject({ kind: "namespace", aliasOf: "./time" });
  expect(find(found, "Store._mine").visibility).toBe("internal");
  expect(find(found, "Runtime.shared").docs).toBe("From the base.");
});

test("reads source files too, and writes the types that the author left out", async () => {
  const found = await read(
    {
      "package.json": JSON.stringify({ name: "lib" }),
      "src/index.ts": `/** What the file is for. */

/** Adds. */
export function add(a: number, b = 1) { return a + b; }
export function over(a: string): string;
export function over(a: number): number;
export function over(a: unknown) { return a as never; }
export const made = { a: 1 };
export async function later() { return 1; }
export class Box { #hidden = 1; value = 2; get double() { return 4; } grow() { return this; } }
`,
      "src/extra.ts": "export const x: 1 = 1;",
    },
    ["src/index.ts", "extra=src/extra.ts"],
  );
  expect(signatures(found)).toEqual({
    add: ["function add(a: number, b = 1): number"],
    over: ["function over(a: string): string", "function over(a: number): number"],
    made: ["const made: { a: number; }"],
    later: ["function later(): Promise<number>"],
    Box: ["class Box"],
    "Box.value": ["value: number"],
    "Box.double": ["get double(): number"],
    "Box.grow": ["grow(): this"],
    "extra/x": ["const x: 1"],
  });
  expect(find(found, "add")).toMatchObject({ docs: "Adds.", source: { file: "src/index.ts", line: 4 } });
  expect(found.root.docs).toBe("What the file is for.");
  expect(found.sources.map((file) => file.split("/").at(-1)).sort()).toEqual(["extra.ts", "index.ts"]);
});

test("comments become Markdown, with links to what they name", async () => {
  const found = await read(
    {
      "package.json": JSON.stringify({ name: "lib" }),
      "a.ts": `/**
 * Runs {@link Box.open | the lid} or {@link Box}, {@link Gone}, {@link https://x.example the web}.
 * \`{@link Box}\` stays.
 *
 * @param {string} name - the name
 * @param count how many, see {@link Box}
 * @returns nothing
 *
 * ### More
 *
 * Text after it.
 * @example
 * run("@param");
 * @throws if it can't
 * @deprecated Use {@link Box}.
 */
export function run(name: string, count: number): void {}
export class Box {
  /** @internal */
  open() {}
  /** @hidden */
  shut() {}
}
/** @private */
export const no = 1;
`,
    },
    ["a.ts"],
  );
  const { docs, deprecated } = find(found, "run");
  expect(docs).toBe(`Runs [the lid](symbol:Box.open) or [\`Box\`](symbol:Box), \`Gone\`, [the web](https://x.example).
\`{@link Box}\` stays.

### More

Text after it.

# Parameters

- \`name\` – the name
- \`count\` – how many, see [\`Box\`](symbol:Box)

# Returns

nothing

# Throws

- if it can't

# Example

\`\`\`ts
run("@param");
\`\`\``);
  expect(deprecated).toBe("Use [`Box`](symbol:Box).");
  expect([find(found, "Box.open").visibility, find(found, "Box.shut").visibility, find(found, "no").visibility]).toEqual(["internal", "private", "private"]);
});

test("modules that export themselves don't go on forever", async () => {
  const found = await read({ "package.json": JSON.stringify({ name: "lib" }), "a.ts": 'export * as self from "./a.js";\nexport const x = 1 as const;' }, ["a.ts"]);
  expect(all(found.root).map(({ id }) => id)).toEqual(["", "self", "x"]);
});

test("says what to do if there is nothing to read", async () => {
  await expect(read({ "package.json": PACKAGE })).rejects.toThrow(/index\.d\.ts doesn't exist\. Build the package first, or set "entries"/);
  await expect(read({ "package.json": "{}" })).rejects.toThrow('has no "name"');
  await rm(join(root, "package.json"));
  await expect(read({})).rejects.toThrow("There is no package.json");
});
