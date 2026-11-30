import { describe, expect, it } from "vitest";
import { designToTemplate } from "../src/design/conversion";
import { createDefaultDesign } from "../src/design/model";
import { transformArtifactPools } from "../src/design/simpleSettings";

describe("Простые настройки", () => {
  it("leave the export untouched at default values", () => {
    const design = createDefaultDesign();
    const plain = designToTemplate(design);
    design.simpleSettings = { resourcesPercent: 100, treasurePercent: 100, artifactTierShift: 0, artifactDensity: 1, zoneGuardPercent: 100, connectionGuardPercent: 100 };
    expect(designToTemplate(design)).toEqual(plain);
  });

  it("scale zone fill, guards and connection guards on top of per-zone values", () => {
    const design = createDefaultDesign();
    const base = designToTemplate(design);
    design.simpleSettings = { resourcesPercent: 200, treasurePercent: 50, artifactTierShift: 0, artifactDensity: 1, zoneGuardPercent: 150, connectionGuardPercent: 0 };
    const scaled = designToTemplate(design);
    const baseZone = base.variants![0]!.zones![0]!;
    const zone = scaled.variants![0]!.zones![0]!;
    expect(zone.resourcesValue).toBe(Math.round(baseZone.resourcesValue! * 2));
    expect(zone.guardedContentValue).toBe(Math.round(baseZone.guardedContentValue! * 0.5));
    expect(zone.unguardedContentValue).toBe(Math.round(baseZone.unguardedContentValue! * 0.5));
    expect(zone.guardMultiplier).toBeCloseTo((baseZone.guardMultiplier ?? 1) * 1.5, 5);
    for (const connection of scaled.variants![0]!.connections!) expect(connection.guardValue ?? 0).toBe(0);
  });

  it("per-zone advanced settings still apply under the global multiplier", () => {
    const design = createDefaultDesign();
    design.simpleSettings = { resourcesPercent: 200, treasurePercent: 100, artifactTierShift: 0, artifactDensity: 1, zoneGuardPercent: 100, connectionGuardPercent: 100 };
    const before = designToTemplate(design).variants![0]!.zones![0]!.resourcesValue!;
    design.zones[0]!.resourceDensityPercent = 50;
    const after = designToTemplate(design).variants![0]!.zones![0]!.resourcesValue!;
    expect(after).toBeCloseTo(before / 2, -1);
  });

  it("shift artifact pool tiers within t1..t5 and control density", () => {
    const pool = ["classic_template_pool_random_t4_item", "classic_template_pool_random_t4_pandora", "classic_template_pool_random_t5_item"];
    expect(transformArtifactPools(pool, 1, 1)).toEqual(["classic_template_pool_random_t5_item", "classic_template_pool_random_t4_pandora"]);
    expect(transformArtifactPools(pool, -2, 1)).toEqual(["classic_template_pool_random_t2_item", "classic_template_pool_random_t3_item", "classic_template_pool_random_t4_pandora"]);
    expect(transformArtifactPools(pool, 0, 0)).toEqual(["classic_template_pool_random_t4_pandora"]);
    expect(transformArtifactPools(["classic_template_pool_random_unguarded_t2_item"], 0, 2)).toEqual(["classic_template_pool_random_unguarded_t2_item", "classic_template_pool_random_unguarded_t2_item"]);
  });
});
