// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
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

if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe("map flow", () => {
  it("walks start, classic settings, the zone inspector, then tournament", async () => {
    const user = userEvent.setup();
    render(<StudioRoot />);
    expect(screen.getByRole("button", { name: "Классика" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Турнир (1 на 1)" })).toBeTruthy();
    expect(screen.getByRole("slider", { name: "Слотов героев на старт" })).toBeTruthy();
    expect(screen.getByRole("slider", { name: "Прибавка за каждый замок" })).toBeTruthy();
    expect(screen.getByText(/В игре при 1 стартовом замке: 4 слота сразу/)).toBeTruthy();
    expect(screen.getByLabelText("Schematic design board")).toBeTruthy();
    expect(screen.getByText("Найм, бонус хода, законы и баны героев")).toBeTruthy();

    expect(screen.getByRole("combobox", { name: "Количество игроков" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Удержание столицы" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Удержание города" })).toBeTruthy();
    expect(screen.getByText("Зон: 12")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Размер карты" })).toBeTruthy();
    expect(screen.queryByRole("slider", { name: "Свой размер" })).toBeNull();
    expect(screen.getByLabelText("Размер карты 160 на 160")).toBeTruthy();
    expect(screen.getAllByText("XL").length).toBeGreaterThan(0);
    expect(screen.queryByRole("complementary", { name: "Инспектор зоны" })).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: "Свой размер" }));
    expect(screen.getByRole("slider", { name: "Свой размер" })).toBeTruthy();
    expect(screen.getByLabelText("Размер карты 160 на 160")).toBeTruthy();
    expect(screen.getByText("160 × 160")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Нейтралы и баланс/, expanded: false }));
    await user.click(screen.getByRole("checkbox", { name: "Богатый центр" }));
    expect((screen.getByRole("checkbox", { name: "Богатый центр" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Зон: 12")).toBeTruthy();
    await user.click(screen.getByRole("checkbox", { name: "Богатый центр" }));
    expect((screen.getByRole("checkbox", { name: "Богатый центр" }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText("Зон: 12")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Удержание города" }));
    if (!screen.queryByRole("checkbox", { name: "Богатый центр" })) {
      await user.click(screen.getByRole("button", { name: /Нейтралы и баланс/, expanded: false }));
    }
    expect(screen.getByRole("checkbox", { name: "Богатый центр" })).toHaveProperty("disabled", true);
    expect(screen.getByText(/не совмещается/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Удержание города" }));

    await user.click(screen.getByRole("button", { name: /Замки/, expanded: false }));
    expect(screen.getByRole("slider", { name: "Замков в нейтральных зонах" })).toBeTruthy();
    await user.click(screen.getByText("Артефакты и охрана проходов"));
    expect(screen.getByText("Количество артефактов")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Зона" }));
    expect(screen.getByText("Зон: 13")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Имя зоны" }) as HTMLInputElement).value).toMatch(/^Neutral-/);
    expect(screen.getByRole("complementary", { name: "Инспектор зоны" })).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("complementary", { name: "Инспектор зоны" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Отменить последнее изменение схемы" }));
    expect(screen.queryByRole("complementary", { name: "Инспектор зоны" })).toBeNull();
    expect(screen.getByText("Зон: 12")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Зона" }));
    expect(screen.getByRole("textbox", { name: "Имя зоны" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Роль" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Местность" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Строить дороги" })).toBeTruthy();

    const zoneName = screen.getByRole("textbox", { name: "Имя зоны" });
    await user.clear(zoneName);
    await user.type(zoneName, "Бухта");
    expect(screen.getByRole("textbox", { name: "Имя зоны" })).toHaveProperty("value", "Бухта");
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Турнир (1 на 1)" }));
    expect(screen.getByText(/Турнир всегда на двоих/)).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Количество игроков" })).toBeNull();
    expect(screen.getByText("Очков до победы")).toBeTruthy();
    expect(screen.getByText("Армия сохраняется после турнирного боя")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: /Раунд/ })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: /День объявления/ })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  }, 20000);

  it("renders library, settings and the save dialog without a missing provider", async () => {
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
    await user.click(screen.getByRole("button", { name: "Список игровых карт" }));
    expect(await screen.findByRole("heading", { name: "Список игровых карт" })).toBeTruthy();
    expect(await screen.findByText("Альфа")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Сравнение" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Сравнить" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Редактировать" }).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Настройки" }));
    expect(await screen.findByText("Папка игры")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Проверить обновления" })).toBeTruthy();
    expect(screen.getByText(/Текущая версия: 0\.1\.12/)).toBeTruthy();
    expect(document.querySelector(".settings .oe-help")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Редактор шаблона" }));
    await user.click(screen.getByRole("button", { name: "Сохранить в игру" }));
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

    await user.click(screen.getByRole("button", { name: "Редактор шаблона" }));
    expect(screen.getByRole("button", { name: "Классика" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Во весь экран" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Обычное окно" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Список игровых карт" }));
    expect(await screen.findByRole("heading", { name: "Список игровых карт" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Настройки" }));
    expect(await screen.findByRole("heading", { name: "Настройки" })).toBeTruthy();
    expect(screen.getByText("Папка игры")).toBeTruthy();
    expect(document.querySelector(".settings .oe-help")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Редактор шаблона" }));
    await user.click(screen.getByRole("button", { name: "Турнир (1 на 1)" }));
    expect(screen.getByText(/Турнир всегда на двоих/)).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Количество игроков" })).toBeNull();
    expect(screen.getByLabelText("Schematic design board")).toBeTruthy();
    expect(screen.getByText("Зон: 12")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: /День боя/ })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: /День объявления/ })).toBeNull();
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
    await user.click(screen.getByRole("button", { name: "Список игровых карт" }));
    expect(await screen.findByText(/Steam не обнаружен/)).toBeTruthy();
    expect(await screen.findByText("Моя карта")).toBeTruthy();
    expect(screen.getByText("Blitz")).toBeTruthy();
    expect(screen.getByText("Загрузка")).toBeTruthy();
    expect(screen.getByText("Мой шаблон игрока")).toBeTruthy();
    expect(screen.getByText("Сторонняя в игре")).toBeTruthy();
    expect(screen.queryByText("Сейв")).toBeNull();
    expect(screen.getAllByText(/users\/Steam_7\/downloads\/map_templates/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/user\/Steam_7\/my_map_templates/).length).toBeGreaterThan(0);
    expect(screen.getAllByTitle(/users\/Steam_7\/downloads\/map_templates/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Редактировать" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Удалить" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("columnheader", { name: /Действия/ })).toBeTruthy();
    expect(screen.getByLabelText("Поиск по названию")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /^Свои/ }));
    expect(screen.getByText("Моя карта")).toBeTruthy();
    expect(screen.queryByText("Blitz")).toBeNull();
    expect(screen.queryByText("Загрузка")).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Официальные/ }));
    expect(screen.getByText("Blitz")).toBeTruthy();
    expect(screen.queryByText("Моя карта")).toBeNull();
    expect(screen.queryByText("Загрузка")).toBeNull();
    expect(screen.getByRole("button", { name: "Официальные шаблоны игры нельзя удалить." })).toHaveProperty("disabled", true);

    await user.click(screen.getByRole("button", { name: /^Все \(/ }));
    expect(screen.getByText("Загрузка")).toBeTruthy();
    expect(screen.getByText("Сторонняя в игре")).toBeTruthy();
    expect(screen.getByText("Мой шаблон игрока")).toBeTruthy();
    expect(screen.getByText("Blitz")).toBeTruthy();
  });

  it("says when no template folder was found and opens settings", async () => {
    const user = userEvent.setup();
    render(<StudioApp />);
    await user.click(screen.getByRole("button", { name: "Список игровых карт" }));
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
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <StudioErrorBoundary onRestart={restart}>
        <Boom />
      </StudioErrorBoundary>
    );
    expect(screen.getByRole("alert").textContent).toContain("Не удалось отобразить экран");
    expect((screen.getByRole("textbox", { name: "Текст ошибки" }) as HTMLTextAreaElement).value).toContain("boom");
    expect(consoleError.mock.calls.some((call) => call.some((item) => item instanceof Error && item.message === "boom"))).toBe(true);
    await user.click(screen.getByRole("button", { name: "Начать заново" }));
    expect(restart).toHaveBeenCalledOnce();
  });
});
