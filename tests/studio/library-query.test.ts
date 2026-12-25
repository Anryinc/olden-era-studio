import { describe, expect, it } from "vitest";
import type { LibraryRow } from "../../src/studio/LibraryScreen";
import {
  canDeleteLibraryRow,
  filterLibraryRows,
  nextSort,
  queryLibraryRows,
  sortLibraryRows,
  DEFAULT_LIBRARY_QUERY
} from "../../src/studio/libraryQuery";

function row(partial: Partial<LibraryRow> & Pick<LibraryRow, "path" | "fileName" | "category">): LibraryRow {
  return {
    savedByApp: partial.category === "mine",
    source: partial.source ?? "templates",
    fields: partial.fields ?? {
      name: partial.fileName.replace(/\.rmg\.json$/i, ""),
      gameMode: "Classic",
      sizeX: 160,
      sizeZ: 160,
      players: [1, 2],
      zoneCount: 4,
      connectionCount: 4,
      heroCountMin: 4,
      heroCountMax: 8,
      heroCountIncrement: 1,
      heroHireBan: false,
      displayWinCondition: "win_condition_1",
      winConditions: { tournament: false },
      tournamentAnnounceDays: null,
      tournamentDays: null
    },
    error: null,
    raw: {},
    ...partial
  };
}

const rows: LibraryRow[] = [
  row({ path: "a", fileName: "Alpha.rmg.json", category: "mine", fields: { name: "Альфа", gameMode: "Classic", sizeX: 128, sizeZ: 128, players: [1, 2], zoneCount: 4, connectionCount: 3, heroCountMin: 4, heroCountMax: 8, heroCountIncrement: 1, heroHireBan: false, displayWinCondition: "win_condition_1", winConditions: { tournament: false }, tournamentAnnounceDays: null, tournamentDays: null } }),
  row({ path: "b", fileName: "Blitz.rmg.json", category: "official", fields: { name: "Blitz", gameMode: "Classic", sizeX: 160, sizeZ: 160, players: [1, 2, 3, 4], zoneCount: 8, connectionCount: 8, heroCountMin: 4, heroCountMax: 8, heroCountIncrement: 1, heroHireBan: false, displayWinCondition: "win_condition_1", winConditions: { tournament: false }, tournamentAnnounceDays: null, tournamentDays: null } }),
  row({ path: "c", fileName: "Cup.rmg.json", category: "third", fields: { name: "Кубок", gameMode: "SingleHero", sizeX: 96, sizeZ: 96, players: [1, 2], zoneCount: 3, connectionCount: 2, heroCountMin: 1, heroCountMax: 1, heroCountIncrement: 0, heroHireBan: true, displayWinCondition: "win_condition_6", winConditions: { tournament: true }, tournamentAnnounceDays: [1], tournamentDays: [1] } })
];

describe("library query", () => {
  it("filters by name, origin, mode, players and size", () => {
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, search: "аль" }).map((item) => item.fileName)).toEqual(["Alpha.rmg.json"]);
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, origin: "mine" }).map((item) => item.fileName)).toEqual(["Alpha.rmg.json"]);
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, origin: "official" }).map((item) => item.fileName)).toEqual(["Blitz.rmg.json"]);
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, mode: "tournament" }).map((item) => item.fileName)).toEqual(["Cup.rmg.json"]);
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, mode: "classic" }).map((item) => item.fileName)).toEqual(["Alpha.rmg.json", "Blitz.rmg.json"]);
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, players: 4 }).map((item) => item.fileName)).toEqual(["Blitz.rmg.json"]);
    expect(filterLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, size: 96 }).map((item) => item.fileName)).toEqual(["Cup.rmg.json"]);
  });

  it("sorts by name, size, players, mode and source", () => {
    expect(sortLibraryRows(rows, "name", "asc").map((item) => item.fields?.name)).toEqual(["Альфа", "Кубок", "Blitz"]);
    expect(sortLibraryRows(rows, "size", "desc").map((item) => item.fields?.sizeX)).toEqual([160, 128, 96]);
    expect(sortLibraryRows(rows, "players", "desc").map((item) => item.fields?.players.length)).toEqual([4, 2, 2]);
    expect(sortLibraryRows(rows, "mode", "asc").map((item) => item.fileName)[0]).toBe("Alpha.rmg.json");
    expect(sortLibraryRows(rows, "source", "asc").map((item) => item.category)).toEqual(["official", "mine", "third"]);
    expect(nextSort("name", "asc", "name")).toEqual({ sortKey: "name", sortDir: "desc" });
    expect(queryLibraryRows(rows, { ...DEFAULT_LIBRARY_QUERY, origin: "all", sortKey: "size", sortDir: "asc" }).map((item) => item.fileName)).toEqual(["Cup.rmg.json", "Alpha.rmg.json", "Blitz.rmg.json"]);
  });

  it("forbids deleting official maps and allows user maps", () => {
    expect(canDeleteLibraryRow({ category: "official" })).toBe(false);
    expect(canDeleteLibraryRow({ category: "mine" })).toBe(true);
    expect(canDeleteLibraryRow({ category: "third" })).toBe(true);
  });
});
