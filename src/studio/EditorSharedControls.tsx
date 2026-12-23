import type { JSX } from "react";
import type { TemplateDesign } from "@/design";
import { RICH_CENTER_CONFLICT, isCityHoldDesign } from "@/design/studioContent";
import { Button } from "@/components/ui/button";
import { Field, HelpIcon, SteppedValueSlider } from "@/components/ui/form-controls";
import { MIXED_CONTROL_LABEL } from "@/studio/quickStartSync";
import { QUICK_START_MAP_SIZES, type QuickStartFormat } from "@/studio/quickStart";

const FORMATS: Array<{ value: QuickStartFormat; title: string }> = [
  { value: "classic", title: "Классика" },
  { value: "singleHero", title: "Один герой" },
  { value: "capitalHold", title: "Удержание столицы" },
  { value: "cityHold", title: "Удержание города" },
  { value: "guardian", title: "Гибель стража" },
  { value: "finalBattle", title: "Последний бой" },
  { value: "tournament", title: "Турнир" }
];

export function MapSizePreview({ width, height, label }: { width: number; height: number; label?: string }): JSX.Element {
  const max = 512;
  const boxWidth = Math.max(28, Math.round((width / max) * 168));
  const boxHeight = Math.max(28, Math.round((height / max) * 168));
  return (
    <div className="map-size-preview" aria-label={`Размер карты ${width} на ${height}`}>
      <div className="map-size-preview__frame" aria-hidden="true">
        <div className="map-size-preview__rect" style={{ width: boxWidth, height: boxHeight }} />
      </div>
      <p>{label ?? `${width} × ${height}`}</p>
    </div>
  );
}

export function StartingCastleControl({
  value,
  mixed,
  onChange
}: {
  value: number;
  mixed: boolean;
  onChange(value: number): void;
}): JSX.Element {
  return (
    <section className="rmg__block" aria-label="Стартовые замки">
      <h2><span className="rmg__label">Количество замков на старт<HelpIcon tooltip="Сколько городов стоит в стартовой зоне каждого игрока. 0 — старт без замка. Число записывается в объекты City стартовых зон." /></span></h2>
      {mixed ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}</p> : (
        <SteppedValueSlider min={0} max={4} step={1} value={value} aria-label="Стартовые замки" onChange={(event) => onChange(Number(event.currentTarget.value))} defaultValue={1} badgeColor="gold" />
      )}
    </section>
  );
}

export function NeutralGrowthControl({
  value,
  mixed,
  onChange
}: {
  value: number;
  mixed: boolean;
  onChange(value: number): void;
}): JSX.Element {
  const percent = Math.round(value * 100);
  return (
    <section className="rmg__block" aria-label="Прирост нейтралов">
      <h2><span className="rmg__label">Прирост нейтральных армий<HelpIcon tooltip="На сколько растёт охрана нейтральных зон каждую неделю. Это поле guardWeeklyIncrement, отдельно от силы охраны. 15% — как у большинства официальных шаблонов, 35% — быстрый рост." /></span></h2>
      {mixed ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}</p> : (
        <>
          <p className="rmg__hint">{percent}% в неделю</p>
          <SteppedValueSlider min={0} max={0.5} step={0.05} value={value} aria-label="Прирост нейтралов" onChange={(event) => onChange(Number(event.currentTarget.value))} defaultValue={0.15} badgeColor="gold" />
        </>
      )}
    </section>
  );
}

export function GrailControl({ checked, onChange }: { checked: boolean; onChange(checked: boolean): void }): JSX.Element {
  return (
    <label className="qs__check">
      <input type="checkbox" checked={checked} aria-label="Грааль" onChange={(event) => onChange(event.currentTarget.checked)} />
      <span>Грааль</span>
      <HelpIcon tooltip="В файле шаблона грааль — здание mirage в обязательном содержимом зоны: isGuarded и soloEncounter, как в официальных шаблонах. Галочка добавляет один такой мираж. Отдельного ключа grail в формате нет." />
    </label>
  );
}

export function RichCenterControl({
  design,
  checked,
  onChange
}: {
  design: TemplateDesign;
  checked: boolean;
  onChange(checked: boolean): void;
}): JSX.Element {
  const blocked = isCityHoldDesign(design);
  return (
    <div className="rmg__block" aria-label="Богатый центр">
      <label className="qs__check">
        <input type="checkbox" checked={checked && !blocked} disabled={blocked} aria-label="Богатый центр" onChange={(event) => onChange(event.currentTarget.checked)} />
        <span>Богатый центр</span>
        <HelpIcon tooltip="Общая зона в центре, куда есть проход от каждого игрока. Высокая охрана на проходах и в зоне, пулы артефактов t5, сильные здания (драконья утопия, мистическая башня, лаборатория) и ни одного замка." />
      </label>
      {blocked ? <p className="rmg__hint">{RICH_CENTER_CONFLICT}</p> : null}
    </div>
  );
}

export function FullEditorFormatBar({
  value,
  mixed,
  onChange
}: {
  value: QuickStartFormat | null;
  mixed: boolean;
  onChange(format: QuickStartFormat): void;
}): JSX.Element {
  return (
    <section className="rmg__block" aria-label="Режим игры">
      <h2><span className="rmg__label">Режим игры<HelpIcon tooltip="Те же семь форматов, что на быстром старте. Турнир всегда на двоих и без ползунков игроков и героев. Один герой фиксирует лимит 1 / 1 / 0. Свои зоны при этом не стираются." /></span></h2>
      {mixed ? <p className="rmg__hint">{MIXED_CONTROL_LABEL}. Выбор формата применит его правила и не удалит свои зоны.</p> : null}
      <div className="studio-formats" role="group" aria-label="Режим игры">
        {FORMATS.map((format) => (
          <Button key={format.value} type="button" variant={value === format.value && !mixed ? "gold" : "ghost"} onClick={() => onChange(format.value)}>
            {format.title}
          </Button>
        ))}
      </div>
    </section>
  );
}

export function FullEditorMapSize({
  design,
  onSize
}: {
  design: TemplateDesign;
  onSize(size: number): void;
}): JSX.Element {
  const preset = QUICK_START_MAP_SIZES.find((size) => size.value === design.mapWidth && size.value === design.mapHeight);
  const custom = preset ? preset.value : design.mapWidth;
  return (
    <section className="rmg__block" aria-label="Размер карты">
      <h2><span className="rmg__label">Размер карты<HelpIcon tooltip="S–G — те же размеры, что в быстром старте. Ползунок «Свой размер» задаёт сторону кратно 16, от 96 до 512, и карта становится квадратной." /></span></h2>
      <div className="studio-formats" role="group" aria-label="Размеры карты">
        {QUICK_START_MAP_SIZES.map((size) => (
          <Button key={size.value} type="button" variant={preset?.value === size.value ? "gold" : "ghost"} onClick={() => onSize(size.value)} aria-label={`${size.tick} ${size.value}`}>
            {size.tick}
          </Button>
        ))}
      </div>
      <Field label="Свой размер" help="Сторона карты в клетках, шаг 16. Сдвигает шаблон с готового размера S–G на своё число.">
        <SteppedValueSlider min={96} max={512} step={16} value={Math.min(512, Math.max(96, custom))} aria-label="Свой размер" onChange={(event) => onSize(Number(event.currentTarget.value))} defaultValue={160} badgeColor="gold" />
      </Field>
      <MapSizePreview width={design.mapWidth} height={design.mapHeight} />
    </section>
  );
}
