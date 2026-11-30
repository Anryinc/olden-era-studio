import { Copy, RefreshCw, Sparkles } from "lucide-react";
import { useMemo, useState, type JSX } from "react";
import {
  balancedRandomBorderGuardOptions,
  balancedRandomChaosLevelOptions,
  balancedRandomGameLengthOptions,
  balancedRandomGameTypeOptions,
  balancedRandomMapSizeOptions,
  balancedRandomTopologyOptions,
  balancedRandomVictoryConditionOptions,
  buildBalancedRandomMapSettings,
  countBalancedRandomZones,
  createBalancedRandomMapDraft,
  type BalancedRandomNeutralSplitDraft,
  type BalancedRandomToggleOverride,
  type BalancedRandomMapDraft
} from "@/balancedRandomMap";
import { connectionStyleOptions, contentPresetOptions, paceOptions, presetOptions, terrainOptions, validateSettings } from "@/settings";
import type { GeneratorSettings } from "@/types";
import { Alert, CheckField, ConfigField } from "@/components/builder/formHelpers";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, SteppedValueSlider } from "@/components/ui/form-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/radix";

import { t } from "@/i18n";
export function BalancedRandomMapDialog({
  open,
  onOpenChange,
  onGenerate
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  onGenerate(settings: GeneratorSettings): boolean;
}): JSX.Element {
  const [draft, setDraft] = useState<BalancedRandomMapDraft>(() => createBalancedRandomMapDraft());
  const settings = useMemo(() => buildBalancedRandomMapSettings(draft), [draft]);
  const validation = useMemo(() => validateSettings(settings), [settings]);
  const zoneCount = countBalancedRandomZones(settings);

  function update<K extends keyof BalancedRandomMapDraft>(key: K, value: BalancedRandomMapDraft[K]): void {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateGameType(value: BalancedRandomMapDraft["gameType"]): void {
    setDraft((current) => ({
      ...current,
      gameType: value,
      playerCount: value === "Duel" ? 2 : value === "PvE" ? Math.max(4, current.playerCount) : current.playerCount
    }));
  }

  function updateVictoryCondition(value: BalancedRandomMapDraft["victoryCondition"]): void {
    setDraft((current) => ({
      ...current,
      victoryCondition: value,
      playerCount: value === "Tournament" ? 2 : current.playerCount
    }));
  }

  function updateNeutralSplit<K extends keyof BalancedRandomNeutralSplitDraft>(key: K, value: BalancedRandomNeutralSplitDraft[K]): void {
    setDraft((current) => ({
      ...current,
      neutralSplit: {
        ...current.neutralSplit,
        [key]: value
      }
    }));
  }

  function updateOptionalNumber<K extends "maxPortalConnections" | "minNeutralZonesBetweenPlayers">(key: K, value: string): void {
    const trimmed = value.trim();
    update(key, trimmed === "" ? undefined : Math.max(0, Number(trimmed)) as BalancedRandomMapDraft[K]);
  }

  function updateToggleOverride<K extends "noDirectPlayerConnections" | "matchPlayerCastleFactions">(key: K, value: string): void {
    update(key, value as BalancedRandomToggleOverride as BalancedRandomMapDraft[K]);
  }

  function handleGenerate(): void {
    if (onGenerate(settings)) onOpenChange(false);
  }

  function randomizeSeed(): void {
    update("seed", String(Math.floor(Math.random() * 2_147_483_647)));
  }

  function copySeed(): void {
    void navigator.clipboard?.writeText(String(settings.seed ?? ""));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <header className="dialog-heading">
          <div>
            <DialogTitle>{t("Balanced Random Map")}</DialogTitle>
            <DialogDescription>{t("Simple generator for complete maps from a few player-facing choices, with advanced map-shaping controls still available when needed.")}</DialogDescription>
          </div>
        </header>

        <div className="balanced-random-dialog">
          <div className="balanced-random-dialog__grid">
            <div className="form-grid form-grid--three">
              <ConfigField configKey="global.templateName" label={t("Template Name")}>
                <Input value={draft.templateName} onChange={(event) => update("templateName", event.currentTarget.value)} />
              </ConfigField>
              <ConfigField configKey="game.type" label={t("Game Type")}>
                <NativeSelect value={draft.gameType} onChange={(event) => updateGameType(event.currentTarget.value as BalancedRandomMapDraft["gameType"])}>
                  {balancedRandomGameTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
              <ConfigField configKey="players.count" label={t("Players")}>
                <SteppedValueSlider
                  min={2}
                  max={8}
                  value={draft.playerCount}
                  disabled={draft.gameType === "Duel" || draft.victoryCondition === "Tournament"}
                  onChange={(event) => update("playerCount", Number(event.currentTarget.value) as BalancedRandomMapDraft["playerCount"])}
                />
              </ConfigField>
            </div>

            <div className="form-grid form-grid--three">
              <ConfigField configKey="map.size" label={t("Map Size")}>
                <NativeSelect value={draft.mapSize} onChange={(event) => update("mapSize", event.currentTarget.value as BalancedRandomMapDraft["mapSize"])}>
                  {balancedRandomMapSizeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
              <ConfigField configKey="game.length" label={t("Game Length")}>
                <NativeSelect value={draft.gameLength} onChange={(event) => update("gameLength", event.currentTarget.value as BalancedRandomMapDraft["gameLength"])}>
                  {balancedRandomGameLengthOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
              <ConfigField configKey="chaos.level" label={t("Chaos Level")}>
                <NativeSelect value={draft.chaosLevel} onChange={(event) => update("chaosLevel", event.currentTarget.value as BalancedRandomMapDraft["chaosLevel"])}>
                  {balancedRandomChaosLevelOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
            </div>

            <div className="form-grid form-grid--three">
              <ConfigField configKey="victory.condition" label={t("Victory Condition")}>
                <NativeSelect value={draft.victoryCondition} onChange={(event) => updateVictoryCondition(event.currentTarget.value as BalancedRandomMapDraft["victoryCondition"])}>
                  {balancedRandomVictoryConditionOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
              <ConfigField configKey="border.guards" label={t("Border Guards")}>
                <NativeSelect value={draft.borderGuardLevel} onChange={(event) => update("borderGuardLevel", event.currentTarget.value as BalancedRandomMapDraft["borderGuardLevel"])}>
                  {balancedRandomBorderGuardOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
              <ConfigField configKey="seed" label={t("Seed (optional)")}>
                <div className="balanced-random-dialog__seed">
                  <Input value={draft.seed} inputMode="numeric" placeholder={t("Random every time")} onChange={(event) => update("seed", event.currentTarget.value)} />
                  <Button type="button" variant="ghost" size="icon" title={t("Randomize seed")} aria-label={t("Randomize seed")} onClick={randomizeSeed}><RefreshCw size={14} /></Button>
                  <Button type="button" variant="ghost" size="icon" title={t("Copy resolved seed")} aria-label={t("Copy resolved seed")} onClick={copySeed}><Copy size={14} /></Button>
                </div>
              </ConfigField>
            </div>
          </div>

          <div className="checks">
            <CheckField checked={draft.water} onCheckedChange={(checked) => update("water", checked)}>{t("Add water border")}</CheckField>
            <CheckField checked={draft.naturalExpansion} onCheckedChange={(checked) => update("naturalExpansion", checked)}>{t("Add natural expansion zones")}</CheckField>
            <CheckField checked={draft.randomPortals} onCheckedChange={(checked) => update("randomPortals", checked)}>{t("Allow extra random portals")}</CheckField>
            <CheckField checked={draft.strongerNeutrals} onCheckedChange={(checked) => update("strongerNeutrals", checked)}>{t("Use stronger neutral armies")}</CheckField>
          </div>

          <details className="raw-details">
            <summary>{t("Advanced")}</summary>

            <div className="balanced-random-dialog__grid">
              <div className="form-grid form-grid--three">
                <ConfigField configKey="zones.neutral.count" label={t("Neutral Zones")}>
                  <SteppedValueSlider
                    min={0}
                    max={24}
                    value={draft.neutralZoneCount}
                    onChange={(event) => update("neutralZoneCount", Number(event.currentTarget.value) as BalancedRandomMapDraft["neutralZoneCount"])}
                  />
                </ConfigField>
                <ConfigField configKey="generation.preset" label={t("Generation Preset")}>
                  <NativeSelect value={draft.generationPreset} onChange={(event) => update("generationPreset", event.currentTarget.value as BalancedRandomMapDraft["generationPreset"])}>
                    {presetOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                </ConfigField>
                <ConfigField configKey="pace" label={t("Pace Override")}>
                  <NativeSelect value={draft.pacePreset} onChange={(event) => update("pacePreset", event.currentTarget.value as BalancedRandomMapDraft["pacePreset"])}>
                    {paceOptions.map((option) => <option key={option.value} value={option.value}>{option.value === "Custom" ? "Auto" : option.label}</option>)}
                  </NativeSelect>
                </ConfigField>
              </div>

              <div className="form-grid form-grid--three">
                <ConfigField configKey="topology" label={t("Topology")}>
                  <NativeSelect value={draft.topology} onChange={(event) => update("topology", event.currentTarget.value as BalancedRandomMapDraft["topology"])}>
                    {balancedRandomTopologyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                </ConfigField>
                <ConfigField configKey="content.preset" label={t("Content Focus")}>
                  <NativeSelect value={draft.contentPreset} onChange={(event) => update("contentPreset", event.currentTarget.value as BalancedRandomMapDraft["contentPreset"])}>
                    {contentPresetOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                </ConfigField>
                <ConfigField configKey="terrain.theme" label={t("Terrain Theme")}>
                  <NativeSelect value={draft.terrainTheme} onChange={(event) => update("terrainTheme", event.currentTarget.value as BalancedRandomMapDraft["terrainTheme"])}>
                    {terrainOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                </ConfigField>
              </div>

              <div className="form-grid form-grid--three">
                <ConfigField configKey="connection.style" label={t("Connection Style")}>
                  <NativeSelect value={draft.connectionStylePreset} onChange={(event) => update("connectionStylePreset", event.currentTarget.value as BalancedRandomMapDraft["connectionStylePreset"])}>
                    {connectionStyleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                </ConfigField>
                <ConfigField configKey="connections.portal.max" label={t("Max Portal Connections")}>
                  <Input
                    type="number"
                    min={0}
                    value={draft.maxPortalConnections ?? ""}
                    placeholder={t("Auto")}
                    onChange={(event) => updateOptionalNumber("maxPortalConnections", event.currentTarget.value)}
                  />
                </ConfigField>
              </div>

              <div className="form-grid form-grid--three">
                <ConfigField configKey="players.direct" label={t("Direct Player Connections")}>
                  <NativeSelect value={draft.noDirectPlayerConnections} onChange={(event) => updateToggleOverride("noDirectPlayerConnections", event.currentTarget.value)}>
                    <option value="Auto">{t("Auto")}</option>
                    <option value="Disabled">{t("Allow direct routes")}</option>
                    <option value="Enabled">{t("Block direct routes")}</option>
                  </NativeSelect>
                </ConfigField>
                <ConfigField configKey="zones.neutral.minBetweenPlayers" label={t("Min Neutral Zones Between Players")}>
                  <Input
                    type="number"
                    min={0}
                    value={draft.minNeutralZonesBetweenPlayers ?? ""}
                    placeholder={t("Auto")}
                    onChange={(event) => updateOptionalNumber("minNeutralZonesBetweenPlayers", event.currentTarget.value)}
                  />
                </ConfigField>
                <ConfigField configKey="players.castles.matchFactions" label={t("Match Player Castle Factions")}>
                  <NativeSelect value={draft.matchPlayerCastleFactions} onChange={(event) => updateToggleOverride("matchPlayerCastleFactions", event.currentTarget.value)}>
                    <option value="Auto">{t("Auto")}</option>
                    <option value="Enabled">{t("Match factions")}</option>
                    <option value="Disabled">{t("Do not match")}</option>
                  </NativeSelect>
                </ConfigField>
              </div>

              <div className="form-grid form-grid--three">
                <ConfigField configKey="zones.neutral.lowNoCastle" label={t("Neutral Low / No Castle")}>
                  <Input type="number" min={0} value={draft.neutralSplit.neutralLowNoCastleCount} onChange={(event) => updateNeutralSplit("neutralLowNoCastleCount", Math.max(0, Number(event.currentTarget.value)))} />
                </ConfigField>
                <ConfigField configKey="zones.neutral.lowCastle" label={t("Neutral Low / Castle")}>
                  <Input type="number" min={0} value={draft.neutralSplit.neutralLowCastleCount} onChange={(event) => updateNeutralSplit("neutralLowCastleCount", Math.max(0, Number(event.currentTarget.value)))} />
                </ConfigField>
                <ConfigField configKey="zones.neutral.mediumNoCastle" label={t("Neutral Medium / No Castle")}>
                  <Input type="number" min={0} value={draft.neutralSplit.neutralMediumNoCastleCount} onChange={(event) => updateNeutralSplit("neutralMediumNoCastleCount", Math.max(0, Number(event.currentTarget.value)))} />
                </ConfigField>
              </div>

              <div className="form-grid form-grid--three">
                <ConfigField configKey="zones.neutral.mediumCastle" label={t("Neutral Medium / Castle")}>
                  <Input type="number" min={0} value={draft.neutralSplit.neutralMediumCastleCount} onChange={(event) => updateNeutralSplit("neutralMediumCastleCount", Math.max(0, Number(event.currentTarget.value)))} />
                </ConfigField>
                <ConfigField configKey="zones.neutral.highNoCastle" label={t("Neutral High / No Castle")}>
                  <Input type="number" min={0} value={draft.neutralSplit.neutralHighNoCastleCount} onChange={(event) => updateNeutralSplit("neutralHighNoCastleCount", Math.max(0, Number(event.currentTarget.value)))} />
                </ConfigField>
                <ConfigField configKey="zones.neutral.highCastle" label={t("Neutral High / Castle")}>
                  <Input type="number" min={0} value={draft.neutralSplit.neutralHighCastleCount} onChange={(event) => updateNeutralSplit("neutralHighCastleCount", Math.max(0, Number(event.currentTarget.value)))} />
                </ConfigField>
              </div>
            </div>
          </details>

          <div className="balanced-random-dialog__summary" aria-label={t("Balanced random map summary")}>
            <span><Sparkles size={14} />{settings.mapWidth} x {settings.mapHeight}</span>
            <span><Sparkles size={14} />{zoneCount}{t(" total zones")}</span>
            <span><Sparkles size={14} />{settings.topology === "Default" ? "Ring" : settings.topology}</span>
            <span><Sparkles size={14} />{t("Seed ")}{settings.seed}</span>
            <span><Sparkles size={14} />{draft.borderGuardLevel}{t(" guards")}</span>
            <span><Sparkles size={14} />{balancedRandomVictoryConditionOptions.find((option) => option.value === draft.victoryCondition)?.label ?? draft.victoryCondition}</span>
          </div>

          {validation.errors.length > 0 ? (
            <Alert tone="danger">
              {validation.errors.map((error) => <div key={error}>{t(error)}</div>)}
            </Alert>
          ) : null}

          {validation.warnings.length > 0 ? (
            <Alert tone="warning">
              {validation.warnings.map((warning) => <div key={warning}>{t(warning)}</div>)}
            </Alert>
          ) : null}

          <div className="dialog-actions">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>{t("Cancel")}</Button>
            <Button variant="primary" onClick={handleGenerate} disabled={validation.errors.length > 0}>{t("Generate Simple Map")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
