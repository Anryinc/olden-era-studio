import { Castle, Coins, Gem, Map as MapIcon, Shield, SlidersHorizontal, Swords, Trophy, Users } from "lucide-react";
import { useEffect, useState, type JSX, type ReactNode } from "react";
import {
  buildBalancedRandomMapSettings,
  createBalancedRandomMapDraft,
  type BalancedRandomMapSize,
  type BalancedRandomNeutralSplitDraft
} from "@/balancedRandomMap";
import type { TemplateDesign } from "@/design";
import { DEFAULT_SIMPLE_SETTINGS, normalizeSimpleSettings, setZoneCastleCount, SIMPLE_SETTINGS_LIMITS, type SimpleSettings } from "@/design/simpleSettings";
import type { GeneratorSettings, NeutralZoneQuality } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, NativeSelect, SteppedValueSlider } from "@/components/ui/form-controls";
import { Alert, CheckField } from "@/components/builder/formHelpers";
import { TournamentScheduleEditor } from "@/components/builder/TournamentScheduleEditor";
import { automaticNodeCount, layoutIsSimple, nodeVictory, reservedNodeCount } from "@/studio/nodeLayout";
import { MIXED_CONTROL_LABEL, applyNodeCount, draftFromDesign, patchDesignWithDraft } from "@/studio/quickStartSync";
import { TemplateNodePreview } from "@/studio/TemplateNodePreview";
import { FullEditorFormatBar, FullEditorMapSize, GrailControl, NeutralGrowthControl, RichCenterControl, StartingCastleControl } from "@/studio/EditorSharedControls";
import { applyQuickStartFormat, type QuickStartDraft, type QuickStartFormat } from "@/studio/quickStart";

const artifactTierLabels: Record<number, string> = {
  [-2]: "намного слабее",
  [-1]: "слабее",
  0: "как задано в зонах",
  1: "сильнее",
  2: "намного сильнее"
};

const artifactDensityLabels: Record<number, string> = {
  0: "без случайных артефактов",
  1: "обычно",
  2: "больше (×2)",
  3: "много (×3)"
};

const mapSizeOptions: Array<{ value: BalancedRandomMapSize; label: string }> = [
  { value: "Small", label: "Маленькая" },
  { value: "Medium", label: "Средняя" },
  { value: "Large", label: "Большая" },
  { value: "Huge", label: "Огромная (экспериментально)" }
];

const emptySplit: BalancedRandomNeutralSplitDraft = {
  neutralLowNoCastleCount: 0,
  neutralLowCastleCount: 0,
  neutralMediumNoCastleCount: 0,
  neutralMediumCastleCount: 0,
  neutralHighNoCastleCount: 0,
  neutralHighCastleCount: 0
};

function commonValue(values: number[]): number | "mixed" | undefined {
  if (values.length === 0) return undefined;
  return values.every((value) => value === values[0]) ? values[0]! : "mixed";
}

function currentNeutralSplit(design: TemplateDesign): BalancedRandomNeutralSplitDraft {
  const split = { ...emptySplit };
  for (const zone of design.zones) {
    if (zone.role !== "Neutral" || zone.name.startsWith("Natural-")) continue;
    const castle = zone.castleCount > 0;
    const key = `neutral${zone.quality}${castle ? "Castle" : "NoCastle"}Count` as keyof BalancedRandomNeutralSplitDraft;
    split[key] += 1;
  }
  return split;
}

function guessMapSize(design: TemplateDesign): BalancedRandomMapSize {
  const side = Math.max(design.mapWidth, design.mapHeight);
  if (side <= 128) return "Small";
  if (side <= 176) return "Medium";
  if (side <= 240) return "Large";
  return "Huge";
}

export function SimpleSettingsPanel({
  design,
  updateDesign,
  onHero,
  onGlobal,
  onRebuildZones
}: {
  design: TemplateDesign;
  updateDesign(mutator: (design: TemplateDesign) => void): void;
  onHero(key: keyof TemplateDesign["heroSettings"], value: number): void;
  onGlobal<K extends keyof TemplateDesign>(key: K, value: TemplateDesign[K]): void;
  onRebuildZones(settings: GeneratorSettings, postProcess: (next: TemplateDesign) => TemplateDesign): boolean;
}): JSX.Element {
  const simple = normalizeSimpleSettings(design.simpleSettings);
  const spawnZones = design.zones.filter((zone) => zone.role === "Spawn");
  const neutralZones = design.zones.filter((zone) => zone.role === "Neutral");
  const hubZones = design.zones.filter((zone) => zone.role === "Hub");
  const playerCastles = commonValue(spawnZones.map((zone) => zone.castleCount));
  const neutralCastles = commonValue(neutralZones.map((zone) => zone.castleCount));
  const isTournament = design.tournamentRules.enabled || design.gameEndConditions.victoryCondition === "win_condition_6";
  const [zonePlayers, setZonePlayers] = useState(design.playerCount);
  const [mapSize, setMapSize] = useState<BalancedRandomMapSize>(() => guessMapSize(design));
  const [split, setSplit] = useState<BalancedRandomNeutralSplitDraft>(() => currentNeutralSplit(design));
  const [rebuildMessage, setRebuildMessage] = useState<string>();
  const neutralTotal = Object.values(split).reduce((sum, value) => sum + value, 0);
  const qualityCount = (quality: NeutralZoneQuality) => neutralZones.filter((zone) => zone.quality === quality).length;

  function applyDraft(partial: Partial<QuickStartDraft>): void {
    updateDesign((draft) => {
      const before = draftFromDesign(draft).draft;
      Object.assign(draft, patchDesignWithDraft(draft, before, { ...before, ...partial }));
    });
  }

  function setSimple<K extends keyof SimpleSettings>(key: K, value: SimpleSettings[K]): void {
    updateDesign((draft) => {
      draft.simpleSettings = normalizeSimpleSettings({ ...normalizeSimpleSettings(draft.simpleSettings), [key]: value });
    });
  }

  function setCastles(role: "Spawn" | "Neutral", count: number): void {
    updateDesign((draft) => {
      for (const zone of draft.zones) {
        if (zone.role === role) setZoneCastleCount(zone, count);
      }
    });
  }

  function rebuildZones(): void {
    const players = isTournament ? 2 : zonePlayers;
    const draft = {
      ...createBalancedRandomMapDraft(),
      templateName: design.templateName,
      gameType: players === 2 ? "Duel" as const : "FreeForAll" as const,
      playerCount: players,
      neutralZoneCount: neutralTotal,
      mapSize,
      victoryCondition: isTournament ? "Tournament" as const : (design.gameEndConditions.cityHold || design.gameEndConditions.victoryCondition === "win_condition_5") ? "CityHold" as const : "Classic" as const,
      neutralSplit: { ...split }
    };
    const settings = buildBalancedRandomMapSettings(draft);
    const keep = {
      templateName: design.templateName,
      templateDescription: design.templateDescription,
      heroSettings: structuredClone(design.heroSettings),
      heroHireBan: design.heroHireBan,
      simpleSettings: design.simpleSettings ? structuredClone(design.simpleSettings) : undefined,
      tournamentRules: structuredClone(design.tournamentRules),
      gameMode: design.gameMode
    };
    const generated = onRebuildZones(settings, (next) => ({
      ...next,
      ...keep,
      tournamentRules: isTournament ? { ...keep.tournamentRules, enabled: true } : next.tournamentRules
    }));
    setRebuildMessage(generated ? "Карта пересобрана. Множители «Простых настроек», герои и турнир сохранены." : undefined);
  }

  return (
    <Card className="simple-settings-card">
      <CardHeader>
        <div>
          <CardTitle><SlidersHorizontal size={17} />Простые настройки</CardTitle>
          <CardDescription>
            Общие ползунки для всей карты. Они масштабируют значения зон и проходов при экспорте, поэтому точные настройки отдельной зоны (инспектор справа) продолжают работать: ползунок умножает то, что задано в зоне.
          </CardDescription>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={() => onGlobal("simpleSettings", { ...DEFAULT_SIMPLE_SETTINGS })}>Сбросить множители</Button>
      </CardHeader>
      <CardContent className="simple-settings-grid">
        <SimpleSection title="Режим и размер" icon={<MapIcon size={16} />} wide>
          <FullEditorFormatBar
            value={draftFromDesign(design).draft.format}
            mixed={draftFromDesign(design).mixed.format}
            onChange={(format: QuickStartFormat) => applyDraft(applyQuickStartFormat(draftFromDesign(design).draft, format))}
          />
          <StartingCastleControl
            value={draftFromDesign(design).draft.startingCastles}
            mixed={draftFromDesign(design).mixed.castles}
            onChange={(startingCastles) => applyDraft({ startingCastles })}
          />
          <FullEditorMapSize design={design} onSize={(size) => updateDesign((draft) => {
            draft.mapWidth = size;
            draft.mapHeight = size;
            draft.lockMapDimensions = true;
          })} />
          <NeutralGrowthControl
            value={draftFromDesign(design).draft.neutralGrowth}
            mixed={draftFromDesign(design).mixed.growth}
            onChange={(neutralGrowth) => applyDraft({ neutralGrowth })}
          />
          <GrailControl checked={design.includeGrail === true} onChange={(includeGrail) => applyDraft({ includeGrail })} />
          <RichCenterControl design={design} checked={draftFromDesign(design).draft.richCenter} onChange={(richCenter) => applyDraft({ richCenter })} />
        </SimpleSection>

        <SimpleSection title="Наполненность зон" icon={<Coins size={16} />}>
          <PercentSlider label="Ресурсы" help="Сколько ресурсов (дерево, руда, золото и т.д.) лежит на земле в каждой зоне." detail="Масштабирует resourcesValue и resourcesValuePerArea всех зон. 100% — как задано в зонах." value={simple.resourcesPercent} limits={SIMPLE_SETTINGS_LIMITS.resourcesPercent} onChange={(value) => setSimple("resourcesPercent", value)} />
          <PercentSlider label="Объекты и сокровища" help="Общая ценность охраняемых и неохраняемых объектов: сокровищницы, артефакты, жилища, ящики Пандоры, святилища." detail="Масштабирует guardedContentValue, unguardedContentValue и их PerArea-варианты всех зон." value={simple.treasurePercent} limits={SIMPLE_SETTINGS_LIMITS.treasurePercent} onChange={(value) => setSimple("treasurePercent", value)} />
        </SimpleSection>

        <SimpleSection title="Артефакты" icon={<Gem size={16} />}>
          <Field label={`Уровень артефактов: ${artifactTierLabels[simple.artifactTierShift]}`} help="Сдвигает уровень (tier) пулов случайных артефактов в зонах." helpDetail="Меняет classic_template_pool_random_tN_item и его unguarded-вариант в пулах контента зон на t(N±сдвиг), в пределах t1–t5 — эти пулы есть в официальных шаблонах.">
            <SteppedValueSlider min={SIMPLE_SETTINGS_LIMITS.artifactTierShift.min} max={SIMPLE_SETTINGS_LIMITS.artifactTierShift.max} step={1} value={simple.artifactTierShift} onChange={(event) => setSimple("artifactTierShift", Number(event.currentTarget.value))} defaultValue={0} badgeColor="violet" />
          </Field>
          <Field label={`Плотность артефактов: ${artifactDensityLabels[simple.artifactDensity]}`} help="Как часто среди объектов зоны попадаются артефакты." helpDetail="0 убирает пулы случайных артефактов из зон; 2–3 повторяют их в списке пулов, повышая шанс выбора. Повтор пула — предположение о весах генератора, проверьте в игре.">
            <SteppedValueSlider min={SIMPLE_SETTINGS_LIMITS.artifactDensity.min} max={SIMPLE_SETTINGS_LIMITS.artifactDensity.max} step={1} value={simple.artifactDensity} onChange={(event) => setSimple("artifactDensity", Number(event.currentTarget.value))} defaultValue={1} badgeColor="violet" />
          </Field>
        </SimpleSection>

        <SimpleSection title="Охрана" icon={<Shield size={16} />}>
          <PercentSlider label="Сложность охраны в зонах" help="Сила нейтральных отрядов, охраняющих объекты внутри зон." detail="Умножает guardMultiplier каждой зоны (поле есть в официальных шаблонах)." value={simple.zoneGuardPercent} limits={SIMPLE_SETTINGS_LIMITS.zoneGuardPercent} onChange={(value) => setSimple("zoneGuardPercent", value)} />
          <PercentSlider label="Охрана на проходах между зонами" help="Сила отрядов, стоящих на переходах между зонами (в т.ч. порталах)." detail="Умножает guardValue каждого соединения. 0% — проходы без охраны." value={simple.connectionGuardPercent} limits={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent} onChange={(value) => setSimple("connectionGuardPercent", value)} />
        </SimpleSection>

        <SimpleSection title="Замки" icon={<Castle size={16} />}>
          <Field label={`Замков у каждого игрока${playerCastles === "mixed" ? " (сейчас разное)" : ""}`} help="Сколько городов в стартовой зоне каждого игрока." helpDetail="Применяется сразу ко всем стартовым зонам; потом можно поменять отдельную зону в инспекторе.">
            <SteppedValueSlider min={1} max={8} value={typeof playerCastles === "number" ? playerCastles : Math.max(1, ...spawnZones.map((zone) => zone.castleCount))} onChange={(event) => setCastles("Spawn", Number(event.currentTarget.value))} defaultValue={1} badgeColor="gold" />
          </Field>
          <Field label={`Замков в каждой нейтральной зоне${neutralCastles === "mixed" ? " (сейчас разное)" : ""}`} help="Сколько нейтральных городов в каждой нейтральной зоне (0 — без замков)." helpDetail="Применяется сразу ко всем нейтральным зонам; отдельные зоны можно поправить в инспекторе.">
            <SteppedValueSlider min={0} max={4} disabled={neutralZones.length === 0} value={typeof neutralCastles === "number" ? neutralCastles : 0} onChange={(event) => setCastles("Neutral", Number(event.currentTarget.value))} defaultValue={1} badgeColor="gold" />
          </Field>
        </SimpleSection>

        <SimpleSection title="Герои" icon={<Swords size={16} />}>
          {isTournament ? (
            <p className="reference-note">Турнир не задаёт лимит героев: серия боёв идёт между главными героями двух игроков.</p>
          ) : design.gameMode === "SingleHero" ? (
            <p className="reference-note">Один герой: лимит зафиксирован как 1 / 1 / 0, найм дополнительных героев закрыт.</p>
          ) : (
            <>
              <Field label="Стартовый лимит героев" help="Сколько героев может быть у игрока в начале игры (лимит, не число игроков). Замки могут поднять его на «прибавку за замок».">
                <SteppedValueSlider min={1} max={12} value={design.heroSettings.heroCountMin} onChange={(event) => onHero("heroCountMin", Number(event.currentTarget.value))} defaultValue={4} badgeColor="violet" />
              </Field>
              <Field label="Максимум героев" help="Верхний предел героев у игрока, сколько бы замков он ни захватил. Это не число игроков.">
                <SteppedValueSlider min={1} max={12} value={design.heroSettings.heroCountMax} onChange={(event) => onHero("heroCountMax", Number(event.currentTarget.value))} defaultValue={8} badgeColor="violet" />
              </Field>
              <Field label="Прибавка к лимиту за замок" help="На сколько растёт лимит героев за каждый захваченный замок. 0 — лимит не растёт. Это не число игроков.">
                <SteppedValueSlider min={0} max={10} value={design.heroSettings.heroCountIncrement} onChange={(event) => onHero("heroCountIncrement", Number(event.currentTarget.value))} defaultValue={1} badgeColor="violet" />
              </Field>
              <div className="checks">
                <CheckField checked={design.heroHireBan} onCheckedChange={(checked) => onGlobal("heroHireBan", checked)} help="Игрок не может нанять героев сверх стартового отряда. Число сторон на карте не меняется.">Запретить найм дополнительных героев</CheckField>
              </div>
            </>
          )}
        </SimpleSection>

        <SimpleSection title="Узлы карты" icon={<MapIcon size={16} />} wide>
          <NodeCountControl design={design} updateDesign={updateDesign} />
        </SimpleSection>

        <SimpleSection title="Зоны и их наполнение" icon={<MapIcon size={16} />} wide>
          <p className="reference-note">
            Сейчас: {spawnZones.length} стартовых зон, {neutralZones.length} нейтральных (слабых {qualityCount("Low")}, средних {qualityCount("Medium")}, сильных {qualityCount("High")}){hubZones.length > 0 ? `, центральных: ${hubZones.length}` : ""}.
            Число узлов задаётся блоком «Узлы карты». Разбивка ниже — отдельная пересборка и применяется кнопкой «Пересобрать карту».
          </p>
          <div className="form-grid form-grid--three">
            {isTournament ? (
              <p className="reference-note">Игроков: 2 (турнир всегда на двоих)</p>
            ) : (
              <Field label="Игроков" help="Сколько сторон играет на карте: у каждой своя стартовая зона. Это не лимит героев. Новое число попадёт на карту только после «Пересобрать карту».">
                <SteppedValueSlider min={2} max={8} value={zonePlayers} onChange={(event) => setZonePlayers(Number(event.currentTarget.value))} defaultValue={2} badgeColor="gold" />
              </Field>
            )}
            <Field label="Размер карты" help="Сторона карты в клетках: маленькая, средняя, большая или огромная. Новый размер попадёт на карту только после «Пересобрать карту».">
              <NativeSelect value={mapSize} onChange={(event) => setMapSize(event.currentTarget.value as BalancedRandomMapSize)}>
                {mapSizeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </NativeSelect>
            </Field>
            <div />
            <SplitSlider label="Слабые зоны без замка" help="Сколько бедных нейтральных зон без города. Мало добычи, удобно как буфер между игроками." value={split.neutralLowNoCastleCount} onChange={(value) => setSplit({ ...split, neutralLowNoCastleCount: value })} />
            <SplitSlider label="Средние зоны без замка" help="Сколько нейтральных зон средней ценности без города." value={split.neutralMediumNoCastleCount} onChange={(value) => setSplit({ ...split, neutralMediumNoCastleCount: value })} />
            <SplitSlider label="Сильные зоны (сокровищницы) без замка" help="Сколько богатых нейтральных зон без города: больше сокровищ и более сильная охрана." value={split.neutralHighNoCastleCount} onChange={(value) => setSplit({ ...split, neutralHighNoCastleCount: value })} />
            <SplitSlider label="Слабые зоны с замком" help="Сколько бедных нейтральных зон, в которых стоит город." value={split.neutralLowCastleCount} onChange={(value) => setSplit({ ...split, neutralLowCastleCount: value })} />
            <SplitSlider label="Средние зоны с замком" help="Сколько нейтральных зон средней ценности с городом." value={split.neutralMediumCastleCount} onChange={(value) => setSplit({ ...split, neutralMediumCastleCount: value })} />
            <SplitSlider label="Сильные зоны с замком" help="Сколько богатых нейтральных зон с городом." value={split.neutralHighCastleCount} onChange={(value) => setSplit({ ...split, neutralHighCastleCount: value })} />
          </div>
          <div className="dialog-actions">
            <span className="reference-note">Нейтральных зон: {neutralTotal}{neutralTotal === 0 ? " (подберутся автоматически)" : ""}</span>
            <Button type="button" variant="gold" onClick={rebuildZones}><Users size={16} />Пересобрать карту с этими зонами</Button>
          </div>
          {rebuildMessage ? <Alert tone="success">{rebuildMessage}</Alert> : null}
        </SimpleSection>

        <SimpleSection title="Турнир" icon={<Trophy size={16} />} wide>
          {isTournament ? (
            <TournamentScheduleEditor
              rules={design.tournamentRules}
              playerCount={design.playerCount}
              onChange={(next) => onGlobal("tournamentRules", next)}
            />
          ) : (
            <div className="tournament-editor">
              <p className="reference-note">Турнирные бои героев сейчас выключены. Турнир работает только на картах для 2 игроков.</p>
              <Button
                type="button"
                variant="blue"
                disabled={design.playerCount !== 2}
                title={design.playerCount !== 2 ? "Турнир доступен только для 2 игроков" : undefined}
                onClick={() => updateDesign((draft) => {
                  draft.tournamentRules = { ...draft.tournamentRules, enabled: true };
                  draft.gameEndConditions = { ...draft.gameEndConditions, victoryCondition: "win_condition_6" };
                })}
              >
                <Trophy size={16} />Сделать турнирной картой
              </Button>
              {design.playerCount !== 2 ? <Alert tone="info">Сейчас игроков: {design.playerCount}. Для турнира нужно ровно 2.</Alert> : null}
            </div>
          )}
        </SimpleSection>
      </CardContent>
    </Card>
  );
}

function NodeCountControl({
  design,
  updateDesign
}: {
  design: TemplateDesign;
  updateDesign(mutator: (design: TemplateDesign) => void): void;
}): JSX.Element {
  const simple = layoutIsSimple(design);
  const victory = nodeVictory(design);
  const automatic = automaticNodeCount(design.mapWidth, design.playerCount, victory, design.zones.some((zone) => zone.name === "RichCenter") ? 1 : 0);
  const mode = design.nodeCountMode ?? (simple && design.zones.length === automatic ? "auto" : "manual");
  const min = reservedNodeCount(design.playerCount, victory);

  useEffect(() => {
    if (!simple || design.mapWidth !== design.mapHeight) return;
    const target = design.nodeCountMode === "auto"
      ? automatic
      : design.nodeCountMode === "manual" ? design.manualNodeCount : undefined;
    if (target === undefined || design.zones.length === target) return;
    const next = applyNodeCount(design, target, design.nodeCountMode === "manual" ? "manual" : "auto");
    if (next.zones.length === design.zones.length) return;
    updateDesign((draft) => {
      Object.assign(draft, next);
    });
  }, [automatic, design, simple, updateDesign]);

  function apply(total: number, nextMode: "auto" | "manual"): void {
    updateDesign((draft) => {
      Object.assign(draft, applyNodeCount(draft, total, nextMode));
    });
  }

  return (
    <>
      <TemplateNodePreview design={design} />
      {simple ? null : <p className="reference-note">{MIXED_CONTROL_LABEL}. Схема со своими зонами не перестраивается этим ползунком.</p>}
      {simple && mode === "auto" ? (
        <>
          <p className="reference-note">Число узлов подбирается по размеру карты ({design.mapWidth}×{design.mapHeight}): {automatic}. Смена размера пересчитает схему.</p>
          <Button type="button" onClick={() => apply(design.zones.length, "manual")}>Настроить число узлов</Button>
        </>
      ) : null}
      {simple && mode === "manual" ? (
        <>
          <p className="reference-note">Число узлов задано вручную и не меняется вместе с размером карты.</p>
          <Field label="Число узлов" help="Сколько зон на схеме шаблона. Ручное число сохраняется при смене размера, пока не вернёте автоподбор.">
            <SteppedValueSlider
              min={min}
              max={32}
              step={1}
              value={Math.min(32, Math.max(min, design.zones.length))}
              onChange={(event) => apply(Number(event.currentTarget.value), "manual")}
              defaultValue={automatic}
              badgeColor="gold"
            />
          </Field>
          <Button type="button" onClick={() => apply(automatic, "auto")}>Автоматически по размеру</Button>
        </>
      ) : null}
    </>
  );
}

function SimpleSection({ title, icon, children, wide = false }: { title: string; icon: ReactNode; children: ReactNode; wide?: boolean }): JSX.Element {
  return (
    <section className={`simple-settings-section${wide ? " simple-settings-section--wide" : ""}`} aria-label={title}>
      <h3 className="dialog-section__heading">{icon}{title}</h3>
      <div className="simple-settings-section__body">{children}</div>
    </section>
  );
}

function PercentSlider({ label, help, detail, value, limits, onChange }: { label: string; help: string; detail: string; value: number; limits: { min: number; max: number; step: number }; onChange(value: number): void }): JSX.Element {
  return (
    <Field label={`${label}: ${value}%`} help={help} helpDetail={detail}>
      <SteppedValueSlider min={limits.min} max={limits.max} step={limits.step} value={value} onChange={(event) => onChange(Number(event.currentTarget.value))} defaultValue={100} badgeColor="gold" />
    </Field>
  );
}

function SplitSlider({ label, help, value, onChange }: { label: string; help: string; value: number; onChange(value: number): void }): JSX.Element {
  return (
    <Field label={label} help={help} helpDetail="Число попадёт на карту только после кнопки «Пересобрать карту». До этого схема зон не меняется.">
      <SteppedValueSlider min={0} max={12} value={value} onChange={(event) => onChange(Number(event.currentTarget.value))} defaultValue={0} badgeColor="violet" />
    </Field>
  );
}
