export interface TemplateDiff {
  path: string;
  left: string;
  right: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stable(item)).join(",")}]`;
  if (isRecord(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function preview(value: unknown): string {
  if (value === undefined) return "—";
  const text = stable(value);
  return text.length > 180 ? `${text.slice(0, 177)}…` : text;
}

/** Deep field diff. Object key order is ignored. Arrays are compared by index. */
export function diffTemplates(left: unknown, right: unknown, path = ""): TemplateDiff[] {
  if (stable(left) === stable(right)) return [];
  if (isRecord(left) && isRecord(right)) {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    const diffs: TemplateDiff[] = [];
    for (const key of keys) {
      const next = path ? `${path}.${key}` : key;
      diffs.push(...diffTemplates(left[key], right[key], next));
    }
    return diffs;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    const diffs: TemplateDiff[] = [];
    const count = Math.max(left.length, right.length);
    for (let index = 0; index < count; index += 1) {
      diffs.push(...diffTemplates(left[index], right[index], `${path}[${index}]`));
    }
    return diffs;
  }
  return [{ path: path || "$", left: preview(left), right: preview(right) }];
}
