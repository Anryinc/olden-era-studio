import type { GameRules, GeneratorSettings, WinConditions } from "../types.ts";
import { clamp, roundAway } from "./math.ts";
import { clampInt, resolveTournamentSchedule, TOURNAMENT_LIMITS } from "../tournament.ts";

export function buildGameRules(settings: GeneratorSettings, effectiveVictoryCondition: string): GameRules {
  return {
    heroCountMin: settings.heroSettings.heroCountMin - settings.heroSettings.heroCountIncrement,
    heroCountMax: settings.heroSettings.heroCountMax,
    heroCountIncrement: settings.heroSettings.heroCountIncrement,
    heroHireBan: settings.heroHireBan,
    encounterHoles: settings.encounterHoles,
    factionLawsExpModifier: percentToModifier(settings.factionLawsExpPercent),
    astrologyExpModifier: percentToModifier(settings.astrologyExpPercent),
    bonuses: [{ sid: "add_bonus_hero_stat", receiverSide: -1, receiverFilter: "all_heroes", parameters: ["movementBonus", `${Math.trunc(clamp(settings.movementBonus, -100, 100))}`] }],
    winConditions: buildAdvancedWinConditions(settings, effectiveVictoryCondition)
  };
}

function percentToModifier(percent: number): number {
  return roundAway(clamp(percent, 25, 200) / 100, 2);
}

function buildAdvancedWinConditions(settings: GeneratorSettings, effectiveVictoryCondition: string): WinConditions {
  const useLostStartCity = settings.gameEndConditions.lostStartCity || effectiveVictoryCondition === "win_condition_3";
  const useCityHold = settings.gameEndConditions.cityHold || effectiveVictoryCondition === "win_condition_5";
  const useGladiator = settings.gladiatorArenaRules.enabled || effectiveVictoryCondition === "win_condition_4";
  const useTournament = settings.tournamentRules.enabled || effectiveVictoryCondition === "win_condition_6";
  const winConditions: WinConditions = {
    classic: true,
    desertion: true,
    desertionDay: 3,
    desertionValue: 3000,
    heroLighting: true,
    heroLightingDay: 1,
    lostStartCity: useLostStartCity,
    lostStartCityDay: Math.trunc(clamp(settings.gameEndConditions.lostStartCityDay, 1, 30)),
    lostStartHero: settings.gameEndConditions.lostStartHero || useGladiator,
    cityHold: useCityHold,
    cityHoldDays: Math.trunc(clamp(settings.gameEndConditions.cityHoldDays, 1, 30))
  };

  if (useGladiator) {
    winConditions.gladiatorArena = true;
    winConditions.gladiatorArenaRegistrationStartWork = false;
    winConditions.gladiatorArenaRegistrationStartFight = true;
    winConditions.gladiatorArenaDaysDelayStart = Math.trunc(clamp(settings.gladiatorArenaRules.daysDelayStart, 1, 60));
    winConditions.gladiatorArenaCountDay = Math.trunc(clamp(settings.gladiatorArenaRules.countDay, 1, 30));
    winConditions.championSelectRule = "StartHero";
  }

  if (useTournament) {
    const pointsToWin = clampInt(settings.tournamentRules.pointsToWin, TOURNAMENT_LIMITS.pointsToWin.min, TOURNAMENT_LIMITS.pointsToWin.max);
    const schedule = resolveTournamentSchedule({ ...settings.tournamentRules, pointsToWin });
    const announceDays = schedule.announceDays;
    const battleOffsets = schedule.daysToBattle;
    winConditions.championSelectRule = "StartHero";
    winConditions.tournament = true;
    winConditions.tournamentSaveArmy = settings.tournamentRules.saveArmy;
    winConditions.tournamentAnnounceDays = announceDays;
    winConditions.tournamentDays = battleOffsets;
    winConditions.tournamentPointsToWin = pointsToWin;
  }

  return winConditions;
}
