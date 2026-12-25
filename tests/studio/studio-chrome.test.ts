import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("studio chrome", () => {
  it("keeps a dark obsidian background without the Heroes map image", () => {
    const css = readFileSync(resolve("src/style.css"), "utf8");
    expect(css).not.toContain("main-background-image.png");
    expect(css).toContain("#0c0d10");
  });

  it("shrinks the schema board and parks zone hover info below the map", () => {
    const css = readFileSync(resolve("src/studio/studio.css"), "utf8");
    expect(css).toMatch(/\.forge__board\s*\{[^}]*min-height:\s*210px/s);
    expect(css).not.toMatch(/\.forge__board\s*\{[^}]*min-height:\s*420px/s);
    expect(css).toMatch(/\.forge \.design-board-wrap\s*\{[^}]*width:\s*min\(100%,\s*52%\)/s);
    expect(css).toContain(".forge__zone-info");
    expect(css).toMatch(/overflow-x:\s*hidden/);
  });
});
