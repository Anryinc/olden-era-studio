import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { diffTemplates } from "../../src/studio/compareTemplates";
import {
  extractLibraryFields,
  formatHeroLimits,
  formatPlayers,
  formatSize,
  formatTournamentRounds,
  formatVictory
} from "../../src/studio/libraryFields";
import { isOfficialTemplateFileName } from "../../src/studio/officialTemplateNames";

function readTemplate(name: string): unknown {
  const path = resolve(import.meta.dirname, "../../docs/reference/olden-era-rmg-templates", name);
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

describe("library fields from official templates", () => {
  it("extracts Sprint's mode, size, players, heroes and tournament rounds", () => {
    const fields = extractLibraryFields(readTemplate("Sprint.rmg.json"));
    expect(fields.name).toBe("Sprint");
    expect(fields.gameMode).toBe("SingleHero");
    expect(formatSize(fields)).toBe("112×112");
    expect(fields.players).toEqual([1, 2]);
    expect(formatPlayers(fields.players)).toBe("Player1, Player2");
    expect(fields.zoneCount).toBeGreaterThan(2);
    expect(fields.connectionCount).toBeGreaterThan(1);
    expect(fields.heroCountMin).toBe(1);
    expect(fields.heroCountMax).toBe(1);
    expect(fields.heroCountIncrement).toBe(1);
    expect(fields.heroHireBan).toBe(true);
    expect(formatHeroLimits(fields)).toContain("найм запрещён");
    expect(fields.displayWinCondition).toBe("win_condition_6");
    expect(formatVictory(fields)).toBe("Турнир");
    expect(fields.tournamentAnnounceDays).toEqual([5, 12, 19]);
    expect(fields.tournamentDays).toEqual([4, 4, 4]);
    expect(formatTournamentRounds(fields.tournamentAnnounceDays, fields.tournamentDays)).toBe("5+4=9, 12+4=16, 19+4=23");
    expect(isOfficialTemplateFileName("Sprint.rmg.json")).toBe(true);
    expect(isOfficialTemplateFileName("Моя карта.rmg.json")).toBe(false);
  });

  it("extracts City Hold from Jebus Cross", () => {
    const fields = extractLibraryFields(readTemplate("Jebus Cross.rmg.json"));
    expect(fields.gameMode).toBe("Classic");
    expect(fields.sizeX).toBe(160);
    expect(fields.sizeZ).toBe(160);
    expect(fields.displayWinCondition).toBe("win_condition_5");
    expect(fields.winConditions?.cityHold).toBe(true);
    expect(formatVictory(fields)).toBe("Удержание города");
    expect(fields.players.length).toBeGreaterThan(1);
  });
});

describe("template compare", () => {
  it("ignores key order and highlights changed fields", () => {
    const left = readTemplate("Sprint.rmg.json");
    expect(diffTemplates(left, JSON.parse(JSON.stringify(left)) as unknown)).toEqual([]);
    const reordered = { gameMode: "SingleHero", name: "Sprint" };
    expect(diffTemplates({ name: "Sprint", gameMode: "SingleHero" }, reordered)).toEqual([]);
    const diffs = diffTemplates({ name: "A", sizeX: 112, nested: { day: 1 } }, { name: "B", sizeX: 112, nested: { day: 2 } });
    expect(diffs).toEqual([
      { path: "name", left: "\"A\"", right: "\"B\"" },
      { path: "nested.day", left: "1", right: "2" }
    ]);
  });
});
