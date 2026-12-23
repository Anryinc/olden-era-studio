import { describe, expect, it } from "vitest";
import { createDefaultDesign, type TemplateDesign } from "../../src/design";
import { legalMapSize, type QuickStartDraft, type QuickStartFormat } from "../../src/studio/quickStart";
import { applyQuickStartFormat } from "../../src/studio/quickStart";
import { draftFromDesign, patchDesignWithDraft } from "../../src/studio/quickStartSync";

const FORMATS: QuickStartFormat[] = ["classic", "singleHero", "capitalHold", "cityHold", "guardian", "finalBattle", "tournament"];

function apply(design: TemplateDesign, next: QuickStartDraft): TemplateDesign {
  return patchDesignWithDraft(design, draftFromDesign(design).draft, next);
}

function enter(format: QuickStartFormat): TemplateDesign {
  const design = createDefaultDesign();
  return apply(design, applyQuickStartFormat(draftFromDesign(design).draft, format));
}

describe("map size changes", () => {
  it("snaps a side to 96–512 in steps of 16", () => {
    expect(legalMapSize(200)).toBe(208);
    expect(legalMapSize(150)).toBe(144);
    expect(legalMapSize(100)).toBe(96);
    expect(legalMapSize(96)).toBe(96);
    expect(legalMapSize(256)).toBe(256);
    expect(legalMapSize(512)).toBe(512);
    expect(legalMapSize(513)).toBe(512);
    expect(legalMapSize(80)).toBe(96);
    expect(legalMapSize(Number.NaN)).toBe(128);
  });

  it("keeps every format on a legal square when the requested size is off the step", () => {
    const requested = [96, 100, 144, 150, 160, 200, 208, 256, 400, 511, 512];
    for (const format of FORMATS) {
      let design = enter(format);
      for (const size of requested) {
        design = apply(design, { ...draftFromDesign(design).draft, mapSize: size });
        const legal = legalMapSize(size);
        expect(design.mapWidth, format).toBe(legal);
        expect(design.mapHeight, format).toBe(legal);
        expect(design.zones.length, format).toBeGreaterThan(0);
        expect(design.zones.length, format).toBeLessThanOrEqual(32);
      }
    }
  });

  it("keeps a custom 16-step side in the draft so the next slider value can replace it", () => {
    let design = enter("classic");
    design = apply(design, { ...draftFromDesign(design).draft, mapSize: 192 });
    const draft = draftFromDesign(design).draft;
    expect(design.mapWidth).toBe(192);
    expect(draft.mapSize).toBe(192);
    expect(draftFromDesign(design).mixed.mapSize).toBe(true);
    design = apply(design, { ...draft, mapSize: 128 });
    expect(design.mapWidth).toBe(128);
    expect(design.mapHeight).toBe(128);
  });

  it("rebuilds a tournament with a rich center and keeps a manual zone count", () => {
    let design = enter("tournament");
    design = apply(design, { ...draftFromDesign(design).draft, richCenter: true });
    const withCenter = design.zones.length;
    design = apply(design, { ...draftFromDesign(design).draft, mapSize: 200 });
    expect(design.mapWidth).toBe(208);
    expect(design.zones.length).toBeGreaterThanOrEqual(withCenter);

    design = apply(design, { ...draftFromDesign(design).draft, nodeCountMode: "manual", nodeCount: design.zones.length });
    const manual = design.zones.length;
    design = apply(design, { ...draftFromDesign(design).draft, mapSize: 144 });
    expect(design.mapWidth).toBe(144);
    expect(design.zones.length).toBe(manual);
    expect(design.nodeCountMode).toBe("manual");
  });
});
