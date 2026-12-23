/**
 * In-game hero slots are min(heroCountMax, heroCountMin + ownedCastles * heroCountIncrement).
 * The file stores heroCountMin as the slots that are already counted before those castles.
 * The editor's heroCountMin is the initial cap: file min plus one increment, which matches
 * a single starting castle. Real start slots therefore depend on how many castles the player owns.
 */

export function fileHeroCountMin(startSlots: number, startingCastles: number, increment: number): number {
  const slots = Math.max(0, Math.round(startSlots));
  const castles = Math.max(0, Math.round(startingCastles));
  const step = Math.max(0, Math.round(increment));
  return Math.max(0, slots - castles * step);
}

export function startSlotsFromFile(fileMin: number, startingCastles: number, increment: number): number {
  const min = Math.max(0, Math.round(fileMin));
  const castles = Math.max(0, Math.round(startingCastles));
  const step = Math.max(0, Math.round(increment));
  return min + castles * step;
}

/** Design heroCountMin is the editor cap: file min plus one increment. */
export function designHeroCountMin(startSlots: number, startingCastles: number, increment: number): number {
  return fileHeroCountMin(startSlots, startingCastles, increment) + Math.max(0, Math.round(increment));
}

export function startSlotsFromDesign(designMin: number, increment: number, startingCastles: number): number {
  const step = Math.max(0, Math.round(increment));
  return startSlotsFromFile(Math.round(designMin) - step, startingCastles, step);
}

export function heroSlotHint(startSlots: number, startingCastles: number, increment: number, max: number): string {
  const castles = Math.max(0, Math.round(startingCastles));
  const step = Math.max(0, Math.round(increment));
  const castleWord = castles === 1 ? "стартовом замке" : "стартовых замках";
  const growth = step === 0
    ? "новые замки слоты не добавляют"
    : `каждый новый замок даст +${step}`;
  return `В игре при ${castles} ${castleWord}: ${startSlots} ${slotWord(startSlots)} сразу, ${growth}, потолок ${max}.`;
}

function slotWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "слот";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "слота";
  return "слотов";
}
