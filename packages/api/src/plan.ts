import type { DocsPlace, FolderSettings, MadeDocs, PackageSetting, Problem, ReferenceSetting, Visibility } from "@docweave/core";
import type { ApiPackage, ApiSymbol, LanguageDefinition, SymbolKind } from "@docweave/plugin";

/** A package that was read, and where it belongs. */
export interface PackageSource {
  library: DocsPlace;
  reference: ReferenceSetting;
  setting: PackageSetting;
  language: LanguageDefinition;
  data: ApiPackage;
}

/** A symbol, and where it is documented. */
export interface Entry {
  /** Unique in the project: `rust:core/runtime::Runtime`. It names no library and no address. */
  key: string;
  symbol: ApiSymbol;
  kind: SymbolKind;
  package: PlannedPackage;
  /** With that of everything it is in. */
  visibility: Visibility;
  /** The name of its page's file in the project. */
  file: string;
  /** Its heading on that page. Missing if the page is its own. */
  anchor?: string;
  members: Entry[];
}

export interface PlannedPackage {
  source: PackageSource;
  root: Entry;
  /** By every ID it is known by. */
  byId: Map<string, Entry>;
}

export interface Reference {
  packages: PlannedPackage[];
  /** What to add to the docs of each library, by its address. */
  docs: Map<string, MadeDocs>;
}

const VISIBILITIES: readonly Visibility[] = ["public", "internal", "private"];

/** Gives every symbol an address, from names alone. So an address stays when other symbols come and go. */
export function planReference(sources: readonly PackageSource[], problems: Problem[]): Reference {
  const packages: PlannedPackage[] = [];
  const docs = new Map<string, { pages: Map<string, any>; folders: Map<string, FolderSettings> }>();

  for (const source of sources) {
    const { library, reference, setting, data } = source;
    const made = docs.get(library.address) ?? { pages: new Map(), folders: new Map() };
    docs.set(library.address, made);
    made.folders.set(reference.address, { title: "API reference", tab: true, order: [], defaults: {} });

    const folder = `${reference.address}/${setting.address ?? toSegment(data.name.replace(/^@[^/]*\//, ""))}`;
    if (made.folders.has(folder)) {
      const message = `Two packages have the address "${folder}". Give "${data.name}" another "address"`;
      problems.push({ file: library.configFile, line: setting.line, message });
      continue;
    }
    packages.push(new Planner(source, made, problems).plan(folder));
  }
  return { packages, docs };
}

class Planner {
  private readonly planned: PlannedPackage;
  private readonly usedFiles = new Set<string>();

  constructor(
    private readonly source: PackageSource,
    private readonly made: { pages: Map<string, any>; folders: Map<string, FolderSettings> },
    private readonly problems: Problem[],
  ) {
    this.planned = { source, root: undefined as never, byId: new Map() };
  }

  plan(folder: string): PlannedPackage {
    this.planned.root = this.addModule(this.source.data.root, folder, "public");
    return this.planned;
  }

  private addModule(symbol: ApiSymbol, folder: string, outer: Visibility): Entry {
    const { kinds } = this.source.language;
    const entry = this.addPage(symbol, `${folder}/index.md`, outer);
    const groups = new Set<string>();
    const modules: string[] = [];

    for (const member of symbol.members ?? []) {
      const kind = this.kindOf(member);
      if (!kind) continue;
      if (member.aliasOf !== undefined || kind.shownAs === "member" || kind.shownAs === "line") {
        entry.members.push(this.addMember(member, kind, entry, new Set()));
      } else if (kind.shownAs === "module") {
        const name = this.unique(`${folder}/${toSegment(member.name.split("/").slice(1).join("-") || member.name)}`);
        modules.push(name.slice(folder.length + 1));
        entry.members.push(this.addModule(member, name, entry.visibility));
      } else {
        // The kind is in the address, as names that differ only in capitals are common in code.
        groups.add(member.kind);
        const page = this.unique(`${folder}/${member.kind}-${clean(member.name)}`).slice(folder.length + 1);
        const child = this.addPage(member, `${folder}/(${member.kind})/${page}.md`, entry.visibility);
        const anchors = new Set<string>();
        child.members = (member.members ?? []).flatMap((part) => {
          const partKind = this.kindOf(part);
          return partKind ? [this.addMember(part, partKind, child, anchors)] : [];
        });
        entry.members.push(child);
      }
    }

    // ----- How the sidebar shows them
    const ordered = Object.keys(kinds).filter((kind) => groups.has(kind));
    for (const kind of ordered) {
      this.made.folders.set(`${folder}/(${kind})`, { title: kinds[kind]!.title, order: [], defaults: {} });
    }
    const names = [...ordered.map((kind) => `(${kind})`), ...modules];
    this.made.folders.set(folder, { title: symbol.name, order: names.map((name) => ({ name, line: 1 })), defaults: {} });
    return entry;
  }

  private addPage(symbol: ApiSymbol, file: string, outer: Visibility): Entry {
    const kind = this.kindOf(symbol)!;
    const entry = this.add(symbol, kind, file, outer);
    this.made.pages.set(file, {
      // Filled in when the site is known.
      source: "",
      contents: [],
      settings: { template: "doc", title: symbol.name, label: kind.shownAs === "module" ? "Overview" : symbol.name, visibility: entry.visibility },
      symbol: { kind: symbol.kind, isModule: kind.shownAs === "module" },
    });
    return entry;
  }

  private addMember(symbol: ApiSymbol, kind: SymbolKind, page: Entry, anchors: Set<string>): Entry {
    const entry = this.add(symbol, kind, page.file.slice(this.source.library.prefix.length), page.visibility);
    if (symbol.aliasOf === undefined && kind.shownAs !== "line") {
      const base = `${symbol.kind}-${symbol.name.replace(/[^\p{L}\p{N}_$]+/gu, "-").replace(/^-|-$/g, "")}`;
      let anchor = base;
      for (let count = 2; anchors.has(anchor); count++) anchor = `${base}-${count}`;
      anchors.add(anchor);
      entry.anchor = anchor;
    }
    return entry;
  }

  private add(symbol: ApiSymbol, kind: SymbolKind, file: string, outer: Visibility): Entry {
    const { library, language, data } = this.source;
    const entry: Entry = {
      key: `${language.name}:${data.name}${symbol.id === "" ? "" : `/${symbol.id}`}`,
      symbol,
      kind,
      package: this.planned,
      visibility: VISIBILITIES[Math.max(VISIBILITIES.indexOf(symbol.visibility ?? "public"), VISIBILITIES.indexOf(outer))]!,
      file: `${library.prefix}${file}`,
      members: [],
    };
    if (this.planned.byId.has(symbol.id)) this.report(`has two symbols with the ID "${symbol.id}"`);
    this.planned.byId.set(symbol.id, entry);
    if (symbol.definedAs !== undefined && !this.planned.byId.has(symbol.definedAs)) this.planned.byId.set(symbol.definedAs, entry);
    return entry;
  }

  private kindOf({ kind, id }: ApiSymbol): SymbolKind | undefined {
    const { kinds } = this.source.language;
    if (Object.hasOwn(kinds, kind)) return kinds[kind];
    this.report(`has "${id}" of the unknown kind "${kind}"`);
    return undefined;
  }

  private report(message: string): void {
    const { library, setting, data } = this.source;
    problemOnce(this.problems, { file: library.configFile, line: setting.line, message: `The package "${data.name}" ${message}` });
  }

  /** Two names of one kind can still differ only in capitals. The order of the code decides which is first. */
  private unique(path: string): string {
    let result = path;
    for (let count = 2; this.usedFiles.has(result.toLowerCase()); count++) result = `${path}-${count}`;
    this.usedFiles.add(result.toLowerCase());
    return result;
  }
}

function problemOnce(problems: Problem[], problem: Problem): void {
  if (!problems.some(({ message }) => message === problem.message)) problems.push(problem);
}

/** A name as part of an address. What files and addresses can't hold becomes a hyphen. */
function clean(name: string): string {
  return name.replace(/[\s/\\:*?"<>|#%()[\]{}.,;&+=@!'`~^]+/g, "-").replace(/^-+|-+$/g, "") || "other";
}

/** The same for a folder. */
function toSegment(name: string): string {
  const segment = clean(name);
  // These have a meaning of their own in a docs folder.
  return segment === "index" || segment.startsWith("_") ? `module-${segment.replace(/^_+/, "")}` : segment;
}
