import { readFile } from "node:fs/promises";
import { buildSite, createBlockRegistry, parseConfig, parseDocs, planRoutes } from "@docweave/core";
import { builtInBlocks } from "@docweave/renderer";
import { expect, test } from "vitest";

// The introduction of model.ts explains the data with an example. This runs it.
test("the example in model.ts is true", async () => {
  // Git on Windows can check files out with CRLF line endings.
  const text = (await readFile(new URL("../src/model.ts", import.meta.url), "utf8")).replaceAll("\r\n", "\n");
  const comment = text.slice(0, text.indexOf("*/")).replace(/^ \* ?/gm, "");
  const source = /^ {2}---\n[\s\S]*?<\/Callout>\n/m.exec(comment)![0].replace(/^ {2}/gm, "");

  const file = "guides/install.md";
  expect(comment).toContain(`docs/${file}`);
  const docs = parseDocs(planRoutes([file], []), new Map([[file, source]]), createBlockRegistry(builtInBlocks, [], []), []);
  const config = parseConfig("", "folder", []);
  const project = { address: "", docsFolder: "docs", prefix: "", configFile: "docweave.yaml", config, docs };
  const site = buildSite(config, [project], { audience: "public" }, []);

  const contents = [
    { kind: "markdown", source: "Run this **first**.", line: 4 },
    {
      kind: "component",
      name: "callout",
      options: { type: "warning" },
      children: [{ kind: "markdown", source: "Needs Node 22.", line: 7 }],
      line: 6,
    },
  ];
  expect(docs.pages).toEqual([{ file, route: "/guides/install", source, settings: { label: "Install" }, contents }]);
  expect(site.pages[0]).toEqual({
    file,
    route: "/guides/install",
    library: "",
    title: "Install",
    label: "Install",
    template: "doc",
    visibility: "public",
    isListed: true,
    contents,
    markdown: source,
    isGenerated: false,
  });
});
