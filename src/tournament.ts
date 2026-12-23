import type { TournamentRound, TournamentRules } from "./types.ts";

/**
 * Tournament schedule helpers.
 *
 * The .rmg.json format stores two parallel arrays in gameRules.winConditions:
 *   tournamentAnnounceDays[i] – the day round i is announced,
 *   tournamentDays[i]         – how many days after the announcement the battle happens.
 * Battle i therefore happens on tournamentAnnounceDays[i] + tournamentDays[i].
 * Official templates (Sprint, Exodus, Exodus Classic) use 2 * pointsToWin - 1 rounds.
 */

/** Ranges used by official templates and by the original oldeneramaps.com UI (known to work in game). */
export const TOURNAMENT_TESTED_LIMITS = {
  firstTournamentDay: { min: 3, max: 60 },
  interval: { min: 3, max: 30 },
  pointsToWin: { min: 1, max: 10 },
  daysToBattle: { min: 3, max: 30 }
} as const;

/** Wider ranges this studio allows. Values outside the tested ranges trigger a warning. */
export const TOURNAMENT_LIMITS = {
  firstTournamentDay: { min: 2, max: 150 },
  interval: { min: 2, max: 60 },
  pointsToWin: { min: 1, max: 15 },
  announceDay: { min: 1, max: 250 },
  daysToBattle: { min: 1, max: 60 }
} as const;

export interface TournamentSchedule {
  announceDays: number[];
  daysToBattle: number[];
  battleDays: number[];
}

export interface TournamentPreset {
  id: string;
  label: string;
  description: string;
  pointsToWin: number;
  saveArmy: boolean;
  rounds: TournamentRound[];
}

/** Schedules copied verbatim from the official templates shipped with the game. */
export const TOURNAMENT_PRESETS: TournamentPreset[] = [
  {
    id: "sprint",
    label: "Sprint (официальный)",
    description: "Карта 112×112, до 2 побед. Бои на 9, 16 и 23 день (объявление за 4 дня).",
    pointsToWin: 2,
    saveArmy: true,
    rounds: [
      { announceDay: 5, daysToBattle: 4 },
      { announceDay: 12, daysToBattle: 4 },
      { announceDay: 19, daysToBattle: 4 }
    ]
  },
  {
    id: "exodus",
    label: "Exodus (официальный)",
    description: "Карта 128×128, до 2 побед. Бои на 10, 19 и 28 день — промежутки растут.",
    pointsToWin: 2,
    saveArmy: true,
    rounds: [
      { announceDay: 7, daysToBattle: 3 },
      { announceDay: 14, daysToBattle: 5 },
      { announceDay: 21, daysToBattle: 7 }
    ]
  },
  {
    id: "exodus-classic",
    label: "Exodus Classic (официальный)",
    description: "Карта 128×128, до 3 побед. Бои на 8, 15, 22, 29 и 36 день.",
    pointsToWin: 3,
    saveArmy: true,
    rounds: [
      { announceDay: 4, daysToBattle: 4 },
      { announceDay: 11, daysToBattle: 4 },
      { announceDay: 18, daysToBattle: 4 },
      { announceDay: 25, daysToBattle: 4 },
      { announceDay: 32, daysToBattle: 4 }
    ]
  }
];

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.trunc(Math.min(max, Math.max(min, value)));
}

export function tournamentRoundCount(pointsToWin: number): number {
  return clampInt(pointsToWin, TOURNAMENT_LIMITS.pointsToWin.min, TOURNAMENT_LIMITS.pointsToWin.max) * 2 - 1;
}

/** Schedule produced by the quick mode: first battle day + a fixed interval (same as the original generator). */
export function intervalSchedule(firstTournamentDay: number, interval: number, pointsToWin: number): TournamentSchedule {
  const first = clampInt(firstTournamentDay, TOURNAMENT_LIMITS.firstTournamentDay.min, TOURNAMENT_LIMITS.firstTournamentDay.max);
  const step = clampInt(interval, TOURNAMENT_LIMITS.interval.min, TOURNAMENT_LIMITS.interval.max);
  const roundCount = tournamentRoundCount(pointsToWin);
  const announceDays: number[] = [];
  const daysToBattle: number[] = [];
  const battleDays: number[] = [];
  let previousBattle = 0;
  for (let i = 0; i < roundCount; i++) {
    const announce = i === 0 ? 1 : previousBattle + 1;
    // Interval 1 would mean announcing on the battle day itself; keep at least one day between announce and battle.
    const offset = Math.max(1, i === 0 ? first - 1 : step - 1);
    announceDays.push(announce);
    daysToBattle.push(offset);
    previousBattle = announce + offset;
    battleDays.push(previousBattle);
  }
  return { announceDays, daysToBattle, battleDays };
}

/**
 * Keep the first round's announcement day. Every later round is announced on the day
 * after the previous battle, and its battle day stays put when that still leaves at least one day.
 */
export function withSequentialAnnounceDays(rounds: TournamentRound[]): TournamentRound[] {
  const next = rounds.map((round) => ({ ...round }));
  for (let index = 1; index < next.length; index++) {
    const previous = next[index - 1]!;
    const round = next[index]!;
    const previousBattle = previous.announceDay + previous.daysToBattle;
    const battle = round.announceDay + round.daysToBattle;
    const announceDay = clampInt(previousBattle + 1, TOURNAMENT_LIMITS.announceDay.min, TOURNAMENT_LIMITS.announceDay.max);
    round.announceDay = announceDay;
    round.daysToBattle = clampInt(Math.max(TOURNAMENT_LIMITS.daysToBattle.min, battle - announceDay), TOURNAMENT_LIMITS.daysToBattle.min, TOURNAMENT_LIMITS.daysToBattle.max);
  }
  return next;
}

/** Rounds normalized to exactly 2 * pointsToWin - 1 entries; missing rounds continue the last spacing. */
export function normalizeTournamentRounds(rounds: TournamentRound[] | undefined, pointsToWin: number, fallback?: TournamentSchedule): TournamentRound[] {
  const roundCount = tournamentRoundCount(pointsToWin);
  const source = (rounds ?? []).filter((round) => round && Number.isFinite(round.announceDay) && Number.isFinite(round.daysToBattle));
  const result: TournamentRound[] = [];
  for (let i = 0; i < roundCount; i++) {
    const existing = source[i];
    if (existing) {
      result.push({
        announceDay: clampInt(existing.announceDay, TOURNAMENT_LIMITS.announceDay.min, TOURNAMENT_LIMITS.announceDay.max),
        daysToBattle: clampInt(existing.daysToBattle, TOURNAMENT_LIMITS.daysToBattle.min, TOURNAMENT_LIMITS.daysToBattle.max)
      });
      continue;
    }
    if (fallback && fallback.announceDays[i] !== undefined && result.length === 0) {
      result.push({ announceDay: fallback.announceDays[i]!, daysToBattle: fallback.daysToBattle[i]! });
      continue;
    }
    const previous = result[i - 1];
    const beforePrevious = result[i - 2];
    if (!previous) {
      result.push({ announceDay: 1, daysToBattle: 13 });
      continue;
    }
    const previousBattle = previous.announceDay + previous.daysToBattle;
    const spacing = beforePrevious ? previous.announceDay - beforePrevious.announceDay : 7;
    result.push({
      announceDay: clampInt(Math.max(previousBattle + 1, previous.announceDay + spacing), TOURNAMENT_LIMITS.announceDay.min, TOURNAMENT_LIMITS.announceDay.max),
      daysToBattle: previous.daysToBattle
    });
  }
  return result;
}

/** Studio schedule: keep round 1, then announce each later round the day after the previous battle. */
export function withStudioTournamentSchedule(rules: TournamentRules): TournamentRules {
  if ((rules.scheduleMode ?? "interval") !== "rounds") return { ...rules };
  const rounds = withSequentialAnnounceDays(
    normalizeTournamentRounds(rules.rounds, rules.pointsToWin, intervalSchedule(rules.firstTournamentDay, rules.interval, rules.pointsToWin))
  );
  return { ...rules, scheduleMode: "rounds", rounds };
}

export function resolveTournamentSchedule(rules: TournamentRules): TournamentSchedule {
  if (rules.scheduleMode === "rounds") {
    const rounds = normalizeTournamentRounds(rules.rounds, rules.pointsToWin, intervalSchedule(rules.firstTournamentDay, rules.interval, rules.pointsToWin));
    return {
      announceDays: rounds.map((round) => round.announceDay),
      daysToBattle: rounds.map((round) => round.daysToBattle),
      battleDays: rounds.map((round) => round.announceDay + round.daysToBattle)
    };
  }
  return intervalSchedule(rules.firstTournamentDay, rules.interval, rules.pointsToWin);
}

export function scheduleToRounds(schedule: TournamentSchedule): TournamentRound[] {
  return schedule.announceDays.map((announceDay, index) => ({ announceDay, daysToBattle: schedule.daysToBattle[index]! }));
}

/** Infers the editable rules from the arrays of an imported template. */
export function rulesFromTemplateArrays(
  announceDays: number[] | undefined,
  daysToBattle: number[] | undefined,
  pointsToWin: number
): Pick<TournamentRules, "scheduleMode" | "rounds" | "firstTournamentDay" | "interval"> | undefined {
  if (!Array.isArray(daysToBattle) || daysToBattle.length === 0) return undefined;
  const rounds: TournamentRound[] = daysToBattle.map((days, index) => {
    const announce = announceDays?.[index];
    const fallbackAnnounce = index === 0 ? 1 : 0;
    return { announceDay: Number.isFinite(announce) ? announce! : fallbackAnnounce, daysToBattle: days };
  });
  // Without announce days the original exporter announced on day 1 and on the day after each battle.
  if (!Array.isArray(announceDays)) {
    let previousBattle = 0;
    rounds.forEach((round, index) => {
      round.announceDay = index === 0 ? 1 : previousBattle + 1;
      previousBattle = round.announceDay + round.daysToBattle;
    });
  }
  const firstTournamentDay = rounds[0]!.announceDay + rounds[0]!.daysToBattle;
  const interval = rounds.length > 1 ? (rounds[1]!.announceDay + rounds[1]!.daysToBattle) - firstTournamentDay : 7;
  const quick = intervalSchedule(firstTournamentDay, interval, pointsToWin);
  const representable = quick.announceDays.length === rounds.length
    && quick.announceDays.every((day, index) => day === rounds[index]!.announceDay && quick.daysToBattle[index] === rounds[index]!.daysToBattle);
  return { scheduleMode: representable ? "interval" : "rounds", rounds, firstTournamentDay, interval };
}

export interface TournamentCheck {
  errors: string[];
  warnings: string[];
}

/** Validation messages are written in Russian: this studio is Russian-first. */
export function checkTournamentRules(rules: TournamentRules, playerCount: number): TournamentCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (playerCount !== 2) {
    errors.push("Турнир работает только для 2 игроков: игра сводит в бою ровно двух героев, а формат шаблона не умеет задавать пары для 3+ игроков.");
  }
  const tested = TOURNAMENT_TESTED_LIMITS;
  if (rules.pointsToWin < tested.pointsToWin.min || rules.pointsToWin > tested.pointsToWin.max) {
    warnings.push(`Очков до победы: ${rules.pointsToWin}. Проверенный диапазон ${tested.pointsToWin.min}–${tested.pointsToWin.max}; другие значения в игре не тестировались.`);
  }
  const schedule = resolveTournamentSchedule(rules);
  if (rules.scheduleMode === "rounds") {
    for (let i = 1; i < schedule.battleDays.length; i++) {
      if (schedule.battleDays[i]! <= schedule.battleDays[i - 1]!) {
        errors.push(`Раунд ${i + 1}: день боя (${schedule.battleDays[i]}) должен быть позже боя раунда ${i} (${schedule.battleDays[i - 1]}).`);
      } else if (schedule.announceDays[i]! <= schedule.battleDays[i - 1]!) {
        warnings.push(`Раунд ${i + 1} объявляется (день ${schedule.announceDays[i]}) до или в день боя раунда ${i} (день ${schedule.battleDays[i - 1]}). В официальных шаблонах так не бывает — поведение не проверено.`);
      }
    }
    schedule.daysToBattle.forEach((days, index) => {
      if (days < tested.daysToBattle.min || days > tested.daysToBattle.max) {
        warnings.push(`Раунд ${index + 1}: ${days} дн. от объявления до боя. Проверенный диапазон ${tested.daysToBattle.min}–${tested.daysToBattle.max}; другие значения не тестировались.`);
      }
    });
  } else {
    if (rules.firstTournamentDay < tested.firstTournamentDay.min || rules.firstTournamentDay > tested.firstTournamentDay.max) {
      warnings.push(`Первый бой на ${rules.firstTournamentDay} день. Проверенный диапазон ${tested.firstTournamentDay.min}–${tested.firstTournamentDay.max}; другие значения не тестировались.`);
    }
    if (rules.interval < tested.interval.min || rules.interval > tested.interval.max) {
      warnings.push(`Интервал ${rules.interval} дн. Проверенный диапазон ${tested.interval.min}–${tested.interval.max}; другие значения не тестировались.`);
    }
  }
  const lastBattle = schedule.battleDays[schedule.battleDays.length - 1] ?? 0;
  if (lastBattle > 120) {
    warnings.push(`Последний возможный бой на ${lastBattle} день — очень длинный турнир, в игре не проверялся.`);
  }
  return { errors, warnings };
}
