/**
 * Pure parsers for Steam's libraryfolders.vdf and appmanifest_*.acf.
 * Windows registry lookup lives in the Tauri shell; these functions are tested without a game install.
 */

export const OLDEN_ERA_APP_ID = "3105440";
export const DEFAULT_INSTALL_DIR = "Heroes of Might and Magic Olden Era";

export interface SteamLibraryFolder {
  path: string;
  appIds: string[];
}

type VdfValue = string | VdfObject;
interface VdfObject {
  [key: string]: VdfValue;
}

export function parseVdf(text: string): VdfObject {
  const src = text.replace(/^\uFEFF/, "");
  let index = 0;

  function skip(): void {
    while (index < src.length) {
      const char = src[index]!;
      if (/\s/.test(char)) {
        index += 1;
        continue;
      }
      if (char === "/" && src[index + 1] === "/") {
        while (index < src.length && src[index] !== "\n") index += 1;
        continue;
      }
      break;
    }
  }

  function parseString(): string {
    skip();
    if (src[index] !== "\"") {
      throw new Error(`Expected a quoted string at ${index}.`);
    }
    index += 1;
    let out = "";
    while (index < src.length) {
      const char = src[index]!;
      if (char === "\\") {
        const next = src[index + 1] ?? "";
        out += next === "n" ? "\n" : next;
        index += 2;
        continue;
      }
      if (char === "\"") {
        index += 1;
        return out;
      }
      out += char;
      index += 1;
    }
    throw new Error("Unterminated string in VDF.");
  }

  function parseValue(): VdfValue {
    skip();
    if (src[index] === "\"") return parseString();
    if (src[index] === "{") {
      index += 1;
      const obj: VdfObject = {};
      for (;;) {
        skip();
        if (index >= src.length) throw new Error("Unterminated VDF object.");
        if (src[index] === "}") {
          index += 1;
          return obj;
        }
        const key = parseString();
        obj[key] = parseValue();
      }
    }
    throw new Error(`Unexpected VDF token at ${index}.`);
  }

  const root: VdfObject = {};
  skip();
  while (index < src.length) {
    skip();
    if (index >= src.length || src[index] !== "\"") break;
    const key = parseString();
    root[key] = parseValue();
  }
  return root;
}

function child(object: VdfObject, name: string): VdfValue | undefined {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(object)) {
    if (key.toLowerCase() === target) return value;
  }
  return undefined;
}

function asObject(value: VdfValue | undefined): VdfObject | null {
  return value && typeof value !== "string" ? value : null;
}

export function normalizeSteamPath(path: string): string {
  let value = path.trim().replace(/^"|"$/g, "");
  if (/^[A-Za-z]:[\\/]/.test(value) || value.includes("\\")) {
    value = value.replace(/\//g, "\\").replace(/\\+$/g, "");
  } else {
    value = value.replace(/\/+$/g, "");
  }
  return value;
}

export function parseLibraryFolders(vdfText: string): SteamLibraryFolder[] {
  const root = parseVdf(vdfText);
  const folders = asObject(child(root, "libraryfolders"));
  if (!folders) return [];
  const libraries: SteamLibraryFolder[] = [];
  for (const value of Object.values(folders)) {
    if (typeof value === "string") {
      const path = normalizeSteamPath(value);
      if (path) libraries.push({ path, appIds: [] });
      continue;
    }
    const pathValue = child(value, "path");
    if (typeof pathValue !== "string") continue;
    const path = normalizeSteamPath(pathValue);
    if (!path) continue;
    const apps = asObject(child(value, "apps"));
    libraries.push({ path, appIds: apps ? Object.keys(apps) : [] });
  }
  return libraries;
}

export function parseInstallDir(acfText: string): string | null {
  const root = parseVdf(acfText);
  const state = asObject(child(root, "AppState")) ?? root;
  const dir = child(state, "installdir");
  return typeof dir === "string" && dir.trim() ? dir.trim() : null;
}

export function joinPath(base: string, ...parts: string[]): string {
  const windows = base.includes("\\") || /^[A-Za-z]:/.test(base);
  const separator = windows ? "\\" : "/";
  const pieces = [base, ...parts]
    .map((part, index) => {
      const trimmed = index === 0 ? part.replace(/[\\/]+$/g, "") : part.replace(/^[\\/]+|[\\/]+$/g, "");
      return trimmed;
    })
    .filter((part) => part.length > 0);
  return pieces.join(separator);
}

export function libraryFoldersFile(steamPath: string): string {
  return joinPath(steamPath, "steamapps", "libraryfolders.vdf");
}

export function appManifestPath(libraryPath: string, appId = OLDEN_ERA_APP_ID): string {
  return joinPath(libraryPath, "steamapps", `appmanifest_${appId}.acf`);
}

export function gameFolderFromLibrary(libraryPath: string, installDir = DEFAULT_INSTALL_DIR): string {
  return joinPath(libraryPath, "steamapps", "common", installDir);
}

export function templatesDirFromGameFolder(gameFolder: string): string {
  return joinPath(gameFolder, "HeroesOldenEra_Data", "StreamingAssets", "map_templates");
}

export function findLibraryWithApp(libraries: readonly SteamLibraryFolder[], appId = OLDEN_ERA_APP_ID): SteamLibraryFolder | null {
  return libraries.find((library) => library.appIds.includes(appId)) ?? null;
}

export interface GameInstall {
  gameFolder: string;
  templatesDir: string;
  libraryPath: string;
  installDir: string;
}

export interface InstallProbe {
  readText(path: string): Promise<string>;
  exists(path: string): Promise<boolean>;
}

/** Locates Olden Era from a Steam install path. `steamPath` is HKCU\\...\\SteamPath. */
export async function resolveOldenEraInstall(steamPath: string | null, probe: InstallProbe, appId = OLDEN_ERA_APP_ID): Promise<GameInstall | null> {
  if (!steamPath?.trim()) return null;
  const steam = normalizeSteamPath(steamPath);
  let libraries: SteamLibraryFolder[] = [];
  const vdfPath = libraryFoldersFile(steam);
  if (await probe.exists(vdfPath)) {
    try {
      libraries = parseLibraryFolders(await probe.readText(vdfPath));
    } catch {
      libraries = [];
    }
  }
  if (!libraries.some((library) => normalizeSteamPath(library.path).toLowerCase() === steam.toLowerCase())) {
    libraries = [{ path: steam, appIds: [] }, ...libraries];
  }

  let chosen = findLibraryWithApp(libraries, appId);
  if (!chosen) {
    for (const library of libraries) {
      if (await probe.exists(appManifestPath(library.path, appId))) {
        chosen = library;
        break;
      }
    }
  }
  if (!chosen) return null;

  let installDir = DEFAULT_INSTALL_DIR;
  const manifest = appManifestPath(chosen.path, appId);
  if (await probe.exists(manifest)) {
    try {
      installDir = parseInstallDir(await probe.readText(manifest)) ?? DEFAULT_INSTALL_DIR;
    } catch {
      installDir = DEFAULT_INSTALL_DIR;
    }
  }
  const gameFolder = gameFolderFromLibrary(chosen.path, installDir);
  return {
    gameFolder,
    templatesDir: templatesDirFromGameFolder(gameFolder),
    libraryPath: chosen.path,
    installDir
  };
}

export function fileStem(fileName: string): string {
  return fileName.replace(/\.rmg\.json$/i, "").replace(/\.json$/i, "");
}

export function templateFileName(value: string): string {
  return `${sanitizeFileStem(value)}.rmg.json`;
}

/**
 * The Windows save dialog's ".json" filter rewrites a suggested `Имя.rmg.json`
 * into `Имя.json` or `Имя.rmg.json.json`. The game only lists `*.rmg.json`.
 * Keep a user-edited stem, and always return a path the game can load.
 */
export function normalizeRmgSavePath(picked: string, suggestedFileName: string): string {
  const slash = Math.max(picked.lastIndexOf("\\"), picked.lastIndexOf("/"));
  const directory = slash >= 0 ? picked.slice(0, slash) : "";
  const pickedName = slash >= 0 ? picked.slice(slash + 1) : picked;
  const suggestedStem = fileStem(suggestedFileName);
  const pickedStem = fileStem(pickedName.replace(/\.rmg\.json\.json$/i, ".rmg.json")).replace(/\.rmg$/i, "");
  const stem = pickedStem && pickedStem !== suggestedStem ? sanitizeFileStem(pickedStem) : suggestedStem;
  const fileName = `${stem || suggestedStem || "Шаблон"}.rmg.json`;
  return directory ? joinPath(directory, fileName) : fileName;
}

export function sanitizeFileStem(value: string): string {
  const cleaned = Array.from(value.trim())
    .map((char) => {
      const code = char.charCodeAt(0);
      if (code < 32 || "<>:\"/\\|?*".includes(char)) return " ";
      return char;
    })
    .join("")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim();
  return cleaned || "Шаблон";
}

export function previewPathFor(jsonPath: string): string {
  if (/\.rmg\.json$/i.test(jsonPath)) return jsonPath.replace(/\.rmg\.json$/i, ".png");
  return `${jsonPath.replace(/\.json$/i, "")}.png`;
}

export function fileNameOf(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function directoryOf(path: string): string {
  const index = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return index >= 0 ? path.slice(0, index) : "";
}
