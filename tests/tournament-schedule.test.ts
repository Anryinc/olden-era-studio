import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { designToTemplate, templateToDesign } from "../src/design/conversion";
import { createDefaultDesign } from "../src/design/model";
import { validateDesign } from "../src/design/validation";
import { parseRmgTemplate } from "../src/types";
import { checkTournamentRules, intervalSchedule, normalizeTournamentRounds, resolveTournamentSchedule, TOURNAMENT_PRESETS } from "../src/tournament";

const officialDir = join(process.cwd(), "docs/reference/olden-era-rmg-templates");
const presetFiles: Record<string, string> = { sprint: "Sprint.rmg.json", exodus: "Exodus.rmg.json", "exodus-classic": "Exodus Classic.rmg.json" };

function officialWinConditions(fileName: string) {
  return parseRmgTemplate(readFileSync(join(officialDir, fileName), "utf8")).gameRules!.winConditions!;
}

function tournamentDesign() {
  const design = createDefaultDesign();
  design.gameEndConditions.victoryCondition = "win_condition_6";
  design.tournamentRules = { ...design.tournamentRules, enabled: true };
  return design;
}

describe("tournament schedule", () => {
  it("presets copy the official Sprint / Exodus / Exodus Classic schedules exactly", () => {
    for (const preset of TOURNAMENT_PRESETS) {
      const official = officialWinConditions(presetFiles[preset.id]!);
      expect(preset.pointsToWin, preset.id).toBe(official.tournamentPointsToWin);
      expect(preset.rounds.map((round) => round.announceDay), preset.id).toEqual(official.tournamentAnnounceDays);
      expect(preset.rounds.map((round) => round.daysToBattle), preset.id).toEqual(official.tournamentDays);
    }
  });

  it("writes per-round announce days and days-to-battle into the exported template", () => {
    const design = tournamentDesign();
    design.tournamentRules = { ...design.tournamentRules, pointsToWin: 2, scheduleMode: "rounds", rounds: [{ announceDay: 6, daysToBattle: 4 }, { announceDay: 13, daysToBattle: 6 }, { announceDay: 22, daysToBattle: 8 }] };
    const winConditions = designToTemplate(design).gameRules!.winConditions!;
    expect(winConditions.tournamentAnnounceDays).toEqual([6, 13, 22]);
    expect(winConditions.tournamentDays).toEqual([4, 6, 8]);
    expect(winConditions.tournamentPointsToWin).toBe(2);
  });

  it("quick mode keeps the original first-day + interval output", () => {
    expect(intervalSchedule(14, 7, 2)).toEqual({ announceDays: [1, 15, 22], daysToBattle: [13, 6, 6], battleDays: [14, 21, 28] });
  });

  it("allows wider ranges than the old 3–30 / 10-point clamps, with warnings", () => {
    const design = tournamentDesign();
    design.tournamentRules = { ...design.tournamentRules, firstTournamentDay: 70, interval: 40, pointsToWin: 12 };
    const exported = designToTemplate(design, { skipValidation: true }).gameRules!.winConditions!;
    expect(exported.tournamentPointsToWin).toBe(12);
    expect(exported.tournamentDays).toHaveLength(23);
    expect(exported.tournamentDays![0]).toBe(69);
    expect(exported.tournamentDays![1]).toBe(39);
    const check = checkTournamentRules(design.tournamentRules, 2);
    expect(check.errors).toEqual([]);
    expect(check.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it("imports official non-uniform schedules into per-round mode and exports them unchanged", () => {
    const design = templateToDesign(parseRmgTemplate(readFileSync(join(officialDir, "Exodus.rmg.json"), "utf8")));
    expect(design.tournamentRules.scheduleMode).toBe("rounds");
    const winConditions = designToTemplate(design, { skipValidation: true }).gameRules!.winConditions!;
    expect(winConditions.tournamentAnnounceDays).toEqual([7, 14, 21]);
    expect(winConditions.tournamentDays).toEqual([3, 5, 7]);
  });

  it("normalizes the round table to 2 * points - 1 rows", () => {
    const rounds = normalizeTournamentRounds([{ announceDay: 5, daysToBattle: 4 }, { announceDay: 12, daysToBattle: 4 }], 3);
    expect(rounds).toHaveLength(5);
    const schedule = resolveTournamentSchedule({ enabled: true, firstTournamentDay: 9, interval: 7, pointsToWin: 3, saveArmy: true, scheduleMode: "rounds", rounds });
    for (let i = 1; i < schedule.battleDays.length; i++) expect(schedule.battleDays[i]!).toBeGreaterThan(schedule.battleDays[i - 1]!);
  });

  it("rejects tournaments for anything other than exactly 2 players", () => {
    expect(checkTournamentRules({ enabled: true, firstTournamentDay: 14, interval: 7, pointsToWin: 2, saveArmy: true }, 4).errors).toHaveLength(1);
    const design = tournamentDesign();
    design.playerCount = 3;
    expect(validateDesign(design).errors.some((message) => message.includes("только для 2 игроков"))).toBe(true);
  });

  it("rejects per-round schedules whose battles are not in increasing order", () => {
    const check = checkTournamentRules({ enabled: true, firstTournamentDay: 14, interval: 7, pointsToWin: 2, saveArmy: true, scheduleMode: "rounds", rounds: [{ announceDay: 10, daysToBattle: 10 }, { announceDay: 12, daysToBattle: 4 }, { announceDay: 30, daysToBattle: 4 }] }, 2);
    expect(check.errors.length).toBe(1);
  });
});
