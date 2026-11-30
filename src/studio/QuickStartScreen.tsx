import type { JSX } from "react";
import { Crown, Flag, Scale, Shuffle, Skull, Swords, Trophy, User, Users } from "lucide-react";
import { TournamentScheduleEditor } from "@/components/builder/TournamentScheduleEditor";
import { Button } from "@/components/ui/button";
import { TOURNAMENT_PLAYERS_MESSAGE } from "@/studio/messages";
import {
  QUICK_START_MAP_SIZES,
  createQuickStartDraft,
  mapSizeCaption,
  type QuickStartDifficulty,
  type QuickStartDraft,
  type QuickStartGameMode,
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

const VICTORIES: Array<{
  value: QuickStartVictory;
  title: string;
  text: string;
  icon: JSX.Element;
}> = [
  { value: "classic", title: "Классика", text: "Победить всех вражеских героев и захватить каждый вражеский город.", icon: <Swords size={16} /> },
  { value: "capitalHold", title: "Удержание столицы", text: "Захватить стартовый город соперника и удерживать его заданное число дней.", icon: <Crown size={16} /> },
  { value: "cityHold", title: "Удержание города", text: "Захватить отмеченный нейтральный город и удерживать его заданное число дней.", icon: <Flag size={16} /> },
  { value: "guardian", title: "Гибель стража", text: "Победить главного героя соперника или прогнать его.", icon: <Skull size={16} /> },
  { value: "finalBattle", title: "Последний бой", text: "Сойтись с героем соперника в одном бою. Победитель забирает партию. В файле это арена гладиаторов.", icon: <Swords size={16} /> },
  { value: "tournament", title: "Турнир", text: "Серия боев с героем соперника. Победитель серии выигрывает партию. Только для 2 игроков.", icon: <Trophy size={16} /> }
];

const HERO_START = [1, 2, 3, 4, 5, 6, 7, 8];
const HERO_MAX = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
const HERO_STEP = [0, 1, 2, 3, 4];
const HOLD_DAYS = [3, 5, 7, 10, 14];

function resizeHeroes(gameMode: QuickStartGameMode): Partial<QuickStartDraft> {
  if (gameMode === "SingleHero") {
    return { gameMode, heroCountMin: 1, heroCountMax: 1, heroCountIncrement: 0, heroHireBan: true };
  }
  const defaults = createQuickStartDraft();
  return {
    gameMode,
    heroCountMin: defaults.heroCountMin,
    heroCountMax: defaults.heroCountMax,
    heroCountIncrement: defaults.heroCountIncrement,
    heroHireBan: false
  };
}

export function QuickStartScreen({
  draft,
  busy,
  error,
  onChange,
  onCancel,
  onContinue,
  onEdit
}: {
  draft: QuickStartDraft;
  busy: boolean;
  error: string | null;
  onChange(next: QuickStartDraft): void;
  onCancel(): void;
  onContinue(): void;
  onEdit(): void;
}): JSX.Element {
  const sizeIndex = Math.max(0, QUICK_START_MAP_SIZES.findIndex((size) => size.value === draft.mapSize));
  const singleHero = draft.gameMode === "SingleHero";
  const symmetryText = draft.symmetry === "symmetric"
    ? "Симметричная: зоны и связи зеркальны, стартовые условия игроков совпадают."
    : "Асимметричная: зоны расположены случайно, так что игроки могут оказаться в неравных условиях.";

  function patch(partial: Partial<QuickStartDraft>): void {
    onChange({ ...draft, ...partial });
  }

  function setPlayers(playerCount: number): void {
    const next: Partial<QuickStartDraft> = { playerCount };
    if (draft.victory === "tournament" && playerCount !== 2) next.victory = "classic";
    patch(next);
  }

  function setVictory(victory: QuickStartVictory): void {
    if (victory === "tournament" && draft.playerCount !== 2) return;
    patch({ victory });
  }

  return (
    <section className="rmg" aria-label="Настройка случайной карты">
      <div className="rmg__frame">
        <header className="rmg__titlebar">
          <p>Быстрый старт</p>
          <h1>Настройка случайной карты</h1>
        </header>
        <label className="rmg__name">
          <span>Название шаблона</span>
          <input value={draft.name} maxLength={80} onChange={(event) => patch({ name: event.currentTarget.value })} />
        </label>

        <div className="rmg__columns">
          <div className="rmg__col">
            <section className="rmg__block" aria-label="Режим игры">
              <h2>Режим игры</h2>
              <div className="rmg__modes" role="radiogroup" aria-label="Режим игры">
                <button type="button" className={draft.gameMode === "Classic" ? "is-on" : ""} aria-pressed={draft.gameMode === "Classic"} onClick={() => patch(resizeHeroes("Classic"))}>
                  <Users size={22} />
                  <strong>Классика</strong>
                </button>
                <button type="button" className={singleHero ? "is-on" : ""} aria-pressed={singleHero} onClick={() => patch(resizeHeroes("SingleHero"))}>
                  <User size={22} />
                  <strong>Один герой</strong>
                </button>
              </div>
              <p className="rmg__hint">{singleHero
                ? "Один герой. Под контролем только стартовый герой, найм закрыт."
                : "Классика. Можно вести нескольких героев. Если один погибнет, партия продолжится."}</p>
              <div className="rmg__pair">
                <label>
                  <span>Стартовое число героев</span>
                  <select disabled={singleHero} value={draft.heroCountMin} onChange={(event) => patch({ heroCountMin: Number(event.currentTarget.value) })}>
                    {HERO_START.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label>
                  <span>Максимум героев</span>
                  <select disabled={singleHero} value={draft.heroCountMax} onChange={(event) => patch({ heroCountMax: Number(event.currentTarget.value) })}>
                    {HERO_MAX.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
              </div>
              <label className="rmg__step">
                <span>Шаг</span>
                <select disabled={singleHero} value={draft.heroCountIncrement} onChange={(event) => patch({ heroCountIncrement: Number(event.currentTarget.value) })}>
                  {HERO_STEP.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </section>

            <section className="rmg__block" aria-label="Размер карты">
              <div className="rmg__block-head">
                <h2>Размер карты</h2>
                <strong>{mapSizeCaption(draft.mapSize)}</strong>
              </div>
              <input
                className="rmg__slider"
                type="range"
                min={0}
                max={QUICK_START_MAP_SIZES.length - 1}
                step={1}
                value={sizeIndex}
                aria-valuetext={mapSizeCaption(draft.mapSize)}
                onChange={(event) => patch({ mapSize: QUICK_START_MAP_SIZES[Number(event.currentTarget.value)]!.value })}
              />
              <div className="rmg__ticks" aria-hidden="true">
                {QUICK_START_MAP_SIZES.map((size, index) => (
                  <span key={size.tick} className={index === sizeIndex ? "is-on" : ""}>{size.tick}</span>
                ))}
              </div>
            </section>

            <section className="rmg__block" aria-label="Игроки">
              <div className="rmg__pair">
                <label>
                  <span>Игроки</span>
                  <select value={draft.playerCount} onChange={(event) => setPlayers(Number(event.currentTarget.value))}>
                    {[2, 3, 4, 5, 6, 7, 8].map((count) => <option key={count} value={count}>{count}</option>)}
                  </select>
                </label>
                <label className="rmg__switch">
                  <span>Союзы</span>
                  <button type="button" role="switch" aria-checked={draft.alliancesEnabled} className={draft.alliancesEnabled ? "is-on" : ""} onClick={() => patch({ alliancesEnabled: !draft.alliancesEnabled })}>
                    <i />
                  </button>
                </label>
              </div>
              <p className="rmg__hint">{draft.alliancesEnabled
                ? "Игроки разбиты на пары: 1+2, 3+4 и далее. В файле .rmg.json нет поля союзов — состав попадёт в описание."
                : "Союзы выключены: каждый игрок сам за себя."}</p>
            </section>

            <section className="rmg__block" aria-label="Сложность">
              <h2>Сложность</h2>
              <div className="rmg__pair">
                <label>
                  <span>Богатство карты</span>
                  <select value={draft.richness} onChange={(event) => patch({ richness: event.currentTarget.value as QuickStartRichness })}>
                    {RICHNESS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>Сложность</span>
                  <select value={draft.difficulty} onChange={(event) => patch({ difficulty: event.currentTarget.value as QuickStartDifficulty })}>
                    {DIFFICULTY.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              </div>
            </section>

            <section className="rmg__block" aria-label="Симметрия карты">
              <h2>Симметрия карты</h2>
              <div className="rmg__modes" role="radiogroup" aria-label="Симметрия карты">
                <button type="button" className={draft.symmetry === "symmetric" ? "is-on" : ""} aria-pressed={draft.symmetry === "symmetric"} onClick={() => patch({ symmetry: "symmetric" satisfies QuickStartSymmetry })}>
                  <Scale size={22} />
                  <strong>Симметрия</strong>
                </button>
                <button type="button" className={draft.symmetry === "asymmetric" ? "is-on" : ""} aria-pressed={draft.symmetry === "asymmetric"} onClick={() => patch({ symmetry: "asymmetric" })}>
                  <Shuffle size={22} />
                  <strong>Асимметрия</strong>
                </button>
              </div>
              <p className="rmg__hint">{symmetryText}</p>
            </section>
          </div>

          <div className="rmg__col">
            <section className="rmg__block rmg__wins" aria-label="Условие победы">
              <h2>Условие победы</h2>
              <div className="rmg__winlist" role="radiogroup">
                {VICTORIES.map((option) => {
                  const locked = option.value === "tournament" && draft.playerCount !== 2;
                  const selected = draft.victory === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className={selected ? "is-on" : ""}
                      role="radio"
                      aria-checked={selected}
                      disabled={locked}
                      onClick={() => setVictory(option.value)}
                    >
                      <span className="rmg__win-icon">{option.icon}</span>
                      <span>
                        <strong>{option.title}</strong>
                        <small>{locked ? TOURNAMENT_PLAYERS_MESSAGE : option.text}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
              {draft.victory === "capitalHold" || draft.victory === "cityHold" ? (
                <label className="rmg__step">
                  <span>Дней удержания</span>
                  <select value={draft.holdDays} onChange={(event) => patch({ holdDays: Number(event.currentTarget.value) })}>
                    {HOLD_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                  </select>
                </label>
              ) : null}
              {draft.victory === "tournament" ? (
                <div className="rmg__tournament">
                  <p className="rmg__hint">День боя раунда i = tournamentAnnounceDays[i] + tournamentDays[i].</p>
                  <TournamentScheduleEditor
                    rules={{ ...draft.tournament, enabled: true }}
                    playerCount={draft.playerCount}
                    showEnableToggle={false}
                    onChange={(tournament) => patch({ tournament })}
                  />
                </div>
              ) : null}
            </section>
          </div>
        </div>

        {error ? <p className="qs__error" role="alert">{error}</p> : null}

        <footer className="rmg__footer">
          <Button type="button" onClick={onCancel} disabled={busy}>Отмена</Button>
          <Button type="button" variant="blue" onClick={onEdit} disabled={busy}>Открыть в редакторе</Button>
          <Button type="button" variant="gold" onClick={onContinue} disabled={busy}>{busy ? "Сборка…" : "Продолжить"}</Button>
        </footer>
      </div>
    </section>
  );
}
