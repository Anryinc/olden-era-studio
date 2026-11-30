// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { createDefaultDesign, type DesignZone, type TemplateDesign } from "../../src/design";
import { createQuickStartDraft } from "../../src/studio/quickStart";
import { draftFromDesign, patchDesignWithDraft } from "../../src/studio/quickStartSync";
import { SimpleSettingsPanel } from "../../src/components/builder/SimpleSettingsPanel";
import { TooltipProvider } from "../../src/components/ui/radix";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(() => cleanup());

function withCustomZone(design: TemplateDesign): { design: TemplateDesign; zone: DesignZone } {
  const next = structuredClone(design);
  const zone: DesignZone = {
    ...structuredClone(next.zones.find((item) => item.role === "Neutral") ?? next.zones[0]!),
    id: "zone-custom",
    name: "Тайная бухта",
    role: "Neutral",
    useCustomMainObjects: true,
    customMainObjects: [],
    resourceDensityPercent: 37
  };
  next.zones.push(zone);
  return { design: next, zone };
}

describe("quick start design sync", () => {
  it("round-trips a design through the wizard draft without dropping custom zones", () => {
    const { design, zone } = withCustomZone(createDefaultDesign());
    const { draft } = draftFromDesign(design);
    const next = patchDesignWithDraft(design, draft, draft);
    const kept = next.zones.find((item) => item.id === zone.id);
    expect(kept?.name).toBe("Тайная бухта");
    expect(kept?.resourceDensityPercent).toBe(37);
    expect(kept?.useCustomMainObjects).toBe(true);
    expect(next.connections).toEqual(design.connections);
  });

  it("updates players, size, richness and victory from the wizard and keeps the custom zone", () => {
    const { design } = withCustomZone(createDefaultDesign());
    const { draft } = draftFromDesign(design);
    const edited = { ...draft, playerCount: 4, mapSize: 96, richness: "veryRich" as const, victory: "capitalHold" as const, format: "capitalHold" as const, holdDays: 10 };
    const next = patchDesignWithDraft(design, draft, edited);
    expect(next.playerCount).toBe(4);
    expect(next.zones.filter((zone) => zone.role === "Spawn")).toHaveLength(4);
    expect(next.mapWidth).toBe(96);
    expect(next.mapHeight).toBe(96);
    expect(next.simpleSettings?.resourcesPercent).toBe(190);
    expect(next.simpleSettings?.treasurePercent).toBe(190);
    expect(next.gameEndConditions.victoryCondition).toBe("win_condition_3");
    expect(next.gameEndConditions.lostStartCity).toBe(true);
    expect(next.gameEndConditions.lostStartCityDay).toBe(10);
    expect(next.zones.some((zone) => zone.name === "Тайная бухта" && zone.resourceDensityPercent === 37)).toBe(true);
  });

  it("reflects full-editor field changes back in the wizard draft", () => {
    const design = createDefaultDesign();
    design.playerCount = 6;
    design.mapWidth = 128;
    design.mapHeight = 128;
    design.simpleSettings = {
      resourcesPercent: 70,
      treasurePercent: 70,
      artifactTierShift: -1,
      artifactDensity: 1,
      zoneGuardPercent: 210,
      connectionGuardPercent: 210
    };
    design.gameEndConditions = { ...design.gameEndConditions, victoryCondition: "win_condition_5", cityHold: true, cityHoldDays: 14, lostStartCityDay: 14 };
    const { draft, mixed } = draftFromDesign(design);
    expect(draft.playerCount).toBe(6);
    expect(draft.mapSize).toBe(128);
    expect(draft.richness).toBe("poor");
    expect(draft.difficulty).toBe("expert");
    expect(draft.victory).toBe("cityHold");
    expect(draft.format).toBe("cityHold");
    expect(draft.holdDays).toBe(14);
    expect(mixed.mapSize).toBe(false);
    expect(mixed.richness).toBe(false);
  });

  it("marks a nonstandard map size as mixed instead of snapping the design", () => {
    const design = createDefaultDesign();
    design.mapWidth = 144;
    design.mapHeight = 180;
    const { draft, mixed } = draftFromDesign(design);
    expect(mixed.mapSize).toBe(true);
    const next = patchDesignWithDraft(design, draft, draft);
    expect(next.mapWidth).toBe(144);
    expect(next.mapHeight).toBe(180);
  });

  it("hides tournament player and hero controls that the simple editor cannot use", () => {
    const design = createDefaultDesign();
    design.playerCount = 2;
    design.tournamentRules = { ...design.tournamentRules, enabled: true };
    design.gameEndConditions = { ...design.gameEndConditions, victoryCondition: "win_condition_6" };
    const { draft } = draftFromDesign(design);
    expect(draft.format).toBe("tournament");
    expect(draft.victory).toBe("tournament");
    render(
      <TooltipProvider>
        <SimpleSettingsPanel
          design={design}
          updateDesign={() => undefined}
          onHero={() => undefined}
          onGlobal={() => undefined}
          onRebuildZones={() => false}
        />
      </TooltipProvider>
    );
    expect(screen.getByText("Игроков: 2 (турнир всегда на двоих)")).toBeTruthy();
    expect(screen.queryByText("Стартовый лимит героев")).toBeNull();
    expect(screen.queryByRole("slider", { name: /Игроков/ })).toBeNull();
    const single = createDefaultDesign();
    single.gameMode = "SingleHero";
    single.heroSettings = { heroCountMin: 1, heroCountMax: 1, heroCountIncrement: 0 };
    cleanup();
    render(
      <TooltipProvider>
        <SimpleSettingsPanel
          design={single}
          updateDesign={() => undefined}
          onHero={() => undefined}
          onGlobal={() => undefined}
          onRebuildZones={() => false}
        />
      </TooltipProvider>
    );
    expect(screen.getByText(/лимит зафиксирован как 1 \/ 1 \/ 0/)).toBeTruthy();
    expect(screen.queryByText("Стартовый лимит героев")).toBeNull();
  });
});

describe("fresh wizard draft", () => {
  it("still builds from createQuickStartDraft", () => {
    expect(createQuickStartDraft().format).toBeNull();
  });
});
