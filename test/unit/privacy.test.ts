import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";



// The website shows the privacy policy by hand, without a build step. PRIVACY.md is the source,
// and the stores link to the page, so both must say the same thing.
const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

/** Each paragraph and list item of the policy, as plain text. */
function markdownBlocks(markdown: string): string[] {
  return markdown
    .split("\n")
    .filter(line => line.trim() && !line.startsWith("#"))
    .map(line => squash(line
      .replace(/^- /, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\*\*|`/g, "")));
}

/** The page's text, without its markup. */
function pageText(html: string): string {
  const body = html.slice(html.indexOf("<main"), html.indexOf("</main>"));

  // Inline tags sit inside sentences and go without a trace; the others end a block.
  return squash(body
    .replace(/<\/?(?:a|code|strong|b|em|span)\b[^>]*>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">"));
}

describe("privacy policy", () => {
  it("says on the website everything PRIVACY.md says, in the same order", () => {
    const page = pageText(read("site/privacy/index.html"));
    let from = 0;

    for (const block of markdownBlocks(read("PRIVACY.md"))) {
      const at = page.indexOf(block, from);

      expect(at, `missing or out of order on the website: "${block}"`).toBeGreaterThanOrEqual(0);
      from = at + block.length;
    }
  });
});
