import type { Heading, SearchSection } from "@docweave/core";

/** What is learned about a page's text while it is drawn: its headings, and the words under each. */
export class Outline {
  readonly headings: Heading[] = [];
  readonly sections: SearchSection[] = [{ heading: "", text: "" }];
  private readonly usedIds = new Set<string>();

  /** Adds a heading to "On this page" and to search, and returns its ID. */
  addHeading(text: string, level: 2 | 3): string {
    const id = this.startSection(text);
    this.headings.push({ id, level, text });
    return id;
  }

  /** Adds a heading to search only, and returns its ID. */
  startSection(heading: string): string {
    const id = this.uniqueId(heading);
    this.sections.push({ id, heading, text: "" });
    return id;
  }

  /**
   * Makes text searchable under the latest heading. Every paragraph, table row
   * or piece of code is a line of its own, unless it `continues` the last one.
   */
  addText(text: string, continues = false): void {
    const line = text.replace(/\s+/g, " ").trim();
    if (line === "") return;
    const section = this.sections.at(-1)!;
    section.text += `${section.text === "" ? "" : continues ? " " : "\n"}${line}`;
  }

  private uniqueId(text: string): string {
    const words = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    const base = words || "section";
    let id = base;
    for (let count = 2; this.usedIds.has(id); count++) id = `${base}-${count}`;
    this.usedIds.add(id);
    return id;
  }
}
