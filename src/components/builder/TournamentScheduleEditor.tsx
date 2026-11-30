import type { JSX } from "react";
import type { TournamentRound, TournamentRules } from "@/types";
import {
  checkTournamentRules,
  intervalSchedule,
  normalizeTournamentRounds,
  resolveTournamentSchedule,
  scheduleToRounds,
  TOURNAMENT_LIMITS,
  TOURNAMENT_PRESETS,
  TOURNAMENT_TESTED_LIMITS
} from "@/tournament";
import { Button } from "@/components/ui/button";
import { Field, HelpIcon, Input, SteppedValueSlider } from "@/components/ui/form-controls";
import { Alert, CheckField } from "@/components/builder/formHelpers";

/**
 * Tournament editor: quick mode ("первый бой + интервал") or a per-round table that writes
 * tournamentAnnounceDays[] and tournamentDays[] directly (battle i = announce[i] + days[i]).
 */
export function TournamentScheduleEditor({
  rules,
  playerCount,
  onChange,
  showEnableToggle = true
}: {
  rules: TournamentRules;
  playerCount: number;
  onChange(next: TournamentRules): void;
  showEnableToggle?: boolean;
}): JSX.Element {
  const twoPlayers = playerCount === 2;
  const mode = rules.scheduleMode ?? "interval";
  const schedule = resolveTournamentSchedule(rules);
  const check = checkTournamentRules(rules, playerCount);
  const rounds = mode === "rounds"
    ? normalizeTournamentRounds(rules.rounds, rules.pointsToWin, intervalSchedule(rules.firstTournamentDay, rules.interval, rules.pointsToWin))
    : scheduleToRounds(schedule);

  function update(patch: Partial<TournamentRules>): void {
    const next = { ...rules, ...patch };
    if (next.scheduleMode === "rounds") {
      next.rounds = normalizeTournamentRounds(next.rounds, next.pointsToWin, intervalSchedule(next.firstTournamentDay, next.interval, next.pointsToWin));
    }
    onChange(next);
  }

  function switchMode(nextMode: "interval" | "rounds"): void {
    if (nextMode === mode) return;
    if (nextMode === "rounds") {
      update({ scheduleMode: "rounds", rounds: scheduleToRounds(schedule) });
    } else {
      update({ scheduleMode: "interval", firstTournamentDay: schedule.battleDays[0] ?? rules.firstTournamentDay, interval: schedule.battleDays.length > 1 ? schedule.battleDays[1]! - schedule.battleDays[0]! : rules.interval });
    }
  }

  function updateRound(index: number, patch: Partial<TournamentRound> & { battleDay?: number }): void {
    const nextRounds = rounds.map((round) => ({ ...round }));
    const round = nextRounds[index]!;
    if (patch.announceDay !== undefined) round.announceDay = patch.announceDay;
    if (patch.daysToBattle !== undefined) round.daysToBattle = patch.daysToBattle;
    if (patch.battleDay !== undefined) round.daysToBattle = Math.max(TOURNAMENT_LIMITS.daysToBattle.min, patch.battleDay - round.announceDay);
    update({ scheduleMode: "rounds", rounds: nextRounds });
  }

  return (
    <div className="tournament-editor">
      {!twoPlayers ? (
        <Alert tone="warning">
          Турнир доступен только для карт на 2 игроков: игра сводит в бою ровно двух героев, а в формате шаблона нет способа задать пары для 3–4 игроков. Сейчас игроков: {playerCount}. Поставьте 2 игрока, чтобы включить турнир.
        </Alert>
      ) : null}
      <div className="checks template-settings-card__rule-checks">
        {showEnableToggle ? (
          <CheckField
            checked={rules.enabled && twoPlayers}
            onCheckedChange={(checked) => { if (twoPlayers || !checked) update({ enabled: checked }); }}
          >
            Включить турнир{twoPlayers ? "" : " (нужно ровно 2 игрока)"}
          </CheckField>
        ) : null}
        <CheckField checked={rules.saveArmy} onCheckedChange={(checked) => update({ saveArmy: checked })} help="Герои сохраняют армию после турнирного боя и выходят с ней в следующий раунд. Если выключить, армия после боя не переносится.">Армия сохраняется после турнирного боя</CheckField>
      </div>

      <div className="tournament-editor__presets" aria-label="Заготовки турниров">
        <span className="tournament-editor__label">Заготовки из официальных шаблонов:</span>
        {TOURNAMENT_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            size="sm"
            variant="blue"
            title={preset.description}
            onClick={() => onChange({ ...rules, pointsToWin: preset.pointsToWin, saveArmy: preset.saveArmy, scheduleMode: "rounds", rounds: preset.rounds.map((round) => ({ ...round })) })}
          >
            {preset.label}
          </Button>
        ))}
      </div>

      <div className="form-grid form-grid--two">
        <Field className="config-field" label="Очков до победы" help="Сколько побед в турнирных боях нужно для победы в игре." helpDetail={`Число раундов = 2 × очки − 1. Проверено в игре: ${TOURNAMENT_TESTED_LIMITS.pointsToWin.min}–${TOURNAMENT_TESTED_LIMITS.pointsToWin.max}.`}>
          <SteppedValueSlider min={TOURNAMENT_LIMITS.pointsToWin.min} max={TOURNAMENT_LIMITS.pointsToWin.max} value={rules.pointsToWin} onChange={(event) => update({ pointsToWin: Number(event.currentTarget.value) })} defaultValue={2} badgeColor="gold" />
        </Field>
        <Field label="Режим расписания" help="Быстрый режим: первый бой + одинаковый интервал. По раундам: свой день для каждого боя.">
          <div className="segmented" role="radiogroup" aria-label="Режим расписания">
            <Button type="button" size="sm" variant={mode === "interval" ? "primary" : "ghost"} aria-pressed={mode === "interval"} onClick={() => switchMode("interval")}>Первый бой + интервал</Button>
            <Button type="button" size="sm" variant={mode === "rounds" ? "primary" : "ghost"} aria-pressed={mode === "rounds"} onClick={() => switchMode("rounds")}>По раундам</Button>
          </div>
        </Field>
      </div>

      {mode === "interval" ? (
        <div className="form-grid form-grid--two">
          <Field className="config-field" label="День первого боя" help="В какой день произойдёт первый турнирный бой." helpDetail={`Проверено в игре: ${TOURNAMENT_TESTED_LIMITS.firstTournamentDay.min}–${TOURNAMENT_TESTED_LIMITS.firstTournamentDay.max}. Разрешено ${TOURNAMENT_LIMITS.firstTournamentDay.min}–${TOURNAMENT_LIMITS.firstTournamentDay.max}.`}>
            <SteppedValueSlider min={TOURNAMENT_LIMITS.firstTournamentDay.min} max={TOURNAMENT_LIMITS.firstTournamentDay.max} value={rules.firstTournamentDay} onChange={(event) => update({ firstTournamentDay: Number(event.currentTarget.value) })} defaultValue={14} badgeColor="gold" />
          </Field>
          <Field className="config-field" label="Интервал между боями (дней)" help="Сколько дней проходит между следующими боями." helpDetail={`Проверено в игре: ${TOURNAMENT_TESTED_LIMITS.interval.min}–${TOURNAMENT_TESTED_LIMITS.interval.max}. Разрешено ${TOURNAMENT_LIMITS.interval.min}–${TOURNAMENT_LIMITS.interval.max}.`}>
            <SteppedValueSlider min={TOURNAMENT_LIMITS.interval.min} max={TOURNAMENT_LIMITS.interval.max} value={rules.interval} onChange={(event) => update({ interval: Number(event.currentTarget.value) })} defaultValue={7} badgeColor="gold" />
          </Field>
        </div>
      ) : null}

      <table className="tournament-editor__table">
        <thead>
          <tr>
            <th><span className="rmg__label">Раунд <HelpIcon tooltip="Номер боя в серии. Всего раундов 2 × очки до победы − 1. Это не число игроков." /></span></th>
            <th><span className="rmg__label">День объявления <HelpIcon tooltip="День, когда игра объявляет следующий бой. В файле это tournamentAnnounceDays[i]." /></span></th>
            <th><span className="rmg__label">Дней до боя <HelpIcon tooltip="Сколько дней после объявления длится подготовка. В файле это tournamentDays[i]." /></span></th>
            <th><span className="rmg__label">День боя <HelpIcon tooltip="День самого боя: день объявления плюс дни до боя." /></span></th>
          </tr>
        </thead>
        <tbody>
          {rounds.map((round, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>
                <Input type="number" aria-label={`Раунд ${index + 1}: день объявления`} min={TOURNAMENT_LIMITS.announceDay.min} max={TOURNAMENT_LIMITS.announceDay.max} disabled={mode !== "rounds"} value={round.announceDay} onChange={(event) => updateRound(index, { announceDay: Number(event.currentTarget.value) })} />
              </td>
              <td>
                <Input type="number" aria-label={`Раунд ${index + 1}: дней до боя`} min={TOURNAMENT_LIMITS.daysToBattle.min} max={TOURNAMENT_LIMITS.daysToBattle.max} disabled={mode !== "rounds"} value={round.daysToBattle} onChange={(event) => updateRound(index, { daysToBattle: Number(event.currentTarget.value) })} />
              </td>
              <td>
                <Input type="number" aria-label={`Раунд ${index + 1}: день боя`} min={round.announceDay + 1} disabled={mode !== "rounds"} value={round.announceDay + round.daysToBattle} onChange={(event) => updateRound(index, { battleDay: Number(event.currentTarget.value) })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="reference-note">
        Бои: {schedule.battleDays.join(", ")} день. Раунд может не понадобиться, если кто-то наберёт {rules.pointsToWin} {pluralPoints(rules.pointsToWin)} раньше.
        {mode === "interval" ? " Чтобы задать свой день для каждого боя, переключитесь в режим «По раундам»." : ""}
      </p>
      {check.errors.map((message) => <Alert key={message} tone="danger">{message}</Alert>)}
      {check.warnings.map((message) => <Alert key={message} tone="warning">{message}</Alert>)}
    </div>
  );
}

function pluralPoints(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "очко";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "очка";
  return "очков";
}
