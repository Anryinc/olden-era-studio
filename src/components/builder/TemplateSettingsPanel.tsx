import { Ban, FileJson, Maximize2, Settings2, Swords, Trophy, Users } from "lucide-react";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { gameModeOptions, terrainOptions, victoryOptions } from "@/settings";
import type { TemplateDesign } from "@/design";
import { SPELL_BAN_CATALOG } from "@/spellCatalog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HelpIcon, Input, NativeSelect, SteppedValueSlider, Textarea } from "@/components/ui/form-controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/radix";
import { CheckField, ConfigField } from "@/components/builder/formHelpers";
import { SpellBanDialog } from "@/components/builder/SpellBanDialog";
import { TournamentScheduleEditor } from "@/components/builder/TournamentScheduleEditor";

import { t } from "@/i18n";
export function TemplateSettingsPanel({
  design,
  onGlobal,
  onPlayerCount,
  onMapDimension,
  onLockMapDimensions,
  onHero,
  onGameEnd
}: {
  design: TemplateDesign;
  onGlobal<K extends keyof TemplateDesign>(key: K, value: TemplateDesign[K]): void;
  onPlayerCount(playerCount: number): void;
  onMapDimension(key: "mapWidth" | "mapHeight", value: number): void;
  onLockMapDimensions(locked: boolean): void;
  onHero(key: keyof TemplateDesign["heroSettings"], value: number): void;
  onGameEnd(key: keyof TemplateDesign["gameEndConditions"], value: boolean | number | string): void;
}): JSX.Element {
  const [rulesDialogOpen, setRulesDialogOpen] = useState(false);
  const [spellBanDialogOpen, setSpellBanDialogOpen] = useState(false);
  const showLostStartCityDay = design.gameEndConditions.lostStartCity || design.gameEndConditions.victoryCondition === "win_condition_3";
  const showCityHoldDays = design.gameEndConditions.cityHold || design.gameEndConditions.victoryCondition === "win_condition_5";
  const showGladiatorRules = design.gameEndConditions.victoryCondition === "win_condition_4" || design.gladiatorArenaRules.enabled;
  const showTournamentRules = design.gameEndConditions.victoryCondition === "win_condition_6" || design.tournamentRules.enabled;
  const bannedSpellIds = design.globalBans.magics ?? [];
  const bannedSpellPreview = useMemo(() => {
    const catalogById = new Map(SPELL_BAN_CATALOG.map((spell) => [spell.id, spell]));
    return bannedSpellIds.map((id) => catalogById.get(id)).filter(Boolean).slice(0, 5);
  }, [bannedSpellIds]);

  function updateBannedSpellIds(magics: string[]): void {
    const nextGlobalBans = { ...design.globalBans };
    if (magics.length > 0) nextGlobalBans.magics = magics;
    else delete nextGlobalBans.magics;
    onGlobal("globalBans", nextGlobalBans);
  }

  return (
    <Card className="template-settings-card">
      <CardHeader className="template-settings-card__header">
        <div>
          <CardTitle><FileJson size={17} />{t("Template Settings")}</CardTitle>
          <CardDescription>{t("Core output settings for the generated .rmg.json file.")}</CardDescription>
        </div>
        <div className="resource-icons" aria-hidden="true">
          {["resource-wood", "resource-ore", "resource-crystals", "resource-mercury", "resource-chest"].map((name) => (
            <img key={name} src={`/assets/olden-era/map-objects/${name}.png`} alt="" />
          ))}
        </div>
      </CardHeader>
      <CardContent className="compact-form template-settings-card__content">
        <section className="template-settings-card__panel" aria-label={t("Template identity")}>
          <div className="template-settings-card__identity-grid">
            <div className="template-settings-card__field-shell">
              <ConfigField configKey="global.templateName" label={t("Template Name")} className="template-settings-card__field">
                <Input value={design.templateName} onChange={(event) => onGlobal("templateName", event.currentTarget.value)} />
              </ConfigField>
            </div>
            <div className="template-settings-card__field-shell">
              <ConfigField configKey="global.templateDescription" label={t("Template Description")} className="template-settings-card__field">
                <Textarea rows={4} value={design.templateDescription} onChange={(event) => onGlobal("templateDescription", event.currentTarget.value)} />
              </ConfigField>
            </div>
          </div>
        </section>
        <section className="template-settings-card__panel" aria-label={t("Game setup")}>
          <PanelHeading
            title={t("Basics & Players")}
            icon={<Users size={16} />}
            help={t("Core match flow")}
            detail={t("Pick the top-level game mode, open advanced rules, and tune the player count from one place.")}
          />
          <div className="template-settings-card__setup-grid form-grid form-grid--two">
            <div className="template-settings-card__field-shell">
              <ConfigField configKey="global.gameMode" label={t("Game Mode")} className="template-settings-card__field template-settings-card__field--mode">
                <NativeSelect value={design.gameMode} onChange={(event) => onGlobal("gameMode", event.currentTarget.value)}>
                  {gameModeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
            </div>
            <div className="template-settings-card__field-shell">
              <ConfigField configKey="global.playerCount" label={t("Players")} className="template-settings-card__field template-settings-card__field--player">
                <SteppedValueSlider min={2} max={8} value={design.playerCount} onChange={(event) => onPlayerCount(Number(event.currentTarget.value))} defaultValue={2} badgeColor="gold" />
              </ConfigField>
            </div>
            <Button type="button" variant="blue" className="template-settings-card__rules-button" onClick={() => setRulesDialogOpen(true)}>
              <Settings2 size={16} />{t("Rules & Victory")}</Button>
          </div>
        </section>
        <section className="template-settings-card__panel" aria-label={t("Map size")}>
          <PanelHeading
            title={t("Dimensions & Size")}
            icon={<Maximize2 size={16} />}
            help={t("Template dimensions")}
            detail={t("Width and height are written straight into the exported template. Use presets for common competitive sizes or fine-tune with the sliders.")}
          />
          <div className={`template-settings-card__map-grid form-grid ${design.lockMapDimensions ? "template-settings-card__map-grid--locked" : "form-grid--two template-settings-card__map-grid--unlocked"}`}>
            <div className="template-settings-card__field-shell template-settings-card__dimension">
              <ConfigField configKey="global.mapWidth" label={t("Width")} className="template-settings-card__field template-settings-card__field--dimension">
                <SteppedValueSlider min={96} max={512} step={16} value={design.mapWidth} onChange={(event) => onMapDimension("mapWidth", Number(event.currentTarget.value))} defaultValue={160} badgeColor="gold" />
              </ConfigField>
            </div>
            {!design.lockMapDimensions && (
              <div className="template-settings-card__field-shell template-settings-card__dimension">
                <ConfigField configKey="global.mapHeight" label={t("Height")} className="template-settings-card__field template-settings-card__field--dimension">
                  <SteppedValueSlider min={96} max={512} step={16} value={design.mapHeight} onChange={(event) => onMapDimension("mapHeight", Number(event.currentTarget.value))} defaultValue={160} badgeColor="gold" />
                </ConfigField>
              </div>
            )}
            <div className="template-settings-card__map-actions">
              <div className="checks">
                <CheckField checked={design.lockMapDimensions} onCheckedChange={onLockMapDimensions}>{t("Lock width and height together")}</CheckField>
              </div>
            </div>
          </div>
        </section>
      </CardContent>
      <Dialog open={rulesDialogOpen} onOpenChange={setRulesDialogOpen}>
        <DialogContent className="rules-victory-dialog">
          <div className="dialog-heading">
            <div>
              <DialogTitle>{t("Rules & Victory")}</DialogTitle>
              <DialogDescription>{t("Victory conditions, match tuning, terrain defaults, and advanced rules.")}</DialogDescription>
            </div>
          </div>
          <div className="dialog-section">
            <h3 className="dialog-section__heading">
              <Trophy size={16} />{t("Game End Conditions")}</h3>
            <div className="form-grid form-grid--three">
              <ConfigField configKey="global.terrainTheme" label={t("Terrain Default")}>
                <NativeSelect value={design.terrainTheme} onChange={(event) => onGlobal("terrainTheme", event.currentTarget.value as TemplateDesign["terrainTheme"])}>
                  {terrainOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </ConfigField>
              <ConfigField configKey="global.victoryCondition" label={t("Victory")}>
                <NativeSelect value={design.gameEndConditions.victoryCondition} onChange={(event) => onGameEnd("victoryCondition", event.currentTarget.value)}>
                  {[...victoryOptions, { value: "win_condition_6", label: t("Tournament") }].map((option) => (
                    <option key={option.value} value={option.value} disabled={option.value === "win_condition_6" && design.playerCount !== 2 && design.gameEndConditions.victoryCondition !== "win_condition_6"}>
                      {option.label}{option.value === "win_condition_6" && design.playerCount !== 2 ? t(" (2 players only)") : ""}
                    </option>
                  ))}
                </NativeSelect>
              </ConfigField>
              {showCityHoldDays ? (
                <ConfigField configKey="global.cityHoldDays" label={t("City Hold Days")}>
                  <SteppedValueSlider min={1} max={30} value={design.gameEndConditions.cityHoldDays} onChange={(event) => onGameEnd("cityHoldDays", Number(event.currentTarget.value))} defaultValue={6} badgeColor="gold" />
                </ConfigField>
              ) : null}
              {showLostStartCityDay ? (
                <ConfigField configKey="global.lostStartCityDay" label={t("Lost Start City Day")}>
                  <SteppedValueSlider min={1} max={30} value={design.gameEndConditions.lostStartCityDay} onChange={(event) => onGameEnd("lostStartCityDay", Number(event.currentTarget.value))} defaultValue={3} badgeColor="gold" />
                </ConfigField>
              ) : null}
            </div>
            <div className="checks template-settings-card__rule-checks">
              <CheckField checked={design.gameEndConditions.lostStartCity} onCheckedChange={(checked) => onGameEnd("lostStartCity", checked)}>{t("Lose when starting city is lost")}</CheckField>
              <CheckField checked={design.gameEndConditions.lostStartHero} onCheckedChange={(checked) => onGameEnd("lostStartHero", checked)}>{t("Lose when starting hero is lost")}</CheckField>
            </div>

            {showGladiatorRules ? (
              <div className="dialog-sub-section">
                <h4 className="dialog-section__subheading">{t("Gladiator Rules")}</h4>
                <div className="checks template-settings-card__rule-checks">
                  <CheckField checked={design.gladiatorArenaRules.enabled} onCheckedChange={(checked) => onGlobal("gladiatorArenaRules", { ...design.gladiatorArenaRules, enabled: checked })}>{t("Enable Gladiator rules")}</CheckField>
                </div>
                <div className="form-grid form-grid--two">
                  <ConfigField configKey="global.gladiatorArenaRules.daysDelayStart" label={t("Gladiator Start Delay")}>
                    <SteppedValueSlider min={1} max={60} value={design.gladiatorArenaRules.daysDelayStart} onChange={(event) => onGlobal("gladiatorArenaRules", { ...design.gladiatorArenaRules, daysDelayStart: Number(event.currentTarget.value) })} defaultValue={30} badgeColor="gold" />
                  </ConfigField>
                  <ConfigField configKey="global.gladiatorArenaRules.countDay" label={t("Gladiator Count Day")}>
                    <SteppedValueSlider min={1} max={30} value={design.gladiatorArenaRules.countDay} onChange={(event) => onGlobal("gladiatorArenaRules", { ...design.gladiatorArenaRules, countDay: Number(event.currentTarget.value) })} defaultValue={3} badgeColor="gold" />
                  </ConfigField>
                </div>
              </div>
            ) : null}

            {showTournamentRules ? (
              <div className="dialog-sub-section">
                <h4 className="dialog-section__subheading">{t("Tournament Rules")}</h4>
                <TournamentScheduleEditor
                  rules={design.tournamentRules}
                  playerCount={design.playerCount}
                  onChange={(next) => onGlobal("tournamentRules", next)}
                />
              </div>
            ) : null}
          </div>
          <div className="dialog-section">
            <h3 className="dialog-section__heading">
              <Swords size={16} />{t("Hero Rules")}</h3>
            <div className="form-grid form-grid--three">
              <ConfigField configKey="global.heroCountMin" label={t("Initial Hero Cap")}>
                <SteppedValueSlider min={1} max={12} value={design.heroSettings.heroCountMin} onChange={(event) => onHero("heroCountMin", Number(event.currentTarget.value))} defaultValue={4} badgeColor="violet" />
              </ConfigField>
              <ConfigField configKey="global.heroCountMax" label={t("Max Hero Cap")}>
                <SteppedValueSlider min={1} max={12} value={design.heroSettings.heroCountMax} onChange={(event) => onHero("heroCountMax", Number(event.currentTarget.value))} defaultValue={8} badgeColor="violet" />
              </ConfigField>
              <ConfigField configKey="global.heroCountIncrement" label={t("Increase / Castle")}>
                <SteppedValueSlider min={0} max={10} value={design.heroSettings.heroCountIncrement} onChange={(event) => onHero("heroCountIncrement", Number(event.currentTarget.value))} defaultValue={1} badgeColor="violet" />
              </ConfigField>
              <ConfigField configKey="global.factionLawsExpPercent" label={t("Faction Laws XP %")}>
                <SteppedValueSlider min={25} max={200} step={5} value={design.factionLawsExpPercent} onChange={(event) => onGlobal("factionLawsExpPercent", Number(event.currentTarget.value))} defaultValue={100} badgeColor="violet" />
              </ConfigField>
              <ConfigField configKey="global.astrologyExpPercent" label={t("Astrology XP %")}>
                <SteppedValueSlider min={25} max={200} step={5} value={design.astrologyExpPercent} onChange={(event) => onGlobal("astrologyExpPercent", Number(event.currentTarget.value))} defaultValue={100} badgeColor="violet" />
              </ConfigField>
              <ConfigField configKey="global.movementBonus" label={t("Movement Bonus")}>
                <SteppedValueSlider min={-100} max={100} step={1} value={design.movementBonus} onChange={(event) => onGlobal("movementBonus", Number(event.currentTarget.value))} defaultValue={0} badgeColor="violet" />
              </ConfigField>
            </div>
            <div className="checks template-settings-card__rule-checks">
              <CheckField checked={design.heroHireBan} onCheckedChange={(checked) => onGlobal("heroHireBan", checked)}>{t("Ban hiring extra heroes")}</CheckField>
              <CheckField checked={design.encounterHoles} onCheckedChange={(checked) => onGlobal("encounterHoles", checked)}>{t("Enable encounter holes")}</CheckField>
            </div>
            <div className="form-grid form-grid--two">
              <ConfigField configKey="template.globalBans.magics" label={t("Banned Spells")}>
                <div className="spell-ban-summary">
                  <Button type="button" variant="blue" onClick={() => setSpellBanDialogOpen(true)}>
                    <Ban size={15} />{t("Ban Spells")}</Button>
                  <div className="spell-ban-summary__preview" aria-label={t("Banned spell preview")}>
                    {bannedSpellPreview.map((spell) => spell ? <img key={spell.id} src={spell.image} alt={spell.title} /> : null)}
                    <span>{bannedSpellIds.length === 0 ? t("None") : t("{n} banned", { n: bannedSpellIds.length })}</span>
                  </div>
                </div>
              </ConfigField>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <SpellBanDialog
        open={spellBanDialogOpen}
        onOpenChange={setSpellBanDialogOpen}
        bannedSpellIds={bannedSpellIds}
        onChange={updateBannedSpellIds}
      />
    </Card>
  );
}

function PanelHeading({ title, icon, help, detail }: { title: string; icon?: React.ReactNode; help: string; detail: string }): JSX.Element {
  return (
    <div className="template-settings-card__panel-heading">
      <h3>
        {icon}
        {title}
        <HelpIcon tooltip={help} detail={detail} />
      </h3>
    </div>
  );
}
