import { describe, expect, it } from "vitest";
import { BLOCK_ORDER_KEY, DEFAULT_BLOCK_ORDER, loadBlockOrder, moveBlock, normalizeBlockOrder, saveBlockOrder, shiftBlock } from "../../src/studio/blockOrder";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem(key: string) { return data[key] ?? null; },
    setItem(key: string, value: string) { data[key] = value; },
    data
  };
}

describe("settings block order", () => {
  it("falls back to the default order when storage is empty or broken", () => {
    expect(loadBlockOrder(memoryStorage())).toEqual([...DEFAULT_BLOCK_ORDER]);
    expect(loadBlockOrder(memoryStorage({ [BLOCK_ORDER_KEY]: "{nope" }))).toEqual([...DEFAULT_BLOCK_ORDER]);
    expect(normalizeBlockOrder(["victory", "victory", "nope", "map"])).toEqual(["victory", "map", "heroes", "castles", "neutrals", "bans"]);
  });

  it("saves and restores a custom order", () => {
    const storage = memoryStorage();
    const moved = moveBlock(DEFAULT_BLOCK_ORDER, "victory", "map");
    expect(moved[0]).toBe("victory");
    saveBlockOrder(moved, storage);
    expect(loadBlockOrder(storage)).toEqual(moved);
    expect(shiftBlock(moved, "victory", 1)[1]).toBe("victory");
  });

  it("appends the standalone bans block to an older saved order", () => {
    expect(normalizeBlockOrder(["map", "heroes", "castles", "neutrals", "victory"])).toEqual(["map", "heroes", "castles", "neutrals", "victory", "bans"]);
    const storage = memoryStorage();
    saveBlockOrder(["bans", "victory", "map", "heroes", "castles", "neutrals"], storage);
    expect(loadBlockOrder(storage)[0]).toBe("bans");
  });
});
