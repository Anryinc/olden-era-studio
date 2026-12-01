// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { createDefaultDesign, designToTemplate, type DesignZone, type TemplateDesign } from "../../src/design";
import { serializeTemplate } from "../../src/generator";
import { automaticNodeCount } from "../../src/studio/nodeLayout";
import { applyQuickStartFormat, createQuickStartDraft } from "../../src/studio/quickStart";
import { applyNodeCount, draftFromDesign, patchDesignWithDraft } from "../../src/studio/quickStartSync";
import { normalizeRmgSavePath, previewPathFor, templateFileName } from "../../src/studio/steamPaths";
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

describe("template name and node count", () => {
  it("writes the generator name into the file name, the png stem and the json name", () => {
    const design = createDefaultDesign();
    design.templateName = "Бухта";
    const fileName = templateFileName(design.templateName);
    expect(fileName).toBe("Бухта.rmg.json");
    expect(previewPathFor(`C:\\Games\\map_templates\\${fileName}`)).toBe("C:\\Games\\map_templates\\Бухта.png");
    const saved = JSON.parse(serializeTemplate(designToTemplate(design))) as { name: string };
    expect(saved.name).toBe("Бухта");
    const { draft } = draftFromDesign(createDefaultDesign());
    const renamed = patchDesignWithDraft(createDefaultDesign(), draft, { ...draft, name: "Бухта" });
    expect(JSON.parse(serializeTemplate(designToTemplate(renamed))).name).toBe("Бухта");
  });

  it("keeps a generator file name when the Windows dialog rewrites the extension", () => {
    const suggested = templateFileName("Бухта");
    expect(normalizeRmgSavePath("C:\\Templates\\Бухта.rmg.json", suggested)).toBe("C:\\Templates\\Бухта.rmg.json");
    expect(normalizeRmgSavePath("C:\\Templates\\Бухта.json", suggested)).toBe("C:\\Templates\\Бухта.rmg.json");
    expect(normalizeRmgSavePath("C:\\Templates\\Бухта.rmg.json.json", suggested)).toBe("C:\\Templates\\Бухта.rmg.json");
    expect(normalizeRmgSavePath("C:\\Templates\\Бухта.rmg", suggested)).toBe("C:\\Templates\\Бухта.rmg.json");
    expect(normalizeRmgSavePath("C:\\Templates\\Другая карта.json", suggested)).toBe("C:\\Templates\\Другая карта.rmg.json");
    expect(normalizeRmgSavePath("/templates/Бухта.json", suggested)).toBe("/templates/Бухта.rmg.json");
  });

  it("picks a node count from the map size and never below the reserved zones", () => {
    expect(automaticNodeCount(96, 2, "classic")).toBe(6);
    expect(automaticNodeCount(112, 2, "classic")).toBe(8);
    expect(automaticNodeCount(128, 2, "classic")).toBe(10);
    expect(automaticNodeCount(160, 2, "classic")).toBe(12);
    expect(automaticNodeCount(208, 2, "classic")).toBe(16);
    expect(automaticNodeCount(256, 2, "classic")).toBe(20);
    expect(automaticNodeCount(96, 8, "classic")).toBe(8);
    expect(automaticNodeCount(96, 2, "cityHold")).toBe(6);
  });

  it("updates the node count from the map size and keeps a manual override", () => {
    const design = createDefaultDesign();
    design.nodeCountMode = "auto";
    design.templateName = "Бухта";
    const before = draftFromDesign(design).draft;
    const sized = patchDesignWithDraft(design, before, { ...before, mapSize: 96 });
    expect(sized.mapWidth).toBe(96);
    expect(sized.zones).toHaveLength(automaticNodeCount(96, design.playerCount, "classic"));
    expect(sized.templateName).toBe("Бухта");
    expect(sized.zones.some((zone) => zone.name === "Spawn-1")).toBe(true);

    const manualDraft = draftFromDesign(sized).draft;
    const manual = patchDesignWithDraft(sized, manualDraft, { ...manualDraft, nodeCountMode: "manual", nodeCount: 8 });
    expect(manual.zones).toHaveLength(8);
    expect(manual.nodeCountMode).toBe("manual");
    const held = patchDesignWithDraft(manual, draftFromDesign(manual).draft, { ...draftFromDesign(manual).draft, mapSize: 160 });
    expect(held.mapWidth).toBe(160);
    expect(held.zones).toHaveLength(8);

    const restored = patchDesignWithDraft(held, draftFromDesign(held).draft, { ...draftFromDesign(held).draft, nodeCountMode: "auto" });
    expect(restored.zones).toHaveLength(automaticNodeCount(160, restored.playerCount, "classic"));
    expect(restored.nodeCountMode).toBe("auto");
  });

  it("does not rebuild a custom topology when the node count would otherwise change", () => {
    const { design } = withCustomZone(createDefaultDesign());
    design.nodeCountMode = "auto";
    const { draft, mixed } = draftFromDesign(design);
    expect(mixed.nodes).toBe(true);
    const next = patchDesignWithDraft(design, draft, { ...draft, mapSize: 96, nodeCount: 8, nodeCountMode: "manual" });
    expect(next.zones.some((zone) => zone.name === "Тайная бухта" && zone.useCustomMainObjects)).toBe(true);
    expect(next.mapWidth).toBe(96);
  });

  it("applies the tournament format from the full editor onto a custom-size design", () => {
    const design = createDefaultDesign();
    design.nodeCountMode = "auto";
    design.mapWidth = 192;
    design.mapHeight = 192;
    const sized = applyNodeCount(design, automaticNodeCount(192, design.playerCount, "classic"), "auto");
    const before = draftFromDesign(sized).draft;
    const after = applyQuickStartFormat(before, "tournament");
    const next = patchDesignWithDraft(sized, before, { ...before, ...after });
    const read = draftFromDesign(next);
    expect({
      format: read.draft.format,
      mixed: read.mixed.format,
      players: next.playerCount,
      gameMode: next.gameMode,
      victory: next.gameEndConditions.victoryCondition,
      tournament: next.tournamentRules.enabled
    }).toEqual({
      format: "tournament",
      mixed: false,
      players: 2,
      gameMode: "Classic",
      victory: "win_condition_6",
      tournament: true
    });
  });

  it("keeps a recognizable format after a custom-size rebuild", () => {
    const design = createDefaultDesign();
    design.nodeCountMode = "auto";
    design.mapWidth = 192;
    design.mapHeight = 192;
    const rebuilt = applyNodeCount(design, automaticNodeCount(192, design.playerCount, "classic"), "auto");
    const read = draftFromDesign(rebuilt);
    expect({
      format: read.draft.format,
      mixed: read.mixed.format,
      gameMode: rebuilt.gameMode,
      victory: rebuilt.gameEndConditions.victoryCondition,
      tournament: rebuilt.tournamentRules.enabled,
      cityHold: rebuilt.gameEndConditions.cityHold,
      lostStartHero: rebuilt.gameEndConditions.lostStartHero,
      arena: rebuilt.gladiatorArenaRules.enabled
    }).toEqual({
      format: "classic",
      mixed: false,
      gameMode: "Classic",
      victory: "win_condition_1",
      tournament: false,
      cityHold: false,
      lostStartHero: false,
      arena: false
    });
  });

  it("rebuilds an automatic layout at a custom 16-step size", () => {
    const design = createDefaultDesign();
    design.nodeCountMode = "auto";
    design.mapWidth = 192;
    design.mapHeight = 192;
    const next = applyNodeCount(design, automaticNodeCount(192, design.playerCount, "classic"), "auto");
    expect(next.mapWidth).toBe(192);
    expect(next.mapHeight).toBe(192);
    expect(next.zones).toHaveLength(automaticNodeCount(192, design.playerCount, "classic"));
    expect(draftFromDesign(next).mixed.mapSize).toBe(true);
  });
});

describe("fresh wizard draft", () => {
  it("still builds from createQuickStartDraft", () => {
    expect(createQuickStartDraft().format).toBeNull();
  });
});
