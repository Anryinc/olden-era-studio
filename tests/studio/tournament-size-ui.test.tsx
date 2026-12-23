// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioApp } from "../../src/studio/StudioApp";
import { QUICK_START_MAP_SIZES } from "../../src/studio/quickStart";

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

HTMLCanvasElement.prototype.getContext = (() => ({
  canvas: document.createElement("canvas"),
  fillRect() {},
  clearRect() {},
  setTransform() {},
  drawImage() {},
  save() {},
  restore() {},
  beginPath() {},
  moveTo() {},
  lineTo() {},
  closePath() {},
  stroke() {},
  fill() {},
  translate() {},
  scale() {},
  arc() {},
  measureText: () => ({ width: 0 })
})) as unknown as typeof HTMLCanvasElement.prototype.getContext;

function previewLabel(): string {
  return document.querySelector(".map-size-preview")?.getAttribute("aria-label")
    ?? document.querySelector(".studio-app__meta")?.textContent
    ?? "";
}

async function openCustomSize(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  const toggle = screen.getByRole("checkbox", { name: "Свой размер" });
  if (!(toggle as HTMLInputElement).checked) await user.click(toggle);
}

function expectNoCrash(): void {
  expect(screen.queryByRole("heading", { name: "Не удалось отобразить экран" })).toBeNull();
}

function setCustomSize(value: string): void {
  fireEvent.input(screen.getByRole("spinbutton", { name: "Свой размер" }), { target: { value } });
}

describe("tournament map size", () => {
  it("changes the advanced size, including a value that is not a multiple of 16, without leaving the screen", async () => {
    const logged: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      logged.push(args.map((item) => (item instanceof Error ? item.message : String(item))).join(" "));
    });
    const user = userEvent.setup();
    render(<StudioApp />);
    await user.click(screen.getByRole("button", { name: "Турнир (1 на 1)" }));
    await openCustomSize(user);
    expectNoCrash();

    setCustomSize("200");
    expectNoCrash();
    expect(previewLabel()).toBe("Размер карты 208 на 208");
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.input(screen.getByRole("textbox", { name: "Название карты" }), { target: { value: " " } });
    setCustomSize("256");
    expectNoCrash();
    expect(screen.getByRole("alert").textContent).toContain("Укажите название шаблона.");
    expect(previewLabel()).toBe("Размер карты 208 на 208");
    fireEvent.input(screen.getByRole("textbox", { name: "Название карты" }), { target: { value: "Новый шаблон" } });

    for (const size of [96, 144, 176, 256, 400, 512]) {
      fireEvent.input(screen.getByRole("slider", { name: "Свой размер" }), { target: { value: String(size) } });
      expectNoCrash();
      expect(previewLabel()).toBe(`Размер карты ${size} на ${size}`);
    }

    await user.click(screen.getByRole("button", { name: /Нейтралы и баланс/, expanded: false }));
    await user.click(screen.getByRole("checkbox", { name: "Богатый центр" }));
    setCustomSize("192");
    expectNoCrash();
    expect(previewLabel()).toBe("Размер карты 192 на 192");

    await user.click(screen.getByText("Дыры, артефакты и охрана проходов"));
    fireEvent.input(screen.getByRole("slider", { name: "Количество зон" }), { target: { value: "18" } });
    expect(screen.getByText("Зон: 18")).toBeTruthy();
    setCustomSize("240");
    expectNoCrash();
    expect(previewLabel()).toBe("Размер карты 240 на 240");
    expect(screen.getByText("Зон: 18")).toBeTruthy();

    expect(logged.some((line) => line.includes("Размер карты должен быть"))).toBe(false);
    expect(logged.some((line) => line.includes("Не удалось отобразить экран"))).toBe(false);
  });

  it("sweeps classic and tournament sizes on the minimal marks and the advanced slider", async () => {
    const user = userEvent.setup();
    render(<StudioApp />);
    await user.click(screen.getByRole("button", { name: "Классика" }));
    for (const size of QUICK_START_MAP_SIZES) {
      await user.click(screen.getByRole("button", { name: `${size.tick} ${size.value}` }));
      expectNoCrash();
      expect(screen.getAllByText(new RegExp(`${size.value}×${size.value}`)).length).toBeGreaterThan(0);
    }
    await openCustomSize(user);
    setCustomSize("200");
    expectNoCrash();
    expect(previewLabel()).toBe("Размер карты 208 на 208");

    for (const victory of ["Удержание столицы", "Удержание города", "Гибель стража", "Последний бой"]) {
      await user.click(screen.getByRole("button", { name: victory }));
      setCustomSize("176");
      expectNoCrash();
      expect(previewLabel()).toBe("Размер карты 176 на 176");
    }

    await user.click(screen.getByRole("button", { name: "Турнир (1 на 1)" }));
    for (const size of QUICK_START_MAP_SIZES) {
      await user.click(screen.getByRole("button", { name: `${size.tick} ${size.value}` }));
      expectNoCrash();
      expect(screen.getAllByText(new RegExp(`${size.value}×${size.value}`)).length).toBeGreaterThan(0);
    }
    await openCustomSize(user);
    setCustomSize("150");
    expectNoCrash();
    expect(previewLabel()).toBe("Размер карты 144 на 144");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
