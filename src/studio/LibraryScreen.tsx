import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState, type JSX } from "react";
import { Button } from "@/components/ui/button";
import {
  formatHeroLimits,
  formatPlayers,
  formatSize,
  formatTournamentRounds,
  formatVictory,
  type TemplateLibraryFields
} from "@/studio/libraryFields";
import {
  DEFAULT_LIBRARY_QUERY,
  canDeleteLibraryRow,
  nextSort,
  queryLibraryRows,
  rowModeLabel,
  type LibraryQuery,
  type ModeFilter,
  type OriginFilter,
  type SortKey
} from "@/studio/libraryQuery";
import {
  CATEGORY_LABEL,
  formatFileCount,
  type LibraryCategory,
  type SteamScanStatus
} from "@/studio/libraryScan";

export interface LibraryRow {
  path: string;
  fileName: string;
  savedByApp: boolean;
  category: LibraryCategory;
  source: string;
  fields: TemplateLibraryFields | null;
  error: string | null;
  raw: unknown | null;
}

export interface LibraryFolderReport {
  label: string;
  path: string;
  present: boolean;
  found: number;
  groups: { folder: string; count: number }[];
  error: string | null;
}

export interface LibraryScanReport {
  steam: SteamScanStatus;
  detectedGameFolder: string | null;
  savedGameFolder: string | null;
  folders: LibraryFolderReport[];
}

const ORIGIN_FILTERS: Array<{ id: OriginFilter; label: string }> = [
  { id: "all", label: "Все" },
  { id: "mine", label: "Свои" },
  { id: "official", label: "Официальные" }
];

const MODE_FILTERS: Array<{ id: ModeFilter; label: string }> = [
  { id: "all", label: "Все режимы" },
  { id: "classic", label: "Классика" },
  { id: "tournament", label: "Турнир" }
];

const OFFICIAL_DELETE_HINT = "Официальные шаблоны игры нельзя удалить.";

export function LibraryScreen({
  rows,
  scan,
  loading,
  error,
  onRefresh,
  onOpen,
  onDelete,
  onOpenSettings
}: {
  rows: LibraryRow[];
  scan: LibraryScanReport;
  loading: boolean;
  error: string | null;
  onRefresh(): void;
  onOpen(row: LibraryRow): void;
  onDelete(row: LibraryRow): void;
  onOpenSettings(): void;
}): JSX.Element {
  const [query, setQuery] = useState<LibraryQuery>(DEFAULT_LIBRARY_QUERY);
  const visible = useMemo(() => queryLibraryRows(rows, query), [rows, query]);
  const playerOptions = useMemo(() => uniqueNumbers(rows.map((row) => row.fields?.players.length ?? 0).filter((count) => count > 0)), [rows]);
  const sizeOptions = useMemo(() => uniqueNumbers(rows.map((row) => row.fields?.sizeX ?? 0).filter((size) => size > 0)), [rows]);
  const gameMissing = !scan.folders.some((folder) => folder.label === "Папка шаблонов игры" && folder.present);
  const steamText = scan.steam === "detected"
    ? `Steam обнаружен${scan.detectedGameFolder ? `: ${scan.detectedGameFolder}` : ", папка игры в библиотеках Steam не сопоставлена"}.`
    : scan.steam === "missing"
      ? "Steam не обнаружен."
      : "Steam: проверка…";
  const savedText = scan.savedGameFolder
    ? `В настройках сохранена папка игры: ${scan.savedGameFolder}.`
    : "В настройках папка игры не сохранена — используется папка, найденная через Steam, если она есть.";

  function patch(next: Partial<LibraryQuery>): void {
    setQuery((current) => ({ ...current, ...next }));
  }

  function sortBy(sortKey: SortKey): void {
    setQuery((current) => ({ ...current, ...nextSort(current.sortKey, current.sortDir, sortKey) }));
  }

  return (
    <section className="lib" aria-label="Список игровых карт">
      <header className="lib__head">
        <div>
          <h1>Список игровых карт</h1>
          <p>Все найденные шаблоны .rmg.json: сохранённые приложением, официальные из папки игры и остальные из папки игры, данных игрока и дополнительных каталогов.</p>
          <p>{steamText} {savedText}</p>
          <ul className="lib__scan">
            {scan.folders.map((folder) => (
              <li key={`${folder.label}:${folder.path}`}>
                <strong>{folder.label}:</strong> {folder.path}
                {" — "}
                {folder.error
                  ? folder.error
                  : folder.present
                    ? formatFileCount(folder.found)
                    : "папка не найдена"}
                {folder.groups.length > 0 ? (
                  <span className="lib__path">
                    {folder.groups.map((group) => `${group.folder} — ${formatFileCount(group.count)}`).join("; ")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {gameMissing ? (
            <p className="lib__missing">
              Папка шаблонов игры не найдена, поэтому список может быть неполным.
              <Button type="button" size="sm" variant="gold" onClick={onOpenSettings}>Открыть настройки</Button>
            </p>
          ) : null}
        </div>
        <div className="lib__actions">
          <Button type="button" onClick={onRefresh} disabled={loading}>{loading ? "Обновление…" : "Обновить"}</Button>
        </div>
      </header>
      <div className="lib__filters">
        <label className="lib__search">
          <span className="sr-only">Поиск по названию</span>
          <input
            aria-label="Поиск по названию"
            placeholder="Поиск по названию"
            value={query.search}
            onChange={(event) => patch({ search: event.currentTarget.value })}
          />
        </label>
        <div className="lib__chips" role="group" aria-label="Фильтр источника">
          {ORIGIN_FILTERS.map((item) => {
            const count = item.id === "all" ? rows.length : rows.filter((row) => row.category === item.id).length;
            return (
              <Button key={item.id} type="button" size="sm" variant={query.origin === item.id ? "gold" : "ghost"} aria-pressed={query.origin === item.id} onClick={() => patch({ origin: item.id })}>
                {item.label} ({count})
              </Button>
            );
          })}
        </div>
        <div className="lib__chips" role="group" aria-label="Фильтр режима">
          {MODE_FILTERS.map((item) => (
            <Button key={item.id} type="button" size="sm" variant={query.mode === item.id ? "gold" : "ghost"} aria-pressed={query.mode === item.id} onClick={() => patch({ mode: item.id })}>
              {item.label}
            </Button>
          ))}
        </div>
        <label className="lib__select">
          <span>Игроки</span>
          <select aria-label="Фильтр игроков" value={query.players === "all" ? "all" : String(query.players)} onChange={(event) => patch({ players: event.currentTarget.value === "all" ? "all" : Number(event.currentTarget.value) })}>
            <option value="all">Все</option>
            {playerOptions.map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <label className="lib__select">
          <span>Размер</span>
          <select aria-label="Фильтр размера" value={query.size === "all" ? "all" : String(query.size)} onChange={(event) => patch({ size: event.currentTarget.value === "all" ? "all" : Number(event.currentTarget.value) })}>
            <option value="all">Все</option>
            {sizeOptions.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      {error ? <p className="qs__error" role="alert">{error}</p> : null}
      {visible.length === 0 && !loading ? (
        <p className="lib__empty">{rows.length === 0
          ? "Файлы .rmg.json не найдены. Сохраните шаблон или укажите папку игры и дополнительные каталоги в настройках."
          : "В этом фильтре ничего нет."}</p>
      ) : (
        <div className="lib__scroll">
          <table className="lib__table">
            <colgroup>
              <col className="lib__col-name" />
              <col className="lib__col-category" />
              <col className="lib__col-mode" />
              <col className="lib__col-size" />
              <col className="lib__col-players" />
              <col className="lib__col-count" />
              <col className="lib__col-count" />
              <col className="lib__col-heroes" />
              <col className="lib__col-victory" />
              <col className="lib__col-rounds" />
              <col className="lib__col-actions" />
            </colgroup>
            <thead>
              <tr>
                <SortHeader label="Название" sortKey="name" query={query} onSort={sortBy} />
                <SortHeader label="Источник" sortKey="source" query={query} onSort={sortBy} />
                <SortHeader label="Режим" sortKey="mode" query={query} onSort={sortBy} />
                <SortHeader label="Размер" sortKey="size" query={query} onSort={sortBy} />
                <SortHeader label="Игроки" sortKey="players" query={query} onSort={sortBy} />
                <th>Зоны</th>
                <th>Связи</th>
                <th title="Минимум, максимум, шаг и найм героев">Герои</th>
                <th>Победа</th>
                <th title="Раунды турнира: день объявления + дни до боя">Раунды</th>
                <th className="lib__row-actions" title="Редактировать и удалить">Действия</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const fields = row.fields;
                const name = fields?.name ?? row.fileName;
                const players = fields ? formatPlayers(fields.players) : "—";
                const heroes = fields ? formatHeroLimits(fields) : "—";
                const victory = fields ? formatVictory(fields) : "—";
                const rounds = fields ? formatTournamentRounds(fields.tournamentAnnounceDays, fields.tournamentDays) : "—";
                const mode = rowModeLabel(row);
                const size = fields ? formatSize(fields) : "—";
                const deletable = canDeleteLibraryRow(row);
                return (
                  <tr key={row.path}>
                    <td className="lib__name">
                      <strong title={name}>{name}</strong>
                      <span className="lib__path" title={row.source}>{row.source}</span>
                      {row.error ? <span className="lib__path" title={row.error}>{row.error}</span> : null}
                    </td>
                    <td title={CATEGORY_LABEL[row.category]}>{CATEGORY_LABEL[row.category]}</td>
                    <td title={mode}>{mode}</td>
                    <td title={size}>{size}</td>
                    <td title={players}>{players}</td>
                    <td>{fields?.zoneCount ?? "—"}</td>
                    <td>{fields?.connectionCount ?? "—"}</td>
                    <td title={heroes}>{heroes}</td>
                    <td title={victory}>{victory}</td>
                    <td title={rounds}>{rounds}</td>
                    <td className="lib__row-actions">
                      <Button type="button" size="icon" variant="primary" disabled={!row.raw} title="Редактировать" aria-label="Редактировать" onClick={() => onOpen(row)}><Pencil size={15} /></Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="danger"
                        disabled={!deletable}
                        title={deletable ? "Удалить" : OFFICIAL_DELETE_HINT}
                        aria-label={deletable ? "Удалить" : OFFICIAL_DELETE_HINT}
                        onClick={() => { if (deletable) onDelete(row); }}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SortHeader({
  label,
  sortKey,
  query,
  onSort
}: {
  label: string;
  sortKey: SortKey;
  query: LibraryQuery;
  onSort(sortKey: SortKey): void;
}): JSX.Element {
  const active = query.sortKey === sortKey;
  const arrow = active ? (query.sortDir === "asc" ? " ↑" : " ↓") : "";
  return (
    <th aria-sort={active ? (query.sortDir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="lib__sort" onClick={() => onSort(sortKey)}>
        {label}{arrow}
      </button>
    </th>
  );
}

function uniqueNumbers(values: number[]): number[] {
  return [...new Set(values)].sort((left, right) => left - right);
}
