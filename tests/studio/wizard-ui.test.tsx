// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { JSX } from "react";
import { StudioApp } from "../../src/studio/StudioApp";
import { StudioErrorBoundary } from "../../src/studio/StudioErrorBoundary";
import { StudioRoot } from "../../src/studio/StudioRoot";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function expectHelp(text: string): void {
  const nodes = screen.getAllByText(text);
  const hosted = nodes.some((node) => Boolean(node.closest(".rmg__label, label, h2, .rmg__footer-action, th, .checkline")?.querySelector(".oe-help")));
  expect(hosted, text).toBe(true);
}

describe("wizard format screen", () => {
  it("shows only the format list until one is chosen", async () => {
    const user = userEvent.setup();
    render(<StudioRoot />);
    expect(screen.getByRole("heading", { name: /Формат карты/ })).toBeTruthy();
    expect(document.querySelectorAll(".rmg__format .oe-help")).toHaveLength(7);
    expect(screen.queryByText("Стартовое число героев")).toBeNull();
    expect(screen.queryByText("Прибавка за замок")).toBeNull();
    expect(screen.queryByRole("button", { name: "Продолжить" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: /Игроки/ })).toBeNull();

    await user.click(screen.getByRole("button", { name: /Турнир/ }));
    expect(screen.getByText("Игроков: 2 (турнир всегда на двоих)")).toBeTruthy();
    expect(screen.queryByText("Стартовое число героев")).toBeNull();
    expect(screen.queryByText("Прибавка за замок")).toBeNull();
    expect(screen.queryByText("Союзы")).toBeNull();
    expect(screen.queryByRole("combobox", { name: /Игроки/ })).toBeNull();
    expect(screen.getByRole("columnheader", { name: /День боя/ })).toBeTruthy();
    expect(screen.getByText("Очков до победы")).toBeTruthy();
    expect(screen.getByText("Армия сохраняется после турнирного боя")).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: /Режим расписания/ })).toBeTruthy();
    expectHelp("Размер карты");
    expectHelp("Богатство карты");
    expectHelp("Сложность");
    expectHelp("Симметрия карты");
    expectHelp("Продолжить");

    await user.click(screen.getByRole("button", { name: "Сменить формат" }));
    expect(screen.queryByText("Игроков: 2 (турнир всегда на двоих)")).toBeNull();
    await user.click(screen.getByRole("button", { name: /Один герой/ }));
    expect(screen.queryByText("Стартовое число героев")).toBeNull();
    expect(screen.queryByText("Прибавка за замок")).toBeNull();
    expect(screen.getByRole("combobox", { name: /Игроки/ })).toBeTruthy();
    expect(screen.getByText("Союзы")).toBeTruthy();
    const victory = screen.getByRole("radiogroup", { name: "Условие победы" });
    expect(within(victory).queryByRole("radio", { name: /Турнир/ })).toBeNull();
    expect(within(victory).getByRole("radio", { name: /Удержание столицы/ })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Сменить формат" }));
    await user.click(screen.getByRole("button", { name: /Классика/ }));
    expect(screen.getByText("Стартовое число героев")).toBeTruthy();
    expect(screen.getByText("Максимум героев")).toBeTruthy();
    expect(screen.getByText("Прибавка за замок")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: /Игроки/ })).toBeTruthy();
    expectHelp("Стартовое число героев");
    expectHelp("Максимум героев");
    expectHelp("Прибавка за замок");
    expectHelp("Игроки");
    expectHelp("Союзы");
    expectHelp("Название шаблона");
    expectHelp("Узлы");
    expect(screen.getByRole("figure", { name: /Схема шаблона/ })).toBeTruthy();
    expect(screen.getByText(/Узлов:/)).toBeTruthy();
    expect(screen.getByText(/Новый шаблон\.rmg\.json/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Настроить число узлов" })).toBeTruthy();
    expectHelp("Отмена");
    expectHelp("Открыть полный редактор");

    await user.click(screen.getByRole("button", { name: "Сменить формат" }));
    await user.click(screen.getByRole("button", { name: /Удержание столицы/ }));
    expect(screen.getByRole("combobox", { name: /Дней удержания/ })).toBeTruthy();
    expectHelp("Дней удержания");

    await user.click(screen.getByRole("button", { name: "Сменить формат" }));
    await user.click(screen.getByRole("button", { name: /Удержание города/ }));
    expect(screen.getByRole("combobox", { name: /Дней удержания/ })).toBeTruthy();
  });

  it("renders library, compare, settings and the save dialog without a missing provider", async () => {
    const user = userEvent.setup();
    localStorage.setItem("olden-era-studio.files", JSON.stringify({
      "browser://templates/a.rmg.json": JSON.stringify({ name: "Альфа" }),
      "browser://templates/b.rmg.json": JSON.stringify({ name: "Бета" }),
      "browser://library-index.json": JSON.stringify({
        version: 1,
        gameFolder: null,
        writePreview: false,
        entries: [
          { path: "browser://templates/a.rmg.json", name: "a.rmg.json", savedAt: "2026-01-01T00:00:00.000Z" },
          { path: "browser://templates/b.rmg.json", name: "b.rmg.json", savedAt: "2026-01-01T00:00:00.000Z" }
        ]
      })
    }));
    render(<StudioRoot />);
    await user.click(screen.getByRole("button", { name: "Библиотека" }));
    expect(await screen.findByRole("heading", { name: "Библиотека" })).toBeTruthy();
    expect(await screen.findByText("Альфа")).toBeTruthy();
    await user.click(screen.getByRole("checkbox", { name: "Выбрать a.rmg.json" }));
    await user.click(screen.getByRole("checkbox", { name: "Выбрать b.rmg.json" }));
    await user.click(screen.getByRole("button", { name: "Сравнить" }));
    expect(await screen.findByRole("heading", { name: "Сравнение" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Настройки" }));
    expect(await screen.findByText("Папка игры")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Проверить обновления" })).toBeTruthy();
    expect(screen.getByText(/Текущая версия: 0\.1\.3/)).toBeTruthy();
    expect(document.querySelector(".settings .oe-help")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Редактор карт" }));
    await user.click(screen.getByRole("button", { name: /Классика/ }));
    await user.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(await screen.findByRole("dialog", { name: "Сохранить шаблон" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Имя файла" })).toHaveProperty("value", "Новый шаблон.rmg.json");
  });
});

describe("studio navigation", () => {
  it("renders StudioApp and opens the map editor, library, settings, and a two-player tournament", async () => {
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
      measureText: () => ({ width: 0 })
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    const user = userEvent.setup();
    render(<StudioApp />);

    await user.click(screen.getByRole("button", { name: "Редактор карт" }));
    expect(screen.getByRole("heading", { name: "Настройка случайной карты" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Библиотека" }));
    expect(await screen.findByRole("heading", { name: "Библиотека" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Настройки" }));
    expect(await screen.findByRole("heading", { name: "Настройки" })).toBeTruthy();
    expect(screen.getByText("Папка игры")).toBeTruthy();
    expect(document.querySelector(".settings .oe-help")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Редактор карт" }));
    await user.click(screen.getByRole("button", { name: /Турнир/ }));
    expect(screen.getByText("Игроков: 2 (турнир всегда на двоих)")).toBeTruthy();
    expect(screen.queryByText("Стартовое число героев")).toBeNull();
    expect(screen.queryByRole("combobox", { name: /Игроки/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Открыть полный редактор" }));
    expect(screen.getByRole("button", { name: "Быстрый старт" })).toBeTruthy();
    expect(screen.getByRole("figure", { name: /Схема шаблона/ })).toBeTruthy();
    expect(screen.getByText(/Узлов:/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Быстрый старт" }));
    expect(screen.getByText("Игроков: 2 (турнир всегда на двоих)")).toBeTruthy();
    expect(screen.queryByText("Стартовое число героев")).toBeNull();
    expect(screen.getByText("Игроков: 2 (турнир всегда на двоих)")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: /День боя/ })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: /Игроки/ })).toBeNull();
    expect(screen.queryByText("Стартовое число героев")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  }, 20000);
});

describe("library categories", () => {
  it("lists a nested user-data tree and filters mine, official and third-party templates", async () => {
    const user = userEvent.setup();
    const userRoot = "browser://local-low/Unfrozen/HeroesOldenEra";
    localStorage.setItem("olden-era-studio.user-data", userRoot);
    localStorage.setItem("olden-era-studio.files", JSON.stringify({
      "browser://templates/Blitz.rmg.json": JSON.stringify({ name: "Blitz" }),
      "browser://templates/nested/Side.rmg.json": JSON.stringify({ name: "Сторонняя в игре" }),
      "browser://templates/Mine.rmg.json": JSON.stringify({ name: "Моя карта" }),
      [`${userRoot}/users/Steam_7/downloads/map_templates/Down.rmg.json`]: JSON.stringify({ name: "Загрузка" }),
      [`${userRoot}/user/Steam_7/my_map_templates/Own.rmg.json`]: JSON.stringify({ name: "Мой шаблон игрока" }),
      [`${userRoot}/user/Steam_7/saves/Hidden.rmg.json`]: JSON.stringify({ name: "Сейв" }),
      "browser://library-index.json": JSON.stringify({
        version: 1,
        gameFolder: null,
        writePreview: false,
        extraFolders: [],
        entries: [{ path: "browser://templates/Mine.rmg.json", name: "Mine.rmg.json", savedAt: "2026-01-01T00:00:00.000Z" }]
      })
    }));
    render(<StudioApp />);
    await user.click(screen.getByRole("button", { name: "Библиотека" }));
    expect(await screen.findByText(/Steam не обнаружен/)).toBeTruthy();
    expect(await screen.findByText("Моя карта")).toBeTruthy();
    expect(screen.getByText("Blitz")).toBeTruthy();
    expect(screen.getByText("Загрузка")).toBeTruthy();
    expect(screen.getByText("Мой шаблон игрока")).toBeTruthy();
    expect(screen.getByText("Сторонняя в игре")).toBeTruthy();
    expect(screen.queryByText("Сейв")).toBeNull();
    expect(screen.getAllByText(/users\/Steam_7\/downloads\/map_templates/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/user\/Steam_7\/my_map_templates/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /^Мои/ }));
    expect(screen.getByText("Моя карта")).toBeTruthy();
    expect(screen.queryByText("Blitz")).toBeNull();
    expect(screen.queryByText("Загрузка")).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Официальные/ }));
    expect(screen.getByText("Blitz")).toBeTruthy();
    expect(screen.queryByText("Моя карта")).toBeNull();
    expect(screen.queryByText("Загрузка")).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Сторонние/ }));
    expect(screen.getByText("Загрузка")).toBeTruthy();
    expect(screen.getByText("Сторонняя в игре")).toBeTruthy();
    expect(screen.getByText("Мой шаблон игрока")).toBeTruthy();
    expect(screen.queryByText("Blitz")).toBeNull();
  });

  it("says when no template folder was found and opens settings", async () => {
    const user = userEvent.setup();
    render(<StudioApp />);
    await user.click(screen.getByRole("button", { name: "Библиотека" }));
    expect(await screen.findByText(/папка не найдена/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Открыть настройки" }));
    expect(await screen.findByRole("heading", { name: "Настройки" })).toBeTruthy();
    expect(screen.getByText(/LocalLow/)).toBeTruthy();
  });
});

describe("studio error boundary", () => {
  it("shows a Russian restart message instead of a blank screen", async () => {
    const user = userEvent.setup();
    const restart = vi.fn();
    function Boom(): JSX.Element {
      throw new Error("boom");
    }
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <StudioErrorBoundary onRestart={restart}>
        <Boom />
      </StudioErrorBoundary>
    );
    expect(screen.getByRole("alert").textContent).toContain("Не удалось отобразить экран");
    await user.click(screen.getByRole("button", { name: "Начать заново" }));
    expect(restart).toHaveBeenCalledOnce();
  });
});
