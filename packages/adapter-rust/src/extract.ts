import { relative, resolve } from "node:path";
import type { ApiPackage, ApiSymbol, SymbolReference } from "docweave/plugin";
import type { CrateSource } from "./cargo.js";
import { describe } from "./docs.js";
import { type Crate, type Item, kindOf } from "./rustdoc.js";
import { SignatureWriter } from "./signature.js";

const KINDS: Record<string, string> = {
  module: "module",
  struct: "struct",
  enum: "enum",
  union: "union",
  trait: "trait",
  trait_alias: "trait",
  function: "function",
  macro: "macro",
  proc_macro: "macro",
  type_alias: "type",
  constant: "constant",
  static: "static",
};

/** These share names with types and modules in Rust, so a second one needs its kind to be told apart. */
const KEYWORDS: Record<string, string> = { function: "fn", macro: "macro", constant: "const", static: "static" };

/** A name in a module, and the item behind it. */
interface Entry {
  id: string;
  name: string;
  item: Item;
  /** Documentation written where it is re-exported. */
  docs?: string;
}

export function extract(source: CrateSource): ApiPackage {
  return new Extractor(source).run();
}

class Extractor {
  private readonly crate: Crate;
  private readonly writer: SignatureWriter;
  /** Where each item is documented. */
  private readonly ids = new Map<number, string>();
  private readonly taken = new Set<string>([""]);

  constructor(private readonly source: CrateSource) {
    this.crate = source.crate;
    this.writer = new SignatureWriter((id) => this.referTo(id));
    this.writer.field = (id) => this.item(id);
  }

  run(): ApiPackage {
    const { crate, name, folder, workspace, extraSources } = this.source;
    const root = this.item(crate.root)!;
    this.ids.set(root.id, "");

    // ----- Places first, as signatures and links refer to them
    // An item that is public where it is defined stays there. Otherwise its first re-export is its place.
    this.nameDefined(root, "", new Set());
    this.nameExported(root);

    const members = this.readModule(root, "");
    const files = Object.values(crate.index).flatMap(({ crate_id, span }) => (crate_id === 0 && span ? [resolve(workspace, span.filename)] : []));
    return {
      name,
      importName: root.name!,
      ...(crate.crate_version !== null && { version: crate.crate_version }),
      root: { id: "", name, kind: "module", ...this.describe(root), members },
      sources: [...new Set([...files.filter((file) => !relative(folder, file).startsWith("..")), ...extraSources])],
    };
  }

  private item(id: number | null): Item | undefined {
    return id === null ? undefined : this.crate.index[id];
  }

  // ----- Places

  private claim(item: Item, path: string): string {
    const keyword = KEYWORDS[KINDS[kindOf(item)] ?? ""];
    const slash = path.lastIndexOf("::") + 2;
    const id = this.taken.has(path) && keyword ? `${path.slice(0, slash === 1 ? 0 : slash)}${keyword}@${path.slice(slash === 1 ? 0 : slash)}` : path;
    this.taken.add(id);
    this.ids.set(item.id, id);
    return id;
  }

  private nameDefined(module: Item, path: string, visited: Set<number>): void {
    if (visited.has(module.id)) return;
    visited.add(module.id);
    for (const id of module.inner.module.items as number[]) {
      const item = this.item(id);
      if (!item?.name || !KINDS[kindOf(item)] || item.inner.module?.is_stripped || !isPublic(item) || this.ids.has(item.id)) continue;
      const own = this.claim(item, path === "" ? item.name : `${path}::${item.name}`);
      if (item.inner.module) this.nameDefined(item, own, visited);
    }
  }

  /** Goes through the modules from the top down, so the shortest path to an item wins. */
  private nameExported(root: Item): void {
    const queue = [root];
    const visited = new Set<number>();
    for (let module = queue.shift(); module; module = queue.shift()) {
      if (visited.has(module.id)) continue;
      visited.add(module.id);
      const path = this.ids.get(module.id)!;
      for (const { name, item } of this.entriesOf(module)) {
        if (!this.ids.has(item.id)) {
          const own = this.claim(item, path === "" ? name : `${path}::${name}`);
          if (item.inner.module) this.nameDefined(item, own, new Set());
        }
        if (item.inner.module) queue.push(item);
      }
    }
  }

  /** Every public name in a module, whether it is defined or re-exported there. */
  private entriesOf(module: Item, visited = new Set<number>()): Entry[] {
    if (visited.has(module.id)) return [];
    visited.add(module.id);
    const path = this.ids.get(module.id) ?? "";
    const entries: Entry[] = [];
    for (const id of module.inner.module.items as number[]) {
      const item = this.item(id);
      if (!item || !isPublic(item)) continue;

      if (item.inner.use) {
        const { name, id: target, is_glob: isGlob } = item.inner.use;
        const found = this.item(target);
        if (!found) continue;
        if (isGlob) entries.push(...(found.inner.module ? this.entriesOf(found, visited) : []));
        else if (KINDS[kindOf(found)]) entries.push({ id: "", name, item: found, ...(item.docs ? { docs: item.docs } : {}) });
      } else if (item.name && KINDS[kindOf(item)] && !item.inner.module?.is_stripped) {
        entries.push({ id: "", name: item.name, item });
      }
    }
    // What a module defines or names itself hides the same name from a glob.
    const names = new Set<string>();
    return entries
      .map((entry) => ({ ...entry, id: path === "" ? entry.name : `${path}::${entry.name}` }))
      .filter(({ name, item }) => {
        const key = `${kindOf(item)} ${name}`;
        return !names.has(key) && names.add(key);
      });
  }

  private referTo(id: number): Omit<SymbolReference, "text"> | undefined {
    const own = this.ids.get(id);
    if (own !== undefined) return { symbol: own };

    const found = this.crate.paths[id];
    if (!found || found.crate_id === 0) return undefined;
    const { name, html_root_url: root } = this.crate.external_crates[found.crate_id]!;
    const [, ...path] = found.path;
    const base = root === null ? `https://docs.rs/${name}/latest/` : root.replace("/nightly/", "/stable/").replace(/\/?$/, "/");
    const file = PAGES[found.kind] === undefined ? `${path.join("/")}/index.html` : `${[...path.slice(0, -1), `${PAGES[found.kind]}.${path.at(-1)}.html`].join("/")}`;
    return { symbol: path.join("::"), package: name, url: `${base}${name}/${file}` };
  }

  // ----- Symbols

  private describe(item: Item, before?: string): Pick<ApiSymbol, "docs" | "deprecated" | "visibility" | "source" | "definedAs"> {
    const { folder, workspace } = this.source;
    const docs = describe([before, item.docs].filter(Boolean).join("\n\n"), (text) => {
      const target = item.links[text];
      return target === undefined ? undefined : this.linkTo(target);
    });
    const isHidden = item.attrs.some((attribute) => typeof attribute === "object" && /doc\(.*\bhidden\b/.test(attribute.other));
    const file = item.span && relative(folder, resolve(workspace, item.span.filename)).replaceAll("\\", "/");
    const defined = this.crate.paths[item.id]?.path.slice(1).join("::");
    return {
      ...(docs !== "" && { docs }),
      ...(item.deprecation && { deprecated: item.deprecation.note ?? "" }),
      ...(isHidden && { visibility: "internal" as const }),
      ...(file && !file.startsWith("..") && { source: { file, line: item.span!.begin[0] } }),
      ...(defined !== undefined && defined !== this.ids.get(item.id) && { definedAs: defined }),
    };
  }

  private linkTo(id: number): string | undefined {
    const target = this.referTo(id);
    if (!target) return undefined;
    return target.package === undefined ? `symbol:${encodeURIComponent(target.symbol)}` : target.url;
  }

  private readModule(module: Item, path: string): ApiSymbol[] {
    const members = this.entriesOf(module).map(({ id, name, item, docs }): ApiSymbol => {
      const kind = KINDS[kindOf(item)]!;
      const place = this.ids.get(item.id)!;
      // `id` is the plain path. The item's own place can have its kind in it.
      if (place !== id && place.replace(/\w+@/, "") !== id) {
        const own = this.taken.has(id) ? `${id}#${kind}` : id;
        this.taken.add(own);
        return { id: own, name, kind, aliasOf: place };
      }
      const own = { id: place, name, kind, ...this.describe(item, docs) };
      if (kind === "module") return { ...own, members: this.readModule(item, place) };
      return { ...own, signatures: [this.writer.declare(item, name)], members: this.readMembers(item, place) };
    });
    return [...members, ...this.foreignExports(module, path)];
  }

  /** What is re-exported from other crates, which document it themselves. */
  private foreignExports(module: Item, path: string): ApiSymbol[] {
    return (module.inner.module.items as number[]).flatMap((id) => {
      const item = this.item(id);
      if (!item?.inner.use || !isPublic(item) || this.item(item.inner.use.id)) return [];
      const { source, name, id: target, is_glob: isGlob } = item.inner.use as { source: string; name: string; id: number | null; is_glob: boolean };
      const reference = target === null ? undefined : this.referTo(target);
      const isRenamed = !isGlob && source.split("::").at(-1) !== name;
      const signature = [
        "pub use ",
        reference ? { text: source, ...reference } : source,
        ...(isGlob ? ["::*"] : isRenamed ? [` as ${name}`] : []),
      ];
      const shown = isGlob ? `${source}::*` : name;
      return [{ id: `${path === "" ? "" : `${path}::`}use@${shown}`, name: shown, kind: "re-export", signatures: [signature], ...this.describe(item) }];
    });
  }

  private readMembers(item: Item, owner: string): ApiSymbol[] {
    const inner = item.inner[kindOf(item)];
    const members: ApiSymbol[] = [];
    const add = (kind: string, member: Item, name = member.name!, signature = this.writer.declare(member, name)) => {
      const id = `${owner}::${name}`;
      // Different traits and blocks can have methods with one name.
      const isTaken = members.some((other) => other.id === id);
      members.push({ id: isTaken ? `${id}#${members.length}` : id, name, kind, signatures: [signature], ...this.describe(member) });
    };

    // ----- What it holds
    const fields: number[] = inner.kind?.plain?.fields ?? inner.fields ?? [];
    for (const id of fields) {
      const field = this.item(id);
      if (field && isPublic(field)) add("field", field);
    }
    for (const id of (inner.variants as number[] | undefined) ?? []) {
      const variant = this.item(id);
      if (!variant) continue;
      add("variant", variant, variant.name!, this.writer.declareVariant(variant, variant.name!, (field) => this.item(field)));
    }

    // ----- What a trait asks for
    for (const id of (inner.items as number[] | undefined) ?? []) {
      const member = this.item(id);
      if (!member?.name) continue;
      const { function: method, assoc_type: type } = member.inner;
      add(method ? (method.has_body ? "method" : "required-method") : type ? "associated-type" : "associated-constant", member);
    }

    // ----- What is written for it
    const impls = ((inner.impls as number[] | undefined) ?? []).flatMap((id) => this.item(id) ?? []);
    for (const { inner: { impl } } of impls) {
      if (impl.trait) continue;
      for (const id of impl.items as number[]) {
        const member = this.item(id);
        if (!member?.name || !isPublic(member)) continue;
        add(member.inner.function ? "method" : member.inner.assoc_type ? "associated-type" : "associated-constant", member);
      }
    }
    const traits = impls
      // Implementations that every type has say nothing about this one.
      .filter(({ inner: { impl } }) => impl.trait && !impl.is_synthetic && !impl.blanket_impl && impl.trait.path !== "StructuralPartialEq")
      .map((impl) => ({ impl, name: impl.inner.impl.trait.path.split("::").at(-1) as string }))
      .sort((a, b) => a.name.localeCompare(b.name, "en"));
    traits.forEach(({ impl, name }, index) => {
      members.push({ id: `${owner}::impl@${name}${index}`, name, kind: "implementation", signatures: [this.writer.declare(impl, name)], ...this.describe(impl) });
    });
    return members;
  }
}

/** What rustdoc calls the page of each kind of item. */
const PAGES: Record<string, string> = {
  struct: "struct",
  enum: "enum",
  union: "union",
  trait: "trait",
  trait_alias: "traitalias",
  function: "fn",
  macro: "macro",
  type_alias: "type",
  constant: "constant",
  static: "static",
  primitive: "primitive",
  proc_attribute: "attr",
  proc_derive: "derive",
  keyword: "keyword",
};

function isPublic({ visibility }: Item): boolean {
  return visibility === "public" || visibility === "default";
}
