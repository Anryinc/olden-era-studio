import { useEffect, useRef, useState, type JSX, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { TournamentScheduleEditor } from "@/components/builder/TournamentScheduleEditor";
import { Button } from "@/components/ui/button";
import { HelpIcon, Input, SteppedValueSlider } from "@/components/ui/form-controls";
import type { DesignZone, TemplateDesign } from "@/design";
import { normalizeSimpleSettings, setZoneCastleCount, SIMPLE_SETTINGS_LIMITS, type SimpleSettings } from "@/design/simpleSettings";
import { isBlockId, loadBlockOrder, moveBlock, saveBlockOrder, shiftBlock, type BlockId } from "@/studio/blockOrder";
import { GrailControl, MapSizePreview, NeutralGrowthControl, RichCenterControl, StartingCastleControl } from "@/studio/EditorSharedControls";
import { FlowTemplateSchema } from "@/studio/FlowTemplateSchema";
import { heroSlotHint } from "@/studio/heroSlots";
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
import { automaticNodeCount, layoutIsSimple, nodeVictory, reservedNodeCount } from "@/studio/nodeLayout";
import { QUICK_START_MAP_SIZES, applyQuickStartFormat, legalMapSize, type QuickStartDraft, type QuickStartRichness, type QuickStartDifficulty } from "@/studio/quickStart";
import { applyNodeCount } from "@/studio/quickStartSync";
import { MIXED_CONTROL_LABEL, type QuickStartMixed } from "@/studio/quickStartSync";
import type { NeutralZoneQuality, TerrainTheme } from "@/types";

const HOLD_DAYS = [3, 5, 7, 10, 14];
const PLAYERS = [2, 3, 4, 5, 6, 7, 8];
const RICHNESS: Array<{ value: QuickStartRichness; label: string }> = [
  { value: "veryPoor", label: "Очень бедная" },
  { value: "poor", label: "Бедная" },
  { value: "normal", label: "Обычная" },
  { value: "rich", label: "Богатая" },
  { value: "veryRich", label: "Очень богатая" }
];
const DIFFICULTY: Array<{ value: QuickStartDifficulty; label: string }> = [
  { value: "easy", label: "Лёгкая" },
  { value: "normal", label: "Обычная" },
  { value: "hard", label: "Сложная" },
  { value: "expert", label: "Эксперт" }
];
const VICTORIES: Array<{ value: Exclude<ClassicVictory, "classic">; title: string; help: string }> = [
  { value: "capitalHold", title: "Удержание столицы", help: "Победа, если удержать захваченную стартовую столицу. В файле одно условие: win_condition_3 и lostStartCity." },
  { value: "cityHold", title: "Удержание города", help: "Победа, если удержать город в центре. В файле это win_condition_5. С богатым центром не совмещается." },
  { value: "guardian", title: "Гибель стража", help: "Победа, если погибает стартовый герой. Это не лимит «один герой»." },
  { value: "finalBattle", title: "Последний бой", help: "Победа в бою на арене. В файле это win_condition_4." }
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

type InspectorTab = "general" | "guard" | "content";

export function StudioEditor({
  design,
  draft,
  mixed,
  error,
  selectedZoneId,
  onSelectZone,
  onChange,
  onUpdateDesign
}: {
  design: TemplateDesign;
  draft: QuickStartDraft;
  mixed: QuickStartMixed;
  error: string | null;
  selectedZoneId: string | null;
  onSelectZone(zoneId: string | null): void;
  onChange(next: QuickStartDraft): void;
  onUpdateDesign(recipe: (design: TemplateDesign) => TemplateDesign): void;
}): JSX.Element {
  const kind = flowKind(design);
  const victory = classicVictory(design);
  const simple = normalizeSimpleSettings(design.simpleSettings);
  const selected = design.zones.find((zone) => zone.id === selectedZoneId) ?? null;
  const castles = neutralCastleValue(design);
  const preset = QUICK_START_MAP_SIZES.some((size) => size.value === design.mapWidth && design.mapWidth === design.mapHeight);
  const [customSize, setCustomSize] = useState(!preset);
  const [open, setOpen] = useState<Record<string, boolean>>({ map: true, heroes: true, castles: false, neutrals: false, victory: true });
  const [blockOrder, setBlockOrder] = useState<BlockId[]>(() => loadBlockOrder());
  const blockOrderRef = useRef(blockOrder);
  const [dragging, setDragging] = useState<BlockId | null>(null);
  const [dropTarget, setDropTarget] = useState<BlockId | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; title: string } | null>(null);
  blockOrderRef.current = blockOrder;
  const [tab, setTab] = useState<InspectorTab>("general");
  const [zoom, setZoom] = useState(100);
  const [modal, setModal] = useState<"bans" | "objects" | null>(null);
  const validation = error ?? (design.zones.length < 2 ? "На схеме меньше двух зон." : null);
  const presetTick = QUICK_START_MAP_SIZES.find((size) => size.value === design.mapWidth)?.tick;
  const showCustomSize = customSize || !preset;

  useEffect(() => {
    if (!selectedZoneId) return undefined;
    function onKey(event: globalThis.KeyboardEvent): void {
      if (event.key === "Escape") onSelectZone(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedZoneId, onSelectZone]);

  function reorder(next: BlockId[]): void {
    blockOrderRef.current = next;
    setBlockOrder(next);
    saveBlockOrder(next);
  }

  function beginBlockDrag(blockId: BlockId, event: PointerEvent<HTMLButtonElement>): void {
    if (event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    let active = false;
    document.body.classList.add("forge-reordering");

    function onMove(move: globalThis.PointerEvent): void {
      if (move.pointerId !== pointerId) return;
      if (!active && Math.hypot(move.clientX - startX, move.clientY - startY) < 4) return;
      active = true;
      move.preventDefault();
      setDragging(blockId);
      setGhost({ x: move.clientX, y: move.clientY, title: blockTitle(blockId) });
      const over = blockIdAtPoint(move.clientX, move.clientY);
      setDropTarget(over && over !== blockId ? over : null);
      if (!over || over === blockId) return;
      const next = moveBlock(blockOrderRef.current, blockId, over);
      if (next.join() === blockOrderRef.current.join()) return;
      blockOrderRef.current = next;
      setBlockOrder(next);
    }

    function onUp(up: globalThis.PointerEvent): void {
      if (up.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.body.classList.remove("forge-reordering");
      if (active) saveBlockOrder(blockOrderRef.current);
      setDragging(null);
      setDropTarget(null);
      setGhost(null);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function patch(partial: Partial<QuickStartDraft>): void {
    onChange({ ...draft, ...partial, pickingFormat: false });
  }

  function edit(recipe: (next: TemplateDesign) => void): void {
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

  function choose(format: "classic" | "tournament"): void {
    onChange(applyQuickStartFormat({ ...draft, pickingFormat: false }, format));
    onSelectZone(null);
  }

  const sizeBadge = `${design.mapWidth}×${design.mapHeight}`;
  const heroBadge = kind === "tournament" ? "турнир" : `Старт ${draft.heroCountMin} · +${draft.heroCountIncrement} · макс ${draft.heroCountMax}`;

  return (
    <section className={`${selected ? "forge forge--inspecting" : "forge"}${dragging ? " forge--reordering" : ""}`}>
      <aside className="forge__left">
        <div className="forge__modes" role="group" aria-label="Тип игры">
          <Button type="button" variant={kind === "classic" ? "gold" : "ghost"} aria-pressed={kind === "classic"} onClick={() => choose("classic")}>Классика</Button>
          <Button type="button" variant={kind === "tournament" ? "gold" : "ghost"} aria-pressed={kind === "tournament"} onClick={() => choose("tournament")}>Турнир (1 на 1)</Button>
        </div>

        <div className="forge__blocks">
        {blockOrder.map((blockId) => (
        <div
          key={blockId}
          className={`${dragging === blockId ? "forge__block forge__block--dragging" : "forge__block"}${dropTarget === blockId ? " forge__block--drop" : ""}`}
          data-block={blockId}
        >
        <button
          type="button"
          className="forge__grip"
          aria-label={`Переместить блок ${blockTitle(blockId)}`}
          title="Перетащите угол, чтобы изменить порядок блоков"
          onPointerDown={(event) => beginBlockDrag(blockId, event)}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
            if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
              event.preventDefault();
              reorder(shiftBlock(blockOrder, blockId, -1));
            }
            if (event.key === "ArrowDown" || event.key === "ArrowRight") {
              event.preventDefault();
              reorder(shiftBlock(blockOrder, blockId, 1));
            }
          }}
        >
          <span aria-hidden="true" />
        </button>
        {blockId === "map" ? <Accordion icon="🗺" title="Карта и размер" badge={`${draft.playerCount} игрока · ${sizeBadge}`} open={open.map} onToggle={() => setOpen((current) => ({ ...current, map: !current.map }))}>
          <div className="forge__split">
            <div className="forge__col">
              {kind === "classic" ? (
                <label className="forge__field">
                  <span>Игроки и союзы<HelpIcon tooltip="Сколько сторон на карте, от 2 до 8. Союзы записываются в описание шаблона." /></span>
                  <div className="forge__inline">
                    <select aria-label="Количество игроков" value={draft.playerCount} onChange={(event) => patch({ playerCount: Number(event.currentTarget.value) })}>
                      {PLAYERS.map((count) => <option key={count} value={count}>{count}</option>)}
                    </select>
                    <label className="forge__check">
                      <input type="checkbox" checked={draft.alliancesEnabled} aria-label="Союзы" onChange={(event) => patch({ alliancesEnabled: event.currentTarget.checked })} />
                      <span>Союзы</span>
                    </label>
                  </div>
                </label>
              ) : <p className="forge__hint">Игроков: 2. Турнир всегда на двоих.</p>}
              <div className="forge__field">
                <span>Симметрия карты<HelpIcon tooltip="Симметрия ставит старты по кругу. Без симметрии они чуть сдвинуты." /></span>
                <div className="forge__sizes" role="group" aria-label="Симметричность карты">
                  <Button type="button" size="sm" variant={draft.symmetry === "symmetric" ? "gold" : "ghost"} onClick={() => patch({ symmetry: "symmetric" })}>Симметр.</Button>
                  <Button type="button" size="sm" variant={draft.symmetry === "asymmetric" ? "gold" : "ghost"} onClick={() => patch({ symmetry: "asymmetric" })}>Асимметр.</Button>
                </div>
              </div>
              <details className="forge__more">
                <summary>Границы, ориентация и шум</summary>
                <div className="forge__pair">
                  <NumberField label="Радиус углов" help="Скругление границы карты, поле border.cornerRadius." value={design.border.cornerRadius} onChange={(cornerRadius) => edit((next) => { next.border.cornerRadius = cornerRadius; })} />
                  <NumberField label="Ширина препятствий" help="Ширина полосы препятствий по краю, border.obstaclesWidth." value={design.border.obstaclesWidth} onChange={(obstaclesWidth) => edit((next) => { next.border.obstaclesWidth = obstaclesWidth; })} />
                  <NumberField label="Ширина воды" help="Ширина воды по краю, border.waterWidth. 0 убирает воду." value={design.border.waterWidth} onChange={(waterWidth) => edit((next) => { next.border.waterWidth = waterWidth; })} />
                  <NumberField label="Минимальный угол зон" help="Нижняя граница базового угла раскладки зон." value={design.orientation.baseAngleMin} onChange={(baseAngleMin) => edit((next) => { next.orientation.baseAngleMin = baseAngleMin; })} />
                  <NumberField label="Максимальный угол зон" help="Верхняя граница базового угла раскладки зон." value={design.orientation.baseAngleMax} onChange={(baseAngleMax) => edit((next) => { next.orientation.baseAngleMax = baseAngleMax; })} />
                  <NumberField label="Случайный поворот зон" help="Амплитуда случайного угла зоны, orientation.randomAngleAmplitude." value={design.orientation.randomAngleAmplitude} onChange={(randomAngleAmplitude) => edit((next) => { next.orientation.randomAngleAmplitude = randomAngleAmplitude; })} />
                </div>
                <NoiseField label="Шум препятствий" help="JSON-массив border.obstaclesNoise: объекты с amp и freq." value={design.border.obstaclesNoise} onChange={(obstaclesNoise) => edit((next) => { next.border.obstaclesNoise = obstaclesNoise; })} />
                <NoiseField label="Шум воды" help="JSON-массив border.waterNoise: объекты с amp и freq." value={design.border.waterNoise} onChange={(waterNoise) => edit((next) => { next.border.waterNoise = waterNoise; })} />
              </details>
            </div>
            <div className="forge__col">
              <div className="forge__field">
                <span>Стандартный размер<HelpIcon tooltip="S 96, M 112, L 128, XL 160, H 208, G 256. Свой размер включается отдельно." /></span>
                <div className="forge__sizes" role="group" aria-label="Размер карты">
                  {QUICK_START_MAP_SIZES.map((size) => (
                    <Button key={size.value} type="button" size="sm" variant={design.mapWidth === size.value ? "gold" : "ghost"} aria-label={`${size.tick} ${size.value}`} onClick={() => { setCustomSize(false); patch({ mapSize: size.value }); }}>{size.tick}</Button>
                  ))}
                </div>
              </div>
              <label className="forge__check">
                <input type="checkbox" checked={customSize || !preset} aria-label="Свой размер" onChange={(event) => setCustomSize(event.currentTarget.checked)} />
                <span>Свой размер</span>
                <HelpIcon tooltip="Сторона от 96 до 512 с шагом 16. Число, которое не кратно 16, округляется до ближайшей отметки." />
              </label>
              {showCustomSize ? (
                <div className="forge__field">
                  <SteppedValueSlider min={96} max={512} step={16} value={Math.min(512, Math.max(96, design.mapWidth))} aria-label="Свой размер" defaultValue={128} badgeColor="gold" onChange={(event) => patch({ mapSize: legalMapSize(Number(event.currentTarget.value)) })} />
                </div>
              ) : null}
              <MapSizePreview width={design.mapWidth} height={design.mapHeight} label={showCustomSize ? undefined : presetTick} />
            </div>
          </div>
        </Accordion> : null}
        {blockId === "heroes" ? <Accordion icon="🛡" title="Герои" badge={heroBadge} open={open.heroes} onToggle={() => setOpen((current) => ({ ...current, heroes: !current.heroes }))}>
          {kind === "tournament" ? <p className="forge__hint">Турнир не меняет пределы героев отдельно: остаются текущие слоты шаблона.</p> : null}
          {mixed.heroes ? <p className="forge__hint">{MIXED_CONTROL_LABEL}</p> : (
            <div className="forge__hero-row">
              <div className="forge__hero-sliders">
                <SliderField label="Слотов героев на старт" help="Сколько героев есть у игрока в начале, с учётом стартовых замков. В файл пишется heroCountMin так, чтобы игра выдала именно это число." min={1} max={12} step={1} value={draft.heroCountMin} onChange={(start) => onChange(draftWithHeroLimits(draft, start, Math.max(draft.heroCountMax, start), draft.heroCountIncrement))} />
                <SliderField label="Прибавка за каждый замок" help="На сколько растут слоты за каждый захваченный замок. 0 — слоты не растут." min={0} max={4} step={1} value={draft.heroCountIncrement} onChange={(increment) => onChange(draftWithHeroLimits(draft, draft.heroCountMin, draft.heroCountMax, increment))} />
                <SliderField label="Максимум героев (потолок)" help="Верхний предел героев. Не бывает ниже стартовых слотов." min={1} max={12} step={1} value={draft.heroCountMax} onChange={(max) => onChange(draftWithHeroLimits(draft, Math.min(draft.heroCountMin, max), max, draft.heroCountIncrement))} />
              </div>
              <p className="forge__formula">{heroSlotHint(draft.heroCountMin, draft.startingCastles, draft.heroCountIncrement, draft.heroCountMax)}</p>
            </div>
          )}
          <details className="forge__more">
            <summary>Найм, бонус хода, законы и баны героев</summary>
            <div className="forge__inline">
              <label className="forge__check">
                <input type="checkbox" checked={draft.heroHireBan} aria-label="Запрет найма в таверне" onChange={(event) => patch({ heroHireBan: event.currentTarget.checked, gameMode: "Classic" })} />
                <span>Запрет найма в таверне</span>
                <HelpIcon tooltip="Пишет gameRules.heroHireBan. Найм дополнительных героев закрыт." />
              </label>
              <Button type="button" size="sm" variant="ghost" onClick={() => onChange(draftWithHeroLimits(draft, 1, 1, 0))}>Один герой</Button>
            </div>
            <div className="forge__hero-sliders">
              <SliderField label="Бонус хода" help="Бонус передвижения героев, movementBonus, от −100 до 100." min={-100} max={100} step={5} value={design.movementBonus} onChange={(movementBonus) => edit((next) => { next.movementBonus = movementBonus; })} />
              <SliderField label="Опыт законов фракции" help="Множитель опыта законов, 25–200%." min={25} max={200} step={5} value={design.factionLawsExpPercent} onChange={(factionLawsExpPercent) => edit((next) => { next.factionLawsExpPercent = factionLawsExpPercent; })} />
              <SliderField label="Опыт астрологии" help="Множитель опыта астрологии, 25–200%." min={25} max={200} step={5} value={design.astrologyExpPercent} onChange={(astrologyExpPercent) => edit((next) => { next.astrologyExpPercent = astrologyExpPercent; })} />
            </div>
          </details>
        </Accordion> : null}
        {blockId === "castles" ? <Accordion icon="🏰" title="Замки" badge={`Старт ${draft.startingCastles} · нейтр. ${castles.mixed ? "разные" : castles.value}`} open={open.castles} onToggle={() => setOpen((current) => ({ ...current, castles: !current.castles }))}>
          <div className="forge__pair">
            <StartingCastleControl value={draft.startingCastles} mixed={false} onChange={(startingCastles) => patch({ startingCastles })} />
            <div className="forge__field">
              <span>Замков в нейтральных зонах<HelpIcon tooltip="Сколько городов стоит в каждой нейтральной зоне, кроме богатого центра." /></span>
              {castles.mixed ? <p className="forge__hint">{MIXED_CONTROL_LABEL}</p> : (
                <SteppedValueSlider min={0} max={3} step={1} value={Math.min(3, castles.value)} aria-label="Замков в нейтральных зонах" defaultValue={0} badgeColor="gold" onChange={(event) => { const value = Number(event.currentTarget.value); onUpdateDesign((current) => applyNeutralCastles(current, value)); }} />
              )}
            </div>
          </div>
          <details className="forge__more">
            <summary>Фракция замков и руины</summary>
            <div className="forge__checks">
              <label className="forge__check">
                <input type="checkbox" checked={design.matchAdjacentNeutralCastleFactions} aria-label="Фракция соседнего старта" onChange={(event) => { const checked = event.currentTarget.checked; edit((next) => { next.matchAdjacentNeutralCastleFactions = checked; }); }} />
                <span>Фракция соседнего старта</span>
                <HelpIcon tooltip="Нейтральный замок берёт фракцию ближайшего старта." />
              </label>
              <label className="forge__check">
                <input type="checkbox" checked={design.neutralCastlesAsRuins} aria-label="Нейтральные замки как руины" onChange={(event) => { const checked = event.currentTarget.checked; edit((next) => { next.neutralCastlesAsRuins = checked; }); }} />
                <span>Нейтральные замки как руины</span>
                <HelpIcon tooltip="Вместо городов в нейтральных зонах ставятся руины." />
              </label>
            </div>
          </details>
        </Accordion> : null}
        {blockId === "neutrals" ? <Accordion icon="⚖" title="Нейтралы и баланс" badge={`${draft.difficulty} · рост ${Math.round(draft.neutralGrowth * 100)}%`} open={open.neutrals} onToggle={() => setOpen((current) => ({ ...current, neutrals: !current.neutrals }))}>
          <div className="forge__pair">
            <label className="forge__field">
              <span>Сложность охраны<HelpIcon tooltip="Сила охраны в зонах и на проходах." /></span>
              <select aria-label="Сложность охраны" value={draft.difficulty} onChange={(event) => patch({ difficulty: event.currentTarget.value as QuickStartDifficulty })}>
                {DIFFICULTY.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="forge__field">
              <span>Богатство карты<HelpIcon tooltip="Запасы ресурсов и наполненность зон." /></span>
              <select aria-label="Богатство карты" value={draft.richness} onChange={(event) => patch({ richness: event.currentTarget.value as QuickStartRichness })}>
                {RICHNESS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
          </div>
          <NeutralGrowthControl value={draft.neutralGrowth} mixed={mixed.growth} onChange={(neutralGrowth) => patch({ neutralGrowth })} />
          <div className="forge__checks">
            <RichCenterControl design={design} checked={draft.richCenter} onChange={(richCenter) => patch({ richCenter })} />
            <GrailControl checked={draft.includeGrail} onChange={(includeGrail) => patch({ includeGrail })} />
          </div>
          <details className="forge__more">
            <summary>Дыры, артефакты и охрана проходов</summary>
            <label className="forge__check">
              <input type="checkbox" checked={design.encounterHoles} aria-label="Дыры в стычках" onChange={(event) => { const checked = event.currentTarget.checked; edit((next) => { next.encounterHoles = checked; }); }} />
              <span>Дыры в стычках</span>
              <HelpIcon tooltip="Пишет gameRules.encounterHoles." />
            </label>
            <div className="forge__pair">
              <SliderField label="Количество артефактов" help="Сколько раз пулы артефактов повторяются в зоне." min={SIMPLE_SETTINGS_LIMITS.artifactDensity.min} max={SIMPLE_SETTINGS_LIMITS.artifactDensity.max} step={SIMPLE_SETTINGS_LIMITS.artifactDensity.step} value={simple.artifactDensity} onChange={(value) => setSimple("artifactDensity", value)} />
              <SliderField label="Средний уровень артефактов" help="Сдвиг тира пулов артефактов." min={SIMPLE_SETTINGS_LIMITS.artifactTierShift.min} max={SIMPLE_SETTINGS_LIMITS.artifactTierShift.max} step={SIMPLE_SETTINGS_LIMITS.artifactTierShift.step} value={simple.artifactTierShift} onChange={(value) => setSimple("artifactTierShift", value)} />
              <SliderField label="Сложность охраны между зонами" help="Сила охраны на проходах." min={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent.min} max={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent.max} step={SIMPLE_SETTINGS_LIMITS.connectionGuardPercent.step} value={simple.connectionGuardPercent} onChange={(value) => setSimple("connectionGuardPercent", value)} />
              <SliderField label="Количество зон" help="Сдвиг включает ручной подсчёт. Автоматически число следует за размером." min={reservedNodeCount(draft.playerCount, draft.victory) + (draft.richCenter ? 1 : 0)} max={32} step={1} value={design.zones.length} onChange={(nodeCount) => patch({ nodeCountMode: "manual", nodeCount })} />
            </div>
          </details>
        </Accordion> : null}
        {blockId === "victory" ? <Accordion icon="♛" title="Победа и правила" badge={kind === "tournament" ? "Турнир" : victory === "classic" ? "Классика" : String(victory)} open={open.victory} onToggle={() => setOpen((current) => ({ ...current, victory: !current.victory }))}>
          {kind === "classic" ? (
            <div className="forge__sizes" role="group" aria-label="Условия победы">
              {VICTORIES.map((item) => (
                <Button key={item.value} type="button" size="sm" variant={victory === item.value ? "gold" : "ghost"} aria-pressed={victory === item.value} title={item.help} onClick={() => onChange(draftWithClassicVictory(draft, victory === item.value ? "classic" : item.value))}>{item.title}</Button>
              ))}
            </div>
          ) : (
            <TournamentScheduleEditor rules={{ ...draft.tournament, enabled: true }} playerCount={2} showEnableToggle={false} onChange={(tournament) => patch({ tournament })} />
          )}
          <div className="forge__inline">
            {victory === "capitalHold" || victory === "cityHold" ? (
              <label className="forge__field">
                <span>Дней удержания<HelpIcon tooltip="Сколько дней нужно удерживать цель." /></span>
                <select aria-label="Дней удержания" value={draft.holdDays} onChange={(event) => patch({ holdDays: Number(event.currentTarget.value) })}>
                  {HOLD_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
              </label>
            ) : null}
            <Button type="button" variant="ghost" onClick={() => setModal("bans")}>Баны заклинаний, артефактов и JSON...</Button>
          </div>
        </Accordion> : null}
        </div>
        ))}
        </div>
      </aside>

      <div className="forge__center">
        <div className="forge__board" style={{ ["--forge-zoom" as string]: String(zoom / 100) }}>
          <FlowTemplateSchema
            design={design}
            selectedZoneId={selectedZoneId}
            onSelectZone={onSelectZone}
            onUpdateDesign={onUpdateDesign}
            onAutoLayout={() => {
              onUpdateDesign((current) => {
                if (!layoutIsSimple(current)) return current;
                const total = automaticNodeCount(current.mapWidth, current.playerCount, nodeVictory(current), draft.richCenter ? 1 : 0);
                return applyNodeCount(current, total, "auto");
              });
              onSelectZone(null);
            }}
            onMirror={() => patch({ symmetry: draft.symmetry === "symmetric" ? "asymmetric" : "symmetric" })}
          />
        </div>
        <div className="forge__zoom">
          <Button type="button" size="sm" variant="ghost" aria-label="Уменьшить схему" onClick={() => setZoom((value) => Math.max(60, value - 10))}>−</Button>
          <span>{zoom}%</span>
          <Button type="button" size="sm" variant="ghost" aria-label="Увеличить схему" onClick={() => setZoom((value) => Math.min(160, value + 10))}>+</Button>
        </div>
        <p className={validation ? "forge__pill forge__pill--bad" : "forge__pill"} role={validation ? "alert" : undefined}>{validation ?? "Схема готова к сборке"}</p>
        <p className="forge__legend"><span>Старт игрока</span><span>Нейтральная</span><span>Богатый центр</span></p>
        <footer className="forge__status">
          <span>Игроков: {design.playerCount}</span>
          <span>Замки: {draft.startingCastles} старт / {castles.mixed ? "разные" : castles.value} нейтр.</span>
          <span>Прирост охраны: +{Math.round(draft.neutralGrowth * 100)}%/нед</span>
          <span>Подпись: {design.templateDescription || "Built with Olden Era Studio"}</span>
        </footer>
      </div>

      {selected ? (
      <aside className="forge__right" aria-label="Инспектор зоны">
        <header className="forge__inspector-head">
          <div>
            <h2>{selected.name}</h2>
            <p>Выбранная зона на схеме</p>
          </div>
          <Button type="button" size="sm" variant="ghost" aria-label="Закрыть инспектор зоны" onClick={() => onSelectZone(null)}>×</Button>
        </header>
        <div className="forge__tabs" role="tablist" aria-label="Инспектор зоны">
          <Button type="button" size="sm" variant={tab === "general" ? "gold" : "ghost"} role="tab" aria-selected={tab === "general"} onClick={() => setTab("general")}>Общее</Button>
          <Button type="button" size="sm" variant={tab === "guard" ? "gold" : "ghost"} role="tab" aria-selected={tab === "guard"} onClick={() => setTab("guard")}>Охрана</Button>
          <Button type="button" size="sm" variant={tab === "content" ? "gold" : "ghost"} role="tab" aria-selected={tab === "content"} onClick={() => setTab("content")}>Контент</Button>
        </div>
        <ZoneInspector zone={selected} tab={tab} onChange={updateZone} />
        <Button type="button" variant="ghost" onClick={() => setModal("objects")}>Обязательные объекты зоны...</Button>
        <Button type="button" variant="ghost" onClick={() => setModal("bans")}>Баны заклинаний, артефактов и JSON...</Button>
      </aside>
      ) : null}

      {ghost ? <div className="forge__ghost" style={{ left: ghost.x + 12, top: ghost.y + 12 }}>{ghost.title}</div> : null}

      {modal ? <EditorModal title={modal === "bans" ? "Баны и JSON" : "Обязательные объекты"} onClose={() => setModal(null)}>
        {modal === "bans" ? <BanEditor design={design} onUpdateDesign={onUpdateDesign} /> : <ObjectEditor zone={selected} onChange={updateZone} />}
      </EditorModal> : null}
    </section>
  );
}

function blockIdAtPoint(x: number, y: number): BlockId | null {
  const stack = typeof document.elementsFromPoint === "function" ? document.elementsFromPoint(x, y) : [];
  for (const node of stack) {
    const block = node instanceof Element ? node.closest("[data-block]") : null;
    if (block instanceof HTMLElement && isBlockId(block.dataset.block)) return block.dataset.block;
  }
  for (const block of document.querySelectorAll<HTMLElement>("[data-block]")) {
    const rect = block.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom && isBlockId(block.dataset.block)) return block.dataset.block;
  }
  return null;
}

function blockTitle(id: BlockId): string {
  if (id === "map") return "Карта и размер";
  if (id === "heroes") return "Герои";
  if (id === "castles") return "Замки";
  if (id === "neutrals") return "Нейтралы и баланс";
  return "Победа и правила";
}

function Accordion({ icon, title, badge, open, onToggle, children }: { icon: string; title: string; badge: string; open: boolean; onToggle(): void; children: ReactNode }): JSX.Element {
  return (
    <section className="forge__accordion">
      <button type="button" className="forge__accordion-head" aria-expanded={open} onClick={onToggle}>
        <strong><span aria-hidden="true">{icon}</span> {title}</strong>
        <span className="forge__accordion-meta"><span>{badge}</span><span className="forge__chevron" aria-hidden="true">{open ? "▾" : "▸"}</span></span>
      </button>
      {open ? <div className="forge__accordion-body">{children}</div> : null}
    </section>
  );
}

function SliderField({ label, help, value, min, max, step, onChange }: { label: string; help: string; value: number; min: number; max: number; step: number; onChange(value: number): void }): JSX.Element {
  return (
    <label className="forge__field">
      <span>{label}<HelpIcon tooltip={help} /></span>
      <SteppedValueSlider min={min} max={max} step={step} value={value} aria-label={label} defaultValue={value} badgeColor="gold" onChange={(event) => onChange(Number(event.currentTarget.value))} />
    </label>
  );
}

function NoiseField({ label, help, value, onChange }: { label: string; help: string; value: TemplateDesign["border"]["obstaclesNoise"]; onChange(value: TemplateDesign["border"]["obstaclesNoise"]): void }): JSX.Element {
  const [text, setText] = useState(() => JSON.stringify(value));
  return (
    <label className="forge__field">
      <span>{label}<HelpIcon tooltip={help} /></span>
      <textarea aria-label={label} rows={2} value={text} onChange={(event) => {
        const next = event.currentTarget.value;
        setText(next);
        try {
          const parsed = JSON.parse(next) as unknown;
          if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item !== "object" || typeof (item as { amp?: unknown }).amp !== "number" || typeof (item as { freq?: unknown }).freq !== "number")) return;
          onChange(parsed as TemplateDesign["border"]["obstaclesNoise"]);
        } catch {
          return;
        }
      }} />
    </label>
  );
}

function NumberField({ label, help, value, onChange }: { label: string; help: string; value: number; onChange(value: number): void }): JSX.Element {
  return (
    <label className="forge__field">
      <span>{label}<HelpIcon tooltip={help} /></span>
      <Input aria-label={label} type="number" value={value} onChange={(event) => onChange(Number(event.currentTarget.value))} />
    </label>
  );
}

function ZoneInspector({ zone, tab, onChange }: { zone: DesignZone; tab: InspectorTab; onChange(recipe: (zone: DesignZone) => DesignZone | null): void }): JSX.Element {
  const holdable = zoneCanHoldCity(zone);
  if (tab === "guard") {
    return (
      <div className="forge__inspector">
        <SliderField label="Множитель охраны" help="Сила охраны внутри зоны, guardMultiplier." min={0.1} max={3} step={0.1} value={zone.guardMultiplier} onChange={(guardMultiplier) => onChange((current) => ({ ...current, guardMultiplier }))} />
        <SliderField label="Прирост охраны в неделю" help="Еженедельный прирост охраны зоны, от 0 до 0.5." min={0} max={0.5} step={0.05} value={zone.guardWeeklyIncrement} onChange={(guardWeeklyIncrement) => onChange((current) => ({ ...current, guardWeeklyIncrement }))} />
        <SliderField label="Разброс охраны" help="Случайный разброс силы охраны, проценты." min={0} max={100} step={5} value={zone.guardRandomizationPercent} onChange={(guardRandomizationPercent) => onChange((current) => ({ ...current, guardRandomizationPercent }))} />
        <NumberField label="Порог охраны" help="Охрана слабее этого значения не ставится." value={zone.guardCutoffValue} onChange={(guardCutoffValue) => onChange((current) => ({ ...current, guardCutoffValue }))} />
        <SliderField label="Сила нейтральных отрядов" help="Процент силы нейтральных стеков." min={25} max={300} step={5} value={zone.neutralStackStrengthPercent} onChange={(neutralStackStrengthPercent) => onChange((current) => ({ ...current, neutralStackStrengthPercent }))} />
      </div>
    );
  }
  if (tab === "content") {
    return (
      <div className="forge__inspector">
        <SliderField label="Плотность ресурсов" help="Плотность ресурсов зоны, проценты." min={0} max={200} step={5} value={zone.resourceDensityPercent} onChange={(resourceDensityPercent) => onChange((current) => ({ ...current, resourceDensityPercent }))} />
        <SliderField label="Плотность построек" help="Плотность построек зоны, проценты." min={0} max={200} step={5} value={zone.structureDensityPercent} onChange={(structureDensityPercent) => onChange((current) => ({ ...current, structureDensityPercent }))} />
        <NumberField label="Ценность охраны" help="guardedContentValue зоны." value={zone.guardedContentValue} onChange={(guardedContentValue) => onChange((current) => ({ ...current, guardedContentValue }))} />
        <NumberField label="Ценность без охраны" help="unguardedContentValue зоны." value={zone.unguardedContentValue} onChange={(unguardedContentValue) => onChange((current) => ({ ...current, unguardedContentValue }))} />
        <NumberField label="Число жилищ" help="Сколько жилищ ставится в зоне." value={zone.dwellingCount} onChange={(dwellingCount) => onChange((current) => ({ ...current, dwellingCount }))} />
        <label className="forge__field">
          <span>Пулы охраны<HelpIcon tooltip="Имена пулов охраняемого контента через запятую." /></span>
          <Input aria-label="Пулы охраны" value={zone.guardedContentPool.join(", ")} onChange={(event) => { const guardedContentPool = splitList(event.currentTarget.value); onChange((current) => ({ ...current, guardedContentPool })); }} />
        </label>
      </div>
    );
  }
  return (
    <div className="forge__inspector">
      <label className="forge__field">
        <span>Имя зоны<HelpIcon tooltip="Имя зоны в файле. Переименованная зона больше не пересобирается автоматически." /></span>
        <Input aria-label="Имя зоны" value={zone.name} onChange={(event) => { const name = event.currentTarget.value; onChange((current) => ({ ...current, name })); }} />
      </label>
      <label className="forge__field">
        <span>Роль зоны<HelpIcon tooltip="Старт игрока, нейтральная зона или центр." /></span>
        <select aria-label="Роль" value={zone.role} onChange={(event) => { const role = event.currentTarget.value as DesignZone["role"]; onChange((current) => ({ ...current, role })); }}>
          <option value="Spawn">Старт</option>
          <option value="Neutral">Нейтральная</option>
          <option value="Hub">Центр</option>
        </select>
      </label>
      <label className="forge__field">
        <span>Качество<HelpIcon tooltip="Насколько богата нейтральная зона." /></span>
        <select aria-label="Качество" value={zone.quality} onChange={(event) => { const quality = event.currentTarget.value as NeutralZoneQuality; onChange((current) => ({ ...current, quality })); }}>
          {QUALITY.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      {zone.role === "Spawn" ? (
        <label className="forge__field">
          <span>Игрок<HelpIcon tooltip="Номер игрока этой стартовой зоны." /></span>
          <select aria-label="Игрок" value={zone.player ?? 1} onChange={(event) => { const player = Number(event.currentTarget.value); onChange((current) => ({ ...current, player })); }}>
            {PLAYERS.map((player) => <option key={player} value={player}>{player}</option>)}
          </select>
        </label>
      ) : null}
      <SliderField label="Замки в зоне" help="Сколько городов стоит в этой зоне." min={0} max={4} step={1} value={zone.castleCount} onChange={(count) => onChange((current) => { const next = { ...current }; setZoneCastleCount(next, count); return next; })} />
      <SliderField label="Размер зоны" help="Относительный размер зоны при сборке." min={1} max={4} step={1} value={Math.min(4, Math.max(1, zone.size))} onChange={(size) => onChange((current) => ({ ...current, size }))} />
      <SliderField label="Перекресток" help="Позиция перекрёстка дорог в зоне." min={0} max={8} step={1} value={zone.crossroadsPosition} onChange={(crossroadsPosition) => onChange((current) => ({ ...current, crossroadsPosition }))} />
      <label className="forge__field">
        <span>Местность<HelpIcon tooltip="Тема ландшафта зоны." /></span>
        <select aria-label="Местность" value={zone.terrainTheme} onChange={(event) => { const terrainTheme = event.currentTarget.value as TerrainTheme; onChange((current) => ({ ...current, terrainTheme })); }}>
          {TERRAIN.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className="forge__check">
        <input type="checkbox" checked={zone.roads} aria-label="Строить дороги" onChange={(event) => { const roads = event.currentTarget.checked; onChange((current) => ({ ...current, roads })); }} />
        <span>Строить дороги</span>
        <HelpIcon tooltip="Генерировать дороги внутри зоны." />
      </label>
      <label className="forge__check">
        <input type="checkbox" checked={zone.footholds} aria-label="Добавить контент удалённого форпоста" onChange={(event) => { const footholds = event.currentTarget.checked; onChange((current) => ({ ...current, footholds })); }} />
        <span>Добавить контент удалённого форпоста</span>
        <HelpIcon tooltip="Включить содержимое дальнего форпоста." />
      </label>
      <label className="forge__check">
        <input type="checkbox" checked={zone.holdCity && holdable} disabled={!holdable} aria-label="Сделать целью удержания города" onChange={(event) => { const checked = event.currentTarget.checked; onChange((current) => setZoneHoldCity(current, checked)); }} />
        <span>Цель удержания города</span>
        <HelpIcon tooltip={holdable ? "Пометить город зоны как цель удержания." : "В зоне нет города, цель удержания записать некуда."} />
      </label>
    </div>
  );
}

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function EditorModal({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }): JSX.Element {
  return (
    <div className="forge__modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="forge__modal-card">
        <header>
          <h2>{title}</h2>
          <Button type="button" variant="ghost" onClick={onClose}>Закрыть</Button>
        </header>
        {children}
      </div>
    </div>
  );
}

function BanEditor({ design, onUpdateDesign }: { design: TemplateDesign; onUpdateDesign(recipe: (design: TemplateDesign) => TemplateDesign): void }): JSX.Element {
  const [bans, setBans] = useState(() => JSON.stringify(design.globalBans ?? {}, null, 2));
  const [overrides, setOverrides] = useState(() => JSON.stringify(design.valueOverrides ?? [], null, 2));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="forge__inspector">
      <label className="forge__field">
        <span>Баны героев, заклинаний и артефактов<HelpIcon tooltip="JSON объекта globalBans: heroes, magics, items." /></span>
        <textarea aria-label="Баны JSON" rows={8} value={bans} onChange={(event) => setBans(event.currentTarget.value)} />
      </label>
      <label className="forge__field">
        <span>valueOverrides<HelpIcon tooltip="JSON-массив valueOverrides, который попадает в файл шаблона." /></span>
        <textarea aria-label="valueOverrides JSON" rows={8} value={overrides} onChange={(event) => setOverrides(event.currentTarget.value)} />
      </label>
      {problem ? <p className="qs__error" role="alert">{problem}</p> : null}
      <Button type="button" variant="gold" onClick={() => {
        try {
          const globalBans = JSON.parse(bans) as TemplateDesign["globalBans"];
          const valueOverrides = JSON.parse(overrides) as TemplateDesign["valueOverrides"];
          if (!globalBans || typeof globalBans !== "object" || Array.isArray(globalBans)) throw new Error("Баны должны быть объектом JSON.");
          if (!Array.isArray(valueOverrides)) throw new Error("valueOverrides должен быть массивом JSON.");
          onUpdateDesign((current) => ({ ...current, globalBans, valueOverrides }));
          setProblem(null);
        } catch (caught: unknown) {
          setProblem(caught instanceof Error ? caught.message : "JSON не разобрался.");
        }
      }}>Записать в шаблон</Button>
    </div>
  );
}

function ObjectEditor({ zone, onChange }: { zone: DesignZone | null; onChange(recipe: (zone: DesignZone) => DesignZone | null): void }): JSX.Element {
  const [text, setText] = useState(() => JSON.stringify(zone?.mandatoryContent ?? [], null, 2));
  const [problem, setProblem] = useState<string | null>(null);
  if (!zone) return <p className="forge__hint">Сначала выберите зону на схеме.</p>;
  return (
    <div className="forge__inspector">
      <p className="forge__hint">Обязательные объекты зоны {zone.name}. Список имён в JSON.</p>
      <textarea aria-label="Обязательные объекты JSON" rows={8} value={text} onChange={(event) => setText(event.currentTarget.value)} />
      {problem ? <p className="qs__error" role="alert">{problem}</p> : null}
      <Button type="button" variant="gold" onClick={() => {
        try {
          const mandatoryContent = JSON.parse(text) as unknown;
          if (!Array.isArray(mandatoryContent) || mandatoryContent.some((item) => typeof item !== "string")) throw new Error("Нужен JSON-массив строк.");
          onChange((current) => ({ ...current, mandatoryContent }));
          setProblem(null);
        } catch (caught: unknown) {
          setProblem(caught instanceof Error ? caught.message : "JSON не разобрался.");
        }
      }}>Записать в зону</Button>
    </div>
  );
}
