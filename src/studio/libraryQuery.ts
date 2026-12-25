import type { LibraryRow } from "@/studio/LibraryScreen";
import { CATEGORY_LABEL } from "@/studio/libraryScan";

export type OriginFilter = "all" | "mine" | "official";
export type ModeFilter = "all" | "classic" | "tournament";
export type SortKey = "name" | "size" | "players" | "mode" | "source";
export type SortDir = "asc" | "desc";

export interface LibraryQuery {
  search: string;
  origin: OriginFilter;
  mode: ModeFilter;
  players: number | "all";
  size: number | "all";
  sortKey: SortKey;
  sortDir: SortDir;
}

export const DEFAULT_LIBRARY_QUERY: LibraryQuery = {
  search: "",
  origin: "all",
  mode: "all",
  players: "all",
  size: "all",
  sortKey: "name",
  sortDir: "asc"
};

export function isTournamentRow(row: LibraryRow): boolean {
  const fields = row.fields;
  if (!fields) return false;
  if (fields.displayWinCondition === "win_condition_6") return true;
  if (fields.winConditions?.tournament === true) return true;
  return /tournament|турнир/i.test(fields.gameMode);
}

export function rowModeLabel(row: LibraryRow): string {
  if (!row.fields) return "—";
  return isTournamentRow(row) ? "Турнир" : "Классика";
}

export function canDeleteLibraryRow(row: Pick<LibraryRow, "category">): boolean {
  return row.category !== "official";
}

export function filterLibraryRows(rows: readonly LibraryRow[], query: LibraryQuery): LibraryRow[] {
  const needle = query.search.trim().toLowerCase();
  return rows.filter((row) => {
    if (query.origin === "mine" && row.category !== "mine") return false;
    if (query.origin === "official" && row.category !== "official") return false;
    if (query.mode === "tournament" && !isTournamentRow(row)) return false;
    if (query.mode === "classic" && isTournamentRow(row)) return false;
    if (query.players !== "all" && (row.fields?.players.length ?? 0) !== query.players) return false;
    if (query.size !== "all" && row.fields?.sizeX !== query.size) return false;
    if (!needle) return true;
    const name = (row.fields?.name ?? row.fileName).toLowerCase();
    return name.includes(needle) || row.fileName.toLowerCase().includes(needle);
  });
}

export function sortLibraryRows(rows: readonly LibraryRow[], sortKey: SortKey, sortDir: SortDir): LibraryRow[] {
  const direction = sortDir === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => direction * compareRows(left, right, sortKey));
}

export function queryLibraryRows(rows: readonly LibraryRow[], query: LibraryQuery): LibraryRow[] {
  return sortLibraryRows(filterLibraryRows(rows, query), query.sortKey, query.sortDir);
}

export function nextSort(currentKey: SortKey, currentDir: SortDir, nextKey: SortKey): { sortKey: SortKey; sortDir: SortDir } {
  if (currentKey !== nextKey) return { sortKey: nextKey, sortDir: "asc" };
  return { sortKey: nextKey, sortDir: currentDir === "asc" ? "desc" : "asc" };
}

function compareRows(left: LibraryRow, right: LibraryRow, sortKey: SortKey): number {
  if (sortKey === "size") return (left.fields?.sizeX ?? -1) - (right.fields?.sizeX ?? -1);
  if (sortKey === "players") return (left.fields?.players.length ?? -1) - (right.fields?.players.length ?? -1);
  if (sortKey === "mode") return rowModeLabel(left).localeCompare(rowModeLabel(right), "ru");
  if (sortKey === "source") return CATEGORY_LABEL[left.category].localeCompare(CATEGORY_LABEL[right.category], "ru");
  const leftName = left.fields?.name ?? left.fileName;
  const rightName = right.fields?.name ?? right.fileName;
  return leftName.localeCompare(rightName, "ru");
}
