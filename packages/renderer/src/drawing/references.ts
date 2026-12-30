import type { Problem } from "@docweave/core";

/**
 * Everything that pages refer to, collected while they are drawn. The build
 * then checks that it exists, and publishes the files among it. Each entry is
 * kept once, because every page repeats the links in the navigation.
 */
export class References {
  readonly links = new Map<string, { file: string; route: string; anchor: string | undefined }>();
  /** Files in the docs folder. */
  readonly assets = new Map<string, { file: string; path: string }>();
  readonly missingIcons = new Map<string, Problem>();
  /** What went wrong in the code of plugins. */
  readonly failures: Problem[] = [];

  addLink(file: string, route: string, anchor: string | undefined): void {
    this.links.set([file, route, anchor].join("\n"), { file, route, anchor });
  }

  addAsset(file: string, path: string): void {
    this.assets.set(`${file}\n${path}`, { file, path });
  }

  addMissingIcon(file: string, name: string): void {
    this.missingIcons.set(`${file}\n${name}`, { file, message: `There is no icon called "${name}"` });
  }
}
