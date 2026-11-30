import { useState, type JSX } from "react";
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

const FILTERS: Array<{ id: "all" | LibraryCategory; label: string }> = [
  { id: "all", label: "Все" },
  { id: "mine", label: "Мои" },
  { id: "official", label: "Официальные" },
  { id: "third", label: "Сторонние" }
];

export function LibraryScreen({
  rows,
  scan,
  loading,
  error,
  onRefresh,
  onOpen,
  onDelete,
  onCompare,
  onOpenSettings
}: {
  rows: LibraryRow[];
  scan: LibraryScanReport;
  loading: boolean;
  error: string | null;
  onRefresh(): void;
  onOpen(row: LibraryRow): void;
  onDelete(row: LibraryRow): void;
  onCompare(left: LibraryRow, right: LibraryRow): void;
  onOpenSettings(): void;
}): JSX.Element {
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const visible = filter === "all" ? rows : rows.filter((row) => row.category === filter);
  const chosen = visible.filter((row) => selected.includes(row.path));
  const gameMissing = !scan.folders.some((folder) => folder.label === "Папка шаблонов игры" && folder.present);
  const steamText = scan.steam === "detected"
    ? `Steam обнаружен${scan.detectedGameFolder ? `: ${scan.detectedGameFolder}` : ", папка игры в библиотеках Steam не сопоставлена"}.`
    : scan.steam === "missing"
      ? "Steam не обнаружен."
      : "Steam: проверка…";
  const savedText = scan.savedGameFolder
    ? `В настройках сохранена папка игры: ${scan.savedGameFolder}.`
    : "В настройках папка игры не сохранена — используется папка, найденная через Steam, если она есть.";

  function toggle(path: string): void {
    setSelected((current) => {
      if (current.includes(path)) return current.filter((item) => item !== path);
      if (current.length >= 2) return [current[1]!, path];
      return [...current, path];
    });
  }

  return (
    <section className="lib" aria-label="Библиотека шаблонов">
      <header className="lib__head">
        <div>
          <h1>Библиотека</h1>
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
          <Button type="button" variant="gold" disabled={chosen.length !== 2} onClick={() => onCompare(chosen[0]!, chosen[1]!)}>Сравнить</Button>
        </div>
      </header>
      <div className="lib__chips" role="group" aria-label="Фильтр категории">
        {FILTERS.map((item) => {
          const count = item.id === "all" ? rows.length : rows.filter((row) => row.category === item.id).length;
          return (
            <Button key={item.id} type="button" size="sm" variant={filter === item.id ? "gold" : "ghost"} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label} ({count})
            </Button>
          );
        })}
      </div>
      {error ? <p className="qs__error" role="alert">{error}</p> : null}
      {visible.length === 0 && !loading ? (
        <p className="lib__empty">{rows.length === 0
          ? "Файлы .rmg.json не найдены. Сохраните шаблон или укажите папку игры и дополнительные каталоги в настройках."
          : "В этом фильтре ничего нет."}</p>
      ) : (
        <div className="lib__scroll">
          <table className="lib__table">
            <thead>
              <tr>
                <th></th>
                <th>Название</th>
                <th>Категория</th>
                <th>Режим</th>
                <th>Размер</th>
                <th>Игроки</th>
                <th>Зоны</th>
                <th>Связи</th>
                <th>Герои min/max/шаг</th>
                <th>Победа</th>
                <th>Раунды турнира</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const fields = row.fields;
                return (
                  <tr key={row.path}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Выбрать ${row.fileName}`}
                        checked={selected.includes(row.path)}
                        onChange={() => toggle(row.path)}
                      />
                    </td>
                    <td>
                      <strong>{fields?.name ?? row.fileName}</strong>
                      <span className="lib__path">{row.source}</span>
                      {row.error ? <span className="lib__path">{row.error}</span> : null}
                    </td>
                    <td>{CATEGORY_LABEL[row.category]}</td>
                    <td>{fields?.gameMode ?? "—"}</td>
                    <td>{fields ? formatSize(fields) : "—"}</td>
                    <td>{fields ? formatPlayers(fields.players) : "—"}</td>
                    <td>{fields?.zoneCount ?? "—"}</td>
                    <td>{fields?.connectionCount ?? "—"}</td>
                    <td>{fields ? formatHeroLimits(fields) : "—"}</td>
                    <td>{fields ? formatVictory(fields) : "—"}</td>
                    <td>{fields ? formatTournamentRounds(fields.tournamentAnnounceDays, fields.tournamentDays) : "—"}</td>
                    <td className="lib__row-actions">
                      <Button type="button" size="sm" variant="primary" disabled={!row.raw} onClick={() => onOpen(row)}>Открыть</Button>
                      <Button type="button" size="sm" variant="danger" onClick={() => onDelete(row)}>Удалить</Button>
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
