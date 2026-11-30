import type { Connection, Zone } from "../types.ts";

/**
 * "Простые настройки" — global sliders layered on top of the per-zone / per-connection values.
 *
 * Every slider maps onto fields that official Olden Era templates already use:
 *   resourcesPercent       → zone.resourcesValue, zone.resourcesValuePerArea
 *   treasurePercent        → zone.guardedContentValue(+PerArea), zone.unguardedContentValue(+PerArea)
 *   artifactTierShift      → tier N in classic_template_pool_random[_unguarded]_tN_item entries of
 *                            zone.guardedContentPool / zone.unguardedContentPool (t1…t5 exist in official templates)
 *   artifactDensity        → how many times the *_item pools appear in those pool lists (0 = removed)
 *   zoneGuardPercent       → zone.guardMultiplier
 *   connectionGuardPercent → connection.guardValue (direct and portal connections)
 *
 * The multipliers are applied at export time, so advanced per-zone values stay the base that gets scaled:
 * editing a zone in the inspector still changes that zone, and the global slider scales the result.
 */
export interface SimpleSettings {
  resourcesPercent: number;
  treasurePercent: number;
  artifactTierShift: number;
  artifactDensity: number;
  zoneGuardPercent: number;
  connectionGuardPercent: number;
}

export const DEFAULT_SIMPLE_SETTINGS: SimpleSettings = {
  resourcesPercent: 100,
  treasurePercent: 100,
  artifactTierShift: 0,
  artifactDensity: 1,
  zoneGuardPercent: 100,
  connectionGuardPercent: 100
};

export const SIMPLE_SETTINGS_LIMITS = {
  resourcesPercent: { min: 0, max: 300, step: 5 },
  treasurePercent: { min: 25, max: 300, step: 5 },
  artifactTierShift: { min: -2, max: 2, step: 1 },
  artifactDensity: { min: 0, max: 3, step: 1 },
  zoneGuardPercent: { min: 25, max: 300, step: 5 },
  connectionGuardPercent: { min: 0, max: 300, step: 5 }
} as const;

export function normalizeSimpleSettings(value: Partial<SimpleSettings> | undefined | null): SimpleSettings {
  const result = { ...DEFAULT_SIMPLE_SETTINGS };
  if (!value || typeof value !== "object") return result;
  for (const key of Object.keys(DEFAULT_SIMPLE_SETTINGS) as Array<keyof SimpleSettings>) {
    const raw = value[key];
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const limits = SIMPLE_SETTINGS_LIMITS[key];
    result[key] = Math.min(limits.max, Math.max(limits.min, raw));
  }
  result.artifactTierShift = Math.round(result.artifactTierShift);
  result.artifactDensity = Math.round(result.artifactDensity);
  return result;
}

export function isDefaultSimpleSettings(settings: SimpleSettings): boolean {
  return (Object.keys(DEFAULT_SIMPLE_SETTINGS) as Array<keyof SimpleSettings>).every((key) => settings[key] === DEFAULT_SIMPLE_SETTINGS[key]);
}

const itemPoolPattern = /^classic_template_pool_random_(unguarded_)?t([1-5])_item$/;

export function isItemPool(name: string): boolean {
  return itemPoolPattern.test(name);
}

/** Shifts artifact pool tiers and repeats/removes them according to the density setting. */
export function transformArtifactPools(pool: string[] | undefined, tierShift: number, density: number): string[] | undefined {
  if (!Array.isArray(pool)) return pool;
  if (tierShift === 0 && density === 1) return [...pool];
  const others: string[] = [];
  const items: string[] = [];
  let firstItemIndex = -1;
  pool.forEach((name) => {
    const match = itemPoolPattern.exec(name);
    if (!match) {
      others.push(name);
      return;
    }
    if (firstItemIndex < 0) firstItemIndex = others.length;
    const tier = Math.min(5, Math.max(1, Number(match[2]) + tierShift));
    const shifted = `classic_template_pool_random_${match[1] ?? ""}t${tier}_item`;
    if (!items.includes(shifted)) items.push(shifted);
  });
  if (items.length === 0) return [...pool];
  const repeated: string[] = [];
  for (let i = 0; i < density; i++) repeated.push(...items);
  const result = [...others.slice(0, firstItemIndex), ...repeated, ...others.slice(firstItemIndex)];
  // Never leave a zone with an empty content pool: fall back to the original list.
  return result.length > 0 ? result : [...pool];
}

function scaleNumber(value: unknown, percent: number, digits = 0): unknown {
  if (typeof value !== "number" || !Number.isFinite(value) || percent === 100) return value;
  const scaled = Math.max(0, value * percent / 100);
  const factor = 10 ** digits;
  return Math.round(scaled * factor) / factor;
}

export function applySimpleSettingsToZone(zone: Zone, settings: SimpleSettings): void {
  zone.resourcesValue = scaleNumber(zone.resourcesValue, settings.resourcesPercent) as number | undefined;
  zone.resourcesValuePerArea = scaleNumber(zone.resourcesValuePerArea, settings.resourcesPercent, 3) as number | undefined;
  zone.guardedContentValue = scaleNumber(zone.guardedContentValue, settings.treasurePercent) as number | undefined;
  zone.guardedContentValuePerArea = scaleNumber(zone.guardedContentValuePerArea, settings.treasurePercent, 3) as number | undefined;
  zone.unguardedContentValue = scaleNumber(zone.unguardedContentValue, settings.treasurePercent) as number | undefined;
  zone.unguardedContentValuePerArea = scaleNumber(zone.unguardedContentValuePerArea, settings.treasurePercent, 3) as number | undefined;
  if (settings.zoneGuardPercent !== 100) {
    const base = typeof zone.guardMultiplier === "number" && Number.isFinite(zone.guardMultiplier) ? zone.guardMultiplier : 1;
    zone.guardMultiplier = Math.round(base * settings.zoneGuardPercent * 10) / 1000;
  }
  zone.guardedContentPool = transformArtifactPools(zone.guardedContentPool, settings.artifactTierShift, settings.artifactDensity);
  zone.unguardedContentPool = transformArtifactPools(zone.unguardedContentPool, settings.artifactTierShift, settings.artifactDensity);
}

export function applySimpleSettingsToConnection(connection: Connection, settings: SimpleSettings): void {
  if (settings.connectionGuardPercent === 100) return;
  if (typeof connection.guardValue === "number" && Number.isFinite(connection.guardValue)) {
    connection.guardValue = Math.max(0, Math.round(connection.guardValue * settings.connectionGuardPercent / 100));
  }
}

/**
 * Changes a zone's castle count. Imported zones keep their original main objects
 * (useCustomMainObjects), while roads are rebuilt from castleCount — so when the count
 * changes we switch back to builder-generated main objects to keep roads and objects in sync.
 */
export function setZoneCastleCount(zone: { castleCount: number; useCustomMainObjects: boolean }, count: number): void {
  if (zone.castleCount === count) return;
  zone.castleCount = count;
  if (zone.useCustomMainObjects) zone.useCustomMainObjects = false;
}
