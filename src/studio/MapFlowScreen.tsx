import type { JSX } from "react";
import { TournamentScheduleEditor } from "@/components/builder/TournamentScheduleEditor";
import { Button } from "@/components/ui/button";
import { HelpIcon, Input, SteppedValueSlider } from "@/components/ui/form-controls";
import type { DesignZone, TemplateDesign } from "@/design";
import { normalizeSimpleSettings, setZoneCastleCount, SIMPLE_SETTINGS_LIMITS, type SimpleSettings } from "@/design/simpleSettings";
import { GrailControl, MapSizePreview, NeutralGrowthControl, RichCenterControl, StartingCastleControl } from "@/studio/EditorSharedControls";
import {
  applyNeutralCastles,
  classicVictory,
  draftWithClassicVictory,
  draftWithHeroLimits,
  flowKind,
  neutralCastleValue,
  setZoneHoldCity,
  zoneCanHoldCity,
  type ClassicVictory
} from "@/studio/mapFlowModel";
import { layoutIsSimple, reservedNodeCount } from "@/studio/nodeLayout";
import { QUICK_START_MAP_SIZES, applyQuickStartFormat, type QuickStartDraft } from "@/studio/quickStart";
import { MIXED_CONTROL_LABEL, type QuickStartMixed } from "@/studio/quickStartSync";
import { templateFileName } from "@/studio/steamPaths";
import { TemplateNodePreview } from "@/studio/TemplateNodePreview";
import type { NeutralZoneQuality, TerrainTheme } from "@/types";

const HERO_START = [1, 2, 3, 4, 5, 6, 7, 8];
const HERO_MAX = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
const HERO_STEP = [0, 1, 2, 3, 4];
const HOLD_DAYS = [3, 5, 7, 10, 14];
const PLAYERS = [2, 3, 4, 5, 6, 7, 8];

const VICTORIES: Array<{ value: Exclude<ClassicVictory, "classic">; title: string; help: string }> = [
  { value: "capitalHold", title: "Удержание столицы", help: "Победа, если удержать захваченную стартовую столицу. В файле одно условие: win_condition_3 и lostStartCity. Остальные условия победы при этом выключаются." },
  { value: "cityHold", title: "Удержание города", help: "Победа, если удержать город в центре. В файле это win_condition_5. С богатым центром не совмещается: центр уже занят этим городом." },
  { value: "guardian", title: "Гибель стража", help: "Победа, если погибает стартовый герой. В файле это lostStartHero при обычном условии win_condition_1. Это не то же самое, что лимит «один герой»." },
  { value: "finalBattle", title: "Последний бой", help: "Победа в бою на арене. В файле это win_condition_4 и правила гладиаторской арены. С другими условиями победы не совмещается: в шаблоне одно поле victoryCondition." }
];

const TERRAIN: Array<{ value: TerrainTheme; label: string }> = [
  { value: "FactionMatched", label: "Как у фракции" },
  { value: "Random", label: "Случайная" },
  { value: "Grass", label: "Трава" },
  { value: "Snow", label: "Снег" },
  { value: "Desert", label: "Пустыня" },
  { value: "Lava", label: "Лава" },
  { value: "Swamp", label: "Болото" },
  { value: "Mixed", label: "Смешанная" }
];

const QUALITY: Array<{ value: NeutralZoneQuality; label: string }> = [
  { value: "Low", label: "Бедная" },
  { value: "Medium", label: "Обычная" },
  { value: "High", label: "Богатая" }
];

export type FlowDepth = "start" | "minimal" | "advanced";

export function MapFlowScreen({
  design,
  draft,
  mixed,
  busy,
  error,
  depth,
  selectedZoneId,
  onDepth,
  onSelectZone,
  onChange,
  onUpdateDesign,
  onSave
}: {
  design: TemplateDesign;
  draft: QuickStartDraft;
  mixed: QuickStartMixed;
  busy: boolean;
  error: string | null;
  depth: FlowDepth;
  selectedZoneId: string | null;
  onDepth(depth: FlowDepth): void;
  onSelectZone(zoneId: string | null): void;
  onChange(next: QuickStartDraft): void;
  onUpdateDesign(recipe: (design: TemplateDesign) => TemplateDesign): void;
  onSave(): void;
}): JSX.Element {
  const kind = flowKind(design);
  if (depth === "start") {
    return (
      <section className="flow flow--start">
        <p className="flow__kicker">Старт</p>
        <h1>Тип игры</h1>
        <p className="rmg__hint">Два типа. Один герой в классике задаётся пределами героев 1 и 1, отдельной кнопки нет.</p>
        <div className="flow__start-actions">
          <span className="rmg__footer-action">
            <Button type="button" variant="green" onClick={() => choose("classic")}>Классика</Button>
            <HelpIcon tooltip="Обычная карта: число игроков и героев, условие победы и особенности карты. Турнирные бои здесь не включаются." />
          </span>
          <span className="rmg__footer-action">
            <Button type="button" variant="green" onClick={() => choose("tournament")}>Турнир</Button>
            <HelpIcon tooltip="Карта на двоих с расписанием боёв. Число игроков и героев фиксировано, как в прошлых версиях." />
          </span>
        </div>
      </section>
    );
  }

  const victory = classicVictory(design);
  const simple = normalizeSimpleSettings(design.simpleSettings);
  const selected = design.zones.find((zone) => zone.id === selectedZoneId) ?? null;
  const simpleLayout = layoutIsSimple(design);
  const castles = neutralCastleValue(design);
  const zoneMin = reservedNodeCount(draft.playerCount, draft.victory) + (draft.richCenter ? 1 : 0);
  const singleHero = draft.gameMode === "SingleHero" || (draft.heroCountMin === 1 && draft.heroCountMax === 1 && draft.heroCountIncrement === 0);

  function choose(format: "classic" | "tournament"): void {
    onChange(applyQuickStartFormat({ ...draft, pickingFormat: true }, format));
    onSelectZone(null);
    onDepth("minimal");
  }

  function patch(partial: Partial<QuickStartDraft>): void {
    onChange({ ...draft, ...partial, pickingFormat: false });
  }

  function edit(recipe: (design: TemplateDesign) => void): void {
    onUpdateDesign((current) => {
      const next = structuredClone(current);
      recipe(next);
      return next;
    });
  }

  function setSimple(key: keyof SimpleSettings, value: number): void {
    edit((next) => {
      next.simpleSettings = normalizeSimpleSettings({ ...normalizeSimpleSettings(next.simpleSettings), [key]: value });
    });
  }

  function updateZone(recipe: (zone: DesignZone) => DesignZone | null): void {
    if (!selected) return;
    edit((next) => {
      const index = next.zones.findIndex((zone) => zone.id === selected.id);
      if (index < 0) return;
      const updated = recipe(next.zones[index]!);
      if (updated) next.zones[index] = updated;
    });
  }

  function pickVictory(value: Exclude<ClassicVictory, "classic">): void {
    const next = victory === value ? "classic" : value;
    onChange(draftWithClassicVictory(draft, next));
  }

  return (
    <section className="flow">
      <div className="flow__top">
        <div className="flow-card flow-card--side">
          <div className="flow__back">
            <Button type="button" variant="ghost" onClick={() => { onSelectZone(null); onDepth(depth === "advanced" ? "minimal" : "start"); }}>
              {"< Назад"}
            </Button>
            <HelpIcon tooltip={depth === "advanced" ? "Вернуться к кратким настройкам. Выбор зоны сбрасывается." : "Вернуться к выбору типа игры. Тип меняется только там."} />
          </div>
          <p className={`flow-badge flow-badge--${kind}`}>{kind === "tournament" ? "Турнир" : "Классика"}</p>
          <label className="rmg__label">
            Название карты
            <HelpIcon tooltip="Это имя попадёт в поле name файла и в предлагаемое имя файла .rmg.json. Рядом сохранится превью PNG с тем же именем." />
            <Input aria-label="Название карты" value={draft.name} onChange={(event) => patch({ name: event.currentTarget.value })} />
          </label>
          <p className="rmg__hint">{templateFileName(draft.name || "Новый шаблон")}</p>
          <span className="rmg__footer-action">
            <Button type="button" variant="gold" onClick={onSave} disabled={busy}>{busy ? "Сборка…" : "Сохранить"}</Button>
            <HelpIcon tooltip="Собрать .rmg.json и PNG. Имя файла берётся из названия карты." />
          </span>
          <div className="flow-card" aria-label="Превью карты">
            <h2>Превью карты</h2>
            <MapSizePreview width={design.mapWidth} height={design.mapHeight} />
            {depth === "minimal" ? (
              <TemplateNodePreview
                design={design}
                selectedId={selectedZoneId}
                onSelect={(zoneId) => { onSelectZone(zoneId); onDepth("advanced"); }}
              />
            ) : null}
          </div>
        </div>

        <section className="flow-card" aria-label="Условия игры">
          <h2>Условия игры</h2>
          {kind === "classic" ? (
            <>
              {mixed.players ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}</p> : (
                <label className="flow-control">
                  <span className="rmg__label">Количество игроков<HelpIcon tooltip="Сколько сторон на карте, от 2 до 8. Схема зон пересобирается, только если зоны не переименованы." /></span>
                  <select aria-label="Количество игроков" value={draft.playerCount} onChange={(event) => patch({ playerCount: Number(event.currentTarget.value) })}>
                    {PLAYERS.map((count) => <option key={count} value={count}>{count}</option>)}
                  </select>
                </label>
              )}
              {mixed.heroes ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}</p> : (
                <>
                  <label className="flow-control">
                    <span className="rmg__label">Количество героев на старт<HelpIcon tooltip="Сколько героев есть у игрока в начале. Значения 1 и 1 — это режим «один герой»: лимит 1 / 1, найм закрыт. Отдельной кнопки на старте нет." /></span>
                    <select aria-label="Количество героев на старт" value={draft.heroCountMin} onChange={(event) => onChange(draftWithHeroLimits(draft, Number(event.currentTarget.value), draft.heroCountMax, draft.heroCountIncrement))}>
                      {HERO_START.map((count) => <option key={count} value={count}>{count}</option>)}
                    </select>
                  </label>
                  <label className="flow-control">
                    <span className="rmg__label">Максимальное количество героев<HelpIcon tooltip="Верхний предел героев у каждого игрока. Вместе со стартом 1 это один герой." /></span>
                    <select aria-label="Максимальное количество героев" value={draft.heroCountMax} onChange={(event) => onChange(draftWithHeroLimits(draft, draft.heroCountMin, Number(event.currentTarget.value), draft.heroCountIncrement))}>
                      {HERO_MAX.map((count) => <option key={count} value={count}>{count}</option>)}
                    </select>
                  </label>
                  {singleHero ? <p className="rmg__hint">Один герой: лимит 1 / 1 / 0, найм закрыт.</p> : null}
                  {depth === "advanced" ? (
                    <label className="flow-control">
                      <span className="rmg__label">Прибавка за замок<HelpIcon tooltip="На сколько растёт предел героев за каждый построенный замок. Для одного героя шаг 0." /></span>
                      <select aria-label="Прибавка за замок" value={draft.heroCountIncrement} onChange={(event) => onChange(draftWithHeroLimits(draft, draft.heroCountMin, draft.heroCountMax, Number(event.currentTarget.value)))}>
                        {HERO_STEP.map((count) => <option key={count} value={count}>{count}</option>)}
                      </select>
                    </label>
                  ) : null}
                </>
              )}
            </>
          ) : (
            <>
              <p className="rmg__hint">Игроков: 2 (турнир всегда на двоих)</p>
              <p className="rmg__hint">Пределы героев турнир не задаёт.</p>
            </>
          )}
          <NeutralGrowthControl value={draft.neutralGrowth} mixed={mixed.growth} onChange={(neutralGrowth) => patch({ neutralGrowth })} />
          <SliderControl
            label="Уровень нейтральных армий"
            help="Сила охраны в зонах. Это общий множитель guardMultiplier, отдельно от еженедельного прироста."
            value={simple.zoneGuardPercent}
            min={SIMPLE_SETTINGS_LIMITS.zoneGuardPercent.min}
            max={SIMPLE_SETTINGS_LIMITS.zoneGuardPercent.max}
            step={SIMPLE_SETTINGS_LIMITS.zoneGuardPercent.step}
            suffix={`${simple.zoneGuardPercent}%`}
            onChange={(value) => setSimple("zoneGuardPercent", value)}
          />
          <SliderControl
            label="Наполненность зон"
            help="Сколько объектов и ценностей лежит в зонах: guarded и unguarded content value. Число и тир артефактов задаются отдельно в расширенных настройках."
            value={simple.treasurePercent}
            min={SIMPLE_SETTINGS_LIMITS.treasurePercent.min}
            max={SIMPLE_SETTINGS_LIMITS.treasurePercent.max}
            step={SIMPLE_SETTINGS_LIMITS.treasurePercent.step}
            suffix={`${simple.treasurePercent}%`}
            onChange={(value) => setSimple("treasurePercent", value)}
          />
        </section>

        {kind === "classic" ? (
          <section className="flow-card" aria-label="Условия победы">
            <h2><span className="rmg__label">Условия победы<HelpIcon tooltip="В файле одно поле victoryCondition, поэтому условия не складываются. Если ни одно не выбрано, остаётся обычная победа win_condition_1." /></span></h2>
            {victory === "mixed" ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}. Выбор кнопки заменит условие одним из четырёх и не сотрёт свои зоны.</p> : (
              <p className="rmg__hint">{victory === "classic" ? "Обычная победа: пока ни одно особое условие не включено." : "Включено одно условие. Повторное нажатие возвращает обычную победу."}</p>
            )}
            <div className="flow__stack" role="group" aria-label="Условия победы">
              {VICTORIES.map((item) => (
                <span key={item.value} className="rmg__footer-action">
                  <Button type="button" variant={victory === item.value ? "gold" : "ghost"} aria-pressed={victory === item.value} onClick={() => pickVictory(item.value)}>{item.title}</Button>
                  <HelpIcon tooltip={item.help} />
                </span>
              ))}
            </div>
            {victory === "capitalHold" || victory === "cityHold" ? (
              <label className="flow-control">
                <span className="rmg__label">Дней удержания<HelpIcon tooltip="Сколько дней нужно удерживать цель. Число записывается в срок удержания столицы или города." /></span>
                <select aria-label="Дней удержания" value={draft.holdDays} onChange={(event) => patch({ holdDays: Number(event.currentTarget.value) })}>
                  {HOLD_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
              </label>
            ) : null}
          </section>
        ) : (
          <section className="flow-card" aria-label="Расписание турнира">
            <h2>Расписание турнира</h2>
            <TournamentScheduleEditor
              rules={{ ...draft.tournament, enabled: true }}
              playerCount={2}
              showEnableToggle={false}
              onChange={(tournament) => patch({ tournament })}
            />
            <span className="rmg__footer-action">
              <Button type="button" variant="ghost" disabled>Последний бой</Button>
              <HelpIcon tooltip="В турнире победа — серия боёв, win_condition_6. Отдельный «Последний бой» — другое условие (win_condition_4), а файл хранит только одно. Последний бой серии — это последний раунд таблицы, он считается сам." />
            </span>
          </section>
        )}
      </div>

      <section className="flow-card" aria-label="Особенности карты">
        <div className="flow__section-head">
          <h2>Особенности карты</h2>
          {depth === "minimal" ? (
            <span className="rmg__footer-action">
              <Button type="button" variant="blue" onClick={() => onDepth("advanced")}>Расширенные настройки</Button>
              <HelpIcon tooltip="Свой размер, симметрия, артефакты, охрана проходов, замки в нейтральных зонах и схема зон." />
            </span>
          ) : (
            <span className="rmg__footer-action">
              <Button type="button" variant="blue" onClick={() => { onSelectZone(null); onDepth("minimal"); }}>Минимальные настройки</Button>
              <HelpIcon tooltip="Скрыть расширенные поля и вернуться к отметкам размера S–G." />
            </span>
          )}
        </div>
        <div className="flow__features">
          {depth === "minimal" ? (
            <div className="flow-control">
              <span className="rmg__label">Размер карты<HelpIcon tooltip="S 96, M 112, L 128, XL 160, H 208, G 256. Свой размер от 96 до 512 с шагом 16 — в расширенных настройках, он заменяет эти отметки." /></span>
              {mixed.mapSize ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}. Прямоугольник ниже показывает фактическую сторону.</p> : null}
              <div className="studio-formats" role="group" aria-label="Размер карты">
                {QUICK_START_MAP_SIZES.map((size) => (
                  <Button key={size.value} type="button" variant={design.mapWidth === size.value && design.mapHeight === size.value ? "gold" : "ghost"} aria-label={`${size.tick} ${size.value}`} onClick={() => patch({ mapSize: size.value })}>
                    {size.tick}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flow-control">
              <span className="rmg__label">Свой размер<HelpIcon tooltip="Сторона карты в клетках, от 96 до 512, шаг 16. Карта становится квадратной и заменяет отметки S–G, пока размер не совпадёт с одной из них." /></span>
              <SteppedValueSlider min={96} max={512} step={16} value={Math.min(512, Math.max(96, design.mapWidth))} aria-label="Свой размер" defaultValue={128} badgeColor="gold" onChange={(event) => patch({ mapSize: Number(event.currentTarget.value) })} />
              <MapSizePreview width={design.mapWidth} height={design.mapHeight} />
            </div>
          )}
          <StartingCastleControl value={draft.startingCastles} mixed={mixed.castles} onChange={(startingCastles) => patch({ startingCastles })} />
          <div className="flow-control">
            <span className="rmg__label">Количество зон<HelpIcon tooltip="Сколько зон на схеме. В автоматическом режиме число следует за размером карты. Сдвиг ползунка включает ручной подсчёт. Переименованные зоны не пересобираются." /></span>
            {simpleLayout ? (
              <>
                <p className="rmg__hint">{draft.nodeCountMode === "auto" ? `Автоматически: ${design.zones.length}` : `Вручную: ${design.zones.length}`}</p>
                <SteppedValueSlider min={zoneMin} max={32} step={1} value={Math.min(32, Math.max(zoneMin, design.zones.length))} aria-label="Количество зон" defaultValue={10} badgeColor="gold" onChange={(event) => patch({ nodeCountMode: "manual", nodeCount: Number(event.currentTarget.value) })} />
                {draft.nodeCountMode === "manual" ? (
                  <Button type="button" size="sm" variant="ghost" onClick={() => patch({ nodeCountMode: "auto" })}>Автоматически по размеру</Button>
                ) : null}
              </>
            ) : <p className="rmg__hint">{MIXED_CONTROL_LABEL}. Сейчас зон: {design.zones.length}.</p>}
          </div>
          <GrailControl checked={draft.includeGrail} onChange={(includeGrail) => patch({ includeGrail })} />
          <SliderControl
            label="Богатство карты"
            help="Запасы ресурсов на карте: золото, дерево и руда. Это resourcesValue, отдельно от объектов в зонах и от артефактов."
            value={simple.resourcesPercent}
            min={SIMPLE_SETTINGS_LIMITS.resourcesPercent.min}
            max={SIMPLE_SETTINGS_LIMITS.resourcesPercent.max}
            step={SIMPLE_SETTINGS_LIMITS.resourcesPercent.step}
            suffix={`${simple.resourcesPercent}%`}
            onChange={(value) => setSimple("resourcesPercent", value)}
          />
          <RichCenterControl design={design} checked={draft.richCenter} onChange={(richCenter) => patch({ richCenter })} />
          {depth === "advanced" ? (
            <>
              <div className="flow-control">
                <span className="rmg__label">Симметричность карты<HelpIcon tooltip="Симметрия ставит старты по кругу. Без симметрии они чуть сдвинуты. Пересобираются только позиции стартов, свои зоны остаются." /></span>
                <div className="flow__stack" role="group" aria-label="Симметричность карты">
                  <Button type="button" variant={draft.symmetry === "symmetric" ? "gold" : "ghost"} aria-pressed={draft.symmetry === "symmetric"} onClick={() => patch({ symmetry: "symmetric" })}>Симметричная</Button>
                  <Button type="button" variant={draft.symmetry === "asymmetric" ? "gold" : "ghost"} aria-pressed={draft.symmetry === "asymmetric"} onClick={() => patch({ symmetry: "asymmetric" })}>Несимметричная</Button>
                </div>
              </div>
              <SliderControl
                label="Количество артефактов"
                help="Сколько раз пулы артефактов повторяются в зоне. 0 убирает их, 1 — как в обычном шаблоне, 3 — плотнее."
                value={simple.artifactDensity}
                min={SIMPLE_SETTINGS_LIMITS.artifactDensity.min}
                max={SIMPLE_SETTINGS_LIMITS.artifactDensity.max}
                step={SIMPLE_SETTINGS_LIMITS.artifactDensity.step}
                suffix={String(simple.artifactDensity)}
                onChange={(value) => setSimple("artifactDensity", value)}
              />
              <SliderControl
                label="Средний уровень артефактов"
                help="Сдвиг тира пулов артефактов t1–t5. 0 оставляет тир как в шаблоне, положительное число поднимает, отрицательное снижает."
                value={simple.artifactTierShift}
                min={SIMPLE_SETTINGS_LIMITS.artifactTierShift.min}
                max={SIMPLE_SETTINGS_LIMITS.artifactTierShift.max}
                step={SIMPLE_SETTINGS_LIMITS.artifactTierShift.step}
                suffix={simple.artifactTierShift > 0 ? `+${simple.artifactTierShift}` : String(simple.artifactTierShift)}
                onChange={(value) => setSimple("artifactTierShift", value)}
              />
              <SliderControl
                label="Сложность охраны между зонами"
                help="Сила охраны на проходах между зонами. Это connection.guardValue, отдельно от силы охраны внутри зоны."
                value={simple.connectionGuardPercent}
                min={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent.min}
                max={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent.max}
                step={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent.step}
                suffix={`${simple.connectionGuardPercent}%`}
                onChange={(value) => setSimple("connectionGuardPercent", value)}
              />
              <div className="flow-control">
                <span className="rmg__label">Замков в нейтральных зонах<HelpIcon tooltip="Сколько городов стоит в каждой нейтральной зоне, кроме богатого центра. Если зоны переименованы, ползунок скрыт, чтобы не стереть своё содержимое." /></span>
                {!simpleLayout || castles.mixed ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}</p> : (
                  <SteppedValueSlider min={0} max={4} step={1} value={castles.value} aria-label="Замков в нейтральных зонах" defaultValue={0} badgeColor="gold" onChange={(event) => onUpdateDesign((current) => applyNeutralCastles(current, Number(event.currentTarget.value)))} />
                )}
              </div>
            </>
          ) : null}
        </div>
      </section>

      {depth === "advanced" ? (
        <div className="flow__bottom">
          <section className="flow-card" aria-label="Схема шаблона">
            <h2>Схема шаблона</h2>
            <TemplateNodePreview design={design} selectedId={selected?.id ?? null} onSelect={onSelectZone} onClear={() => onSelectZone(null)} />
          </section>
          <section className="flow-card" aria-label="Инспектор зоны">
            <div className="flow__section-head">
              <h2>Инспектор зоны</h2>
              {selected ? (
                <span className="rmg__footer-action">
                  <Button type="button" size="sm" variant="ghost" onClick={() => onSelectZone(null)}>Снять выбор</Button>
                  <HelpIcon tooltip="Очистить инспектор и остаться на расширенных настройках." />
                </span>
              ) : null}
            </div>
            {selected ? <ZoneInspector zone={selected} onChange={updateZone} /> : <p className="rmg__hint">Выберите зону на схеме.</p>}
          </section>
        </div>
      ) : null}
      {error ? <p className="qs__error" role="alert">{error}</p> : null}
    </section>
  );
}

function SliderControl({
  label,
  help,
  value,
  min,
  max,
  step,
  suffix,
  onChange
}: {
  label: string;
  help: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange(value: number): void;
}): JSX.Element {
  return (
    <label className="flow-control">
      <span className="rmg__label">{label}<HelpIcon tooltip={help} /></span>
      <span className="rmg__hint">{suffix}</span>
      <SteppedValueSlider min={min} max={max} step={step} value={value} aria-label={label} defaultValue={value} badgeColor="gold" onChange={(event) => onChange(Number(event.currentTarget.value))} />
    </label>
  );
}

function ZoneInspector({
  zone,
  onChange
}: {
  zone: DesignZone;
  onChange(recipe: (zone: DesignZone) => DesignZone | null): void;
}): JSX.Element {
  const holdable = zoneCanHoldCity(zone);
  return (
    <div className="flow__inspector">
      <label className="flow-control">
        <span className="rmg__label">Имя<HelpIcon tooltip="Имя зоны в файле. Если переименовать стандартную зону, автоматическая схема больше не будет её пересобирать." /></span>
        <Input aria-label="Имя зоны" value={zone.name} onChange={(event) => { const name = event.currentTarget.value; onChange((current) => ({ ...current, name })); }} />
      </label>
      <label className="flow-control">
        <span className="rmg__label">Роль<HelpIcon tooltip="Spawn — старт игрока, Neutral — нейтральная зона, Hub — центр. Схема связей при смене роли не стирается." /></span>
        <select aria-label="Роль" value={zone.role} onChange={(event) => { const role = event.currentTarget.value as DesignZone["role"]; onChange((current) => ({ ...current, role })); }}>
          <option value="Spawn">Старт</option>
          <option value="Neutral">Нейтральная</option>
          <option value="Hub">Центр</option>
        </select>
      </label>
      <label className="flow-control">
        <span className="rmg__label">Качество<HelpIcon tooltip="Насколько богата нейтральная зона: бедная, обычная или богатая. У старта игрока на раскладку почти не влияет." /></span>
        <select aria-label="Качество" value={zone.quality} onChange={(event) => { const quality = event.currentTarget.value as NeutralZoneQuality; onChange((current) => ({ ...current, quality })); }}>
          {QUALITY.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      {zone.role === "Spawn" ? (
        <label className="flow-control">
          <span className="rmg__label">Игрок<HelpIcon tooltip="Номер игрока, которому принадлежит эта стартовая зона." /></span>
          <select aria-label="Игрок" value={zone.player ?? 1} onChange={(event) => { const player = Number(event.currentTarget.value); onChange((current) => ({ ...current, player })); }}>
            {PLAYERS.map((player) => <option key={player} value={player}>{player}</option>)}
          </select>
        </label>
      ) : <p className="rmg__hint">Игрок задаётся только у стартовой зоны.</p>}
      <label className="flow-control">
        <span className="rmg__label">Замки<HelpIcon tooltip="Сколько городов в этой зоне. Если у зоны было своё содержимое, города собираются заново, чтобы дороги совпали с числом замков." /></span>
        <SteppedValueSlider min={0} max={4} step={1} value={zone.castleCount} aria-label="Замки зоны" defaultValue={0} badgeColor="gold" onChange={(event) => { const count = Number(event.currentTarget.value); onChange((current) => { const next = { ...current }; setZoneCastleCount(next, count); return next; }); }} />
      </label>
      <label className="flow-control">
        <span className="rmg__label">Размер<HelpIcon tooltip="Относительный размер зоны при сборке. 1 — обычный размер генератора." /></span>
        <SteppedValueSlider min={1} max={4} step={1} value={Math.min(4, Math.max(1, zone.size))} aria-label="Размер зоны" defaultValue={1} badgeColor="gold" onChange={(event) => { const size = Number(event.currentTarget.value); onChange((current) => ({ ...current, size })); }} />
      </label>
      <label className="flow-control">
        <span className="rmg__label">Перекресток<HelpIcon tooltip="Позиция перекрёстка дорог в зоне. В файл попадает, если в зоне есть объекты." /></span>
        <SteppedValueSlider min={0} max={8} step={1} value={zone.crossroadsPosition} aria-label="Перекресток" defaultValue={0} badgeColor="gold" onChange={(event) => { const crossroadsPosition = Number(event.currentTarget.value); onChange((current) => ({ ...current, crossroadsPosition })); }} />
      </label>
      <label className="flow-control">
        <span className="rmg__label">Местность<HelpIcon tooltip="Тема ландшафта зоны. «Как у фракции» берёт местность карты, остальные записывают биом зоны." /></span>
        <select aria-label="Местность" value={zone.terrainTheme} onChange={(event) => { const terrainTheme = event.currentTarget.value as TerrainTheme; onChange((current) => ({ ...current, terrainTheme })); }}>
          {TERRAIN.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className="qs__check">
        <input type="checkbox" checked={zone.roads} aria-label="Строить дороги" onChange={(event) => { const roads = event.currentTarget.checked; onChange((current) => ({ ...current, roads })); }} />
        <span>Строить дороги</span>
        <HelpIcon tooltip="Генерировать дороги внутри зоны. Если у зоны заданы свои объекты, их дороги остаются как есть." />
      </label>
      <label className="qs__check">
        <input type="checkbox" checked={zone.footholds} aria-label="Добавить контент удалённого форпоста" onChange={(event) => { const footholds = event.currentTarget.checked; onChange((current) => ({ ...current, footholds })); }} />
        <span>Добавить контент удалённого форпоста</span>
        <HelpIcon tooltip="Включить содержимое дальнего форпоста в зоне. Это поле footholds, которое генератор уже пишет в шаблон." />
      </label>
      <label className="qs__check">
        <input
          type="checkbox"
          checked={zone.holdCity && holdable}
          disabled={!holdable}
          aria-label="Сделать целью удержания города"
          onChange={(event) => { const checked = event.currentTarget.checked; onChange((current) => setZoneHoldCity(current, checked)); }}
        />
        <span>Сделать целью удержания города</span>
        <HelpIcon tooltip={holdable
          ? "Пометить город этой зоны как цель удержания (holdCityWinCon). Само условие победы включается кнопкой «Удержание города»: одно поле victoryCondition не включает его отсюда."
          : "В своём содержимом зоны нет города, поэтому цель удержания некуда записать. Содержимое зоны не стирается."}
        />
      </label>
      {!holdable ? <p className="rmg__hint">В своём содержимом зоны нет города, поэтому цель удержания некуда записать.</p> : null}
    </div>
  );
}
