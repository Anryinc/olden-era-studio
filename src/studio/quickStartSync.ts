import { setDesignPlayerCount, type TemplateDesign } from "@/design";
import { normalizeSimpleSettings, type SimpleSettings } from "@/design/simpleSettings";
import { automaticNodeCount, layoutIsSimple, nodeVictory, reservedNodeCount } from "@/studio/nodeLayout";
import { designHeroCountMin, startSlotsFromDesign } from "@/studio/heroSlots";
import { withStudioTournamentSchedule } from "@/tournament";
import {
  applyNeutralGrowth,
  applyStartingCastles,
  hasRichCenter,
  isCityHoldDesign,
  neutralGrowthValue,
  setGrail,
  setRichCenter,
  startingCastleCount
} from "@/design/studioContent";
import {
  QUICK_START_MAP_SIZES,
  legalMapSize,
  SINGLE_HERO_VICTORIES,
  buildQuickStartDesign,
  formatAlliances,
  allianceTeams,
  quickStartSimpleSettings,
  type QuickStartDifficulty,
  type QuickStartDraft,
  type QuickStartFormat,
  type QuickStartRichness,
  type QuickStartSymmetry,
  type QuickStartVictory
} from "@/studio/quickStart";

export const MIXED_CONTROL_LABEL = "Своя схема не пересобирается";

export interface QuickStartMixed {
  format: boolean;
  mapSize: boolean;
  players: boolean;
  heroes: boolean;
  richness: boolean;
  difficulty: boolean;
  symmetry: boolean;
  alliances: boolean;
  holdDays: boolean;
  nodes: boolean;
  castles: boolean;
  growth: boolean;
}

const RICHNESS_VALUES: Record<QuickStartRichness, Pick<SimpleSettings, "resourcesPercent" | "treasurePercent" | "artifactTierShift" | "artifactDensity">> = {
  veryPoor: { resourcesPercent: 45, treasurePercent: 45, artifactTierShift: -2, artifactDensity: 1 },
  poor: { resourcesPercent: 70, treasurePercent: 70, artifactTierShift: -1, artifactDensity: 1 },
  normal: { resourcesPercent: 100, treasurePercent: 100, artifactTierShift: 0, artifactDensity: 1 },
  rich: { resourcesPercent: 145, treasurePercent: 145, artifactTierShift: 1, artifactDensity: 2 },
  veryRich: { resourcesPercent: 190, treasurePercent: 190, artifactTierShift: 2, artifactDensity: 2 }
};

const DIFFICULTY_GUARD: Record<QuickStartDifficulty, number> = {
  easy: 60,
  normal: 100,
  hard: 150,
  expert: 210
};

function sameSimple(left: SimpleSettings, right: Pick<SimpleSettings, "resourcesPercent" | "treasurePercent" | "artifactTierShift" | "artifactDensity">): boolean {
  return left.resourcesPercent === right.resourcesPercent
    && left.treasurePercent === right.treasurePercent
    && left.artifactTierShift === right.artifactTierShift
    && left.artifactDensity === right.artifactDensity;
}

function richnessOf(settings: SimpleSettings): QuickStartRichness | null {
  const match = (Object.entries(RICHNESS_VALUES) as Array<[QuickStartRichness, typeof RICHNESS_VALUES[QuickStartRichness]]>)
    .find(([, value]) => sameSimple(settings, value));
  return match?.[0] ?? null;
}

function difficultyOf(settings: SimpleSettings): QuickStartDifficulty | null {
  if (settings.zoneGuardPercent !== settings.connectionGuardPercent) return null;
  const match = (Object.entries(DIFFICULTY_GUARD) as Array<[QuickStartDifficulty, number]>)
    .find(([, value]) => value === settings.zoneGuardPercent);
  return match?.[0] ?? null;
}

function victoryOf(design: TemplateDesign): { victory: QuickStartVictory | null; mixed: boolean } {
  const end = design.gameEndConditions;
  const tournament = design.tournamentRules.enabled || end.victoryCondition === "win_condition_6";
  if (tournament && design.gameMode === "SingleHero") return { victory: null, mixed: true };
  if (tournament) return { victory: "tournament", mixed: false };
  if (end.cityHold || end.victoryCondition === "win_condition_5") return { victory: "cityHold", mixed: false };
  if (end.lostStartCity || end.victoryCondition === "win_condition_3") return { victory: "capitalHold", mixed: false };
  if (design.gladiatorArenaRules.enabled || end.victoryCondition === "win_condition_4") return { victory: "finalBattle", mixed: false };
  if (end.lostStartHero) return { victory: "guardian", mixed: false };
  if (end.victoryCondition === "win_condition_1") return { victory: "classic", mixed: false };
  return { victory: null, mixed: true };
}

function formatOf(design: TemplateDesign, victory: QuickStartVictory | null, victoryMixed: boolean): { format: QuickStartFormat | null; mixed: boolean } {
  if (victoryMixed || !victory) return { format: null, mixed: true };
  if (design.gameMode !== "Classic" && design.gameMode !== "SingleHero") return { format: null, mixed: true };
  if (design.gameMode === "SingleHero") {
    return victory === "tournament" ? { format: null, mixed: true } : { format: "singleHero", mixed: false };
  }
  if (victory === "classic") return { format: "classic", mixed: false };
  return { format: victory, mixed: false };
}

function playersLookStandard(design: TemplateDesign): boolean {
  if (!Number.isInteger(design.playerCount) || design.playerCount < 2 || design.playerCount > 8) return false;
  const players = design.zones
    .filter((zone) => zone.role === "Spawn" && Number.isInteger(zone.player))
    .map((zone) => zone.player as number);
  const unique = [...new Set(players)].sort((left, right) => left - right);
  if (unique.length !== design.playerCount) return false;
  return unique.every((player, index) => player === index + 1);
}

function spawnsLookMirrored(design: TemplateDesign): boolean {
  const spawns = design.zones.filter((zone) => zone.role === "Spawn");
  if (spawns.length < 2) return false;
  return spawns.every((zone) => spawns.some((other) => {
    const mirrorX = Math.abs(other.position.x - (1 - zone.position.x)) < 0.04;
    const sameY = Math.abs(other.position.y - zone.position.y) < 0.04;
    return mirrorX && sameY;
  }));
}

function allianceSentence(playerCount: number, enabled: boolean): string {
  return formatAlliances(allianceTeams(playerCount, enabled), playerCount);
}

function alliancesMixed(description: string, playerCount: number): boolean {
  const line = description.split("\n").find((entry) => entry.startsWith("Союзы:"));
  if (!line) return false;
  const expected = allianceSentence(playerCount, true);
  return expected !== line;
}

/** Read the wizard draft from the editor design. Fields the wizard cannot represent stay marked mixed. */
export function draftFromDesign(design: TemplateDesign): { draft: QuickStartDraft; mixed: QuickStartMixed } {
  const simple = normalizeSimpleSettings(design.simpleSettings);
  const victory = victoryOf(design);
  const format = formatOf(design, victory.victory, victory.mixed);
  const richness = richnessOf(simple);
  const difficulty = difficultyOf(simple);
  const mapKnown = design.mapWidth === design.mapHeight && QUICK_START_MAP_SIZES.some((size) => size.value === design.mapWidth);
  const legalSquare = design.mapWidth === design.mapHeight && design.mapWidth >= 96 && design.mapWidth <= 512 && design.mapWidth % 16 === 0;
  const increment = design.heroSettings.heroCountIncrement;
  const castleCount = startingCastleCount(design);
  const heroCastles = typeof castleCount === "number" ? castleCount : 1;
  const heroStart = startSlotsFromDesign(design.heroSettings.heroCountMin, increment, heroCastles);
  const heroesFit = Number.isInteger(heroStart)
    && Number.isInteger(design.heroSettings.heroCountMax)
    && Number.isInteger(increment)
    && heroStart >= 1
    && heroStart <= 12
    && design.heroSettings.heroCountMax >= 1
    && design.heroSettings.heroCountMax <= 12
    && increment >= 0
    && increment <= 4
    && heroStart <= design.heroSettings.heroCountMax;
  const holdDays = victory.victory === "cityHold" ? design.gameEndConditions.cityHoldDays : design.gameEndConditions.lostStartCityDay;
  const holdMixed = (victory.victory === "capitalHold" || victory.victory === "cityHold")
    && design.gameEndConditions.lostStartCityDay !== design.gameEndConditions.cityHoldDays;
  const singleVictory = victory.victory && SINGLE_HERO_VICTORIES.includes(victory.victory) ? victory.victory : "classic";
  const draftVictory: QuickStartVictory = format.format === "singleHero"
    ? singleVictory
    : (victory.victory ?? "classic");
  const castles = startingCastleCount(design);
  const growth = neutralGrowthValue(design);
  const richCenter = hasRichCenter(design);
  return {
    draft: {
      name: design.templateName,
      gameMode: design.gameMode === "SingleHero" ? "SingleHero" : "Classic",
      mapSize: mapKnown || legalSquare ? design.mapWidth : 128,
      playerCount: playersLookStandard(design) ? design.playerCount : (design.playerCount >= 2 && design.playerCount <= 8 ? design.playerCount : 2),
      alliancesEnabled: Boolean(allianceSentence(design.playerCount, true)) && design.templateDescription.includes(allianceSentence(design.playerCount, true)),
      nodeCountMode: design.nodeCountMode ?? (layoutIsSimple(design) && design.zones.length === automaticNodeCount(design.mapWidth, design.playerCount, draftVictory, richCenter ? 1 : 0) ? "auto" : "manual"),
      nodeCount: design.zones.length,
      startingCastles: typeof castles === "number" ? castles : 1,
      neutralGrowth: typeof growth === "number" ? growth : (design.neutralGrowth ?? 0.15),
      includeGrail: design.includeGrail === true,
      richCenter,
      richness: richness ?? "normal",
      difficulty: difficulty ?? "normal",
      symmetry: (spawnsLookMirrored(design) ? "symmetric" : "asymmetric") satisfies QuickStartSymmetry,
      victory: draftVictory,
      holdDays: Number.isInteger(holdDays) && holdDays >= 1 ? holdDays : 7,
      heroCountMin: heroesFit ? heroStart : 1,
      heroCountMax: heroesFit ? design.heroSettings.heroCountMax : 8,
      heroCountIncrement: heroesFit ? increment : 1,
      heroHireBan: design.gameMode === "SingleHero" ? true : design.heroHireBan,
      tournament: { ...design.tournamentRules, enabled: draftVictory === "tournament", scheduleMode: design.tournamentRules.scheduleMode ?? "rounds" },
      format: format.format,
      pickingFormat: false,
      playersAside: null,
      alliancesAside: null,
      heroesAside: null
    },
    mixed: {
      format: format.mixed,
      mapSize: !mapKnown,
      players: !playersLookStandard(design),
      heroes: !heroesFit,
      richness: richness == null,
      difficulty: difficulty == null,
      symmetry: false,
      alliances: alliancesMixed(design.templateDescription, design.playerCount),
      holdDays: holdMixed,
      nodes: !layoutIsSimple(design),
      castles: castles === "mixed",
      growth: growth === "mixed"
    }
  };
}

function applyVictory(design: TemplateDesign, draft: QuickStartDraft): TemplateDesign {
  const next: TemplateDesign = {
    ...design,
    gameMode: draft.gameMode,
    gameEndConditions: { ...design.gameEndConditions },
    gladiatorArenaRules: { ...design.gladiatorArenaRules, enabled: false },
    tournamentRules: { ...draft.tournament, enabled: false }
  };
  next.gameEndConditions.victoryCondition = "win_condition_1";
  next.gameEndConditions.lostStartCity = false;
  next.gameEndConditions.cityHold = false;
  next.gameEndConditions.lostStartHero = draft.gameMode === "SingleHero";
  next.gameEndConditions.lostStartCityDay = draft.holdDays;
  next.gameEndConditions.cityHoldDays = draft.holdDays;
  switch (draft.victory) {
    case "capitalHold":
      next.gameEndConditions.victoryCondition = "win_condition_3";
      next.gameEndConditions.lostStartCity = true;
      break;
    case "cityHold":
      next.gameEndConditions.victoryCondition = "win_condition_5";
      next.gameEndConditions.cityHold = true;
      break;
    case "guardian":
      next.gameEndConditions.lostStartHero = true;
      break;
    case "finalBattle":
      next.gameEndConditions.victoryCondition = "win_condition_4";
      next.gladiatorArenaRules = { ...next.gladiatorArenaRules, enabled: true };
      next.gameEndConditions.lostStartHero = true;
      break;
    case "tournament":
      next.gameEndConditions.victoryCondition = "win_condition_6";
      next.tournamentRules = { ...withStudioTournamentSchedule(draft.tournament), enabled: true };
      break;
    case "classic":
      break;
  }
  return next;
}

function placeSpawnSymmetry(design: TemplateDesign, symmetry: QuickStartSymmetry): TemplateDesign {
  const next = structuredClone(design);
  const spawns = next.zones.filter((zone) => zone.role === "Spawn");
  spawns.forEach((zone, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(spawns.length, 1)) * Math.PI * 2 + (symmetry === "asymmetric" ? 0.35 : 0);
    const radius = symmetry === "symmetric" ? 0.32 : 0.28;
    zone.position = { x: 0.5 + Math.cos(angle) * radius, y: 0.5 + Math.sin(angle) * radius };
  });
  return next;
}

/** Rebuild a simple zone graph to the requested node count. Custom topologies are returned unchanged. */
export function applyNodeCount(design: TemplateDesign, total: number, mode: "auto" | "manual"): TemplateDesign {
  if (!layoutIsSimple(design)) return design;
  const victory = nodeVictory(design);
  const keepRich = hasRichCenter(design) && victory !== "cityHold";
  const reserved = reservedNodeCount(design.playerCount, victory);
  const clamped = Math.min(32, Math.max(reserved + (keepRich ? 1 : 0), Math.round(total)));
  const { draft } = draftFromDesign(design);
  const build = (neutrals: number) => buildQuickStartDesign({
    ...draft,
    format: draft.format ?? "classic",
    pickingFormat: false,
    name: design.templateName,
    mapSize: design.mapWidth,
    playerCount: design.playerCount,
    victory,
    nodeCount: clamped,
    nodeCountMode: mode
  }, Math.max(0, neutrals));
  const neutral = clamped - reserved - (keepRich ? 1 : 0);
  let rebuilt = build(neutral);
  if (rebuilt.zones.length !== clamped - (keepRich ? 1 : 0)) rebuilt = build(neutral + (clamped - (keepRich ? 1 : 0) - rebuilt.zones.length));
  if (keepRich) rebuilt = setRichCenter(rebuilt, true);
  const castles = startingCastleCount(design);
  if (typeof castles === "number") rebuilt = applyStartingCastles(rebuilt, castles);
  const growth = neutralGrowthValue(design);
  if (typeof growth === "number") rebuilt = applyNeutralGrowth(rebuilt, growth);
  rebuilt.includeGrail = design.includeGrail;
  rebuilt.templateName = design.templateName;
  rebuilt.templateDescription = design.templateDescription;
  rebuilt.nodeCountMode = mode;
  rebuilt.manualNodeCount = mode === "manual" ? rebuilt.zones.length : undefined;
  rebuilt.mapWidth = design.mapWidth;
  rebuilt.mapHeight = design.mapHeight;
  rebuilt.lockMapDimensions = design.lockMapDimensions;
  if (design.simpleSettings) rebuilt.simpleSettings = structuredClone(design.simpleSettings);
  return rebuilt;
}

function heroCastlesOf(design: TemplateDesign): number {
  const castles = startingCastleCount(design);
  return typeof castles === "number" ? castles : 1;
}

function withAllianceLine(description: string, playerCount: number, enabled: boolean): string {
  const kept = description.split("\n").map((line) => line.trimEnd()).filter((line) => line.trim() && !line.startsWith("Союзы:"));
  const sentence = allianceSentence(playerCount, enabled);
  if (sentence) kept.push(sentence);
  return kept.join("\n");
}

/**
 * Apply wizard edits onto the design. Only fields that actually changed are written,
 * and zone objects the wizard does not edit stay in place.
 */
export function patchDesignWithDraft(design: TemplateDesign, before: QuickStartDraft, after: QuickStartDraft): TemplateDesign {
  let next = design;
  const changed = (key: keyof QuickStartDraft) => before[key] !== after[key];
  if (changed("name")) next = { ...next, templateName: after.name };
  if (changed("mapSize")) {
    const size = legalMapSize(after.mapSize);
    next = { ...next, mapWidth: size, mapHeight: size, lockMapDimensions: true };
  }
  if (changed("playerCount")) next = setDesignPlayerCount(next, after.playerCount);
  if (changed("richness") || changed("difficulty")) {
    const simple = quickStartSimpleSettings(after);
    const current = normalizeSimpleSettings(next.simpleSettings);
    next = {
      ...next,
      simpleSettings: {
        ...current,
        ...(changed("richness") ? {
          resourcesPercent: simple.resourcesPercent,
          treasurePercent: simple.treasurePercent,
          artifactTierShift: simple.artifactTierShift,
          artifactDensity: simple.artifactDensity
        } : {}),
        ...(changed("difficulty") ? {
          zoneGuardPercent: simple.zoneGuardPercent,
          connectionGuardPercent: simple.connectionGuardPercent
        } : {})
      }
    };
  }
  if (changed("heroCountMin") || changed("heroCountMax") || changed("heroCountIncrement") || changed("heroHireBan") || changed("gameMode") || changed("startingCastles")) {
    const castlesForHeroes = changed("startingCastles") ? after.startingCastles : heroCastlesOf(next);
    const designMin = designHeroCountMin(after.heroCountMin, castlesForHeroes, after.heroCountIncrement);
    next = {
      ...next,
      heroHireBan: after.gameMode === "SingleHero" ? true : after.heroHireBan,
      heroSettings: {
        heroCountMin: designMin,
        heroCountMax: Math.max(after.heroCountMax, after.heroCountMin, designMin),
        heroCountIncrement: after.heroCountIncrement
      }
    };
  }
  if (changed("victory") || changed("holdDays") || changed("gameMode") || changed("format") || changed("tournament")) {
    next = applyVictory(next, after);
    if (isCityHoldDesign(next)) next = setRichCenter(next, false);
  }
  if (changed("startingCastles")) {
    next = applyStartingCastles(next, after.startingCastles);
    const designMin = designHeroCountMin(after.heroCountMin, after.startingCastles, after.heroCountIncrement);
    next = {
      ...next,
      heroSettings: {
        heroCountMin: designMin,
        heroCountMax: Math.max(next.heroSettings.heroCountMax, after.heroCountMin, designMin),
        heroCountIncrement: after.heroCountIncrement
      }
    };
  }
  if (changed("neutralGrowth")) next = applyNeutralGrowth(next, after.neutralGrowth);
  if (changed("includeGrail")) next = setGrail(next, after.includeGrail);
  if (changed("richCenter")) next = setRichCenter(next, after.richCenter);
  if (changed("alliancesEnabled") || (changed("playerCount") && after.alliancesEnabled)) {
    next = { ...next, templateDescription: withAllianceLine(next.templateDescription, after.playerCount, after.alliancesEnabled) };
  }
  if (changed("symmetry")) next = placeSpawnSymmetry(next, after.symmetry);
  const mode = after.nodeCountMode;
  const topologyChanged = changed("playerCount") || changed("victory") || changed("format") || changed("gameMode");
  const countChanged = changed("nodeCount") || changed("nodeCountMode");
  const followSize = mode === "auto" && (changed("mapSize") || topologyChanged);
  const keepManualTotal = mode === "manual" && topologyChanged;
  if (layoutIsSimple(design) && (countChanged || followSize || keepManualTotal || changed("richCenter"))) {
    const extra = hasRichCenter(next) ? 1 : 0;
    const total = mode === "auto"
      ? automaticNodeCount(next.mapWidth, next.playerCount, nodeVictory(next), extra)
      : after.nodeCount;
    if (next.zones.length !== total || topologyChanged) next = applyNodeCount(next, total, mode);
    else next = { ...next, nodeCountMode: mode, manualNodeCount: mode === "manual" ? total : undefined };
  }
  return next;
}
