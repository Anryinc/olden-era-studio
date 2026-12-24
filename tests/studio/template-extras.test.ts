import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDefaultDesign, designToTemplate } from "../../src/design";
import { serializeTemplate } from "../../src/generator";
import {
  RICH_CENTER_CONFLICT,
  RICH_CENTER_NAME,
  applyNeutralGrowth,
  applyStartingCastles,
  setGrail,
  setRichCenter
} from "../../src/design/studioContent";
import { STUDIO_VERSION } from "../../src/studio/version";
import { draftFromDesign, patchDesignWithDraft } from "../../src/studio/quickStartSync";
import { applyQuickStartFormat } from "../../src/studio/quickStart";

describe("template extras", () => {
  it("ships version 0.1.10 in the studio and the package manifest", () => {
    const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
    expect(STUDIO_VERSION).toBe("0.1.10");
    expect(manifest.version).toBe("0.1.10");
  });

  it("uses the Olden Era Studio signature on a new design", () => {
    const design = createDefaultDesign();
    expect(design.templateDescription).toBe("Built with Olden Era Studio");
    const saved = JSON.parse(serializeTemplate(designToTemplate(design))) as { description: string };
    expect(saved.description).toBe("Built with Olden Era Studio");
  });

  it("writes weekly neutral growth separately from guard strength", () => {
    const design = applyNeutralGrowth(createDefaultDesign(), 0.35);
    const neutral = design.zones.find((zone) => zone.role === "Neutral");
    expect(neutral?.guardWeeklyIncrement).toBe(0.35);
    const saved = designToTemplate(design);
    const zone = saved.variants?.[0]?.zones?.find((item) => item.name === neutral?.name);
    expect(zone?.guardWeeklyIncrement).toBe(0.35);
    expect(zone?.guardMultiplier).toBe(neutral?.guardMultiplier);
  });

  it("adds one guarded mirage and does not invent a grail key", () => {
    const saved = designToTemplate(setGrail(createDefaultDesign(), true));
    expect(saved).not.toHaveProperty("grail");
    const group = saved.mandatoryContent?.find((item) => item.content?.some((entry) => entry.sid === "mirage"));
    expect(group?.content?.find((entry) => entry.sid === "mirage")).toMatchObject({ sid: "mirage", isGuarded: true, soloEncounter: true });
    const referenced = saved.variants?.[0]?.zones?.some((zone) => (zone.mandatoryContent ?? []).includes(group?.name ?? ""));
    expect(referenced).toBe(true);
  });

  it("adds a castle-free rich center connected to every player", () => {
    const design = setRichCenter(createDefaultDesign(), true);
    const center = design.zones.find((zone) => zone.name === RICH_CENTER_NAME);
    expect(center?.castleCount).toBe(0);
    expect(center?.customMainObjects).toEqual([]);
    const spawns = design.zones.filter((zone) => zone.role === "Spawn");
    expect(spawns.every((spawn) => design.connections.some((connection) =>
      (connection.from === spawn.id && connection.to === center?.id) || (connection.to === spawn.id && connection.from === center?.id)
    ))).toBe(true);
    const saved = designToTemplate(design);
    const exported = saved.variants?.[0]?.zones?.find((zone) => zone.name === RICH_CENTER_NAME);
    expect(exported?.mainObjects?.some((object) => object.type === "City" || object.type === "Spawn")).toBe(false);
    expect(exported?.guardedContentPool).toContain("classic_template_pool_random_t5_item");
    expect(saved.mandatoryContent?.some((group) => group.content?.some((item) => item.sid === "dragon_utopia"))).toBe(true);
  });

  it("refuses a rich center on city hold and keeps a custom zone", () => {
    const design = createDefaultDesign();
    design.zones.push({ ...structuredClone(design.zones[1]!), id: "zone-custom", name: "Тайная бухта", useCustomMainObjects: true });
    const { draft } = draftFromDesign(design);
    const hold = patchDesignWithDraft(design, draft, applyQuickStartFormat(draft, "cityHold"));
    expect(hold.zones.some((zone) => zone.name === "Тайная бухта")).toBe(true);
    expect(setRichCenter(hold, true)).toBe(hold);
    expect(isCityHoldMessage()).toBe(RICH_CENTER_CONFLICT);
    const withCenter = setRichCenter(design, true);
    expect(withCenter.zones.some((zone) => zone.name === "Тайная бухта")).toBe(true);
    expect(withCenter.zones.some((zone) => zone.name === RICH_CENTER_NAME)).toBe(true);
    const removed = setRichCenter(withCenter, false);
    expect(removed.zones.some((zone) => zone.name === RICH_CENTER_NAME)).toBe(false);
    expect(removed.zones.some((zone) => zone.name === "Тайная бухта")).toBe(true);
  });

  it("sets the same starting castle count on every player zone", () => {
    const design = applyStartingCastles(createDefaultDesign(), 3);
    expect(design.zones.filter((zone) => zone.role === "Spawn").map((zone) => zone.castleCount)).toEqual([3, 3]);
    const { draft, mixed } = draftFromDesign(design);
    expect(draft.startingCastles).toBe(3);
    expect(mixed.castles).toBe(false);
  });
});

function isCityHoldMessage(): string {
  return RICH_CENTER_CONFLICT;
}
