// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StudioRoot } from "../../src/studio/StudioRoot";
import { BLOCK_ORDER_KEY } from "../../src/studio/blockOrder";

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

const BLOCK_BOXES: Record<string, DOMRect> = {
  map: new DOMRect(0, 0, 540, 140),
  heroes: new DOMRect(0, 148, 540, 120),
  castles: new DOMRect(0, 276, 540, 80),
  neutrals: new DOMRect(0, 364, 540, 80),
  victory: new DOMRect(0, 452, 540, 80),
  bans: new DOMRect(0, 540, 540, 80)
};

function blockOrder(): string[] {
  return [...document.querySelectorAll<HTMLElement>(".forge__block[data-block]")].map((node) => node.dataset.block ?? "");
}

function stubBlockRects(): void {
  HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
    const block = this.closest?.("[data-block]");
    const id = block instanceof HTMLElement ? block.dataset.block ?? "" : "";
    return BLOCK_BOXES[id] ?? new DOMRect(0, 0, 0, 0);
  };
  document.elementsFromPoint = (x: number, y: number) => {
    const hit = [...document.querySelectorAll<HTMLElement>(".forge__block[data-block]")].find((node) => {
      const rect = BLOCK_BOXES[node.dataset.block ?? ""];
      return Boolean(rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
    });
    return hit ? [hit] : [];
  };
}

function pointer(type: string, x: number, y: number, target: EventTarget): void {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, clientX: x, clientY: y }));
}

describe("settings block pointer drag", () => {
  it("reorders blocks from the corner grip and restores that order after reload", () => {
    render(<StudioRoot />);
    expect(blockOrder()).toEqual(["map", "heroes", "castles", "neutrals", "victory", "bans"]);
    stubBlockRects();

    const grip = screen.getByRole("button", { name: "Переместить блок Победа и правила" });
    act(() => {
      pointer("pointerdown", 8, 460, grip);
    });
    expect(document.body.classList.contains("forge-reordering")).toBe(true);
    act(() => {
      pointer("pointermove", 40, 40, window);
    });
    expect(blockOrder()[0]).toBe("victory");
    act(() => {
      pointer("pointerup", 40, 40, window);
    });

    expect(blockOrder()[0]).toBe("victory");
    expect(JSON.parse(localStorage.getItem(BLOCK_ORDER_KEY) ?? "[]")[0]).toBe("victory");

    cleanup();
    render(<StudioRoot />);
    expect(blockOrder()[0]).toBe("victory");
    expect(screen.getByRole("button", { name: "Переместить блок Победа и правила" })).toBeTruthy();
  });
});
