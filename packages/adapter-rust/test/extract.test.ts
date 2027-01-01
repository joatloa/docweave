import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { ApiPackage, ApiSymbol, Signature } from "@docweave/plugin";
import { beforeAll, describe as group, expect, test } from "vitest";
import { runCargo } from "../src/cargo.js";
import { describe } from "../src/docs.js";
import { extract } from "../src/extract.js";

const folder = fileURLToPath(new URL("./fixture", import.meta.url));
/** CI names one with the format that the adapter was made for. */
const toolchain = process.env.DOCWEAVE_RUST_TOOLCHAIN;
const NO_OPTIONS = { features: undefined, toolchain, json: undefined };

// The crate is read with the real tool. Only computers without it skip this, and CI must have it.
const hasNightly = (() => {
  try {
    execFileSync("cargo", [`+${toolchain ?? "nightly"}`, "--version"], { stdio: "ignore", env: { ...process.env, RUSTUP_AUTO_INSTALL: "0" } });
    return true;
  } catch {
    return false;
  }
})();
if (!hasNightly && process.env.CI) throw new Error("CI needs the nightly Rust toolchain");

const show = (signature: Signature) => signature.map((part) => (typeof part === "string" ? part : `[[${part.text}]]`)).join("");
const all = (symbol: ApiSymbol): ApiSymbol[] => [symbol, ...(symbol.members ?? []).flatMap(all)];

group.skipIf(!hasNightly)("a crate", () => {
  let found: ApiPackage;
  const find = (id: string) => all(found.root).find((symbol) => symbol.id === id)!;
  beforeAll(async () => {
    found = extract(await runCargo(folder, NO_OPTIONS));
  }, 120_000);

  test("has everything that is public, at its public path", () => {
    const signatures = Object.fromEntries(all(found.root).flatMap(({ id, signatures: own }) => (own ? [[id, own.map(show).join()]] : [])));
    expect([found.name, found.importName, found.version]).toEqual(["probe-crate", "probe_crate", "0.1.0"]);
    expect(signatures).toEqual({
      "time::Shape": "pub trait Shape: [[Send]]",
      "time::Shape::Output": "type Output",
      "time::Shape::N": "const N: usize",
      "time::Shape::area": "fn area(&self, x: &mut [[Vec]]<u8>) -> [[Option]]<Self::Output>",
      "time::Shape::twice": "fn twice(&self) -> f64",
      Inner: "pub struct Inner<T: [[Clone]] = u8>(pub T, _)",
      "Inner::new": "pub fn new(t: T) -> Self\nwhere\n    T: [[Send]],",
      Point: "pub struct Point<'a>",
      "Point::x": "pub x: &'a str",
      "Point::impl@Clone0": "impl<'a> [[Clone]] for [[Point]]<'a>",
      "Point::impl@Debug1": "impl<'a> [[Debug]] for [[Point]]<'a>",
      "Point::impl@Shape2": "impl<'a> [[Shape]] for [[Point]]<'a>",
      E: "pub enum E",
      "E::A": "A",
      "E::B": "B(i32)",
      "E::C": "C { v: u8 }",
      go: "pub async unsafe fn go<F>(f: F) -> impl [[Iterator]]<Item = u8> + 'static\nwhere\n    F: for<'b> [[Fn]](&'b str) -> u8,",
      MAX: "pub const MAX: usize = 16",
      S: "pub static S: &str",
      Alias: "pub type Alias<T> = [[Result]]<T, [[Box]]<dyn [[Error]] + [[Send]]>>",
      secret: "pub fn secret()",
      mac: "macro_rules! mac {\n    ($a:expr) => { ... };\n}",
      "use@HashMap": "pub use [[std::collections::HashMap]]",
    });
  });

  test("says what is hidden, deprecated or another name", () => {
    expect(find("secret").visibility).toBe("internal");
    expect(find("E").deprecated).toBe("use Point");
    expect(find("Form")).toEqual({ id: "Form", name: "Form", kind: "trait", aliasOf: "time::Shape" });
    expect(find("Inner")).toMatchObject({ definedAs: "hidden::Inner", source: { file: "src/lib.rs" } });
    expect(found.root.docs).toBe("Crate docs, see [`Point`](symbol:Point) and [the shape](symbol:time%3A%3AShape).");
  });

  test("links to the docs of other crates", () => {
    const urls = (find("time::Shape::area").signatures ?? []).flat().flatMap((part) => (typeof part === "string" ? [] : [part.url]));
    expect(urls).toEqual(["https://doc.rust-lang.org/stable/alloc/vec/struct.Vec.html", "https://doc.rust-lang.org/stable/core/option/enum.Option.html"]);
  });

  test("the author's own documentation stays", async () => {
    const own = `${folder}/target/doc/index.html`;
    await mkdir(dirname(own), { recursive: true });
    await writeFile(own, "mine");
    await runCargo(folder, { ...NO_OPTIONS, features: ["extra"] });
    await runCargo(folder, NO_OPTIONS);
    expect(await readFile(own, "utf8")).toBe("mine");
  }, 120_000);

  test("features are chosen by the author", async () => {
    expect(find("extra")).toBeUndefined();
    const more = extract(await runCargo(folder, { ...NO_OPTIONS, features: ["extra"] }));
    expect(all(more.root).map(({ id }) => id)).toContain("extra");
  }, 120_000);

  test("mistakes explain what to do", async () => {
    await expect(runCargo(folder, { ...NO_OPTIONS, features: ["nope"] })).rejects.toThrow(/Cargo couldn't read the crate\. error.*nope/s);
    await expect(runCargo(`${folder}/src`, NO_OPTIONS)).rejects.toThrow("Cargo couldn't read the crate");
    await expect(runCargo(folder, { ...NO_OPTIONS, toolchain: "nightly-2000-01-01" })).rejects.toThrow("rustup toolchain install nightly-2000-01-01");
  }, 120_000);
});

test("options can't add arguments to the command", async () => {
  await expect(runCargo(folder, { ...NO_OPTIONS, toolchain: "nightly --config x" })).rejects.toThrow("is not the name of a Rust toolchain");
});

test("a file that isn't there, or is from another version, is explained", async () => {
  await expect(runCargo(folder, { ...NO_OPTIONS, json: "gone.json" })).rejects.toThrow("There is no rustdoc file at");
  await expect(runCargo(folder, { ...NO_OPTIONS, json: "../old.json" })).rejects.toThrow(/writes version 12 of rustdoc's format.*Use a newer nightly/);
});

const NAMES: Record<string, string> = { "`Point`": "symbol:Point", Point: "symbol:Point", "time::Shape": "symbol:S" };
const docs = (text: string) => describe(text, (name) => NAMES[name]);

test.each([
  ["[`Point`] and [Point]", "[`Point`](symbol:Point) and [Point](symbol:Point)"],
  ["[the shape][time::Shape]", "[the shape](symbol:S)"],
  ["[text](time::Shape)", "[text](symbol:S)"],
  ["[x]\n\n[x]: time::Shape", "[x](symbol:S)\n\n[x]: time::Shape"],
  ["[web](https://x.example/a) ![i](a.png)", "[web](https://x.example/a) ![i](a.png)"],
  ["`[Point]` [gone](crate::Gone) an [array] of", "`[Point]` gone an [array] of"],
])("links in %j", (source, expected) => {
  expect(docs(source)).toBe(expected);
});

test("a code block can end with a longer fence", () => {
  expect(docs("```\nlet a = [Point];\n````\n[Point]")).toBe("```rust\nlet a = [Point];\n````\n[Point](symbol:Point)");
});

test("examples are Rust, without the lines that only make them compile", () => {
  expect(docs("A:\n\n```no_run\n# use x;\n#[derive(A)]\nlet a = [Point];\n## b\n```\n\n```text\n# kept\n```")).toBe(
    "A:\n\n```rust\n#[derive(A)]\nlet a = [Point];\n# b\n```\n\n```text\n# kept\n```",
  );
});
