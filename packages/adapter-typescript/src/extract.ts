import { relative } from "node:path";
import type { ApiPackage, ApiSymbol, Signature, SymbolReference } from "docweave/plugin";
import {
  API,
  type Checker,
  ModuleKind,
  ModuleResolutionKind,
  type Program,
  ScriptTarget,
  type Symbol,
  SymbolFlags,
} from "typescript/sync";
import { type Node, type SourceFile, SyntaxKind } from "typescript/ast";
import { type Comment, type FindSymbol, describe, parseComment } from "./comments.js";
import { readManifest } from "./entries.js";

/*
 * All use of TypeScript's own API is in this file. Signatures are the text of
 * the declarations, in which the names that lead somewhere become links. So
 * they look as their author wrote them, and published `.d.ts` files, in which
 * every type is written out, give the best result.
 */

export function extract(folder: string, chosen?: readonly string[]): ApiPackage {
  const manifest = readManifest(folder, chosen);
  const api = new API({ cwd: folder });
  try {
    const program = api.createProgram(
      manifest.entries.map(({ file }) => file),
      {
        target: ScriptTarget.ESNext,
        module: ModuleKind.ESNext,
        moduleResolution: ModuleResolutionKind.Bundler,
        allowImportingTsExtensions: true,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
      },
    );
    return new Extractor(program, folder, manifest).run();
  } finally {
    api.close();
  }
}

/** JavaScript's own types that readers may want to look up. */
const MDN = "https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/";
const BUILT_IN =
  /^(Array|ArrayBuffer|AsyncGenerator|AsyncIterator|BigInt|DataView|Date|Error|Float32Array|Float64Array|FinalizationRegistry|Generator|Int8Array|Int16Array|Int32Array|Iterator|Map|Promise|Proxy|RegExp|Set|SharedArrayBuffer|Uint8Array|Uint8ClampedArray|Uint16Array|Uint32Array|WeakMap|WeakRef|WeakSet)$/;

/** From the most to the least telling, for names that are several things at once. */
const KINDS: readonly [flag: SymbolFlags, kind: string][] = [
  [SymbolFlags.Class, "class"],
  [SymbolFlags.Enum, "enum"],
  [SymbolFlags.Interface, "interface"],
  [SymbolFlags.Function, "function"],
  [SymbolFlags.Variable, "variable"],
  [SymbolFlags.TypeAlias, "type"],
  [SymbolFlags.Module, "namespace"],
];

interface Found {
  id: string;
  name: string;
  kind: string;
  symbol: Symbol;
}

class Extractor {
  private readonly checker: Checker;
  private readonly root: string;
  /** Where each symbol is documented. A symbol exported twice has the first place. */
  private readonly ids = new Map<number, string>();
  /** Every ID, including those of members, for links in comments. */
  private readonly known = new Set<string>();
  /** Comments can name symbols that are read after them, so they are done last. */
  private readonly unfinished: (() => void)[] = [];
  /** Modules being read, so that one that exports itself ends. */
  private readonly modules = new Map<number, string>();

  constructor(
    private readonly program: Program,
    private readonly folder: string,
    private readonly manifest: ReturnType<typeof readManifest>,
  ) {
    this.checker = program.getProject().checker;
    this.root = `${folder.replaceAll("\\", "/").replace(/\/$/, "")}/`.toLowerCase();
  }

  run(): ApiPackage {
    const { name, version, description, entries } = this.manifest;
    // The package's own exports are named first, so that other entry points refer to them.
    const sorted = [...entries].sort((a, b) => Number(a.name !== "") - Number(b.name !== ""));

    // ----- Give every export its ID, and only then write signatures, which refer to them
    const modules = sorted.map((entry) => {
      const symbol = this.checker.getSymbolOfSourceFile(entry.file);
      if (!symbol) throw new Error(`${entry.file} exports nothing`);
      const prefix = entry.name === "" ? "" : `${entry.name}/`;
      this.modules.set(symbol.id, idOf(entry.name));
      return { entry, symbol, prefix, file: this.program.getSourceFile(entry.file)! };
    });
    const named = modules.map((module) => ({ ...module, found: this.nameExports(module.symbol, module.prefix) }));

    const read = named.map(({ entry, file, found, prefix }) => {
      const title = entry.name === "" ? name : `${name}/${entry.name}`;
      const members = found.map((item) => this.readExport(item, prefix));
      return this.withComment({ id: idOf(entry.name), name: title, kind: "module", members }, introductionOf(file), this.finder(prefix));
    });
    for (const finish of this.unfinished) finish();
    const main = read.find(({ id }) => id === "");
    const others = read.filter((module) => module !== main);
    const root: ApiSymbol = {
      ...(description !== undefined && { docs: description }),
      ...main,
      id: "",
      name,
      kind: "module",
      members: [...(main?.members ?? []), ...others],
    };
    return { name, ...(version !== undefined && { version }), root, sources: this.ownFiles() };
  }

  private ownFiles(): string[] {
    return this.program.getSourceFileNames().filter((file) => this.isOwn(file));
  }

  /** Whether a file is part of the package, and not of one it depends on. */
  private isOwn(path: string): boolean {
    const file = path.toLowerCase();
    return file.startsWith(this.root) && !file.slice(this.root.length).includes("node_modules/");
  }

  // ----- Names

  private nameExports(module: Symbol, prefix: string): Found[] {
    const found: Found[] = [];
    for (const exported of this.checker.getExportsOfModule(module)) {
      const symbol = this.resolve(exported);
      const kind = KINDS.find(([flag]) => symbol.flags & flag)?.[1];
      // A name that leads to nothing is a mistake in the package, which its own compiler reports.
      if (kind === undefined) continue;

      // People choose their own name for a default export, and the declaration's says more.
      const name = exported.name === "default" ? this.defaultName(symbol, module) : exported.name;
      const id = `${prefix}${name}`;
      if (found.some((other) => other.id === id)) continue;
      found.push({ id, name, kind, symbol });
      if (!this.ids.has(symbol.id)) this.ids.set(symbol.id, id);
      this.known.add(id);
    }
    return found;
  }

  private defaultName(symbol: Symbol, module: Symbol): string {
    const { name } = symbol;
    const isTaken = this.checker.getExportsOfModule(module).some((other) => other.name === name && this.resolve(other).id !== symbol.id);
    return isTaken || !/^[\w$]+$/.test(name) ? "default" : name;
  }

  private resolve(symbol: Symbol): Symbol {
    return symbol.flags & SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
  }

  private finder(scope: string, owner = "") {
    return (name: string): string | undefined => {
      const path = name.replace(/\(\)$/, "").replace(/[#~]/g, ".");
      return [`${owner}.${path}`, `${scope}${path}`, path].find((id) => this.known.has(id));
    };
  }

  /** Adds what a comment says to a symbol, once every symbol is known. */
  private withComment(symbol: ApiSymbol, comment: Comment, find: FindSymbol): ApiSymbol {
    this.unfinished.push(() => Object.assign(symbol, describe(comment, find)));
    return symbol;
  }

  // ----- Symbols

  private readExport({ id, name, kind, symbol }: Found, scope: string): ApiSymbol {
    // An entry point that is exported under a name too is documented as an entry point.
    const first = this.modules.get(symbol.id) ?? this.ids.get(symbol.id);
    if (first !== undefined && first !== id) return { id, name, kind, aliasOf: first };

    const nodes = symbol.declarations.flatMap((handle) => handle.resolve() ?? []);
    if (kind === "namespace") {
      this.modules.set(symbol.id, id);
      const members = this.nameExports(symbol, `${id}.`).map((item) => this.readExport(item, `${id}.`));
      return this.withComment({ id, name, kind, members }, commentOf(nodes), this.finder(`${id}.`));
    }

    const members = this.readMembers(nodes, id, scope, new Set());
    const extra = symbol.flags & SymbolFlags.Module ? this.nameExports(symbol, `${id}.`).map((item) => this.readExport(item, `${id}.`)) : [];
    const symbolRead = {
      id,
      name,
      kind,
      signatures: declared(nodes).map((node) => this.signatureOf(node, name)),
      ...this.positionOf(nodes[0]),
      members: [...members, ...extra],
    };
    return this.withComment(symbolRead, commentOf(nodes), this.finder(scope, id));
  }

  /** The members of classes, interfaces and enums, with overloads and merged declarations together. */
  private readMembers(nodes: readonly Node[], owner: string, scope: string, visited: Set<number>): ApiSymbol[] {
    const groups = new Map<string, { id: string; name: string; kind: string; nodes: Node[] }>();
    const inherited: ApiSymbol[] = [];

    for (const node of nodes) {
      const { members, heritageClauses } = node as Node & { members?: readonly Node[]; heritageClauses?: readonly (Node & { types: readonly Node[] })[] };
      if (!hasMembers(node) || !members) continue;
      for (const member of members) {
        const kind = memberKind(member);
        const modifiers = (member.getModifiers() ?? []).map((modifier) => modifier.kind);
        if (kind === undefined || modifiers.includes(SyntaxKind.PrivateKeyword)) continue;

        const name = nameOf(member, kind);
        if (name.startsWith("#")) continue;
        const isStatic = modifiers.includes(SyntaxKind.StaticKeyword);
        const key = `${isStatic ? "static " : ""}${kind === "call" ? "call" : name}`;
        const group = groups.get(key);
        if (group) group.nodes.push(member);
        else groups.set(key, { id: `${owner}.${isStatic ? "static." : ""}${kind === "call" ? "call" : name}`, name, kind, nodes: [member] });
      }

      // What comes from a type that isn't exported would otherwise not be documented at all.
      for (const base of heritageClauses ? [...heritageClauses].flatMap(({ types }) => [...types]) : []) {
        const symbol = this.symbolAt(baseName(base));
        if (!symbol || this.ids.has(symbol.id) || visited.has(symbol.id)) continue;
        visited.add(symbol.id);
        const declarations = symbol.declarations.filter(({ path }) => this.isOwn(path)).flatMap((handle) => handle.resolve() ?? []);
        inherited.push(...this.readMembers(declarations, owner, scope, visited));
      }
    }

    for (const { id } of groups.values()) this.known.add(id);
    const own = [...groups.values()].map(({ id, name, kind, nodes: found }) => {
      const member = {
        id,
        name,
        kind,
        signatures: declared(found).map((node) => this.signatureOf(node, name)),
        ...(isInternalByName(found[0]!, name) && { visibility: "internal" as const }),
        ...this.positionOf(found[0]),
      };
      return this.withComment(member, commentOf(found), this.finder(scope, owner));
    });
    return [...own, ...inherited.filter(({ id }) => !own.some((member) => member.id === id))];
  }

  private symbolAt(node: Node): Symbol | undefined {
    const symbol = this.checker.getSymbolAtLocation(node);
    return symbol && this.resolve(symbol);
  }

  /** Only for source files. In `.d.ts` files the place says nothing to a reader. */
  private positionOf(node: Node | undefined): Pick<ApiSymbol, "source"> {
    const file = node?.getSourceFile();
    if (!node || !file || file.isDeclarationFile || !this.isOwn(file.fileName)) return {};
    const line = file.text.slice(0, node.getStart(file)).split("\n").length;
    return { source: { file: relative(this.folder, file.fileName).replaceAll("\\", "/"), line } };
  }

  // ----- Signatures

  private signatureOf(node: Node, name: string): Signature {
    const file = node.getSourceFile();
    const { start, end, before, after } = this.rangeOf(node, file, name);

    // ----- Find the names in it that lead somewhere
    const names: Node[] = [];
    const collect = (child: Node): void => {
      if (child.pos >= end) return;
      if (child.kind === SyntaxKind.Identifier && child.getStart(file) >= start && isReference(child)) names.push(child);
      child.forEachChild(collect);
    };
    node.forEachChild(collect);
    const symbols = names.length === 0 ? [] : this.checker.getSymbolAtLocation(names);

    // ----- Cut the text at them
    const parts: (string | SymbolReference)[] = [];
    const { text } = file;
    let position = start;
    // `export { output as infer }` is known as "infer", whatever it is called inside.
    const own = (node as Node & { name?: Node }).name;
    if (own?.kind === SyntaxKind.Identifier && own.getStart(file) >= start && own.end <= end && own.getText(file) !== name) {
      parts.push(text.slice(start, own.getStart(file)), name);
      position = own.end;
    }
    names.forEach((child, index) => {
      const from = child.getStart(file);
      const symbol = symbols[index];
      const target = symbol && from >= position && child.end <= end ? this.referenceTo(this.resolve(symbol)) : undefined;
      if (!target) return;
      parts.push(text.slice(position, from), { text: text.slice(from, child.end), ...target });
      position = child.end;
    });
    parts.push(text.slice(position, end));

    // ----- Undo the indentation it has in its file
    const lineStart = text.lastIndexOf("\n", start) + 1;
    const depth = /^[ \t]*/.exec(text.slice(lineStart))![0];
    const tidy = (part: string) => part.replaceAll("\r\n", "\n").replaceAll(`\n${depth}`, "\n");
    const cut = parts.map((part) => (typeof part === "string" ? tidy(part) : part));
    return [before, ...cut, after].filter((part) => part !== "");
  }

  private referenceTo(symbol: Symbol): Omit<SymbolReference, "text"> | undefined {
    const id = this.ids.get(symbol.id);
    if (id !== undefined) return { symbol: id };
    if (symbol.flags & SymbolFlags.TypeParameter) return undefined;

    const path = symbol.declarations[0]?.path ?? "";
    // Something that the package uses but doesn't export.
    if (this.isOwn(path)) return undefined;
    if (/\/lib\.[^/]*\.d\.ts$/.test(path)) {
      return BUILT_IN.test(symbol.name) ? { symbol: symbol.name, package: "javascript", url: `${MDN}${symbol.name}` } : undefined;
    }
    const other = /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1];
    // Types published apart from their package are still about that package.
    return other === undefined ? undefined : { symbol: symbol.name, package: other.replace(/^@types\/(?:(.+)__)?/, (_, scope) => (scope ? `@${scope}/` : "")) };
  }

  /** Which part of a declaration is its signature, and what has to be written around it. */
  private rangeOf(node: Node, file: SourceFile, name: string): { start: number; end: number; before: string; after: string } {
    const { body, type, initializer, members } = node as Node & { body?: Node; type?: Node; initializer?: Node; members?: { pos: number } };
    const modifiers = (node.getModifiers() ?? []).filter(({ kind }) => !HIDDEN_MODIFIERS.has(kind));
    const kept = modifiers.map((modifier) => `${modifier.getText(file)} `).join("");
    const all = node.getModifiers() ?? [];
    const start = all.length > 0 ? skipSpace(file.text, all.at(-1)!.end) : node.getStart(file);
    const trim = (end: number) => end - /[\s;,{=]*$/.exec(file.text.slice(start, end))![0].length;

    if (node.kind === SyntaxKind.VariableDeclaration) {
      const list = node.parent.getText(file);
      const keyword = /^(const|let|var|using)\b/.exec(list)?.[1] ?? "const";
      if (type) return { start, end: type.end, before: `${keyword} `, after: "" };
      const nameEnd = (node as Node & { name: Node }).name.end;
      // Published files write the value of a simple constant instead of its type.
      if (file.isDeclarationFile && initializer) return { start, end: initializer.end, before: `${keyword} `, after: "" };
      return { start, end: nameEnd, before: `${keyword} `, after: `: ${this.typeOf(node)}` };
    }
    if (hasMembers(node) && members) return { start, end: trim(members.pos), before: kept, after: "" };

    const isFunction = FUNCTIONS.has(node.kind);
    const end = trim(body ? body.getStart(file) : initializer && !isFunction && node.kind !== SyntaxKind.EnumMember ? initializer.pos : node.end);
    if (type || node.kind === SyntaxKind.TypeAliasDeclaration || node.kind === SyntaxKind.EnumMember) return { start, end, before: kept, after: "" };
    if (node.kind === SyntaxKind.Constructor || node.kind === SyntaxKind.SetAccessor) return { start, end, before: kept, after: "" };
    if (node.kind === SyntaxKind.ExportAssignment) return { start: end, end, before: `${name}: ${this.typeOf(node)}`, after: "" };
    return { start, end, before: kept, after: `: ${this.typeOf(node)}` };
  }

  /** The type that the compiler worked out, where the author wrote none. */
  private typeOf(node: Node): string {
    const { checker } = this;
    if (node.kind === SyntaxKind.ExportAssignment) return checker.typeToString(checker.getTypeAtLocation((node as Node & { expression: Node }).expression)!);
    const symbol = checker.getSymbolOfDeclaration(node as never);
    if (!symbol) return "unknown";
    const type = checker.getTypeOfSymbol(symbol);
    if (!FUNCTIONS.has(node.kind) || node.kind === SyntaxKind.GetAccessor) return checker.typeToString(type);
    const signatures = checker.getSignaturesOfType(type, 0);
    const own = signatures.find(({ declaration }) => declaration?.resolve() === node) ?? signatures.at(-1);
    return own ? checker.typeToString(checker.getReturnTypeOfSignature(own)!) : "unknown";
  }
}

/** As in `exports`, so that `package/time` isn't taken for something called "time". */
const idOf = (entry: string) => (entry === "" ? "" : `./${entry}`);

// ----- Nodes

/** Words that say where something is, and not how to use it. */
const HIDDEN_MODIFIERS = new Set([SyntaxKind.ExportKeyword, SyntaxKind.DeclareKeyword, SyntaxKind.DefaultKeyword, SyntaxKind.PublicKeyword, SyntaxKind.OverrideKeyword, SyntaxKind.AsyncKeyword]);

const FUNCTIONS = new Set([
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.MethodSignature,
  SyntaxKind.Constructor,
  SyntaxKind.CallSignature,
  SyntaxKind.ConstructSignature,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
]);

const MEMBER_KINDS = new Map<SyntaxKind, string>([
  [SyntaxKind.Constructor, "constructor"],
  [SyntaxKind.ConstructSignature, "constructor"],
  [SyntaxKind.CallSignature, "call"],
  [SyntaxKind.MethodDeclaration, "method"],
  [SyntaxKind.MethodSignature, "method"],
  [SyntaxKind.PropertyDeclaration, "property"],
  [SyntaxKind.PropertySignature, "property"],
  [SyntaxKind.GetAccessor, "property"],
  [SyntaxKind.SetAccessor, "property"],
  [SyntaxKind.IndexSignature, "property"],
  [SyntaxKind.EnumMember, "member"],
]);

const memberKind = (node: Node) => MEMBER_KINDS.get(node.kind);

function hasMembers({ kind }: Node): boolean {
  return kind === SyntaxKind.ClassDeclaration || kind === SyntaxKind.ClassExpression || kind === SyntaxKind.InterfaceDeclaration || kind === SyntaxKind.EnumDeclaration;
}

function nameOf(member: Node, kind: string): string {
  if (kind === "constructor" || kind === "call") return kind;
  if (member.kind === SyntaxKind.IndexSignature) return member.getText().replace(/^(?:readonly\s+)?(\[[^\]]*\])[\s\S]*$/, "$1");
  return (member as Node & { name: Node }).name.getText().replace(/^(["'])(.*)\1$/, "$2");
}

/** What a class or interface extends, without type arguments. Classes extend values, and interfaces types. */
function baseName(base: Node): Node {
  const { expression, typeName } = base as Node & { expression?: Node; typeName?: Node };
  return expression ?? typeName ?? base;
}

/** A protected member that starts with "_" is there for the package itself, and not for its users' subclasses. */
function isInternalByName(node: Node, name: string): boolean {
  return name.startsWith("_") && (node.getModifiers() ?? []).some(({ kind }) => kind === SyntaxKind.ProtectedKeyword);
}

/** With overloads, the implementation isn't something that can be called. */
function declared(nodes: readonly Node[]): readonly Node[] {
  const shown = nodes.filter(({ kind }) => kind !== SyntaxKind.ModuleDeclaration);
  const overloads = shown.filter((node) => !(FUNCTIONS.has(node.kind) && (node as Node & { body?: Node }).body));
  const functions = shown.filter(({ kind }) => FUNCTIONS.has(kind) && kind !== SyntaxKind.GetAccessor && kind !== SyntaxKind.SetAccessor);
  return functions.length > 1 && overloads.length > 0 ? overloads : shown;
}

/** Whether a name refers to something else, and doesn't introduce a name of its own. */
function isReference({ parent }: Node): boolean {
  switch (parent.kind) {
    case SyntaxKind.TypeReference:
    case SyntaxKind.QualifiedName:
    case SyntaxKind.ExpressionWithTypeArguments:
    case SyntaxKind.PropertyAccessExpression:
    case SyntaxKind.TypeQuery:
    case SyntaxKind.ImportType:
    case SyntaxKind.TypePredicate:
      return true;
    default:
      return false;
  }
}

function skipSpace(text: string, position: number): number {
  return position + /^\s*/.exec(text.slice(position))![0].length;
}

// ----- Comments

/** The comment of the first declaration that has one. */
function commentOf(nodes: readonly Node[]): Comment {
  for (const node of nodes) {
    // A variable's comment is above the whole statement.
    const owner = node.kind === SyntaxKind.VariableDeclaration ? node.parent.parent : node;
    const comment = owner.jsDoc?.at(-1);
    if (comment) return parseComment(comment.getText());
  }
  return { text: "", tags: [] };
}

/** A comment at the top of a file is about the file if it says so, or if an empty line follows it. */
function introductionOf({ text }: SourceFile): Comment {
  const [, comment, gap = ""] = /^(?:#![^\n]*\n|\s|\/\/[^\n]*\n)*(\/\*\*[\s\S]*?\*\/)(\s*)/.exec(text) ?? [];
  const isAboutFile = comment !== undefined && (/@(module|packageDocumentation|file|fileoverview)\b/.test(comment) || /\n\s*\n/.test(gap));
  return isAboutFile ? parseComment(comment) : { text: "", tags: [] };
}
