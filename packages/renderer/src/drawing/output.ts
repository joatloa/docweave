import type { FileUrl } from "@docweave/plugin";
import { resolveLink } from "@docweave/core";
import { renderIcon } from "./icons.js";

/** What the renderer needs from whoever writes the files. `fromFile` is where something was written. */
export interface Output {
  /** The way from this page to the top of the site. It ends with "/". */
  root: string;
  page(route: string, anchor: string | undefined, fromFile: string): string;
  /** A file from the docs folder. */
  asset(path: string, fromFile: string): string;
  /** The published Markdown source of a page. */
  markdown(route: string): string;
  /** A file that Docweave itself adds to every site. */
  generated(name: string): string;
  /** A file that belongs to a plugin. */
  pluginFile(plugin: string, file: FileUrl): string;
  /** The bundled browser code of a plugin's block. */
  pluginClient(plugin: string, file: FileUrl): string;
  /** Coloured HTML for a code block, or undefined to show it plain. */
  highlight(code: string, language: string): string | undefined;
  missingIcon(name: string, fromFile: string): void;
  /** Reports that a plugin's code went wrong. */
  failure(message: string, fromFile: string, line?: number): void;
}

/** Turns a link written in `fromFile` into the URL this output uses for it. */
export function linkFrom(fromFile: string, output: Output): (href: string) => string {
  return (href) => {
    const target = resolveLink(href, fromFile);
    if (target.kind === "external") return target.url;
    return target.kind === "page" ? output.page(target.route, target.anchor, fromFile) : output.asset(target.path, fromFile);
  };
}

/** Draws an icon the author chose, and reports names that don't exist. */
export function iconFrom(fromFile: string, output: Output): (name: string | undefined) => string {
  return (name) => {
    if (name === undefined) return "";
    const svg = renderIcon(name);
    if (svg === undefined) output.missingIcon(name, fromFile);
    return svg ?? "";
  };
}
