import { applyBalancedRandomBoardLayout } from "@/balancedRandomMap";
import { templateToDesign, type TemplateDesign } from "@/design";
import { normalizeSimpleSettings, type SimpleSettings } from "@/design/simpleSettings";
import { generateTemplate } from "@/generator";
import { createDefaultSettings } from "@/settings";
import { checkTournamentRules, withStudioTournamentSchedule } from "@/tournament";
import type { MapTopology, TournamentRules } from "@/types";
import { TOURNAMENT_PLAYERS_MESSAGE } from "@/studio/messages";
import { designHeroCountMin } from "@/studio/heroSlots";

export type QuickStartGameMode = "Classic" | "SingleHero";
export type QuickStartRichness = "veryPoor" | "poor" | "normal" | "rich" | "veryRich";
export type QuickStartDifficulty = "easy" | "normal" | "hard" | "expert";
export type QuickStartSymmetry = "symmetric" | "asymmetric";
export type QuickStartVictory = "classic" | "capitalHold" | "cityHold" | "guardian" | "finalBattle" | "tournament";
export type QuickStartFormat = "classic" | "singleHero" | "capitalHold" | "cityHold" | "guardian" | "finalBattle" | "tournament";

export const SINGLE_HERO_VICTORIES: QuickStartVictory[] = ["classic", "capitalHold", "cityHold", "guardian", "finalBattle"];

export interface QuickStartHeroMemory {
  heroCountMin: number;
  heroCountMax: number;
  heroCountIncrement: number;
  heroHireBan: boolean;
}

export interface QuickStartDraft {
  name: string;
  gameMode: QuickStartGameMode;
  /** Side length written to sizeX and sizeZ. One of QUICK_START_MAP_SIZES. */
  mapSize: number;
  playerCount: number;
  /** When on, players are paired (1+2, 3+4, …). The game dialog only has this toggle. */
  alliancesEnabled: boolean;
  richness: QuickStartRichness;
  difficulty: QuickStartDifficulty;
  symmetry: QuickStartSymmetry;
  victory: QuickStartVictory;
  /** Days a city must be held. Used by Capital Hold and City Hold. */
  holdDays: number;
  /** Real hero slots at the start, counting the player's starting castles. */
  heroCountMin: number;
  heroCountMax: number;
  heroCountIncrement: number;
  heroHireBan: boolean;
  tournament: TournamentRules;
  /** Chosen map format. Null until the start screen picks one. */
  format: QuickStartFormat | null;
  /** True while the format list is the only visible block. */
  pickingFormat: boolean;
  /** Player count to restore after leaving the tournament format. */
  playersAside: number | null;
  /** Alliance toggle to restore after leaving the tournament format. */
  alliancesAside: boolean | null;
  /** Hero limits to restore after leaving the single-hero format. */
  heroesAside: QuickStartHeroMemory | null;
  /** "auto" follows the map size. "manual" keeps nodeCount until the user returns to auto. */
  nodeCountMode: "auto" | "manual";
  /** Total zone nodes the wizard is showing or asking to apply. */
  nodeCount: number;
  /** Towns in each player start. 0–4. */
  startingCastles: number;
  /** Weekly growth of neutral guards, 0–0.5. Written as guardWeeklyIncrement. */
  neutralGrowth: number;
  /** Place a guarded mirage, the building the game uses as the grail. */
  includeGrail: boolean;
  /** Shared high-value center zone with no castle. */
  richCenter: boolean;
  seed?: number;
}

export const QUICK_START_MAP_SIZES: Array<{ value: number; tick: string; label: string }> = [
  { value: 96, tick: "S", label: "Маленькая" },
  { value: 112, tick: "M", label: "Средняя" },
  { value: 128, tick: "L", label: "Большая" },
  { value: 160, tick: "XL", label: "Очень большая" },
  { value: 208, tick: "H", label: "Огромная" },
  { value: 256, tick: "G", label: "Гигантская" }
];

/** Side length the generator accepts: 96–512, step 16. Other numbers snap to the nearest step. */
export function legalMapSize(value: number): number {
  if (!Number.isFinite(value)) return 128;
  const stepped = Math.round(value / 16) * 16;
  return Math.min(512, Math.max(96, stepped));
}

export function mapSizeCaption(mapSize: number): string {
  const match = QUICK_START_MAP_SIZES.find((size) => size.value === mapSize) ?? QUICK_START_MAP_SIZES[2]!;
  return `${match.value} × ${match.value} (${match.label})`;
}

export function createQuickStartDraft(): QuickStartDraft {
  const defaults = createDefaultSettings();
  return {
    name: "Новый шаблон",
    gameMode: "Classic",
    mapSize: 128,
    playerCount: 4,
    alliancesEnabled: false,
    richness: "normal",
    difficulty: "normal",
    symmetry: "asymmetric",
    victory: "classic",
    holdDays: 7,
    heroCountMin: 1,
    heroCountMax: defaults.heroSettings.heroCountMax,
    heroCountIncrement: defaults.heroSettings.heroCountIncrement,
    heroHireBan: false,
    tournament: { ...defaults.tournamentRules, enabled: true, scheduleMode: "rounds" },
    format: null,
    pickingFormat: true,
    playersAside: null,
    alliancesAside: null,
    heroesAside: null,
    nodeCountMode: "auto",
    nodeCount: 10,
    startingCastles: 1,
    neutralGrowth: 0.15,
    includeGrail: false,
    richCenter: false,
    seed: undefined
  };
}

function restoreFormatConstraints(draft: QuickStartDraft): QuickStartDraft {
  const next: QuickStartDraft = { ...draft };
  if (draft.format === "tournament") {
    if (draft.playersAside != null) next.playerCount = draft.playersAside;
    if (draft.alliancesAside != null) next.alliancesEnabled = draft.alliancesAside;
    next.playersAside = null;
    next.alliancesAside = null;
  }
  if (draft.format === "singleHero" && draft.heroesAside) {
    next.heroCountMin = draft.heroesAside.heroCountMin;
    next.heroCountMax = draft.heroesAside.heroCountMax;
    next.heroCountIncrement = draft.heroesAside.heroCountIncrement;
    next.heroHireBan = draft.heroesAside.heroHireBan;
    next.heroesAside = null;
  }
  return next;
}

/** Apply a format and drop values that format cannot use. Other fields stay. */
export function applyQuickStartFormat(draft: QuickStartDraft, format: QuickStartFormat): QuickStartDraft {
  if (draft.format === format) return { ...draft, pickingFormat: false };
  const base = restoreFormatConstraints(draft);
  const next: QuickStartDraft = { ...base, format, pickingFormat: false };
  if (format === "tournament") {
    return {
      ...next,
      gameMode: "Classic",
      victory: "tournament",
      playersAside: base.playerCount === 2 ? null : base.playerCount,
      alliancesAside: base.alliancesEnabled,
      playerCount: 2,
      alliancesEnabled: false
    };
  }
  if (format === "singleHero") {
    const victory = base.victory !== "tournament" && SINGLE_HERO_VICTORIES.includes(base.victory) ? base.victory : "classic";
    return {
      ...next,
      gameMode: "SingleHero",
      victory,
      heroesAside: {
        heroCountMin: base.heroCountMin,
        heroCountMax: base.heroCountMax,
        heroCountIncrement: base.heroCountIncrement,
        heroHireBan: base.heroHireBan
      },
      heroCountMin: 1,
      heroCountMax: 1,
      heroCountIncrement: 0,
      heroHireBan: true
    };
  }
  return {
    ...next,
    gameMode: "Classic",
    victory: format === "classic" ? "classic" : format
  };
}

export function setSingleHeroVictory(draft: QuickStartDraft, victory: QuickStartVictory): QuickStartDraft {
  if (!SINGLE_HERO_VICTORIES.includes(victory)) return draft;
  return { ...draft, gameMode: "SingleHero", victory, heroCountMin: 1, heroCountMax: 1, heroCountIncrement: 0, heroHireBan: true };
}

export function allianceTeams(playerCount: number, enabled: boolean): number[] {
  return Array.from({ length: playerCount }, (_, index) => (enabled ? Math.floor(index / 2) + 1 : index + 1));
}

export function formatAlliances(teams: readonly number[], playerCount: number): string {
  const count = Math.max(0, Math.min(playerCount, teams.length));
  const groups = new Map<number, number[]>();
  for (let index = 0; index < count; index += 1) {
    const raw = teams[index];
    const team = typeof raw === "number" && Number.isFinite(raw) ? Math.trunc(raw) : index + 1;
    const players = groups.get(team) ?? [];
    players.push(index + 1);
    groups.set(team, players);
  }
  const allied = [...groups.values()].filter((players) => players.length > 1);
  if (allied.length === 0) return "";
  const solos = [...groups.values()].filter((players) => players.length === 1).flat();
  const versus = allied.map((players) => players.join("+")).join(" против ");
  return solos.length > 0 ? `Союзы: ${versus}; отдельно: ${solos.join(", ")}.` : `Союзы: ${versus}.`;
}

export function quickStartErrors(draft: QuickStartDraft): string[] {
  const errors: string[] = [];
  if (!draft.format) errors.push("Выберите формат карты.");
  if (!draft.name.trim()) errors.push("Укажите название шаблона.");
  const presetSize = QUICK_START_MAP_SIZES.some((size) => size.value === draft.mapSize);
  const customSize = draft.mapSize >= 96 && draft.mapSize <= 512 && draft.mapSize % 16 === 0;
  if (!presetSize && !customSize) {
    errors.push("Размер карты должен быть одной из отметок S, M, L, XL, H или G, либо стороной от 96 до 512 с шагом 16.");
  }
  if (!Number.isInteger(draft.playerCount) || draft.playerCount < 2 || draft.playerCount > 8) {
    errors.push("Число игроков — от 2 до 8.");
  }
  if (draft.victory === "tournament" && draft.playerCount !== 2) errors.push(TOURNAMENT_PLAYERS_MESSAGE);
  if (!Number.isInteger(draft.holdDays) || draft.holdDays < 1 || draft.holdDays > 30) {
    errors.push("Число дней удержания — от 1 до 30.");
  }
  if (!Number.isInteger(draft.heroCountMin) || !Number.isInteger(draft.heroCountMax) || !Number.isInteger(draft.heroCountIncrement)) {
    errors.push("Пределы героев должны быть целыми числами.");
  } else if (draft.heroCountMin < 1 || draft.heroCountMax < 1 || draft.heroCountIncrement < 0) {
    errors.push("Стартовое и максимальное число героев не меньше 1, шаг не отрицательный.");
  } else if (draft.heroCountMin > draft.heroCountMax) {
    errors.push("Стартовых слотов героев не может быть больше потолка. Для одного героя укажите 1, 1 и шаг 0.");
  }
  if (draft.victory === "tournament" && draft.playerCount === 2) {
    errors.push(...checkTournamentRules({ ...draft.tournament, enabled: true }, 2).errors);
  }
  return errors;
}

function topologyFor(draft: QuickStartDraft): Exclude<MapTopology, "Random"> {
  if (draft.victory === "tournament") return "Chain";
  if (draft.victory === "cityHold") return draft.playerCount === 3 ? "Triangle" : "HubAndSpoke";
  if (draft.symmetry === "asymmetric" && draft.playerCount >= 4) return "SharedWeb";
  return "Default";
}

export function quickStartSimpleSettings(draft: Pick<QuickStartDraft, "richness" | "difficulty">): SimpleSettings {
  const richness = { veryPoor: 45, poor: 70, normal: 100, rich: 145, veryRich: 190 }[draft.richness];
  const shift = { veryPoor: -2, poor: -1, normal: 0, rich: 1, veryRich: 2 }[draft.richness];
  const artifacts = draft.richness === "veryRich" || draft.richness === "rich" ? 2 : 1;
  const difficulty = { easy: 60, normal: 100, hard: 150, expert: 210 }[draft.difficulty];
  return normalizeSimpleSettings({
    resourcesPercent: richness,
    treasurePercent: richness,
    artifactTierShift: shift,
    artifactDensity: artifacts,
    zoneGuardPercent: difficulty,
    connectionGuardPercent: difficulty
  });
}

function neutralZoneCount(draft: QuickStartDraft, topology: Exclude<MapTopology, "Random">): number {
  const base = { veryPoor: 2, poor: 3, normal: 4, rich: 6, veryRich: 8 }[draft.richness];
  let neutral = base;
  if (draft.victory === "tournament") neutral = Math.max(4, neutral);
  if (draft.victory === "cityHold" && topology !== "HubAndSpoke" && topology !== "Triangle") neutral = Math.max(1, neutral);
  const reserved = draft.playerCount + (topology === "HubAndSpoke" || topology === "Triangle" ? 1 : 0);
  return Math.max(0, Math.min(neutral, 32 - reserved));
}

function placeAlliesAdjacent(design: TemplateDesign, teams: readonly number[]): void {
  if (!formatAlliances(teams, design.playerCount)) return;
  const spawns = design.zones.filter((zone) => zone.role === "Spawn");
  const ordered = [...spawns].sort((left, right) => {
    const leftTeam = teams[(left.player ?? 1) - 1] ?? left.player ?? 0;
    const rightTeam = teams[(right.player ?? 1) - 1] ?? right.player ?? 0;
    return leftTeam - rightTeam || (left.player ?? 0) - (right.player ?? 0);
  });
  ordered.forEach((zone, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(ordered.length, 1)) * Math.PI * 2;
    zone.position = { x: 0.5 + Math.cos(angle) * 0.42, y: 0.5 + Math.sin(angle) * 0.42 };
  });
}

export function buildQuickStartDesign(draft: QuickStartDraft, neutralOverride?: number): TemplateDesign {
  const errors = quickStartErrors(draft);
  if (errors.length > 0) throw new Error(errors.join("\n"));

  const topology = topologyFor(draft);
  const teams = allianceTeams(draft.playerCount, draft.alliancesEnabled);
  const settings = createDefaultSettings();
  settings.preset = "Custom";
  settings.pacePreset = "Custom";
  settings.connectionStyle = "Custom";
  settings.contentPreset = "Default";
  settings.templateName = draft.name.trim();
  settings.gameMode = draft.gameMode;
  settings.playerCount = draft.playerCount;
  settings.mapWidth = draft.mapSize;
  settings.mapHeight = draft.mapSize;
  settings.topology = topology;
  settings.experimentalBalancedZonePlacement = draft.symmetry === "symmetric";
  settings.noDirectPlayerConnections = draft.playerCount > 2 || draft.victory === "tournament" || draft.symmetry === "symmetric";
  settings.minNeutralZonesBetweenPlayers = draft.symmetry === "symmetric" || draft.victory === "tournament" ? 1 : 0;
  settings.heroHireBan = draft.gameMode === "SingleHero" ? true : draft.heroHireBan;
  settings.heroSettings = {
    heroCountMin: designHeroCountMin(draft.heroCountMin, draft.startingCastles, draft.heroCountIncrement),
    heroCountMax: Math.max(draft.heroCountMax, draft.heroCountMin, designHeroCountMin(draft.heroCountMin, draft.startingCastles, draft.heroCountIncrement)),
    heroCountIncrement: draft.heroCountIncrement
  };
  settings.zoneCfg.neutralZoneCount = neutralOverride ?? neutralZoneCount(draft, topology);
  settings.zoneCfg.playerZoneCastles = draft.startingCastles;
  settings.zoneCfg.neutralZoneCastles = draft.richness === "veryPoor" ? 0 : 1;
  settings.seed = draft.seed ?? Math.floor(Math.random() * 2_147_483_647);
  settings.gameEndConditions.victoryCondition = "win_condition_1";
  settings.gameEndConditions.lostStartCity = false;
  settings.gameEndConditions.lostStartCityDay = draft.holdDays;
  settings.gameEndConditions.lostStartHero = draft.gameMode === "SingleHero";
  settings.gameEndConditions.cityHold = false;
  settings.gameEndConditions.cityHoldDays = draft.holdDays;
  settings.gladiatorArenaRules.enabled = false;
  settings.tournamentRules = { ...draft.tournament, enabled: false };

  switch (draft.victory) {
    case "classic":
      break;
    case "capitalHold":
      settings.gameEndConditions.victoryCondition = "win_condition_3";
      settings.gameEndConditions.lostStartCity = true;
      settings.gameEndConditions.lostStartCityDay = draft.holdDays;
      break;
    case "cityHold":
      settings.gameEndConditions.victoryCondition = "win_condition_5";
      settings.gameEndConditions.cityHold = true;
      settings.gameEndConditions.cityHoldDays = draft.holdDays;
      settings.zoneCfg.hubZoneCastles = 1;
      settings.zoneCfg.hubZoneSize = 1.5;
      break;
    case "guardian":
      settings.gameEndConditions.lostStartHero = true;
      break;
    case "finalBattle":
      settings.gameEndConditions.victoryCondition = "win_condition_4";
      settings.gladiatorArenaRules.enabled = true;
      settings.gameEndConditions.lostStartHero = true;
      break;
    case "tournament":
      settings.gameEndConditions.victoryCondition = "win_condition_6";
      settings.tournamentRules = { ...withStudioTournamentSchedule(draft.tournament), enabled: true };
      settings.playerCount = 2;
      break;
  }

  let template;
  try {
    template = generateTemplate(settings);
  } catch (error: unknown) {
    throw new Error(error instanceof Error ? error.message : "Не удалось собрать шаблон.");
  }

  const design = applyBalancedRandomBoardLayout(templateToDesign(template));
  design.simpleSettings = quickStartSimpleSettings(draft);
  design.heroHireBan = settings.heroHireBan;
  const alliance = formatAlliances(teams, draft.playerCount);
  if (alliance) {
    const description = design.templateDescription.trim();
    design.templateDescription = description ? `${description}\n${alliance}` : alliance;
  }
  placeAlliesAdjacent(design, teams);
  return design;
}
