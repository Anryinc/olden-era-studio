import { afterEach, describe, expect, it } from "vitest";
import { setLocale, t } from "../src/i18n";

describe("Russian locale", () => {
  afterEach(() => setLocale("en"));

  it("translates static strings and keeps English as fallback", () => {
    setLocale("ru");
    expect(t("Tournament mode requires exactly 2 players.")).toBe("Турнир возможен только ровно для 2 игроков.");
    expect(t("Some unknown string")).toBe("Some unknown string");
    setLocale("en");
    expect(t("Tournament mode requires exactly 2 players.")).toBe("Tournament mode requires exactly 2 players.");
  });

  it("translates dynamic validation messages via patterns", () => {
    setLocale("ru");
    expect(t("Player count is 4, so the design must have exactly 4 spawn zones.")).toBe("Игроков: 4, значит в дизайне должно быть ровно 4 стартовых зон.");
    expect(t("Spawn-1 has incomplete numeric settings.")).toBe("Spawn-1: заполнены не все числовые настройки.");
  });

  it("interpolates parameters", () => {
    setLocale("ru");
    expect(t("Saved {file}", { file: "map.oetd.json" })).toBe("Сохранено: map.oetd.json");
  });
});
