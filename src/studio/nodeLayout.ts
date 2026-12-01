import type { TemplateDesign } from "@/design";
import type { QuickStartVictory } from "@/studio/quickStart";

const STANDARD_ZONE_NAME = /^(Spawn|Neutral|Natural|Hub|TriangleHub)-\d+$|^Hub$|^RichCenter$/;

/** Zone graph the wizard can rebuild. A renamed zone or custom objects stay untouched. */
export function layoutIsSimple(design: TemplateDesign): boolean {
  if (design.zones.length === 0) return false;
  // Imported templates mark every zone useCustomMainObjects. A custom topology is a
  // zone whose name is not one of the generator's Spawn/Neutral/Natural/Hub names.
  return design.zones.every((zone) => STANDARD_ZONE_NAME.test(zone.name));
}

export function nodeVictory(design: TemplateDesign): QuickStartVictory {
  const end = design.gameEndConditions;
  if (design.tournamentRules.enabled || end.victoryCondition === "win_condition_6") return "tournament";
  if (end.cityHold || end.victoryCondition === "win_condition_5") return "cityHold";
  if (end.lostStartCity || end.victoryCondition === "win_condition_3") return "capitalHold";
  if (design.gladiatorArenaRules.enabled || end.victoryCondition === "win_condition_4") return "finalBattle";
  if (end.lostStartHero) return "guardian";
  return "classic";
}

/** Player starts, plus the hold hub when the format needs one. */
export function reservedNodeCount(playerCount: number, victory: QuickStartVictory): number {
  return Math.max(2, playerCount) + (victory === "cityHold" ? 1 : 0);
}

const NODES_BY_SIZE: Record<number, number> = {
  96: 6,
  112: 8,
  128: 10,
  160: 12,
  208: 16,
  256: 20
};

/** Total zone nodes for a map side while the count is still automatic. extraNodes reserves the rich center. */
export function automaticNodeCount(mapSize: number, playerCount: number, victory: QuickStartVictory, extraNodes = 0): number {
  const base = NODES_BY_SIZE[mapSize] ?? Math.min(32, Math.max(6, Math.round(mapSize / 14)));
  const floor = reservedNodeCount(playerCount, victory) + Math.max(0, extraNodes);
  return Math.min(32, Math.max(floor, base));
}
