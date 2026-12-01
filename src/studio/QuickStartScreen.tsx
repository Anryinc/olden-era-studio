import type { JSX, ReactNode } from "react";
import { Crown, Flag, Scale, Shuffle, Skull, Swords, Trophy, User, Users } from "lucide-react";
import { TournamentScheduleEditor } from "@/components/builder/TournamentScheduleEditor";
import type { TemplateDesign } from "@/design";
import { Button } from "@/components/ui/button";
import { reservedNodeCount } from "@/studio/nodeLayout";
import { TemplateNodePreview } from "@/studio/TemplateNodePreview";
import { templateFileName } from "@/studio/steamPaths";
import { GrailControl, MapSizePreview, NeutralGrowthControl, RichCenterControl, StartingCastleControl } from "@/studio/EditorSharedControls";
import { HelpIcon } from "@/components/ui/form-controls";
import { MIXED_CONTROL_LABEL, type QuickStartMixed } from "@/studio/quickStartSync";
import {
  QUICK_START_MAP_SIZES,
  applyQuickStartFormat,
  mapSizeCaption,
  setSingleHeroVictory,
  type QuickStartDifficulty,
  type QuickStartDraft,
  type QuickStartFormat,
  type QuickStartRichness,
  type QuickStartSymmetry,
  type QuickStartVictory
} from "@/studio/quickStart";

const RICHNESS: Array<{ value: QuickStartRichness; label: string }> = [
  { value: "veryPoor", label: "Очень бедно" },
  { value: "poor", label: "Бедно" },
  { value: "normal", label: "Нормально" },
  { value: "rich", label: "Богато" },
  { value: "veryRich", label: "Очень богато" }
];

const DIFFICULTY: Array<{ value: QuickStartDifficulty; label: string }> = [
  { value: "easy", label: "Легко" },
  { value: "normal", label: "Нормально" },
  { value: "hard", label: "Сложно" },
  { value: "expert", label: "Эксперт" }
];

const FORMATS: Array<{ value: QuickStartFormat; title: string; text: string; help: string; icon: JSX.Element }> = [
  {
    value: "classic",
    title: "Классика",
    text: "Несколько героев. Победа — разбить всех соперников и взять их города.",
    help: "Обычная партия: у игрока может быть несколько героев, победа классическая.",
    icon: <Users size={18} />
  },
  {
    value: "singleHero",
    title: "Один герой",
    text: "Только стартовый герой, найм закрыт. Победа по умолчанию классическая.",
    help: "Режим SingleHero: лимит героев 1 / 1 / 0. Ниже можно выбрать другое условие победы, кроме турнира.",
    icon: <User size={18} />
  },
  {
    value: "capitalHold",
    title: "Удержание столицы",
    text: "Несколько героев. Победа — захватить стартовый город соперника и удержать его.",
    help: "Классический режим и условие win_condition_3: город нужно удерживать заданное число дней.",
    icon: <Crown size={18} />
  },
  {
    value: "cityHold",
    title: "Удержание города",
    text: "Несколько героев. Победа — захватить отмеченный нейтральный город и удержать его.",
    help: "Классический режим и условие win_condition_5. Нейтральный город отмечается как цель.",
    icon: <Flag size={18} />
  },
  {
    value: "guardian",
    title: "Гибель стража",
    text: "Несколько героев. Победа — победить главного героя соперника.",
    help: "Классический режим. Победа наступает, когда падает главный герой соперника.",
    icon: <Skull size={18} />
  },
  {
    value: "finalBattle",
    title: "Последний бой",
    text: "Несколько героев. Победа — один бой с героем соперника на арене.",
    help: "Классический режим. В файле это арена гладиаторов: один решающий бой.",
    icon: <Swords size={18} />
  },
  {
    value: "tournament",
    title: "Турнир",
    text: "Серия боёв двух героев. Всегда ровно два игрока.",
    help: "Условие win_condition_6. Игроков ровно 2, союзы и лимиты героев здесь не задаются.",
    icon: <Trophy size={18} />
  }
];

const SINGLE_HERO_VICTORY_CHOICES: Array<{ value: QuickStartVictory; title: string; text: string }> = [
  { value: "classic", title: "Классика", text: "Разбить всех соперников." },
  { value: "capitalHold", title: "Удержание столицы", text: "Удержать стартовый город соперника." },
  { value: "cityHold", title: "Удержание города", text: "Удержать отмеченный нейтральный город." },
  { value: "guardian", title: "Гибель стража", text: "Победить главного героя соперника." },
  { value: "finalBattle", title: "Последний бой", text: "Один бой на арене гладиаторов." }
];

const HERO_START = [1, 2, 3, 4, 5, 6, 7, 8];
const HERO_MAX = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
const HERO_STEP = [0, 1, 2, 3, 4];
const HOLD_DAYS = [3, 5, 7, 10, 14];

const HELP = {
  name: "Это название видно в списке шаблонов игры и становится именем файла Имя.rmg.json. Игра читает поле name внутри файла, а не только имя файла.",
  nodes: "Узлы — зоны на схеме шаблона. Пока включён автоматический подбор, число берётся из размера карты и схема перестраивается. Ручное число сохраняется при смене размера, пока не вернёте автоподбор. Свои зоны из полного редактора не затираются.",
  heroesStart: "Сколько героев может быть у игрока в начале игры (лимит, не число игроков).",
  heroesMax: "Верхний предел героев у игрока, сколько бы замков он ни захватил.",
  heroesStep: "На сколько растёт лимит героев за каждый захваченный замок. 0 — лимит не растёт.",
  mapSize: "Сторона карты в клетках. S 96 — маленькая, M 112 — средняя, L 128 — большая, XL 160 — очень большая, H 208 — огромная, G 256 — гигантская.",
  players: "Сколько сторон играет на карте (у каждой своя стартовая зона). Турнир здесь недоступен: для него есть отдельный формат на 2 игроков.",
  alliances: "Игроки разбиты на пары: 1+2, 3+4 и далее. В файле .rmg.json нет поля союзов — состав попадёт в описание, а на схеме старты союзников встанут рядом.",
  richness: "Сколько ресурсов и сокровищ попадёт на карту. Очень бедно — мало объектов и без замков в нейтральных зонах; очень богато — больше добычи и артефакты уровнем выше. Число узлов задаётся размером карты, а не богатством.",
  difficulty: "Насколько сильны нейтральные отряды в зонах и на проходах. Легко ослабляет охрану, эксперт делает её примерно вдвое сильнее обычной. На число игроков не влияет.",
  symmetry: "Симметрия выравнивает зоны и связи. Асимметрия раскладывает их случайно, и стартовые условия могут различаться.",
  holdDays: "Сколько дней нужно удерживать захваченный город, чтобы победить. Это число записывается в шаблон как срок удержания.",
  singleVictory: "Для одного героя доступны классика и особые победы. Турнир сюда не входит: это отдельный формат.",
  cancel: "Возвращает настройки формата к значениям по умолчанию. Файл не сохраняется.",
  edit: "Собирает шаблон и открывает полный редактор. Перед этим спросит, куда сохранить файл.",
  continue: "Собирает шаблон и спрашивает, куда сохранить .rmg.json. Редактор не открывается."
};

function MixedNote(): JSX.Element {
  return <p className="rmg__hint">{MIXED_CONTROL_LABEL}</p>;
}

function Label({ children, help }: { children: ReactNode; help: string }): JSX.Element {
  return (
    <span className="rmg__label">
      {children}
      <HelpIcon tooltip={help} />
    </span>
  );
}

export function QuickStartScreen({
  design,
  draft,
  mixed,
  busy,
  error,
  onChange,
  onCancel,
  onContinue,
  onEdit
}: {
  design: TemplateDesign;
  draft: QuickStartDraft;
  mixed: QuickStartMixed;
  busy: boolean;
  error: string | null;
  onChange(next: QuickStartDraft): void;
  onCancel(): void;
  onContinue(): void;
  onEdit(): void;
}): JSX.Element {
  const showOptions = Boolean(draft.format) && !draft.pickingFormat;
  const formatMeta = FORMATS.find((item) => item.value === draft.format) ?? null;
  const sizeIndex = Math.max(0, QUICK_START_MAP_SIZES.findIndex((size) => size.value === draft.mapSize));
  const showHeroes = draft.gameMode === "Classic" && draft.victory !== "tournament";
  const showPlayers = draft.format !== "tournament";
  const showHold = draft.victory === "capitalHold" || draft.victory === "cityHold";
  const symmetryText = draft.symmetry === "symmetric"
    ? "Симметричная: зоны и связи зеркальны, стартовые условия игроков совпадают."
    : "Асимметричная: зоны расположены случайно, так что игроки могут оказаться в неравных условиях.";

  function patch(partial: Partial<QuickStartDraft>): void {
    onChange({ ...draft, ...partial });
  }

  function chooseFormat(format: QuickStartFormat): void {
    onChange(applyQuickStartFormat(draft, format));
  }

  return (
    <section className="rmg" aria-label="Настройка случайной карты">
      <div className="rmg__frame">
        <header className="rmg__titlebar">
          <p>Быстрый старт</p>
          <h1>Настройка случайной карты</h1>
        </header>

        {showOptions && formatMeta ? (
          <div className="rmg__chosen">
            <p><strong>Формат:</strong> {mixed.format ? MIXED_CONTROL_LABEL : formatMeta.title}</p>
            <Button type="button" onClick={() => patch({ pickingFormat: true })}>Сменить формат</Button>
          </div>
        ) : null}

        {!showOptions ? (
          <section className="rmg__block" aria-label="Формат карты">
            <h2><Label help="Сначала выберите формат партии. Остальные настройки появятся ниже и будут только теми, которые этому формату подходят.">Формат карты</Label></h2>
            <div className="rmg__formats" role="list">
              {FORMATS.map((option) => (
                <div key={option.value} className={draft.format === option.value ? "rmg__format is-on" : "rmg__format"} role="listitem">
                  <button type="button" className={draft.format === option.value ? "is-on" : ""} onClick={() => chooseFormat(option.value)}>
                    <span className="rmg__win-icon">{option.icon}</span>
                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.text}</small>
                    </span>
                  </button>
                  <HelpIcon tooltip={option.help} />
                </div>
              ))}
            </div>
          </section>
        ) : (
          <>
            <StartingCastleControl
              value={draft.startingCastles}
              mixed={mixed.castles}
              onChange={(startingCastles) => patch({ startingCastles })}
            />

            <label className="rmg__name">
              <Label help={HELP.name}>Название шаблона</Label>
              <input value={draft.name} maxLength={80} aria-label="Название шаблона" onChange={(event) => patch({ name: event.currentTarget.value })} />
              <p className="rmg__hint">В игре шаблон будет называться так же. Файл: {templateFileName(draft.name || "Новый шаблон")}</p>
            </label>

            <div className="rmg__columns">
              <div className="rmg__col">
                {showHeroes && mixed.heroes ? (
                  <section className="rmg__block" aria-label="Герои">
                    <h2>Герои</h2>
                    <MixedNote />
                  </section>
                ) : showHeroes ? (
                  <section className="rmg__block" aria-label="Герои">
                    <h2><Label help="Лимит героев у каждого игрока. Это не число сторон на карте.">Герои</Label></h2>
                    <div className="rmg__pair">
                      <label>
                        <Label help={HELP.heroesStart}>Стартовое число героев</Label>
                        <select value={draft.heroCountMin} onChange={(event) => patch({ heroCountMin: Number(event.currentTarget.value) })}>
                          {HERO_START.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                      </label>
                      <label>
                        <Label help={HELP.heroesMax}>Максимум героев</Label>
                        <select value={draft.heroCountMax} onChange={(event) => patch({ heroCountMax: Number(event.currentTarget.value) })}>
                          {HERO_MAX.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                      </label>
                    </div>
                    <label className="rmg__step">
                      <Label help={HELP.heroesStep}>Прибавка за замок</Label>
                      <select value={draft.heroCountIncrement} onChange={(event) => patch({ heroCountIncrement: Number(event.currentTarget.value) })}>
                        {HERO_STEP.map((value) => <option key={value} value={value}>{value}</option>)}
                      </select>
                    </label>
                  </section>
                ) : null}

                {draft.format === "singleHero" ? (
                  <section className="rmg__block" aria-label="Условие победы">
                    <h2><Label help={HELP.singleVictory}>Условие победы</Label></h2>
                    <p className="rmg__hint">Один герой: лимит зафиксирован как 1 / 1 / 0, найм закрыт.</p>
                    <div className="rmg__winlist" role="radiogroup" aria-label="Условие победы">
                      {SINGLE_HERO_VICTORY_CHOICES.map((option) => {
                        const selected = draft.victory === option.value;
                        return (
                          <button key={option.value} type="button" className={selected ? "is-on" : ""} role="radio" aria-checked={selected} onClick={() => onChange(setSingleHeroVictory(draft, option.value))}>
                            <span>
                              <strong>{option.title}</strong>
                              <small>{option.text}</small>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ) : null}

                <section className="rmg__block" aria-label="Размер карты">
                  {mixed.mapSize ? <MixedNote /> : null}
                  <div className="rmg__block-head">
                    <h2><Label help={HELP.mapSize}>Размер карты</Label></h2>
                    <strong>{mapSizeCaption(draft.mapSize)}</strong>
                  </div>
                  {mixed.mapSize ? null : <input
                    className="rmg__slider"
                    type="range"
                    min={0}
                    max={QUICK_START_MAP_SIZES.length - 1}
                    step={1}
                    value={sizeIndex}
                    aria-label="Размер карты"
                    aria-valuetext={mapSizeCaption(draft.mapSize)}
                    onChange={(event) => patch({ mapSize: QUICK_START_MAP_SIZES[Number(event.currentTarget.value)]!.value })}
                  />}
                  {mixed.mapSize ? null : <div className="rmg__ticks" aria-hidden="true">
                    {QUICK_START_MAP_SIZES.map((size, index) => (
                      <span key={size.tick} className={index === sizeIndex ? "is-on" : ""}>{size.tick}</span>
                    ))}
                  </div>}
                  <MapSizePreview width={design.mapWidth} height={design.mapHeight} />
                </section>

                <section className="rmg__block" aria-label="Узлы">
                  <div className="rmg__block-head">
                    <h2><Label help={HELP.nodes}>Узлы</Label></h2>
                    <strong>{design.zones.length}</strong>
                  </div>
                  <TemplateNodePreview design={design} />
                  {mixed.nodes ? <MixedNote /> : draft.nodeCountMode === "auto" ? (
                    <>
                      <p className="rmg__hint">Число узлов подбирается по размеру карты. Смена размера пересчитает схему.</p>
                      <Button type="button" onClick={() => patch({ nodeCountMode: "manual", nodeCount: design.zones.length })}>Настроить число узлов</Button>
                    </>
                  ) : (
                    <>
                      <p className="rmg__hint">Число узлов задано вручную и не меняется вместе с размером карты.</p>
                      <input
                        className="rmg__slider"
                        type="range"
                        min={reservedNodeCount(draft.playerCount, draft.victory)}
                        max={32}
                        step={1}
                        value={Math.min(32, Math.max(reservedNodeCount(draft.playerCount, draft.victory), draft.nodeCount))}
                        aria-label="Число узлов"
                        onChange={(event) => patch({ nodeCountMode: "manual", nodeCount: Number(event.currentTarget.value) })}
                      />
                      <Button type="button" onClick={() => patch({ nodeCountMode: "auto" })}>Автоматически по размеру</Button>
                    </>
                  )}
                </section>

                <NeutralGrowthControl value={draft.neutralGrowth} mixed={mixed.growth} onChange={(neutralGrowth) => patch({ neutralGrowth })} />
                <GrailControl checked={draft.includeGrail} onChange={(includeGrail) => patch({ includeGrail })} />
                <RichCenterControl design={design} checked={draft.richCenter} onChange={(richCenter) => patch({ richCenter })} />

                {showPlayers && mixed.players ? (
                  <section className="rmg__block" aria-label="Игроки">
                    <h2>Игроки</h2>
                    <MixedNote />
                  </section>
                ) : showPlayers ? (
                  <section className="rmg__block" aria-label="Игроки">
                    <div className="rmg__pair">
                      <label>
                        <Label help={HELP.players}>Игроки</Label>
                        <select value={draft.playerCount} onChange={(event) => patch({ playerCount: Number(event.currentTarget.value) })}>
                          {[2, 3, 4, 5, 6, 7, 8].map((count) => <option key={count} value={count}>{count}</option>)}
                        </select>
                      </label>
                      <label className="rmg__switch">
                        <Label help={HELP.alliances}>Союзы</Label>
                        {mixed.alliances ? <MixedNote /> : (
                          <button type="button" role="switch" aria-checked={draft.alliancesEnabled} className={draft.alliancesEnabled ? "is-on" : ""} onClick={() => patch({ alliancesEnabled: !draft.alliancesEnabled })}>
                            <i />
                          </button>
                        )}
                      </label>
                    </div>
                    <p className="rmg__hint">{draft.alliancesEnabled
                      ? "Игроки разбиты на пары: 1+2, 3+4 и далее. В файле .rmg.json нет поля союзов — состав попадёт в описание."
                      : "Союзы выключены: каждый игрок сам за себя."}</p>
                  </section>
                ) : (
                  <p className="rmg__fixed-players">Игроков: 2 (турнир всегда на двоих)</p>
                )}

                <section className="rmg__block" aria-label="Сложность">
                  <h2>Сложность</h2>
                  <div className="rmg__pair">
                    <label>
                      <Label help={HELP.richness}>Богатство карты</Label>
                      {mixed.richness ? <MixedNote /> : <select value={draft.richness} onChange={(event) => patch({ richness: event.currentTarget.value as QuickStartRichness })}>
                        {RICHNESS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>}
                    </label>
                    <label>
                      <Label help={HELP.difficulty}>Сложность</Label>
                      {mixed.difficulty ? <MixedNote /> : <select value={draft.difficulty} onChange={(event) => patch({ difficulty: event.currentTarget.value as QuickStartDifficulty })}>
                        {DIFFICULTY.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>}
                    </label>
                  </div>
                </section>

                <section className="rmg__block" aria-label="Симметрия карты">
                  <h2><Label help={HELP.symmetry}>Симметрия карты</Label></h2>
                  {mixed.symmetry ? <MixedNote /> : <div className="rmg__modes" role="radiogroup" aria-label="Симметрия карты">
                    <button type="button" className={draft.symmetry === "symmetric" ? "is-on" : ""} aria-pressed={draft.symmetry === "symmetric"} onClick={() => patch({ symmetry: "symmetric" satisfies QuickStartSymmetry })}>
                      <Scale size={22} />
                      <strong>Симметрия</strong>
                    </button>
                    <button type="button" className={draft.symmetry === "asymmetric" ? "is-on" : ""} aria-pressed={draft.symmetry === "asymmetric"} onClick={() => patch({ symmetry: "asymmetric" })}>
                      <Shuffle size={22} />
                      <strong>Асимметрия</strong>
                    </button>
                  </div>}
                  <p className="rmg__hint">{symmetryText}</p>
                </section>
              </div>

              <div className="rmg__col">
                {showHold ? (
                  <section className="rmg__block" aria-label="Дней удержания">
                    <label className="rmg__step">
                      <Label help={HELP.holdDays}>Дней удержания</Label>
                      {mixed.holdDays ? <MixedNote /> : <select value={draft.holdDays} onChange={(event) => patch({ holdDays: Number(event.currentTarget.value) })}>
                        {HOLD_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                      </select>}
                    </label>
                  </section>
                ) : null}
                {draft.victory === "tournament" ? (
                  <section className="rmg__block" aria-label="Расписание турнира">
                    <h2>Расписание турнира</h2>
                    <p className="rmg__hint">День боя раунда i = tournamentAnnounceDays[i] + tournamentDays[i].</p>
                    <TournamentScheduleEditor
                      rules={{ ...draft.tournament, enabled: true }}
                      playerCount={2}
                      showEnableToggle={false}
                      onChange={(tournament) => patch({ tournament })}
                    />
                  </section>
                ) : null}
              </div>
            </div>

            {error ? <p className="qs__error" role="alert">{error}</p> : null}

            <footer className="rmg__footer">
              <span className="rmg__footer-action">
                <Button type="button" onClick={onCancel} disabled={busy}>Отмена</Button>
                <HelpIcon tooltip={HELP.cancel} />
              </span>
              <span className="rmg__footer-action">
                <Button type="button" variant="blue" onClick={onEdit} disabled={busy}>Открыть полный редактор</Button>
                <HelpIcon tooltip={HELP.edit} />
              </span>
              <span className="rmg__footer-action">
                <Button type="button" variant="gold" onClick={onContinue} disabled={busy}>{busy ? "Сборка…" : "Продолжить"}</Button>
                <HelpIcon tooltip={HELP.continue} />
              </span>
            </footer>
          </>
        )}
      </div>
    </section>
  );
}
