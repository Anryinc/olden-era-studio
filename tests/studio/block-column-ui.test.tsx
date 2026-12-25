// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StudioRoot } from "../../src/studio/StudioRoot";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe("single-column settings blocks", () => {
  it("stacks wide blocks in one vertical column and keeps compact inner layouts", () => {
    const css = readFileSync(resolve("src/studio/studio.css"), "utf8");
    expect(css).toMatch(/\.forge__blocks\s*\{[^}]*flex-direction:\s*column/s);
    expect(css).not.toMatch(/\.forge__blocks\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
    expect(css).toMatch(/grid-template-columns:\s*minmax\(520px,\s*560px\)/);

    render(<StudioRoot />);
    const blocks = [...document.querySelectorAll<HTMLElement>(".forge__block[data-block]")];
    expect(blocks.map((node) => node.dataset.block)).toEqual(["map", "heroes", "castles", "neutrals", "victory", "bans"]);
    expect(screen.getByRole("button", { name: "Переместить блок Баны заклинаний, артефактов и JSON" })).toBeTruthy();
    expect(screen.queryByText("Границы, ориентация и шум")).toBeNull();
    expect(screen.queryByText("Дыры в стычках")).toBeNull();
    expect(screen.queryByRole("button", { name: "Сравнение" })).toBeNull();
    expect(screen.getByLabelText("Сведения о зоне")).toBeTruthy();
    expect(document.querySelector(".forge__split")).toBeTruthy();
    expect(document.querySelector(".forge__hero-row")).toBeTruthy();
    expect(document.querySelector(".forge__hero-sliders")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Переместить блок Карта и размер" })).toBeTruthy();
    expect(screen.getByLabelText("Размер карты 160 на 160")).toBeTruthy();
    expect(screen.getByText(/В игре при 1 стартовом замке: 4 слота сразу/)).toBeTruthy();
    expect(screen.queryByRole("complementary", { name: "Инспектор зоны" })).toBeNull();
  });
});
