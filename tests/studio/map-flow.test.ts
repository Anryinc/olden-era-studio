import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDefaultDesign, type DesignZone } from "../../src/design";
import { draftFromDesign, patchDesignWithDraft } from "../../src/studio/quickStartSync";
import { applyQuickStartFormat } from "../../src/studio/quickStart";
import {
  classicVictory,
  draftWithClassicVictory,
  draftWithHeroLimits,
  flowKind,
  setZoneHoldCity
} from "../../src/studio/mapFlowModel";
import type { TemplateDesign } from "../../src/design";
import type { QuickStartDraft } from "../../src/studio/quickStart";

function apply(design: TemplateDesign, next: QuickStartDraft): TemplateDesign {
  return patchDesignWithDraft(design, draftFromDesign(design).draft, next);
}

describe("map flow rules", () => {
  it("keeps classic victories mutually exclusive and falls back to a plain win", () => {
    let design = createDefaultDesign();
    design = apply(design, draftWithClassicVictory(draftFromDesign(design).draft, "cityHold"));
    expect(design.gameEndConditions.victoryCondition).toBe("win_condition_5");
    expect(design.gameEndConditions.cityHold).toBe(true);
    expect(hasRichCenterName(design)).toBe(false);

    design = apply(design, draftWithClassicVictory(draftFromDesign(design).draft, "capitalHold"));
    expect(design.gameEndConditions.victoryCondition).toBe("win_condition_3");
    expect(design.gameEndConditions.lostStartCity).toBe(true);
    expect(design.gameEndConditions.cityHold).toBe(false);
    expect(design.gladiatorArenaRules.enabled).toBe(false);
    expect(design.tournamentRules.enabled).toBe(false);
    expect(classicVictory(design)).toBe("capitalHold");

    design = apply(design, draftWithClassicVictory(draftFromDesign(design).draft, "classic"));
    expect(design.gameEndConditions.victoryCondition).toBe("win_condition_1");
    expect(design.gameEndConditions.lostStartCity).toBe(false);
    expect(classicVictory(design)).toBe("classic");
  });

  it("reflects a single-hero template on the start and max hero limits", () => {
    let design = createDefaultDesign();
    design = apply(design, draftWithHeroLimits(draftFromDesign(design).draft, 1, 1, 0));
    expect(design.gameMode).toBe("SingleHero");
    expect(design.heroHireBan).toBe(true);
    expect(design.heroSettings.heroCountMax).toBe(1);
    expect(design.heroSettings.heroCountIncrement).toBe(0);
    const draft = draftFromDesign(design).draft;
    expect(draft.heroCountMin).toBe(1);
    expect(draft.heroCountMax).toBe(1);
    expect(classicVictory(design)).toBe("classic");
  });

  it("locks a tournament to two players and does not add a second win condition", () => {
    let design = createDefaultDesign();
    design = apply(design, applyQuickStartFormat(draftFromDesign(design).draft, "tournament"));
    expect(flowKind(design)).toBe("tournament");
    expect(design.playerCount).toBe(2);
    expect(design.gameEndConditions.victoryCondition).toBe("win_condition_6");
    expect(design.gladiatorArenaRules.enabled).toBe(false);
    expect(design.tournamentRules.enabled).toBe(true);
  });

  it("stamps a city-hold target without dropping custom zone objects", () => {
    const zone = createDefaultDesign().zones[0]!;
    const custom: DesignZone = {
      ...zone,
      name: "Тайная бухта",
      useCustomMainObjects: true,
      customMainObjects: [{ type: "Dwelling" }, { type: "City", guardValue: 12 }]
    };
    const stamped = setZoneHoldCity(custom, true);
    expect(stamped?.holdCity).toBe(true);
    expect(stamped?.customMainObjects).toHaveLength(2);
    expect(stamped?.customMainObjects[0]).toEqual({ type: "Dwelling" });
    expect(stamped?.customMainObjects[1]?.holdCityWinCon).toBe(true);
    expect(stamped?.customMainObjects[1]?.guardValue).toBe(12);
    expect(setZoneHoldCity({ ...custom, customMainObjects: [{ type: "Dwelling" }] }, true)).toBeNull();
  });

  it("opens a maximized decorated window instead of fullscreen", () => {
    const config = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8")) as {
      version: string;
      app: {
        windows: Array<{
          fullscreen?: boolean;
          maximized?: boolean;
          decorations?: boolean;
          closable?: boolean;
          resizable?: boolean;
          minWidth?: number;
          minHeight?: number;
          dragDropEnabled?: boolean;
        }>;
      };
    };
    const windowConfig = config.app.windows[0];
    expect(config.version).toBe("0.1.12");
    expect(windowConfig?.fullscreen).toBe(false);
    expect(windowConfig?.maximized).toBe(true);
    expect(windowConfig?.decorations).toBe(true);
    expect(windowConfig?.closable).toBe(true);
    expect(windowConfig?.resizable).toBe(true);
    expect(windowConfig?.minWidth).toBeGreaterThanOrEqual(1100);
    expect(windowConfig?.minHeight).toBeGreaterThanOrEqual(700);
    expect(windowConfig?.dragDropEnabled).toBe(false);
    const rust = readFileSync(new URL("../../src-tauri/src/lib.rs", import.meta.url), "utf8");
    expect(rust).toContain("work_area()");
    expect(rust).toContain("constrain_window_to_work_area");
    expect(rust).toContain("Официальные шаблоны игры нельзя удалить.");
  });
});

function hasRichCenterName(design: TemplateDesign): boolean {
  return design.zones.some((zone) => zone.name === "RichCenter");
}
