import { describe, expect, it } from "vitest";
import { designToTemplate } from "../../src/design";
import { createStudioDesign } from "../../src/studio/StudioApp";
import { designHeroCountMin, fileHeroCountMin, startSlotsFromDesign, startSlotsFromFile } from "../../src/studio/heroSlots";
import { draftFromDesign, patchDesignWithDraft } from "../../src/studio/quickStartSync";

describe("hero slots", () => {
  it("round-trips start slots through the file min for 0 to 4 starting castles", () => {
    for (const castles of [0, 1, 2, 3, 4]) {
      for (const increment of [0, 1, 2, 4]) {
        const startSlots = Math.max(4, castles * increment);
        const fileMin = fileHeroCountMin(startSlots, castles, increment);
        expect(startSlotsFromFile(fileMin, castles, increment)).toBe(startSlots);
        const designMin = designHeroCountMin(startSlots, castles, increment);
        expect(startSlotsFromDesign(designMin, increment, castles)).toBe(startSlots);
      }
    }
  });

  it("writes a classic start of 4 slots as file heroCountMin 3 with one castle and increment 1", () => {
    const design = createStudioDesign();
    const draft = draftFromDesign(design).draft;
    expect(draft.heroCountMin).toBe(4);
    expect(draft.heroCountIncrement).toBe(1);
    expect(draft.heroCountMax).toBe(10);
    const template = designToTemplate(design);
    expect(template.gameRules?.heroCountMin).toBe(3);
    expect(template.gameRules?.heroCountIncrement).toBe(1);
    expect(template.gameRules?.heroCountMax).toBe(10);
  });

  it("keeps 4 start slots when the player begins with two castles", () => {
    let design = createStudioDesign();
    const before = draftFromDesign(design).draft;
    design = patchDesignWithDraft(design, before, { ...before, startingCastles: 2, heroCountMin: 4, heroCountIncrement: 1, heroCountMax: 10 });
    expect(draftFromDesign(design).draft.heroCountMin).toBe(4);
    expect(designToTemplate(design).gameRules?.heroCountMin).toBe(2);
  });
});
