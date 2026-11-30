// Generates example .rmg.json files into samples/ and checks them against the official templates.
// Run: npx vitest run scripts/generate-samples.test.ts
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildBalancedRandomMapSettings, createBalancedRandomMapDraft, applyBalancedRandomBoardLayout } from "@/balancedRandomMap";
import { generateTemplate } from "@/generator/templateGenerator";
import { designToTemplate, templateToDesign } from "@/design/conversion";
import { validateDesign } from "@/design/validation";
import { collectRmgDiagnostics } from "@/rmgDiagnostics";
import { parseRmgTemplate, serializeRmgTemplate, type RmgTemplate } from "@/types";
import { TOURNAMENT_PRESETS } from "@/tournament";
import type { TemplateDesign } from "@/design/model";
import { setZoneCastleCount } from "@/design/simpleSettings";

const OUT = path.resolve(__dirname, "../samples");
const OFFICIAL = path.resolve(__dirname, "../docs/reference/olden-era-rmg-templates");

type Obj = Record<string, unknown>;
function collectKeys(templates: Obj[]) {
  const top = new Set<string>(), variant = new Set<string>(), zone = new Set<string>(), conn = new Set<string>(), rules = new Set<string>(), win = new Set<string>();
  for (const tpl of templates) {
    Object.keys(tpl).forEach((k) => top.add(k));
    const gr = (tpl.gameRules ?? {}) as Obj;
    Object.keys(gr).forEach((k) => rules.add(k));
    Object.keys((gr.winConditions ?? {}) as Obj).forEach((k) => win.add(k));
    for (const v of (tpl.variants ?? []) as Obj[]) {
      Object.keys(v).forEach((k) => variant.add(k));
      for (const z of (v.zones ?? []) as Obj[]) Object.keys(z).forEach((k) => zone.add(k));
      for (const c of (v.connections ?? []) as Obj[]) Object.keys(c).forEach((k) => conn.add(k));
    }
  }
  return { top, variant, zone, conn, rules, win };
}

const official = fs.readdirSync(OFFICIAL).filter((f) => f.endsWith(".rmg.json")).map((f) => JSON.parse(fs.readFileSync(path.join(OFFICIAL, f), "utf8")) as Obj);
const officialKeys = collectKeys(official);

function baseDesign(playerCount: number, opts: { tournament?: boolean; neutral?: Partial<Record<string, number>>; name: string }): TemplateDesign {
  const draft = createBalancedRandomMapDraft();
  draft.templateName = opts.name;
  draft.playerCount = playerCount;
  draft.gameType = playerCount === 2 ? "Duel" : "FreeForAll";
  draft.mapSize = playerCount === 2 ? "Medium" : "Large";
  draft.victoryCondition = opts.tournament ? "Tournament" : "Classic";
  draft.neutralSplit = { ...draft.neutralSplit, ...(opts.neutral ?? {}) } as typeof draft.neutralSplit;
  draft.seed = "olden-era-studio-sample";
  const settings = buildBalancedRandomMapSettings(draft);
  return applyBalancedRandomBoardLayout(templateToDesign(generateTemplate(settings)));
}

function unknownKeys(tpl: RmgTemplate): string[] {
  const k = collectKeys([tpl as unknown as Obj]);
  const out: string[] = [];
  const diff = (name: string, a: Set<string>, b: Set<string>) => a.forEach((x) => { if (!b.has(x)) out.push(`${name}.${x}`); });
  diff("top", k.top, officialKeys.top); diff("variant", k.variant, officialKeys.variant); diff("zone", k.zone, officialKeys.zone);
  diff("connection", k.conn, officialKeys.conn); diff("gameRules", k.rules, officialKeys.rules); diff("winConditions", k.win, officialKeys.win);
  return out;
}

const report: string[] = [];
function emit(file: string, design: TemplateDesign) {
  const validation = validateDesign(design);
  expect(validation.errors, `${file}: design errors`).toEqual([]);
  const tpl = designToTemplate(design);
  const text = serializeRmgTemplate(tpl); // same serializer as the app's Export button
  const reparsed = parseRmgTemplate(text);
  const diag = collectRmgDiagnostics(reparsed);
  expect(diag.errors.map((d) => d.message), `${file}: rmg diagnostics`).toEqual([]);
  const extra = unknownKeys(reparsed);
  expect(extra, `${file}: keys not present in any official template`).toEqual([]);
  fs.writeFileSync(path.join(OUT, file), text);
  const wc = (reparsed.gameRules as Obj | undefined)?.winConditions as Obj | undefined;
  report.push(`${file}: zones=${reparsed.variants?.[0]?.zones?.length}, connections=${reparsed.variants?.[0]?.connections?.length}, warnings=${validation.warnings.length + diag.warnings.length}` +
    (wc?.tournament ? `, tournamentAnnounceDays=${JSON.stringify(wc.tournamentAnnounceDays)}, tournamentDays=${JSON.stringify(wc.tournamentDays)}, points=${wc.tournamentPointsToWin}` : ""));
  return reparsed;
}

describe("samples", () => {
  it("writes and validates sample templates", () => {
    fs.mkdirSync(OUT, { recursive: true });

    emit("01-classic-2p.rmg.json", baseDesign(2, { name: "Studio Classic 2P" }));
    emit("02-classic-4p.rmg.json", baseDesign(4, { name: "Studio Classic 4P" }));

    const rich = baseDesign(4, { name: "Studio Rich 4P (simple settings)", neutral: { neutralLowNoCastleCount: 2, neutralLowCastleCount: 1, neutralMediumCastleCount: 3, neutralHighNoCastleCount: 2 } });
    rich.simpleSettings = { resourcesPercent: 150, treasurePercent: 175, artifactTierShift: 1, artifactDensity: 2, zoneGuardPercent: 130, connectionGuardPercent: 150 };
    for (const zone of rich.zones) if (zone.role === "Spawn") setZoneCastleCount(zone, 2);
    rich.heroSettings = { ...rich.heroSettings, heroCountMin: 4, heroCountMax: 10 };
    const richBase = designToTemplate({ ...rich, simpleSettings: undefined });
    const richTpl = emit("03-simple-settings-4p.rmg.json", rich);
    expect(richTpl.variants[0].zones.length).toBe(4 + 8);
    // Prove the sliders changed the output relative to the same design without them.
    const z0 = richTpl.variants[0].zones.find((z) => (z as Obj).guardedContentValue !== undefined) as Obj;
    const b0 = richBase.variants[0].zones.find((z) => (z as Obj).name === z0.name) as Obj;
    expect(Number(z0.guardedContentValue)).toBeGreaterThan(Number(b0.guardedContentValue));

    const custom = baseDesign(2, { name: "Studio Tournament (custom rounds)", tournament: true });
    custom.tournamentRules = { ...custom.tournamentRules, enabled: true, pointsToWin: 3, saveArmy: true, scheduleMode: "rounds",
      rounds: [ { announceDay: 6, daysToBattle: 4 }, { announceDay: 12, daysToBattle: 5 }, { announceDay: 20, daysToBattle: 6 }, { announceDay: 28, daysToBattle: 7 }, { announceDay: 37, daysToBattle: 8 } ] };
    const ct = emit("04-tournament-custom-rounds.rmg.json", custom);
    const wc = (ct.gameRules as Obj).winConditions as Obj;
    expect(wc.tournamentAnnounceDays).toEqual([6, 12, 20, 28, 37]);
    expect(wc.tournamentDays).toEqual([4, 5, 6, 7, 8]);

    const interval = baseDesign(2, { name: "Studio Tournament (first battle + interval)", tournament: true });
    interval.tournamentRules = { ...interval.tournamentRules, enabled: true, scheduleMode: "interval", firstTournamentDay: 10, interval: 6, pointsToWin: 2 };
    emit("05-tournament-interval.rmg.json", interval);

    for (const preset of TOURNAMENT_PRESETS) {
      const d = baseDesign(2, { name: `Studio Tournament (${preset.id})`, tournament: true });
      d.tournamentRules = { ...d.tournamentRules, enabled: true, pointsToWin: preset.pointsToWin, saveArmy: preset.saveArmy, scheduleMode: "rounds", rounds: preset.rounds.map((r) => ({ ...r })) };
      const tpl = emit(`06-tournament-preset-${preset.id}.rmg.json`, d);
      const w = (tpl.gameRules as Obj).winConditions as Obj;
      expect(w.tournamentAnnounceDays).toEqual(preset.rounds.map((r) => r.announceDay));
      expect(w.tournamentDays).toEqual(preset.rounds.map((r) => r.daysToBattle));
    }

    fs.writeFileSync(path.join(OUT, "VALIDATION.txt"), [
      `Generated ${new Date().toISOString()}`,
      `Checked against ${official.length} official templates in docs/reference/olden-era-rmg-templates:`,
      " - validateDesign: no errors; parseRmgTemplate round-trip OK; collectRmgDiagnostics: no errors",
      " - every top-level / variant / zone / connection / gameRules / winConditions key also appears in at least one official template",
      "",
      ...report
    ].join("\n") + "\n");
  });
});
