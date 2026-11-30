import { describe, expect, it } from "vitest";
import { designToTemplate } from "../../src/design/conversion";
import { TOURNAMENT_PLAYERS_MESSAGE } from "../../src/studio/messages";
import {
  allianceTeams,
  applyQuickStartFormat,
  buildQuickStartDesign,
  createQuickStartDraft,
  formatAlliances,
  quickStartErrors
} from "../../src/studio/quickStart";
import { resolveTournamentSchedule } from "../../src/tournament";

describe("quick start tournament", () => {
  it("refuses a tournament that is not exactly two players", () => {
    const draft = createQuickStartDraft();
    draft.victory = "tournament";
    draft.playerCount = 4;
    expect(quickStartErrors(draft).join(" ")).toContain(TOURNAMENT_PLAYERS_MESSAGE);
    expect(() => buildQuickStartDesign(draft)).toThrow(/2 игроков/);
  });

  it("writes per-round announce and battle-day arrays for two players", () => {
    const draft = createQuickStartDraft();
    draft.format = "tournament";
    draft.victory = "tournament";
    draft.playerCount = 2;
    draft.alliancesEnabled = false;
    draft.seed = 7;
    draft.tournament = {
      ...draft.tournament,
      enabled: true,
      pointsToWin: 2,
      scheduleMode: "rounds",
      rounds: [
        { announceDay: 5, daysToBattle: 4 },
        { announceDay: 12, daysToBattle: 4 },
        { announceDay: 19, daysToBattle: 4 }
      ]
    };
    const schedule = resolveTournamentSchedule(draft.tournament);
    expect(schedule.battleDays).toEqual([9, 16, 23]);
    expect(schedule.announceDays.map((day, index) => day + schedule.daysToBattle[index]!)).toEqual(schedule.battleDays);

    const design = buildQuickStartDesign(draft);
    const template = designToTemplate(design);
    const rules = template.gameRules?.winConditions;
    expect(design.playerCount).toBe(2);
    expect(template.displayWinCondition).toBe("win_condition_6");
    expect(rules?.tournament).toBe(true);
    expect(rules?.tournamentAnnounceDays).toEqual([5, 12, 19]);
    expect(rules?.tournamentDays).toEqual([4, 4, 4]);
    expect(rules?.tournamentAnnounceDays?.map((day, index) => day + (rules.tournamentDays?.[index] ?? 0))).toEqual([9, 16, 23]);
    const spawns = new Set(
      template.variants?.[0]?.zones
        ?.flatMap((zone) => zone.mainObjects ?? [])
        .map((object) => object.spawn)
        .filter((spawn) => typeof spawn === "string")
    );
    expect(spawns).toEqual(new Set(["Player1", "Player2"]));
  });

  it("records alliances in the description and keeps file hero limits", () => {
    const draft = createQuickStartDraft();
    draft.format = "classic";
    draft.playerCount = 4;
    draft.alliancesEnabled = true;
    draft.heroCountMin = 3;
    draft.heroCountMax = 8;
    draft.heroCountIncrement = 1;
    draft.seed = 3;
    expect(formatAlliances(allianceTeams(draft.playerCount, true), draft.playerCount)).toBe("Союзы: 1+2 против 3+4.");
    const design = buildQuickStartDesign(draft);
    expect(design.templateDescription).toContain("Союзы: 1+2 против 3+4.");
    const template = designToTemplate(design);
    expect(template.gameRules?.heroCountMin).toBe(3);
    expect(template.gameRules?.heroCountMax).toBe(8);
    expect(template.gameRules?.heroCountIncrement).toBe(1);
    expect(template.sizeX).toBe(draft.mapSize);
    expect(template.sizeZ).toBe(draft.mapSize);
  });

  it("restores players and hero limits when the format changes", () => {
    let draft = createQuickStartDraft();
    draft.playerCount = 6;
    draft.heroCountMin = 3;
    draft.heroCountMax = 8;
    draft.heroCountIncrement = 1;
    draft = applyQuickStartFormat(draft, "tournament");
    expect(draft.playerCount).toBe(2);
    expect(draft.alliancesEnabled).toBe(false);
    draft = applyQuickStartFormat(draft, "classic");
    expect(draft.playerCount).toBe(6);
    expect(draft.heroCountMin).toBe(3);
    draft = applyQuickStartFormat(draft, "singleHero");
    expect(draft.gameMode).toBe("SingleHero");
    expect(draft.heroCountMin).toBe(1);
    expect(draft.heroCountMax).toBe(1);
    expect(draft.heroCountIncrement).toBe(0);
    expect(draft.heroHireBan).toBe(true);
    draft = applyQuickStartFormat(draft, "classic");
    expect(draft.heroCountMin).toBe(3);
    expect(draft.heroCountMax).toBe(8);
    expect(draft.playerCount).toBe(6);
  });
});
