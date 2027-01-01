import { expect, test } from "vitest";
import { lowerHeadings, mapSymbolLinks, summaryOf } from "../src/markdown.js";

test("headings go below those of the page, and code stays as it is", () => {
  const code = "```sh\n# not a heading\n```";
  expect(lowerHeadings(`# A\n\n${code}\n\n###### B\n\nC\n===\n\n- item\n---`, 2)).toBe(`### A\n\n${code}\n\n###### B\n\n### C\n\n- item\n---`);
});

test("a code block ends at a fence of the same length or longer", () => {
  expect(lowerHeadings("```\n# a\n````\n\n# b", 1)).toBe("```\n# a\n````\n\n## b");
  expect(lowerHeadings("````\n```\n# a\n```\n````\n# b", 1)).toBe("````\n```\n# a\n```\n````\n## b");
  expect(lowerHeadings("# a\n\n```\n# never closed", 1)).toBe("## a\n\n```\n# never closed");
});

test("links to symbols are changed, and lose only the link if they lead nowhere", () => {
  const change = (id: string) => (id === "a::B" ? "#there" : undefined);
  expect(mapSymbolLinks("[`B`](symbol:a%3A%3AB), [the b](symbol:a%3A%3AB) and [`C`](symbol:C)", change)).toBe("[`B`](#there), [the b](#there) and `C`");
  expect(mapSymbolLinks("`[x](symbol:C)` [web](https://x.example)\n\n```\n[x](symbol:C)\n```", change)).toBe("`[x](symbol:C)` [web](https://x.example)\n\n```\n[x](symbol:C)\n```");
});

test("the first paragraph is the summary", () => {
  expect(summaryOf("Runs it,\nand more.\n\nDetails")).toBe("Runs it,\nand more.");
  for (const text of [undefined, "", "# Title\n\nText", "```\ncode\n```", "- item"]) expect(summaryOf(text)).toBeUndefined();
});
