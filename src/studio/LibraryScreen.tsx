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

export interface LibraryRow {
  path: string;
  fileName: string;
  savedByApp: boolean;
  fields: TemplateLibraryFields | null;
  error: string | null;
  raw: unknown | null;
}

export function LibraryScreen({
  rows,
  loading,
  error,
  onRefresh,
  onOpen,
  onDelete,
  onCompare
}: {
  rows: LibraryRow[];
  loading: boolean;
  error: string | null;
  onRefresh(): void;
  onOpen(row: LibraryRow): void;
  onDelete(row: LibraryRow): void;
  onCompare(left: LibraryRow, right: LibraryRow): void;
}): JSX.Element {
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = rows.filter((row) => selected.includes(row.path));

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
          <p>Шаблоны, сохранённые этим приложением, и файлы .rmg.json из папки шаблонов игры, если их имя не совпадает с официальным шаблоном.</p>
        </div>
        <div className="lib__actions">
          <Button type="button" onClick={onRefresh} disabled={loading}>{loading ? "Обновление…" : "Обновить"}</Button>
          <Button type="button" variant="gold" disabled={chosen.length !== 2} onClick={() => onCompare(chosen[0]!, chosen[1]!)}>Сравнить</Button>
        </div>
      </header>
      {error ? <p className="qs__error" role="alert">{error}</p> : null}
      {rows.length === 0 && !loading ? (
        <p className="lib__empty">Пока пусто. Соберите карту на стартовом экране и сохраните .rmg.json — она появится здесь.</p>
      ) : (
        <div className="lib__scroll">
          <table className="lib__table">
            <thead>
              <tr>
                <th></th>
                <th>Название</th>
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
              {rows.map((row) => {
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
                      <span className="lib__path">{row.savedByApp ? "сохранено приложением" : "папка игры"}</span>
                      {row.error ? <span className="lib__path">{row.error}</span> : null}
                    </td>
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
