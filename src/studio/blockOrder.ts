export const BLOCK_ORDER_KEY = "olden-era-studio.block-order";

export const DEFAULT_BLOCK_ORDER = ["map", "heroes", "castles", "neutrals", "victory", "bans"] as const;

export type BlockId = (typeof DEFAULT_BLOCK_ORDER)[number];

export function isBlockId(value: unknown): value is BlockId {
  return typeof value === "string" && (DEFAULT_BLOCK_ORDER as readonly string[]).includes(value);
}

/** Restore a saved order. Unknown, duplicate, or missing ids fall back to the default sequence. */
export function normalizeBlockOrder(value: unknown): BlockId[] {
  if (!Array.isArray(value)) return [...DEFAULT_BLOCK_ORDER];
  const seen = new Set<BlockId>();
  const order: BlockId[] = [];
  for (const item of value) {
    if (!isBlockId(item) || seen.has(item)) continue;
    seen.add(item);
    order.push(item);
  }
  for (const id of DEFAULT_BLOCK_ORDER) {
    if (!seen.has(id)) order.push(id);
  }
  return order;
}

export function loadBlockOrder(storage: Pick<Storage, "getItem"> | null = typeof localStorage === "undefined" ? null : localStorage): BlockId[] {
  if (!storage) return [...DEFAULT_BLOCK_ORDER];
  try {
    const raw = storage.getItem(BLOCK_ORDER_KEY);
    if (!raw) return [...DEFAULT_BLOCK_ORDER];
    return normalizeBlockOrder(JSON.parse(raw) as unknown);
  } catch {
    return [...DEFAULT_BLOCK_ORDER];
  }
}

export function saveBlockOrder(order: readonly BlockId[], storage: Pick<Storage, "setItem"> | null = typeof localStorage === "undefined" ? null : localStorage): void {
  if (!storage) return;
  storage.setItem(BLOCK_ORDER_KEY, JSON.stringify(normalizeBlockOrder(order)));
}

export function moveBlock(order: readonly BlockId[], fromId: BlockId, toId: BlockId): BlockId[] {
  const next = normalizeBlockOrder(order);
  const from = next.indexOf(fromId);
  const to = next.indexOf(toId);
  if (from < 0 || to < 0 || from === to) return next;
  next.splice(from, 1);
  next.splice(to, 0, fromId);
  return next;
}

export function shiftBlock(order: readonly BlockId[], id: BlockId, delta: number): BlockId[] {
  const next = normalizeBlockOrder(order);
  const from = next.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= next.length) return next;
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
