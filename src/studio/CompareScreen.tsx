import { useMemo, useState, type JSX } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/form-controls";
import { diffTemplates } from "@/studio/compareTemplates";
import { formatHeroLimits, formatSize, formatTournamentRounds, formatVictory } from "@/studio/libraryFields";
import type { LibraryRow } from "@/studio/LibraryScreen";

function summaryLines(row: LibraryRow): Array<[string, string]> {
  const fields = row.fields;
  if (!fields) return [["Файл", row.error ?? "не прочитан"]];
  return [
    ["Название", fields.name],
    ["Режим", fields.gameMode],
    ["Размер", formatSize(fields)],
    ["Игроки", fields.players.length ? fields.players.join(", ") : "—"],
    ["Зоны", String(fields.zoneCount)],
    ["Связи", String(fields.connectionCount)],
    ["Герои", formatHeroLimits(fields)],
    ["Победа", formatVictory(fields)],
    ["Турнир", formatTournamentRounds(fields.tournamentAnnounceDays, fields.tournamentDays)]
  ];
}

export function CompareScreen({
  rows,
  leftPath,
  rightPath,
  onBack
}: {
  rows: LibraryRow[];
  leftPath: string;
  rightPath: string;
  onBack(): void;
}): JSX.Element {
  const [leftId, setLeftId] = useState(leftPath);
  const [rightId, setRightId] = useState(rightPath);
  const left = rows.find((row) => row.path === leftId) ?? null;
  const right = rows.find((row) => row.path === rightId) ?? null;
  const diffs = useMemo(() => {
    if (!left?.raw || !right?.raw) return [];
    return diffTemplates(left.raw, right.raw);
  }, [left, right]);
  const visible = diffs.slice(0, 250);

  return (
    <section className="cmp" aria-label="Сравнение шаблонов">
      <header className="lib__head">
        <div>
          <h1>Сравнение</h1>
          <p>Отличающиеся поля подсвечены. Порядок ключей в JSON не считается различием.</p>
        </div>
        <Button type="button" onClick={onBack}>К списку игровых карт</Button>
      </header>
      <div className="cmp__picks">
        <label>
          <span>Слева</span>
          <NativeSelect value={leftId} onChange={(event) => setLeftId(event.currentTarget.value)}>
            {rows.map((row) => <option key={row.path} value={row.path}>{row.fields?.name ?? row.fileName}</option>)}
          </NativeSelect>
        </label>
        <label>
          <span>Справа</span>
          <NativeSelect value={rightId} onChange={(event) => setRightId(event.currentTarget.value)}>
            {rows.map((row) => <option key={row.path} value={row.path}>{row.fields?.name ?? row.fileName}</option>)}
          </NativeSelect>
        </label>
      </div>
      {left && right ? (
        <div className="cmp__summary">
          <table>
            <thead>
              <tr><th>Поле</th><th>{left.fields?.name ?? left.fileName}</th><th>{right.fields?.name ?? right.fileName}</th></tr>
            </thead>
            <tbody>
              {summaryLines(left).map(([label, value], index) => {
                const other = summaryLines(right)[index]?.[1] ?? "";
                const changed = value !== other;
                return (
                  <tr key={label} className={changed ? "cmp__changed" : undefined}>
                    <th>{label}</th>
                    <td>{value}</td>
                    <td>{other}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <h2>Все отличающиеся поля {diffs.length > 0 ? `(${diffs.length})` : ""}</h2>
      {left?.raw && right?.raw && diffs.length === 0 ? <p className="lib__empty">Шаблоны совпадают.</p> : null}
      {visible.length > 0 ? (
        <div className="lib__scroll">
          <table className="lib__table">
            <thead>
              <tr><th>Путь</th><th>Слева</th><th>Справа</th></tr>
            </thead>
            <tbody>
              {visible.map((diff) => (
                <tr key={diff.path} className="cmp__changed">
                  <td><code>{diff.path}</code></td>
                  <td>{diff.left}</td>
                  <td>{diff.right}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {diffs.length > visible.length ? <p className="qs__note">Показаны первые {visible.length} из {diffs.length}.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
