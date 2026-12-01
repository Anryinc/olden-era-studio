import { createZone, type DesignZone, type TemplateDesign } from "@/design/model";
import { setZoneCastleCount } from "@/design/simpleSettings";
import { centerLayoutName } from "@/generator/math";
import type { ContentItem, MandatoryContentGroup, Zone } from "@/types";

export const RICH_CENTER_NAME = "RichCenter";
export const GRAIL_GROUP = "mandatory_content_grail";
export const RICH_CENTER_GROUP = "mandatory_content_rich_center";
export const RICH_CENTER_CONFLICT = "Удержание города уже занимает центр под город. Богатый центр с ним не совмещается.";

const GRAIL_ITEM: ContentItem = { sid: "mirage", isGuarded: true, soloEncounter: true };

const RICH_BUILDINGS: ContentItem[] = [
  { sid: "dragon_utopia", variant: 1, isGuarded: true },
  { sid: "mystical_tower", isGuarded: true },
  { sid: "research_laboratory", variant: 1, isGuarded: true },
  { sid: "pandora_box" },
  { sid: "tree_of_abundance" }
];

const RICH_ARTIFACT_POOLS = [
  "classic_template_pool_random_t5_item",
  "classic_template_pool_random_t5_item",
  "classic_template_pool_random_t5_item",
  "classic_template_pool_random_t5_pandora",
  "classic_template_pool_random_t5_hire",
  "classic_template_pool_random_t5_unit_bank",
  "classic_template_pool_random_t5_stat",
  "classic_template_pool_random_t5_magic"
];

export function isCityHoldDesign(design: TemplateDesign): boolean {
  return design.gameEndConditions.cityHold || design.gameEndConditions.victoryCondition === "win_condition_5";
}

export function hasRichCenter(design: TemplateDesign): boolean {
  return design.zones.some((zone) => zone.name === RICH_CENTER_NAME);
}

export function startingCastleCount(design: TemplateDesign): number | "mixed" {
  const values = design.zones.filter((zone) => zone.role === "Spawn").map((zone) => zone.castleCount);
  if (values.length === 0) return 1;
  return values.every((value) => value === values[0]) ? values[0]! : "mixed";
}

export function applyStartingCastles(design: TemplateDesign, count: number): TemplateDesign {
  const next = structuredClone(design);
  const clamped = Math.min(4, Math.max(0, Math.round(count)));
  for (const zone of next.zones) {
    if (zone.role === "Spawn") setZoneCastleCount(zone, clamped);
  }
  return next;
}

export function neutralGrowthValue(design: TemplateDesign): number | "mixed" {
  const values = design.zones
    .filter((zone) => zone.role === "Neutral" && zone.name !== RICH_CENTER_NAME)
    .map((zone) => Math.round(zone.guardWeeklyIncrement * 20) / 20);
  if (values.length === 0) return design.neutralGrowth ?? 0.15;
  return values.every((value) => value === values[0]) ? values[0]! : "mixed";
}

export function applyNeutralGrowth(design: TemplateDesign, value: number): TemplateDesign {
  const next = structuredClone(design);
  const clamped = Math.min(0.5, Math.max(0, Math.round(value * 20) / 20));
  next.neutralGrowth = clamped;
  for (const zone of next.zones) {
    if (zone.role !== "Neutral" || zone.name === RICH_CENTER_NAME) continue;
    zone.guardWeeklyIncrement = clamped;
    if (zone.useCustomMainObjects) {
      for (const object of zone.customMainObjects) {
        if (typeof object.guardWeeklyIncrement === "number") object.guardWeeklyIncrement = clamped;
      }
    }
  }
  return next;
}

export function groupsHaveMirage(groups: readonly MandatoryContentGroup[] | undefined): boolean {
  return (groups ?? []).some((group) => itemsHaveMirage(group.content));
}

export function setGrail(design: TemplateDesign, enabled: boolean): TemplateDesign {
  const next = structuredClone(design);
  next.includeGrail = enabled;
  if (!enabled) {
    next.mandatoryContent = stripMirageGroups(next.mandatoryContent);
    for (const zone of next.zones) {
      zone.mandatoryContent = zone.mandatoryContent.filter((name) => name !== GRAIL_GROUP);
    }
  }
  return next;
}

/** Adds or removes the shared rich center. A city-hold hub is left unchanged. */
export function setRichCenter(design: TemplateDesign, enabled: boolean): TemplateDesign {
  if (enabled && isCityHoldDesign(design)) return design;
  const next = structuredClone(design);
  const existing = next.zones.find((zone) => zone.name === RICH_CENTER_NAME);
  if (!enabled) {
    if (!existing) return next;
    next.zones = next.zones.filter((zone) => zone.id !== existing.id);
    next.connections = next.connections.filter((connection) => connection.from !== existing.id && connection.to !== existing.id);
    return next;
  }
  if (existing) return next;
  const zone = richCenterZone();
  next.zones.push(zone);
  for (const spawn of next.zones.filter((item) => item.role === "Spawn")) {
    next.connections.push({
      id: `conn-rich-${spawn.id}`,
      name: `Rich-Path-${spawn.name}`,
      from: spawn.id,
      to: zone.id,
      type: "Direct",
      guardStrength: 60000,
      guardWeeklyIncrement: 0.35,
      road: true
    });
  }
  return next;
}

export function ensureStudioContent(design: TemplateDesign, zones: Zone[], groups: MandatoryContentGroup[]): MandatoryContentGroup[] {
  const next = groups.map((group) => ({ ...group, content: group.content ? [...group.content] : group.content }));
  const byName = new Map(zones.map((zone) => [zone.name, zone]));
  const rich = byName.get(RICH_CENTER_NAME);
  if (rich) {
    rich.mainObjects = (rich.mainObjects ?? []).filter((object) => object.type !== "City" && object.type !== "Spawn");
    if (!next.some((group) => group.name === RICH_CENTER_GROUP)) {
      next.push({ name: RICH_CENTER_GROUP, content: RICH_BUILDINGS.map((item) => ({ ...item })) });
    }
    appendGroup(rich, RICH_CENTER_GROUP);
  }
  const already = next.some((group) => itemsHaveMirage(group.content));
  if (design.includeGrail && !already) {
    next.push({ name: GRAIL_GROUP, content: [{ ...GRAIL_ITEM }] });
    const host = rich ?? zones.find((zone) => zone.name.startsWith("Neutral-") || zone.name === "Hub") ?? zones[0];
    if (host) appendGroup(host, GRAIL_GROUP);
  }
  if (!design.includeGrail) {
    for (const group of next) group.content = stripMirageItems(group.content);
    for (const zone of zones) {
      if (!Array.isArray(zone.mandatoryContent)) continue;
      zone.mandatoryContent = zone.mandatoryContent.filter((name) => name !== GRAIL_GROUP);
    }
  }
  return next;
}

function richCenterZone(): DesignZone {
  return createZone("zone-rich-center", RICH_CENTER_NAME, "Neutral", {
    quality: "High",
    castleCount: 0,
    useCustomMainObjects: true,
    customMainObjects: [],
    size: 1.35,
    layout: centerLayoutName,
    guardMultiplier: 1.8,
    guardWeeklyIncrement: 0.35,
    guardCutoffValue: 3000,
    guardReactionDistribution: [0, 10, 10, 20, 10, 0],
    guardedContentPool: [...RICH_ARTIFACT_POOLS],
    unguardedContentPool: [
      "classic_template_pool_random_unguarded_t5_item",
      "classic_template_pool_random_unguarded_t5_item",
      "classic_template_pool_random_unguarded_t5_item"
    ],
    guardedContentValue: 900000,
    unguardedContentValue: 80000,
    resourcesValue: 0,
    roads: true,
    position: { x: 0.5, y: 0.5 }
  });
}

function appendGroup(zone: Zone, name: string): void {
  const current = Array.isArray(zone.mandatoryContent) ? [...zone.mandatoryContent] : [];
  if (!current.includes(name)) zone.mandatoryContent = [...current, name];
}

function itemsHaveMirage(items: readonly ContentItem[] | undefined): boolean {
  return (items ?? []).some((item) => item.sid === "mirage" || itemsHaveMirage(item.content));
}

function stripMirageItems(items: ContentItem[] | undefined): ContentItem[] | undefined {
  if (!items) return items;
  return items.flatMap((item) => {
    if (item.sid === "mirage") return [];
    return [item.content ? { ...item, content: stripMirageItems(item.content) } : item];
  });
}

function stripMirageGroups(groups: MandatoryContentGroup[]): MandatoryContentGroup[] {
  return groups
    .map((group) => ({ ...group, content: stripMirageItems(group.content) }))
    .filter((group) => group.name !== GRAIL_GROUP);
}
