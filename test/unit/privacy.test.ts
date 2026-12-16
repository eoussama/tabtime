import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";



// The website shows the privacy policy by hand, without a build step. PRIVACY.md is the source,
// and the stores link to the page, so both must say the same thing.
const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
// The one section only the website has: it is about the website, not the extension.
const SITE_ONLY = "This website";

/** Each heading, paragraph and list item of the policy, as plain text. Headings compare without case. */
function markdownBlocks(markdown: string): string[] {
  return markdown
    .split("\n")
    .filter(line => line.trim())
    .map((line) => {
      const heading = /^#+ /.test(line);
      const text = squash(line
        .replace(/^#+ |^- /, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*|`/g, ""));

      return heading ? `# ${text.toLowerCase()}` : text;
    });
}

/** The same blocks from the page, without markup, leaving out the website's own section. */
function pageBlocks(html: string): string[] {
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  const blocks = [...main.matchAll(/<(h1|h2|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(([, tag = "", inner = ""]) => {
    const text = squash(inner
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">"));

    return tag.startsWith("h") ? `# ${text.toLowerCase()}` : text;
  });
  const from = blocks.indexOf(`# ${SITE_ONLY.toLowerCase()}`);
  const to = blocks.findIndex((block, i) => i > from && block.startsWith("# "));

  return from < 0 ? blocks : [...blocks.slice(0, from), ...blocks.slice(to)];
}

describe("privacy policy", () => {
  it("says on the website exactly what PRIVACY.md says, in the same order", () => {
    expect(pageBlocks(read("site/privacy/index.html"))).toEqual(markdownBlocks(read("PRIVACY.md")));
  });
});
