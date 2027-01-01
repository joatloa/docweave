/**
 * The data Docweave works with, in the order a build makes it.
 *
 *   docweave.yaml + docs/
 *     │  loadProject    reads files and parses them
 *     ▼
 *   SiteConfig, SourceLibrary  what the author wrote, file by file
 *     │  buildSite      settles inheritance, visibility, order and tabs
 *     ▼
 *   Site                       the pages and navigation of one build
 *     │  renderPage     draws each page
 *     ▼
 *   RenderedPage               HTML, and what was learned while drawing it
 *
 * An example. The file `docs/guides/install.md`
 *
 *   ---
 *   label: Install
 *   ---
 *   Run this **first**.
 *
 *   <Callout type="warning">
 *   Needs Node 22.
 *   </Callout>
 *
 * becomes a `SourcePage`, which holds only what the file says:
 *
 *   file      "guides/install.md"
 *   route     "/guides/install"
 *   settings  { label: "Install" }
 *   contents  markdown "Run this **first**."
 *             component "callout" { type: "warning" }
 *               └ markdown "Needs Node 22."
 *
 * and then a `Page`, in which nothing is left open:
 *
 *   library     ""            the project itself, as it has no libraries
 *   title       "Install"     from the file name
 *   label       "Install"     from the file
 *   template    "doc"         from the folders above it, or the default
 *   visibility  "public"      likewise
 *   isListed    true          likewise
 *   contents    the same blocks
 *
 * `test/model.test.ts` runs this example. Types that only one step uses are
 * beside that step.
 */
import type { Html } from "@docweave/plugin";

// ----- Contents

/**
 * A page's contents are a tree of blocks. Markdown, YAML and JSON pages all
 * become the same tree, so nothing after parsing knows the format.
 */
export type Block = MarkdownBlock | ComponentBlock;

/**
 * Plain Markdown between components, as source text. Docweave's own model ends
 * here: Markdown is parsed and drawn in one step by the renderer, and what it
 * contains, such as headings, is known only in a `RenderedPage`.
 */
export interface MarkdownBlock {
  kind: "markdown";
  source: string;
  line: number;
}

/**
 * A use of a component, such as `<Callout>` in Markdown or `type: callout` in
 * YAML. `builtInBlocks` in the renderer defines the ones every site has, and
 * plugins add others. In a `SourcePage` the component is known to exist, to be
 * in an allowed place, and to have options of the types its definition asks for.
 */
export interface ComponentBlock {
  kind: "component";
  /** The name in its definition: "code-group" for `<CodeGroup>`. */
  name: string;
  options: Record<string, unknown>;
  children: Block[];
  line: number;
}

// ----- Settings shared by pages and folders

/** `doc` has a sidebar and TOC, `page` is one column, `landing` sits beside the introduction panel. */
export type Template = "doc" | "landing" | "page";

/**
 * Who may read a page. It says nothing about the subject: a page that explains
 * how a library works inside is as `public` as any other.
 *
 * - `public`: everyone.
 * - `internal`: the project's own maintainers, on a site built for them.
 * - `private`: nobody. Only the author sees it, in a preview.
 */
export type Visibility = "public" | "internal" | "private";

export interface SiteLink {
  label: string;
  href: string;
}

/** The introduction panel beside landing pages. */
export interface Hero {
  title?: string;
  description?: string;
  announcement?: SiteLink;
  actions: SiteLink[];
  /** The file it was written in, which its links are relative to. */
  file: string;
}

/** Settings that a page can set itself or inherit from the folders above it. */
export interface Inheritable {
  template?: Template;
  visibility?: Visibility;
  /** If false, the page has an address but isn't in navigation, search or the sitemap. */
  listed?: boolean;
  hero?: Hero;
}

// ----- What the author wrote

/** What a library says about itself in its `docweave.yaml`. The project's own docs count as one. */
export interface LibraryConfig {
  /** The folder's name, if the author gives none. */
  name: string;
  description?: string;
  /** The public address, used for the sitemap and link previews. */
  url?: string;
  repository?: string;
  /** Where files can be changed: an address that the path of a file is added to. */
  edit?: string;
  links: SiteLink[];
  docs: string;
  reference?: ReferenceSetting;
}

/** The API reference of a library. */
export interface ReferenceSetting {
  /** The folder inside the docs whose address it has. */
  address: string;
  packages: PackageSetting[];
  /** The docs of other packages, by name. */
  external: Record<string, string>;
}

export interface PackageSetting {
  language: string;
  /** From the library's folder. */
  folder: string;
  /** Its part of the address, if the author chose one. */
  address?: string;
  options: Record<string, unknown>;
  line: number;
}

/** The project's `docweave.yaml`: what the site is, but never which pages it has. */
export interface SiteConfig extends LibraryConfig {
  libraries: LibrarySetting[];
  logo?: string;
  favicon?: string;
  stylesheet?: string;
  /** CSS properties from the `theme` settings. */
  theme: Record<string, string>;
  plugins: PluginSetting[];
  /** The highlighted link at the end of the header. */
  action?: SiteLink;
  /** A group, so that settings for single kinds of animation can join `enabled` later. */
  animations: { enabled: boolean };
  social: (SiteLink & { icon: string })[];
  out: string;
}

/** A library to include. Its folder is relative to the project. */
export interface LibrarySetting {
  folder: string;
  address: string;
  line: number;
}

/** Where the docs of a library, or of the project itself, are on disk and on the site. */
export interface DocsPlace {
  /** The first part of its addresses, such as `core`. Empty for the project itself. */
  address: string;
  /** From the project's folder. */
  docsFolder: string;
  /** What comes before the names of its files. Empty for the project itself. */
  prefix: string;
  configFile: string;
}

/** One docs folder, read and parsed, before anything is known about the site. */
export interface SourceLibrary extends DocsPlace {
  config: LibraryConfig;
  docs: SourceDocs;
}

/** A plugin to load: a file that starts with `./`, or a package. */
export interface PluginSetting {
  use: string;
  options: Record<string, unknown>;
  line: number;
}

/** The docs folder after parsing. Pages from plugins are in it like any file. */
export interface SourceDocs {
  pages: SourcePage[];
  /** Every folder that holds a page, each after the folder that contains it. */
  folders: SourceFolder[];
}

/**
 * One page file. It has only what the file itself says, so it is the same in
 * every build. A `Page` is what it becomes in one site.
 */
export interface SourcePage {
  /** Inside the docs folder, with `/` on every platform. */
  file: string;
  route: string;
  /** The text of the file, exactly as it was read. */
  source: string;
  settings: PageSettings;
  contents: Block[];
  symbol?: Page["symbol"];
}

export interface PageSettings extends Inheritable {
  title?: string;
  /** A shorter name for the sidebar. */
  label?: string;
  description?: string;
  icon?: string;
  tab?: boolean;
}

export interface SourceFolder {
  /** Inside the docs folder, which itself is "". */
  path: string;
  route: string;
  /** `(group)` folders organise files but add nothing to the address. */
  isGroup: boolean;
  settings: FolderSettings;
}

/** `layout.yaml`: how a folder is shown, and defaults for the pages below it. */
export interface FolderSettings {
  title?: string;
  icon?: string;
  tab?: boolean;
  order: { name: string; line: number }[];
  defaults: Inheritable;
}

// ----- The site

/** Who a build is for. Internal readers get everything that public ones do. */
export type Audience = "public" | "internal";

/** One build of a project. It never mentions a page or library that its audience may not see. */
export interface Site {
  config: SiteConfig;
  audience: Audience;
  /** The project itself and then its libraries, in the author's order. */
  libraries: Library[];
  /** Every page with an address, including unlisted and generated ones. */
  pages: Page[];
  /** The tab a page belongs to, even if the page isn't listed in it. */
  tabOf: Map<Page, NavTab>;
}

/** A part of the site with a navigation of its own. A project without libraries has only itself. */
export interface Library extends DocsPlace {
  config: LibraryConfig;
  /** Its areas, shown in the header. Empty if all its pages are unlisted. */
  tabs: NavTab[];
}

/** A page of one site, with every setting worked out. */
export interface Page {
  /** Links in the page are relative to this file. A generated page names the file that would replace it. */
  file: string;
  /** The address of the library it is in. Empty for the project's own pages. */
  library: string;
  route: string;
  title: string;
  label: string;
  description?: string;
  icon?: string;
  template: Template;
  visibility: Visibility;
  isListed: boolean;
  hero?: Hero;
  contents: Block[];
  /** The source to publish beside the page, if it was written in Markdown. */
  markdown?: string;
  /** What the page documents, if it is part of an API reference. */
  symbol?: { kind: string; isModule: boolean };
  /** True for pages that Docweave makes itself, such as the overview of a folder without an index. */
  isGenerated: boolean;
}

/** One area of the site. The sidebar shows its items. */
export interface NavTab {
  label: string;
  items: NavItem[];
}

export type NavItem = { kind: "page"; page: Page } | { kind: "folder"; folder: NavFolder };

/** A folder in the sidebar. */
export interface NavFolder {
  /** Named like the files in it. */
  path: string;
  title: string;
  icon?: string;
  /** Groups have no address. */
  route?: string;
  items: NavItem[];
}

// ----- A drawn page

export interface RenderedPage {
  html: Html;
  /** The headings in "On this page". */
  headings: Heading[];
  sections: SearchSection[];
  /** Addresses of the CSS files that blocks on this page need. */
  styles: string[];
}

export interface Heading {
  id: string;
  level: 2 | 3;
  text: string;
}

/** One searchable part of a page: a heading and the text under it. */
export interface SearchSection {
  /** Missing for the text above the first heading. */
  id?: string;
  heading: string;
  /** The kind of API symbol that the heading names. */
  symbol?: string;
  /** Without formatting. Every paragraph, table row or piece of code is a line. */
  text: string;
}

// ----- Mistakes

/**
 * Something the author needs to fix. Every step adds what it finds to one list
 * and carries on, so one mistake never hides another. Any problem stops a build.
 */
export interface Problem {
  file: string;
  line?: number;
  message: string;
}
