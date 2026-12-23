import { describe, expect, it } from "vitest";
import { designToTemplate } from "../../src/design/conversion";
import { buildQuickStartDesign, createQuickStartDraft } from "../../src/studio/quickStart";
import { withSequentialAnnounceDays, withStudioTournamentSchedule } from "../../src/tournament";

describe("tournament announcement days", () => {
  it("keeps the first announcement day and announces each later round the day after the previous battle", () => {
    const aligned = withSequentialAnnounceDays([
      { announceDay: 5, daysToBattle: 4 },
      { announceDay: 12, daysToBattle: 4 },
      { announceDay: 19, daysToBattle: 4 }
    ]);
    expect(aligned[0]).toEqual({ announceDay: 5, daysToBattle: 4 });
    expect(aligned[1]!.announceDay).toBe(aligned[0]!.announceDay + aligned[0]!.daysToBattle + 1);
    expect(aligned[2]!.announceDay).toBe(aligned[1]!.announceDay + aligned[1]!.daysToBattle + 1);
    expect(aligned.map((round) => round.announceDay + round.daysToBattle)).toEqual([9, 16, 23]);
  });

  it("writes sequential announcement days when the studio generates a tournament", () => {
    const draft = createQuickStartDraft();
    draft.format = "tournament";
    draft.victory = "tournament";
    draft.playerCount = 2;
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
    const scheduled = withStudioTournamentSchedule(draft.tournament);
    expect(scheduled.rounds?.map((round) => round.announceDay)).toEqual([5, 10, 17]);
    const rules = designToTemplate(buildQuickStartDesign(draft)).gameRules?.winConditions;
    expect(rules?.tournamentAnnounceDays).toEqual([5, 10, 17]);
    expect(rules?.tournamentDays).toEqual([4, 6, 6]);
    expect(rules?.tournamentAnnounceDays?.map((day, index) => day + (rules.tournamentDays?.[index] ?? 0))).toEqual([9, 16, 23]);
  });
});
