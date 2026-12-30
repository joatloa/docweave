import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Problem } from "@docweave/core";
import type { FileUrl } from "@docweave/plugin";
import type { PluginFileKind } from "@docweave/renderer";
import { bundleClients } from "./bundle.js";
import type { OutputFiles } from "./write.js";

/** Collects the CSS, scripts and other files that plugins need in the output. */
export class PluginFiles {
  /** By path inside `_docweave`. */
  private readonly files = new Map<string, { plugin: string; source: string; kind: PluginFileKind }>();
  private readonly problems: Problem[] = [];

  /** Returns where the file will be, inside `_docweave`. */
  add(plugin: string, file: FileUrl, kind: PluginFileKind): string {
    let source: string;
    try {
      source = fileURLToPath(file.href);
    } catch {
      this.report(plugin, 'files must be written as new URL("./file.css", import.meta.url)');
      return "";
    }

    const fileName = source.split(/[\\/]/).at(-1)!;
    const name = kind === "client" ? `${fileName.replace(/\.[cm]?[jt]sx?$/, "")}.js` : fileName;
    const path = `plugins/${plugin.replace(/^@/, "").replace("/", "-")}/${name}`;

    const existing = this.files.get(path);
    if (existing && existing.source !== source) this.report(plugin, `two files are called ${name}`);
    this.files.set(path, { plugin, source, kind });
    return path;
  }

  /** Bundles browser code, and adds everything to the site. */
  async addTo(files: OutputFiles, problems: Problem[]): Promise<void> {
    const clients = new Map<string, string>();
    for (const [path, { plugin, source, kind }] of this.files) {
      const exists = await stat(source).then((info) => info.isFile(), () => false);
      if (!exists) {
        this.report(plugin, `there is no file at ${source}`);
      } else if (kind === "client") {
        clients.set(path, source);
      } else if (path.endsWith(".css")) {
        // The layer puts plugins over the default theme and under the author's own CSS.
        files.set(`_docweave/${path}`, `@layer docweave-plugins {\n${await readFile(source, "utf8")}\n}\n`);
      } else {
        files.set(`_docweave/${path}`, { copyFrom: source });
      }
    }

    const bundle = await bundleClients(clients);
    for (const [path, contents] of bundle.files) files.set(`_docweave/${path}`, contents);
    for (const message of bundle.messages) {
      this.problems.push({ file: "docweave.yaml", message: `Browser code of plugins: ${message}` });
    }
    problems.push(...this.problems);
  }

  private report(plugin: string, message: string): void {
    this.problems.push({ file: "docweave.yaml", message: `Plugin "${plugin}": ${message}` });
  }
}
