import { selectRecursiveRmg } from "@/studio/libraryScan";
import { isOfficialTemplateFileName } from "@/studio/officialTemplateNames";

export interface ListedRmg {
  name: string;
  path: string;
}

export interface StudioHost {
  kind: "tauri" | "browser";
  /** Native save dialog is available. The browser shell uses an in-app dialog instead. */
  nativeDialogs: boolean;
  steamPath(): Promise<string | null>;
  readText(path: string): Promise<string>;
  writeText(path: string, contents: string): Promise<void>;
  writeBytes(path: string, bytes: Uint8Array): Promise<void>;
  exists(path: string): Promise<boolean>;
  remove(path: string): Promise<void>;
  listRmg(dir: string): Promise<ListedRmg[]>;
  /** %USERPROFILE%\\AppData\\LocalLow\\Unfrozen\\HeroesOldenEra, when the shell can see it. */
  userDataDir(): Promise<string | null>;
  indexDir(): Promise<string | null>;
  pickSavePath(suggestedPath: string): Promise<string | null>;
  confirm(title: string, message: string): Promise<boolean>;
  info(title: string, message: string): Promise<void>;
}

const FILES_KEY = "olden-era-studio.files";

export function isDesktopShell(): boolean {
  return typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);
}

function browserStore(): Record<string, string> {
  try {
    if (typeof localStorage === "undefined") return {};
    const parsed = JSON.parse(localStorage.getItem(FILES_KEY) || "{}") as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

function writeBrowserStore(files: Record<string, string>): void {
  localStorage.setItem(FILES_KEY, JSON.stringify(files));
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function createBrowserHost(): StudioHost {
  return {
    kind: "browser",
    nativeDialogs: false,
    async steamPath() {
      return null;
    },
    async readText(path) {
      const files = browserStore();
      const value = files[path];
      if (value === undefined) throw new Error(`Файл не найден: ${path}`);
      return value;
    },
    async writeText(path, contents) {
      const files = browserStore();
      files[path] = contents;
      writeBrowserStore(files);
    },
    async writeBytes(path, bytes) {
      const files = browserStore();
      files[path] = `base64:${bytesToBase64(bytes)}`;
      writeBrowserStore(files);
    },
    async exists(path) {
      return Object.prototype.hasOwnProperty.call(browserStore(), path);
    },
    async remove(path) {
      const fileName = path.split(/[/\\]/).pop() ?? path;
      if (isOfficialTemplateFileName(fileName)) {
        throw new Error("Официальные шаблоны игры нельзя удалить.");
      }
      const files = browserStore();
      delete files[path];
      writeBrowserStore(files);
    },
    async listRmg(dir) {
      return selectRecursiveRmg(dir, Object.keys(browserStore()));
    },
    async userDataDir() {
      const value = localStorage.getItem("olden-era-studio.user-data");
      return value && value.trim() ? value.trim() : null;
    },
    async indexDir() {
      return null;
    },
    async pickSavePath() {
      return null;
    },
    async confirm(title, message) {
      return window.confirm(`${title}\n\n${message}`);
    },
    async info(title, message) {
      window.alert(`${title}\n\n${message}`);
    }
  };
}

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const core = await import("@tauri-apps/api/core");
  return core.invoke<T>(command, args);
}

function createTauriHost(): StudioHost {
  return {
    kind: "tauri",
    nativeDialogs: true,
    async steamPath() {
      return invoke<string | null>("steam_path");
    },
    async readText(path) {
      return invoke<string>("read_text_file", { path });
    },
    async writeText(path, contents) {
      await invoke<void>("write_text_file", { path, contents });
    },
    async writeBytes(path, bytes) {
      await invoke<void>("write_binary_file", { path, contents: Array.from(bytes) });
    },
    async exists(path) {
      return invoke<boolean>("file_exists", { path });
    },
    async remove(path) {
      await invoke<void>("remove_file", { path });
    },
    async listRmg(dir) {
      return invoke<ListedRmg[]>("list_rmg_json", { dir });
    },
    async userDataDir() {
      return invoke<string | null>("user_data_dir");
    },
    async indexDir() {
      return invoke<string>("app_index_dir");
    },
    async pickSavePath(suggestedPath) {
      const dialog = await import("@tauri-apps/plugin-dialog");
      const selected = await dialog.save({
        title: "Сохранить шаблон",
        defaultPath: suggestedPath,
        filters: [{ name: "Шаблон карты", extensions: ["json"] }]
      });
      return typeof selected === "string" ? selected : null;
    },
    async confirm(title, message) {
      const dialog = await import("@tauri-apps/plugin-dialog");
      return dialog.confirm(message, { title, kind: "warning" });
    },
    async info(title, message) {
      const dialog = await import("@tauri-apps/plugin-dialog");
      await dialog.message(message, { title, kind: "info" });
    }
  };
}

export function createStudioHost(): StudioHost {
  return isDesktopShell() ? createTauriHost() : createBrowserHost();
}
