import { centerLayoutName, sideLayoutName, spawnLayoutName, treasureLayoutName } from "@/generator/math";
import type { DesignZone } from "@/design";
import { zoneHints } from "@/zoneHints";
import { formatSidListForDisplay } from "@/displayNames";
import { getLocale, ruPlural, t } from "@/i18n";

export interface ZoneHoverSection {
  title: string;
  items: Array<{ label: string; value: string }>;
}

const layoutLabels = new Map<string, string>([
  [spawnLayoutName, "Spawn"],
  [sideLayoutName, "Side"],
  [treasureLayoutName, "Treasure"],
  [centerLayoutName, "Center"]
]);

export function zoneHoverSections(zone: DesignZone, focusedHintId?: string): ZoneHoverSection[] {
  const hints = zoneHints(zone);
  const focusedHint = hints.find((hint) => hint.id === focusedHintId);
  const highlightItems = focusedHint
    ? [{ label: t(focusedHint.label), value: t(focusedHint.detail) }]
    : hints.slice(0, 8).map((hint) => ({ label: t(hint.label), value: t(hint.detail) }));

  return [
    {
      title: t(focusedHint ? "Hint" : "Highlights"),
      items: highlightItems
    },
    {
      title: t("Basics"),
      items: [
        { label: t("ID"), value: zone.id },
        { label: t("Role"), value: t("{v} Zone", { v: t(String(zone.role)) }) },
        { label: t("Player"), value: zone.player === undefined ? t("No Player") : t("Player {v}", { v: zone.player }) },
        { label: t("Quality"), value: t("{v} Quality", { v: t(String(zone.quality)) }) },
        { label: t("Castles"), value: formatCityCount(zone.castleCount, zone.neutralCastlesAsRuins && zone.role === "Neutral") },
        { label: t("Size"), value: t("{v} Size", { v: formatValue(zone.size) }) }
      ]
    },
    {
      title: t("Terrain"),
      items: [
        { label: t("Theme"), value: t("{v} Terrain", { v: t(String(zone.terrainTheme)) }) },
        { label: t("Layout"), value: t("{v} Layout", { v: t(layoutLabels.get(zone.layout) ?? zone.layout) }) },
        { label: t("Crossroads"), value: t("Crossroads {v}", { v: formatValue(zone.crossroadsPosition) }) },
        { label: t("Zone Biome"), value: t("Zone Biome {v}", { v: formatValue(zone.zoneBiome) }) },
        { label: t("Content Biome"), value: t("Content Biome {v}", { v: formatValue(zone.contentBiome) }) },
        { label: t("Meta Objects Biome"), value: t("Meta Biome {v}", { v: formatValue(zone.metaObjectsBiome) }) }
      ]
    },
    {
      title: t("Guards"),
      items: [
        { label: t("Strength"), value: t("{v} Guard Strength", { v: percent(zone.neutralStackStrengthPercent) }) },
        { label: t("Randomness"), value: t("{v} Randomness", { v: percent(zone.guardRandomizationPercent) }) },
        { label: t("Cutoff"), value: t("Cutoff {v}", { v: formatValue(zone.guardCutoffValue) }) },
        { label: t("Multiplier"), value: t("Multiplier {v}", { v: formatValue(zone.guardMultiplier) }) },
        { label: t("Weekly Increment"), value: t("Weekly +{v}", { v: formatValue(zone.guardWeeklyIncrement) }) },
        { label: t("Diplomacy Modifier"), value: t("Diplomacy {v}", { v: formatValue(zone.diplomacyModifier) }) },
        { label: t("Reaction Distribution"), value: t("Reaction {v}", { v: formatValue(zone.guardReactionDistribution) }) }
      ]
    },
    {
      title: t("Rules"),
      items: [
        { label: t("Roads"), value: t("Roads {v}", { v: formatValue(zone.roads) }) },
        { label: t("Footholds"), value: t("Footholds {v}", { v: formatValue(zone.footholds) }) },
        { label: t("Hold City"), value: t("Hold City {v}", { v: formatValue(zone.holdCity) }) },
        { label: t("Natural Expansion"), value: t("Natural Expansion {v}", { v: formatValue(zone.naturalExpansion) }) },
        { label: t("Match Adjacent Neutral Castles"), value: t("Match Adjacent {v}", { v: formatValue(zone.matchAdjacentNeutralCastleFactions) }) },
        { label: t("Neutral Castles as Ruins"), value: t("Ruins {v}", { v: formatValue(zone.neutralCastlesAsRuins) }) }
      ]
    },
    {
      title: t("Content"),
      items: [
        { label: t("Resources %"), value: t("{v} Resources", { v: percent(zone.resourceDensityPercent) }) },
        { label: t("Structures %"), value: t("{v} Structures", { v: percent(zone.structureDensityPercent) }) },
        { label: t("Guarded Value"), value: t("{v} Guarded Value", { v: formatValue(zone.guardedContentValue) }) },
        { label: t("Guarded Value / Area"), value: t("{v} Guarded / Area", { v: formatValue(zone.guardedContentValuePerArea) }) },
        { label: t("Unguarded Value"), value: t("{v} Unguarded Value", { v: formatValue(zone.unguardedContentValue) }) },
        { label: t("Unguarded Value / Area"), value: t("{v} Unguarded / Area", { v: formatValue(zone.unguardedContentValuePerArea) }) },
        { label: t("Resources Value"), value: t("{v} Resource Value", { v: formatValue(zone.resourcesValue) }) },
        { label: t("Resources Value / Area"), value: t("{v} Resources / Area", { v: formatValue(zone.resourcesValuePerArea) }) },
        { label: t("Guarded Pool"), value: t("Guarded: {v}", { v: formatSidListForDisplay(zone.guardedContentPool) }) },
        { label: t("Unguarded Pool"), value: t("Unguarded: {v}", { v: formatSidListForDisplay(zone.unguardedContentPool) }) },
        { label: t("Resources Pool"), value: t("Resources: {v}", { v: formatSidListForDisplay(zone.resourcesContentPool) }) },
        { label: t("Count Limits"), value: t("Presets: {v}", { v: formatSidListForDisplay(zone.contentCountLimits) }) }
      ]
    }
  ];
}

function formatValue(value: unknown): string {
  if (value === undefined || value === null) return t("Default");
  if (typeof value === "boolean") return value ? t("Enabled") : t("Disabled");
  if (typeof value === "number") return Number.isInteger(value) ? value.toLocaleString() : String(value);
  if (Array.isArray(value)) return value.length ? value.join(", ") : t("None");
  if (typeof value === "object") {
    const selector = value as { type?: unknown; args?: unknown };
    if (typeof selector.type === "string" && Array.isArray(selector.args)) {
      return selector.args.length ? `${selector.type}(${selector.args.join(", ")})` : selector.type;
    }
    return JSON.stringify(value);
  }
  return String(value);
}

function percent(value: number): string {
  return `${formatValue(value)}%`;
}

function formatCityCount(count: number, ruins: boolean): string {
  const noun = ruins ? (count === 1 ? "Ruin" : "Ruins") : (count === 1 ? "City" : "Cities");
  if (getLocale() === "ru") return `${count} ${ruins ? ruPlural(count, "руина", "руины", "руин") : ruPlural(count, "город", "города", "городов")}`;
  return `${count} ${noun}`;
}
