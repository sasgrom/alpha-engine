import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown, markdownSections } from "./Markdown";

describe("desk Markdown", () => {
  it("renders document blocks and safe links without raw HTML", () => {
    const html = renderToStaticMarkup(<Markdown content={"## Heading\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n- **bold**\n- [source](https://www.sec.gov/)\n\n```ts\nconst x = 1;\n```\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))"} />);
    expect(html).toContain("<h2 id=\"heading\">Heading</h2>");
    expect(html).toContain("<table");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("href=\"https://www.sec.gov/\"");
    expect(html).toContain("language-ts");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("javascript:alert");
  });

  it("gives each heading an id the sections reader repeats, numbering a repeated one and skipping code blocks", () => {
    const content = [
      "# Manual", "", "Intro.", "", "## Desk pages", "", "The desk lives at `/desk`.", "Second line.", "",
      "```md", "## Not a heading", "```", "", "### `Screener` and **sorting**", "", "## Desk pages", "", "Again.",
    ].join("\n");
    const html = renderToStaticMarkup(<Markdown content={content} />);
    expect(html).toContain('<h2 id="desk-pages">');
    expect(html).toContain('<h3 id="screener-and-sorting">');
    expect(html).toContain('<h2 id="desk-pages-2">');
    expect(markdownSections(content)).toEqual([
      { level: 1, title: "Manual", id: "manual", text: "Intro. " },
      // a code block's lines are searchable text of their section, not headings
      { level: 2, title: "Desk pages", id: "desk-pages", text: "The desk lives at `/desk`. Second line. ## Not a heading " },
      { level: 3, title: "Screener and sorting", id: "screener-and-sorting", text: "" },
      { level: 2, title: "Desk pages", id: "desk-pages-2", text: "Again. " },
    ]);
  });
});
