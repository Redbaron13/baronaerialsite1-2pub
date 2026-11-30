import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...files(path));
    else if (path.endsWith(".tsx") || path.endsWith(".ts")) out.push(path);
  }
  return out;
}

const src = new URL("..", import.meta.url);
const targets = [
  ...files(new URL("routes/", src).pathname),
  ...files(new URL("components/", src).pathname),
  new URL("data/site.ts", src).pathname,
];

const patterns: [RegExp, string][] = [
  [/\b[Ww]e\b/g, "we"],
  [/\b[Oo]ur\b/g, "our"],
  [/Matterport/g, "Matterport"],
  [/walkthrough/g, "walkthrough"],
  [/SGI/g, "SGI"],
  [/Insured/g, "Insured"],
  [/—/g, "emdash"],
];

describe("proofed visible copy", () => {
  it("reports only the location lines held back from the copy pass", () => {
    const hits: string[] = [];
    for (const file of targets) {
      let text = readFileSync(file, "utf8");
      if (file.endsWith("site.ts"))
        text = text.replace(/export const part107Rules = \[[\s\S]*?\] as const;/, "");
      for (const [pattern, label] of patterns) {
        pattern.lastIndex = 0;
        for (const match of text.matchAll(pattern)) {
          const line = text.slice(0, match.index).split("\n").length;
          const snippet = text.split("\n")[line - 1].trim();
          hits.push(`${label} ${file.split("/src/")[1]}:${line} ${snippet}`);
        }
      }
    }
    const held = hits.filter(
      (hit) =>
        hit.includes("We are") ||
        hit.includes("outcome —") ||
        hit.includes("We fly"),
    );
    assert.deepEqual(hits, held, hits.join("\n"));
  });
});
