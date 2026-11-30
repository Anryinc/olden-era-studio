import { directoryOf, fileNameOf, joinPath } from "@/studio/steamPaths";

export interface LibraryIndexEntry {
  path: string;
  name: string;
  savedAt: string;
}

export interface StudioIndex {
  version: 1;
  gameFolder: string | null;
  writePreview: boolean;
  /** Extra template folders chosen in Settings. Scanned recursively. */
  extraFolders: string[];
  entries: LibraryIndexEntry[];
}

export function emptyStudioIndex(): StudioIndex {
  return { version: 1, gameFolder: null, writePreview: true, extraFolders: [], entries: [] };
}

export function normalizeStudioIndex(value: unknown): StudioIndex {
  const record = value && typeof value === "object" ? value as Partial<StudioIndex> : {};
  const entries = Array.isArray(record.entries) ? record.entries.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const path = "path" in entry && typeof entry.path === "string" ? entry.path : "";
    if (!path) return [];
    const name = "name" in entry && typeof entry.name === "string" && entry.name.trim() ? entry.name : fileNameOf(path);
    const savedAt = "savedAt" in entry && typeof entry.savedAt === "string" ? entry.savedAt : new Date(0).toISOString();
    return [{ path, name, savedAt }];
  }) : [];
  const extraFolders = Array.isArray(record.extraFolders)
    ? [...new Set(record.extraFolders.flatMap((folder) => typeof folder === "string" && folder.trim() ? [folder.trim()] : []))]
    : [];
  return {
    version: 1,
    gameFolder: typeof record.gameFolder === "string" && record.gameFolder.trim() ? record.gameFolder.trim() : null,
    writePreview: record.writePreview !== false,
    extraFolders,
    entries
  };
}

export function upsertIndexEntry(index: StudioIndex, path: string, name: string, savedAt = new Date().toISOString()): StudioIndex {
  const without = index.entries.filter((entry) => entry.path !== path);
  return { ...index, entries: [{ path, name, savedAt }, ...without] };
}

export function removeIndexEntry(index: StudioIndex, path: string): StudioIndex {
  return { ...index, entries: index.entries.filter((entry) => entry.path !== path) };
}

export const BROWSER_INDEX_PATH = "browser://library-index.json";

export function indexFilePath(indexDir: string | null, kind: "tauri" | "browser"): string {
  if (kind === "browser" || !indexDir) return BROWSER_INDEX_PATH;
  return joinPath(indexDir, "library-index.json");
}

export function isDirectChild(dir: string, filePath: string): boolean {
  return directoryOf(filePath) === dir.replace(/[\\/]+$/g, "");
}
