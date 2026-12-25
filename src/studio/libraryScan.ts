import { ruPlural } from "@/i18n";
import { OFFICIAL_TEMPLATE_DIGESTS } from "@/studio/officialDigests";
import { isOfficialTemplateFileName } from "@/studio/officialTemplateNames";
import { directoryOf, fileNameOf, joinPath, templatesDirFromGameFolder } from "@/studio/steamPaths";

/**
 * Directory names that are large and do not hold map templates.
 * The same list is walked in src-tauri/src/lib.rs — keep the two copies together.
 * Saves and campaign trees are player data, not template libraries.
 */
export const SKIP_DIR_NAMES: readonly string[] = [
  ".git",
  "node_modules",
  "target",
  "dist",
  "library",
  "temp",
  "logs",
  "obj",
  "bin",
  "cache",
  "gpucache",
  "code cache",
  "blob_storage",
  "crashdumps",
  "crashes",
  "__pycache__",
  "saves",
  "campaign"
];

const SKIP_DIR_SET = new Set(SKIP_DIR_NAMES);
export const MAX_SCAN_DEPTH = 12;

const OFFICIAL_DIGEST_SET = new Set(OFFICIAL_TEMPLATE_DIGESTS);

export type LibraryCategory = "mine" | "official" | "third";
export type ScanRole = "game" | "user" | "extra";
export type SteamScanStatus = "unknown" | "detected" | "missing";

export const CATEGORY_LABEL: Record<LibraryCategory, string> = {
  mine: "Свои",
  official: "Официальные",
  third: "Сторонние"
};

export function libraryPathKey(path: string): string {
  return path.replace(/\\/g, "/").replace(/\/+$/g, "").toLowerCase();
}

export function isSkippedDirName(name: string): boolean {
  return SKIP_DIR_SET.has(name.toLowerCase());
}

export function heroesUserDataDir(home: string): string {
  return joinPath(home, "AppData", "LocalLow", "Unfrozen", "HeroesOldenEra");
}

function normalized(path: string): string {
  return path.replace(/[\\/]+$/g, "").replace(/\\/g, "/");
}

export function isPathInside(root: string, filePath: string): boolean {
  const base = normalized(root).toLowerCase();
  const file = normalized(filePath).toLowerCase();
  return file === base || file.startsWith(`${base}/`);
}

export function relativeSegments(root: string, filePath: string): string[] {
  const base = normalized(root);
  const file = filePath.replace(/\\/g, "/");
  if (!file.toLowerCase().startsWith(base.toLowerCase())) return [];
  const rest = file.slice(base.length).replace(/^\/+/, "");
  return rest.split("/").filter((part) => part.length > 0);
}

export interface ListedTemplatePath {
  name: string;
  path: string;
}

/** Recursive *.rmg.json listing used by the browser host and by tests. */
export function selectRecursiveRmg(root: string, paths: readonly string[]): ListedTemplatePath[] {
  const chosen = paths.filter((path) => {
    if (!path.toLowerCase().endsWith(".rmg.json")) return false;
    if (!isPathInside(root, path)) return false;
    const segments = relativeSegments(root, path);
    const directories = segments.slice(0, -1);
    if (directories.length > MAX_SCAN_DEPTH) return false;
    return directories.every((name) => !isSkippedDirName(name));
  });
  return chosen
    .map((path) => ({ name: fileNameOf(path), path }))
    .sort((left, right) => left.path.localeCompare(right.path, "ru"));
}

export function classifyLibraryFile(input: {
  savedByApp: boolean;
  fileName: string;
  inGameTemplates: boolean;
  digest: string | null;
}): LibraryCategory {
  if (input.savedByApp) return "mine";
  if (!input.inGameTemplates) return "third";
  if (isOfficialTemplateFileName(input.fileName)) return "official";
  if (input.digest && OFFICIAL_DIGEST_SET.has(input.digest)) return "official";
  return "third";
}

export interface PlannedRoot {
  path: string;
  role: ScanRole;
  label: string;
}

export function planLibraryRoots(input: {
  savedGameFolder: string | null;
  detectedGameFolder: string | null;
  userDataDir: string | null;
  extraFolders: readonly string[];
  browserFallback: string | null;
}): PlannedRoot[] {
  const saved = input.savedGameFolder?.trim() || null;
  const detected = input.detectedGameFolder?.trim() || null;
  const gameFolder = saved || detected;
  const roots: PlannedRoot[] = [];
  const seen = new Set<string>();
  function push(path: string, role: ScanRole, label: string): void {
    const key = libraryPathKey(path);
    if (!key || seen.has(key)) return;
    seen.add(key);
    roots.push({ path, role, label });
  }
  if (gameFolder) push(templatesDirFromGameFolder(gameFolder), "game", "Папка шаблонов игры");
  else if (input.browserFallback) push(input.browserFallback, "game", "Папка шаблонов игры");
  if (input.userDataDir?.trim()) push(input.userDataDir.trim(), "user", "Данные игры");
  for (const extra of input.extraFolders) {
    if (extra.trim()) push(extra.trim(), "extra", "Дополнительная папка");
  }
  return roots;
}

export interface FolderGroup {
  folder: string;
  count: number;
}

export function countByRelativeFolder(root: string, files: readonly { path: string }[]): FolderGroup[] {
  const counts = new Map<string, number>();
  for (const file of files) {
    const segments = relativeSegments(root, file.path);
    segments.pop();
    const folder = segments.join("/") || ".";
    counts.set(folder, (counts.get(folder) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([folder, count]) => ({ folder, count }))
    .sort((left, right) => left.folder.localeCompare(right.folder, "ru"));
}

export function formatFileCount(count: number): string {
  return `${count} ${ruPlural(count, "файл", "файла", "файлов")}`;
}

export function sourceDirectoryLabel(path: string): string {
  const directory = directoryOf(path);
  return directory || path;
}
