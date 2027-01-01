import type { Block, ComponentBlock, Page, Site, SiteOptions } from "@docweave/core";
import type { ApiSymbol, Signature } from "@docweave/plugin";
import { type DrawnSignature, type ItemOptions, type MemberOptions, type MentionsOptions, type SignatureOptions, textOf } from "./blocks.js";
import { lowerHeadings, mapSymbolLinks, summaryOf } from "./markdown.js";
import type { Entry, PlannedPackage, Reference } from "./plan.js";

/** Where a symbol is documented on this site. */
export interface SymbolTarget {
  key: string;
  route: string;
  anchor?: string;
}

/** The reference in one site. It knows only the symbols that this site's audience may see. */
export interface SettledReference {
  /** Finds a symbol by its name, or explains why it can't. */
  find(name: string): SymbolTarget | { mistake: string };
  /** Adds to each symbol's page which other pages mention it. */
  addMentions(mentions: ReadonlyMap<string, ReadonlySet<Page>>): void;
  /** Everything about the symbols, for scripts and tools. */
  exports: { version: 1; packages: unknown[] };
  /** Advice that doesn't stop a build. */
  warnings: string[];
}

/** Fills the reference pages of a site, whose excluded pages are gone already. */
export function settleReference(reference: Reference, site: Site, options: SiteOptions): SettledReference {
  return new Settler(reference, site, options);
}

class Settler implements SettledReference {
  /** Symbols that public signatures name although they aren't public, and how often. */
  private readonly exposed = new Map<string, Set<string>>();
  readonly exports: SettledReference["exports"];
  private readonly pages: ReadonlyMap<string, Page>;
  private readonly byKey = new Map<string, Entry>();
  /** By every shorter way to write a name. */
  private readonly byName = new Map<string, Set<Entry>>();

  constructor(
    private readonly reference: Reference,
    site: Site,
    private readonly options: SiteOptions,
  ) {
    this.pages = new Map(site.pages.map((page) => [page.file, page]));
    const packages = reference.packages.filter(({ root }) => this.isIncluded(root));
    for (const { root } of packages) this.index(root);
    for (const { root } of packages) this.fill(root);
    this.exports = { version: 1, packages: packages.map((item) => this.describePackage(item, site)) };
  }

  // ----- What is included

  private isIncluded({ file, visibility }: Entry): boolean {
    if (!this.pages.has(file)) return false;
    if (this.options.isPreview) return true;
    return visibility === "public" || (visibility === "internal" && this.options.audience === "internal");
  }

  private membersOf(entry: Entry): Entry[] {
    return entry.members.filter((member) => this.isIncluded(member) && (member.symbol.aliasOf === undefined || this.follow(member) !== undefined));
  }

  // ----- Finding symbols

  private index(entry: Entry): void {
    this.byKey.set(entry.key, entry);
    const { id } = entry.symbol;
    const names = new Set([id, entry.symbol.name]);
    // `Runtime.spawn` also finds `runtime/Runtime.spawn`, in any language's way of writing paths.
    for (const { index } of id.matchAll(/::|[./]/g)) names.add(id.slice(index).replace(/^(::|[./])/, ""));
    if (id !== "") {
      for (const name of names) {
        const entries = this.byName.get(name) ?? new Set();
        this.byName.set(name, entries.add(entry));
      }
    }
    for (const member of entry.members) if (this.isIncluded(member)) this.index(member);
  }

  /** The symbol that an alias stands for, or the symbol itself. */
  private follow(entry: Entry): Entry | undefined {
    const { aliasOf } = entry.symbol;
    if (aliasOf === undefined) return entry;
    const target = entry.package.byId.get(aliasOf);
    return target && target.symbol.aliasOf === undefined && this.isIncluded(target) ? target : undefined;
  }

  find(written: string): SymbolTarget | { mistake: string } {
    const name = written.replace(/\(\)$/, "");
    const exact = this.byKey.get(name);
    const entries = exact ? [exact] : [...(this.byName.get(name) ?? [])];
    // Something whose whole path was written is meant, even if others end the same way.
    const whole = entries.filter(({ symbol }) => symbol.id === name);
    const found = new Set((whole.length > 0 ? whole : entries).flatMap((entry) => this.follow(entry) ?? []));

    const [first, ...others] = found;
    if (!first) return { mistake: `There is no API symbol called "${written}"` };
    // A page is meant before a part of one that has the same name.
    const pages = [...found].filter(({ anchor, kind }) => anchor === undefined && kind.shownAs !== "line");
    const only = others.length === 0 ? first : pages.length === 1 ? pages[0] : undefined;
    if (only) return this.targetOf(only);
    const keys = [...found].slice(0, 4).map(({ key }) => `"${key}"`);
    return { mistake: `"${written}" can be several API symbols. Write one of: ${keys.join(", ")}` };
  }

  private targetOf({ key, file, anchor }: Entry): SymbolTarget {
    return { key, route: this.pages.get(file)!.route, ...(anchor !== undefined && { anchor }) };
  }

  /** What a reference in a signature or comment leads to, seen from the package it is in. */
  private lookUp(from: PlannedPackage, id: string, packageName?: string): Entry | undefined {
    if (packageName === undefined) {
      const entry = from.byId.get(id);
      const target = entry && this.follow(entry);
      return target && this.isIncluded(target) ? target : undefined;
    }
    for (const other of this.reference.packages) {
      const { data, language } = other.source;
      if (language !== from.source.language || (data.name !== packageName && data.importName !== packageName)) continue;
      const entry = other.byId.get(id);
      const target = entry && this.follow(entry);
      if (target && this.isIncluded(target)) return target;
    }
    return undefined;
  }

  // ----- Filling pages

  private fill(entry: Entry): void {
    const page = this.pages.get(entry.file)!;
    const members = this.membersOf(entry);
    // An author's own page can take the place of a module's.
    if (page.symbol) {
      page.contents = entry.kind.shownAs === "module" ? this.modulePage(entry, members) : this.symbolPage(entry, members);
      page.markdown = this.writeMarkdown(entry, members, page);
    }
    for (const member of members) if (member.file !== entry.file) this.fill(member);
  }

  private modulePage(entry: Entry, members: Entry[]): Block[] {
    const blocks = [...this.deprecation(entry.symbol, entry), ...this.docs(entry, 1)];
    for (const [title, group] of this.grouped(entry, members)) {
      const listed = group.filter((member) => member.symbol.aliasOf !== undefined || member.file !== entry.file);
      if (listed.length > 0) blocks.push(component("api-list", { title }, listed.map((member) => this.item(member))));
      const own = group.filter((member) => !listed.includes(member));
      if (own.length > 0) blocks.push(this.memberGroup(title, own));
    }
    return blocks;
  }

  private symbolPage(entry: Entry, members: Entry[]): Block[] {
    const blocks = [this.signature(entry), ...this.deprecation(entry.symbol, entry), ...this.docs(entry, 1)];
    for (const [title, group] of this.grouped(entry, members)) blocks.push(this.memberGroup(title, group));
    return blocks;
  }

  private memberGroup(title: string, group: Entry[]): Block {
    const lines = group.filter(({ kind }) => kind.shownAs === "line");
    const aliases = group.filter(({ symbol }) => symbol.aliasOf !== undefined);
    const headed = group.filter((member) => !lines.includes(member) && !aliases.includes(member));
    return component("api-group", { title }, [
      ...headed.map((member) =>
        component(
          "api-member",
          { name: member.symbol.name, kind: member.symbol.kind, anchor: member.anchor! } satisfies MemberOptions,
          [this.signature(member), ...this.deprecation(member.symbol, member), ...this.docs(member, 3)],
        ),
      ),
      ...(lines.length > 0 ? [component("api-lines", { signatures: lines.flatMap((line) => this.signaturesOf(line)) }, [])] : []),
      ...aliases.map((member) => this.item(member)),
    ]);
  }

  /** In the order that the language gives its kinds. */
  private grouped(entry: Entry, members: Entry[]): [title: string, members: Entry[]][] {
    return Object.entries(entry.package.source.language.kinds).flatMap(([kind, { title }]) => {
      const group = members.filter(({ symbol }) => symbol.kind === kind);
      return group.length === 0 ? [] : [[title, group] as [string, Entry[]]];
    });
  }

  private item(entry: Entry): Block {
    const target = this.follow(entry)!;
    const summary = summaryOf(target.symbol.docs);
    const options: ItemOptions = { name: entry.symbol.name, href: hrefOf(target), isDeprecated: target.symbol.deprecated !== undefined };
    return component("api-item", { ...options }, summary === undefined ? [] : [markdown(this.linked(target, summary))]);
  }

  private signature(entry: Entry): Block {
    const { kind, deprecated } = entry.symbol;
    const options: SignatureOptions = { ...(entry.anchor === undefined && { kind }), signatures: this.signaturesOf(entry), ...(deprecated !== undefined && { deprecated }) };
    return component("api-signature", { ...options }, []);
  }

  private signaturesOf({ symbol, package: owner, key, file, visibility }: Entry): DrawnSignature[] {
    const { external } = owner.source.reference;
    return (symbol.signatures ?? []).map((signature: Signature) =>
      signature.map((part) => {
        if (typeof part === "string") return part;
        const target = this.lookUp(owner, part.symbol, part.package);
        if (target) return isPageOf(target, file) || target.key === key ? part.text : { text: part.text, href: hrefOf(target) };

        const hidden = part.package === undefined ? owner.byId.get(part.symbol) : undefined;
        if (hidden && visibility === "public" && !this.isIncluded(hidden)) {
          this.exposed.set(hidden.key, (this.exposed.get(hidden.key) ?? new Set()).add(key));
        }
        const url = part.package === undefined ? undefined : (external[part.package] ?? part.url);
        // It comes from a tool, which can have read it in the code of others.
        return url === undefined || !/^https?:\/\//i.test(url) ? part.text : { text: part.text, href: url };
      }),
    );
  }

  get warnings(): string[] {
    return [...this.exposed].map(([hidden, [first, ...others]]) => {
      const more = others.length === 0 ? "" : ` and ${others.length} more`;
      return `${hidden} isn't public, but its name is in the signature of ${first}${more}`;
    });
  }

  private deprecation({ deprecated }: ApiSymbol, entry: Entry): Block[] {
    if (!deprecated) return [];
    return [component("callout", { type: "warning", title: "Deprecated" }, [markdown(this.linked(entry, deprecated))])];
  }

  private docs(entry: Entry, levels: number): Block[] {
    const { docs } = entry.symbol;
    return docs === undefined ? [] : [markdown(lowerHeadings(this.linked(entry, docs), levels))];
  }

  private linked(entry: Entry, text: string): string {
    return mapSymbolLinks(text, (id) => {
      const target = this.lookUp(entry.package, id);
      // A link from a page to itself would only look like there is more to read.
      return target && target !== entry && !isPageOf(target, entry.file) ? hrefOf(target) : undefined;
    });
  }

  // ----- Mentions

  addMentions(mentions: ReadonlyMap<string, ReadonlySet<Page>>): void {
    const byFile = new Map<string, Set<Page>>();
    for (const [key, pages] of mentions) {
      const file = this.byKey.get(key)!.file;
      const all = byFile.get(file) ?? new Set();
      for (const page of pages) if (page.isListed) all.add(page);
      byFile.set(file, all);
    }
    for (const [file, pages] of byFile) {
      const page = this.pages.get(file)!;
      if (pages.size === 0 || !page.symbol) continue;
      const options: MentionsOptions = { pages: [...pages].map(({ title, route }) => ({ title, href: `route:${route}` })) };
      page.contents = [...page.contents, component("api-mentions", { ...options }, [])];
    }
  }

  // ----- For tools

  private writeMarkdown(entry: Entry, members: Entry[], page: Page): string {
    const { language } = entry.package.source;
    // From one Markdown file to another.
    const up = "../".repeat(page.route.split("/").length - 2) || "./";
    const addressOf = (target: Entry) => `${up}${encodeURI(this.pages.get(target.file)!.route.slice(1))}.md`;
    const write = (owner: Entry, text: string) =>
      mapSymbolLinks(text, (id) => {
        const target = this.lookUp(owner.package, id);
        return target && addressOf(target);
      });
    const code = (owner: Entry) => {
      const text = this.signaturesOf(owner).map(textOf).join("\n");
      return text === "" ? [] : [`\`\`\`${language.code}\n${text}\n\`\`\``];
    };
    const about = (owner: Entry, levels: number) => {
      const { deprecated, docs } = owner.symbol;
      return [
        ...code(owner),
        ...(deprecated === undefined ? [] : [`**Deprecated.** ${write(owner, deprecated)}`.trim()]),
        ...(docs === undefined ? [] : [lowerHeadings(write(owner, docs), levels)]),
      ];
    };

    const parts = [`# ${entry.symbol.name}`, ...about(entry, 1)];
    for (const [title, group] of this.grouped(entry, members)) {
      parts.push(`## ${title}`);
      const list: string[] = [];
      for (const member of group) {
        const target = this.follow(member)!;
        if (target.file !== entry.file || member !== target) {
          const summary = summaryOf(target.symbol.docs)?.replace(/\s+/g, " ");
          list.push(`- [\`${member.symbol.name}\`](${addressOf(target)})${summary === undefined ? "" : `: ${write(target, summary)}`}`);
        } else if (member.kind.shownAs === "line") {
          list.push(...this.signaturesOf(member).map((signature) => `- \`${textOf(signature)}\``));
        } else {
          parts.push(`### ${member.symbol.name}`, ...about(member, 3));
        }
      }
      if (list.length > 0) parts.push(list.join("\n"));
    }
    return `${parts.join("\n\n")}\n`;
  }

  private describePackage({ source, root }: PlannedPackage, site: Site): unknown {
    const { data, language, library } = source;
    const hasLibraries = site.libraries.length > 1 && library.address !== "";
    return {
      name: data.name,
      ...(data.version !== undefined && { version: data.version }),
      language: language.name,
      ...(hasLibraries && { library: library.address }),
      ...(this.describeSymbol(root) as object),
    };
  }

  private describeSymbol(entry: Entry): unknown {
    const { symbol, key } = entry;
    const target = this.targetOf(this.follow(entry)!);
    if (symbol.aliasOf !== undefined) return { id: key, name: symbol.name, kind: symbol.kind, aliasOf: target.key };
    const members = this.membersOf(entry).map((member) => this.describeSymbol(member));
    const signatures = this.signaturesOf(entry).map(textOf);
    return {
      id: key,
      name: symbol.name,
      kind: symbol.kind,
      route: target.route,
      ...(target.anchor !== undefined && { anchor: target.anchor }),
      ...(signatures.length > 0 && { signatures }),
      ...(symbol.docs !== undefined && { docs: mapSymbolLinks(symbol.docs, (id) => {
        const found = this.lookUp(entry.package, id);
        return found && `symbol:${encodeURIComponent(found.key)}`;
      }) }),
      ...(symbol.deprecated !== undefined && { deprecated: symbol.deprecated }),
      ...(symbol.source && { source: symbol.source }),
      ...(members.length > 0 && { members }),
    };
  }
}

/** Whether a symbol is what a whole page is about. */
const isPageOf = (target: Entry, file: string): boolean => target.file === file && target.anchor === undefined;

const hrefOf = ({ key }: Entry): string => `symbol:${encodeURIComponent(key)}`;

function component(name: string, options: Record<string, unknown>, children: Block[]): ComponentBlock {
  return { kind: "component", name, options, children, line: 1 };
}

function markdown(source: string): Block {
  return { kind: "markdown", source, line: 1 };
}
