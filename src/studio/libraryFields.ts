export interface TemplateLibraryFields {
  name: string;
  gameMode: string;
  sizeX: number | null;
  sizeZ: number | null;
  players: number[];
  zoneCount: number;
  connectionCount: number;
  heroCountMin: number | null;
  heroCountMax: number | null;
  heroCountIncrement: number | null;
  heroHireBan: boolean | null;
  displayWinCondition: string | null;
  winConditions: Record<string, unknown> | null;
  tournamentAnnounceDays: number[] | null;
  tournamentDays: number[] | null;
}

const VICTORY_LABELS: Record<string, string> = {
  win_condition_1: "Классика",
  win_condition_2: "Победа над всеми",
  win_condition_3: "Удержание столицы",
  win_condition_4: "Последний бой",
  win_condition_5: "Удержание города",
  win_condition_6: "Турнир"
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function booleanOrNull(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function numberList(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const numbers = value.filter((item): item is number => typeof item === "number" && Number.isFinite(item));
  return numbers.length > 0 ? numbers : null;
}

function firstVariantList(template: Record<string, unknown>, key: "zones" | "connections"): unknown[] {
  const variants = template.variants;
  if (Array.isArray(variants) && variants.length > 0) {
    const first = asRecord(variants[0]);
    if (first && Array.isArray(first[key])) return first[key] as unknown[];
  }
  return Array.isArray(template[key]) ? template[key] as unknown[] : [];
}

function playerFromSpawn(spawn: unknown): number | null {
  if (typeof spawn !== "string") return null;
  const match = /^Player(\d+)$/i.exec(spawn.trim());
  if (!match) return null;
  const player = Number(match[1]);
  return Number.isInteger(player) && player > 0 ? player : null;
}

export function uniquePlayerSpawns(template: unknown): number[] {
  const record = asRecord(template);
  if (!record) return [];
  const players = new Set<number>();
  for (const zone of firstVariantList(record, "zones")) {
    const zoneRecord = asRecord(zone);
    if (!zoneRecord || !Array.isArray(zoneRecord.mainObjects)) continue;
    for (const object of zoneRecord.mainObjects) {
      const objectRecord = asRecord(object);
      if (!objectRecord || String(objectRecord.type ?? "").toLowerCase() !== "spawn") continue;
      const player = playerFromSpawn(objectRecord.spawn);
      if (player !== null) players.add(player);
    }
  }
  return [...players].sort((left, right) => left - right);
}

export function extractLibraryFields(template: unknown): TemplateLibraryFields {
  const record = asRecord(template) ?? {};
  const gameRules = asRecord(record.gameRules) ?? {};
  const winConditions = asRecord(gameRules.winConditions);
  const zones = firstVariantList(record, "zones");
  const connections = firstVariantList(record, "connections");
  return {
    name: typeof record.name === "string" && record.name.trim() ? record.name.trim() : "Без названия",
    gameMode: typeof record.gameMode === "string" && record.gameMode.trim() ? record.gameMode.trim() : "—",
    sizeX: numberOrNull(record.sizeX),
    sizeZ: numberOrNull(record.sizeZ),
    players: uniquePlayerSpawns(record),
    zoneCount: zones.length,
    connectionCount: connections.length,
    heroCountMin: numberOrNull(gameRules.heroCountMin),
    heroCountMax: numberOrNull(gameRules.heroCountMax),
    heroCountIncrement: numberOrNull(gameRules.heroCountIncrement),
    heroHireBan: booleanOrNull(gameRules.heroHireBan),
    displayWinCondition: typeof record.displayWinCondition === "string" ? record.displayWinCondition : null,
    winConditions,
    tournamentAnnounceDays: numberList(winConditions?.tournamentAnnounceDays),
    tournamentDays: numberList(winConditions?.tournamentDays)
  };
}

export function formatSize(fields: Pick<TemplateLibraryFields, "sizeX" | "sizeZ">): string {
  if (fields.sizeX === null || fields.sizeZ === null) return "—";
  return `${fields.sizeX}×${fields.sizeZ}`;
}

export function formatPlayers(players: readonly number[]): string {
  return players.length > 0 ? players.map((player) => `Player${player}`).join(", ") : "—";
}

export function formatHeroLimits(fields: Pick<TemplateLibraryFields, "heroCountMin" | "heroCountMax" | "heroCountIncrement" | "heroHireBan">): string {
  const min = fields.heroCountMin ?? "—";
  const max = fields.heroCountMax ?? "—";
  const increment = fields.heroCountIncrement ?? "—";
  const hire = fields.heroHireBan === null ? "" : fields.heroHireBan ? ", найм запрещён" : ", найм разрешён";
  return `${min} / ${max} / ${increment}${hire}`;
}

export function formatVictory(fields: Pick<TemplateLibraryFields, "displayWinCondition" | "winConditions">): string {
  const rules = fields.winConditions;
  if (fields.displayWinCondition === "win_condition_1" && rules?.lostStartHero === true && rules.gladiatorArena !== true && rules.tournament !== true) {
    return "Гибель стража";
  }
  const parts: string[] = [];
  if (fields.displayWinCondition) parts.push(VICTORY_LABELS[fields.displayWinCondition] ?? fields.displayWinCondition);
  if (rules?.lostStartCity === true && fields.displayWinCondition !== "win_condition_3") parts.push("потеря стартового города");
  if (rules?.gladiatorArena === true && fields.displayWinCondition !== "win_condition_4") parts.push("арена гладиаторов");
  if (rules?.cityHold === true && fields.displayWinCondition !== "win_condition_5") parts.push("удержание города");
  if (rules?.tournament === true && fields.displayWinCondition !== "win_condition_6") parts.push("турнир");
  return parts.join(", ") || "—";
}

/** Round i is announced on announce[i] and fought announce[i] + days[i] days later. */
export function formatTournamentRounds(announceDays: number[] | null, days: number[] | null): string {
  if (!announceDays && !days) return "—";
  const count = Math.max(announceDays?.length ?? 0, days?.length ?? 0);
  if (count === 0) return "—";
  const rounds: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const announce = announceDays?.[index];
    const battleOffset = days?.[index];
    if (announce === undefined || battleOffset === undefined) {
      rounds.push(`${announce ?? "?"}+${battleOffset ?? "?"}`);
    } else {
      rounds.push(`${announce}+${battleOffset}=${announce + battleOffset}`);
    }
  }
  return rounds.join(", ");
}

export function parseTemplateDocument(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error: unknown) {
    return { ok: false, error: error instanceof Error ? error.message : "Не удалось разобрать JSON." };
  }
}
