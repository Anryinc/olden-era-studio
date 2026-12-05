import type { DesignZone, TemplateDesign } from "@/design";
import { setZoneCastleCount } from "@/design/simpleSettings";
import {
  SINGLE_HERO_VICTORIES,
  applyQuickStartFormat,
  setSingleHeroVictory,
  type QuickStartDraft
} from "@/studio/quickStart";

/** Victory buttons on the classic screen. The file stores one victoryCondition, so these never combine. */
export type ClassicVictory = "classic" | "capitalHold" | "cityHold" | "guardian" | "finalBattle";

export type FlowKind = "classic" | "tournament";

export function flowKind(design: TemplateDesign): FlowKind {
  const end = design.gameEndConditions;
  if (design.tournamentRules.enabled || end.victoryCondition === "win_condition_6") return "tournament";
  return "classic";
}

/**
 * Which classic victory button is on.
 * Single-hero maps also set lostStartHero, so that flag alone is not «Гибель стража».
 * win_condition_2 (defeat all) and any stacked flags have no button: the UI shows them as mixed
 * and does not invent a combination.
 */
export function classicVictory(design: TemplateDesign): ClassicVictory | "mixed" {
  const end = design.gameEndConditions;
  const city = end.cityHold || end.victoryCondition === "win_condition_5";
  const capital = end.lostStartCity || end.victoryCondition === "win_condition_3";
  const finalBattle = design.gladiatorArenaRules.enabled || end.victoryCondition === "win_condition_4";
  const guardian = design.gameMode !== "SingleHero"
    && end.lostStartHero
    && end.victoryCondition === "win_condition_1"
    && !city
    && !capital
    && !finalBattle;
  const specials = [city, capital, finalBattle, guardian].filter(Boolean).length;
  if (end.victoryCondition === "win_condition_2" || end.victoryCondition === "win_condition_6") return "mixed";
  if (specials > 1) return "mixed";
  if (city) return "cityHold";
  if (capital) return "capitalHold";
  if (finalBattle) return "finalBattle";
  if (guardian) return "guardian";
  if (end.victoryCondition === "win_condition_1") return "classic";
  return "mixed";
}

export function draftWithClassicVictory(draft: QuickStartDraft, victory: ClassicVictory): QuickStartDraft {
  if (draft.format === "singleHero" || draft.gameMode === "SingleHero") {
    const kept = SINGLE_HERO_VICTORIES.includes(victory) ? victory : "classic";
    return setSingleHeroVictory({ ...draft, pickingFormat: false }, kept);
  }
  return applyQuickStartFormat({ ...draft, pickingFormat: false }, victory);
}

/** Start/max hero sliders. 1 and 1 with step 0 is the single-hero game mode; there is no third start button. */
export function draftWithHeroLimits(draft: QuickStartDraft, start: number, max: number, increment: number): QuickStartDraft {
  let safeStart = start;
  let safeMax = max;
  if (safeStart > safeMax) {
    if (safeStart !== draft.heroCountMin) safeMax = safeStart;
    else safeStart = safeMax;
  }
  const step = Math.max(0, Math.min(increment, safeMax - safeStart));
  const single = safeStart === 1 && safeMax === 1 && step === 0 && draft.victory !== "tournament";
  if (single) {
    const victory = SINGLE_HERO_VICTORIES.includes(draft.victory) ? draft.victory : "classic";
    return setSingleHeroVictory({ ...draft, pickingFormat: false }, victory);
  }
  return {
    ...draft,
    pickingFormat: false,
    format: draft.victory,
    gameMode: "Classic",
    heroCountMin: safeStart,
    heroCountMax: safeMax,
    heroCountIncrement: step,
    heroHireBan: false,
    heroesAside: null
  };
}

export function neutralCastleValue(design: TemplateDesign): { value: number; mixed: boolean } {
  const zones = design.zones.filter((zone) => zone.role === "Neutral" && zone.name !== "RichCenter");
  if (zones.length === 0) return { value: 0, mixed: false };
  const first = zones[0]!.castleCount;
  return { value: first, mixed: zones.some((zone) => zone.castleCount !== first) };
}

/** Writes a uniform castle count onto generated neutral zones. A renamed layout is left untouched. */
export function applyNeutralCastles(design: TemplateDesign, count: number): TemplateDesign {
  const next = structuredClone(design);
  for (const zone of next.zones) {
    if (zone.role === "Neutral" && zone.name !== "RichCenter") setZoneCastleCount(zone, count);
  }
  return next;
}

/**
 * Marks a zone as the city-hold target (holdCity / holdCityWinCon).
 * Custom main objects stay; the flag is stamped on the first City if one exists.
 * Returns null when a custom zone has no city to stamp, so the caller can disable the control.
 */
export function setZoneHoldCity(zone: DesignZone, on: boolean): DesignZone | null {
  if (zone.useCustomMainObjects) {
    const hasCity = zone.customMainObjects.some((object) => object.type === "City");
    if (on && !hasCity) return null;
    let stamped = false;
    return {
      ...zone,
      holdCity: on,
      customMainObjects: zone.customMainObjects.map((object) => {
        const copy = { ...object };
        delete copy.holdCityWinCon;
        if (on && !stamped && copy.type === "City") {
          copy.holdCityWinCon = true;
          stamped = true;
        }
        return copy;
      })
    };
  }
  return { ...zone, holdCity: on };
}

export function zoneCanHoldCity(zone: DesignZone): boolean {
  if (!zone.useCustomMainObjects) return true;
  return zone.customMainObjects.some((object) => object.type === "City");
}
