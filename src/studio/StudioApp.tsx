import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { designToTemplate, parseDesignOrTemplateFileResult, type TemplateDesign } from "@/design";
import { serializeTemplate } from "@/generator";
import { generateMapPreviewImages } from "@/community/previewImageGenerator";
import { CompareScreen } from "@/studio/CompareScreen";
import { createStudioHost, type StudioHost } from "@/studio/host";
import {
  emptyStudioIndex,
  indexFilePath,
  normalizeStudioIndex,
  removeIndexEntry,
  upsertIndexEntry,
  type StudioIndex
} from "@/studio/libraryIndex";
import { extractLibraryFields, parseTemplateDocument } from "@/studio/libraryFields";
import { LibraryScreen, type LibraryRow } from "@/studio/LibraryScreen";
import { ACCESS_DENIED_MESSAGE, RESTART_GAME_MESSAGE, isAccessDeniedMessage } from "@/studio/messages";
import { isOfficialTemplateFileName } from "@/studio/officialTemplateNames";
import { QuickStartScreen } from "@/studio/QuickStartScreen";
import { buildQuickStartDesign, createQuickStartDraft, quickStartErrors, type QuickStartDraft } from "@/studio/quickStart";
import { registerStudioSaver, type StudioSaveResult } from "@/studio/saveBridge";
import { SettingsScreen } from "@/studio/SettingsScreen";
import { fileNameOf, joinPath, previewPathFor, resolveOldenEraInstall, sanitizeFileStem, templatesDirFromGameFolder } from "@/studio/steamPaths";

type View = "start" | "editor" | "library" | "compare" | "settings";

interface PendingSave {
  directory: string;
  fileName: string;
  blob: Blob;
  resolve(result: StudioSaveResult): void;
}

async function readIndex(host: StudioHost): Promise<StudioIndex> {
  const path = indexFilePath(await host.indexDir(), host.kind);
  if (!(await host.exists(path))) return emptyStudioIndex();
  try {
    return normalizeStudioIndex(JSON.parse(await host.readText(path)) as unknown);
  } catch {
    return emptyStudioIndex();
  }
}

export function StudioApp(): JSX.Element {
  const host = useMemo(() => createStudioHost(), []);
  const [view, setView] = useState<View>("start");
  const [draft, setDraft] = useState<QuickStartDraft>(() => createQuickStartDraft());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editorDesign, setEditorDesign] = useState<TemplateDesign | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [editorMounted, setEditorMounted] = useState(false);
  const [index, setIndex] = useState<StudioIndex>(() => emptyStudioIndex());
  const [detectedFolder, setDetectedFolder] = useState<string | null>(null);
  const [rows, setRows] = useState<LibraryRow[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [compare, setCompare] = useState<{ left: string; right: string } | null>(null);
  const [settingsFolder, setSettingsFolder] = useState("");
  const [writePreview, setWritePreview] = useState(true);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const indexRef = useRef(index);
  indexRef.current = index;
  const detectedRef = useRef(detectedFolder);
  detectedRef.current = detectedFolder;
  const writePreviewRef = useRef(writePreview);
  writePreviewRef.current = writePreview;

  const persistIndex = useCallback(async (next: StudioIndex): Promise<void> => {
    indexRef.current = next;
    setIndex(next);
    const path = indexFilePath(await host.indexDir(), host.kind);
    await host.writeText(path, `${JSON.stringify(next, null, 2)}\n`);
  }, [host]);

  const notify = useCallback(async (title: string, message: string): Promise<void> => {
    if (host.nativeDialogs) await host.info(title, message);
    else setBanner(message);
  }, [host]);

  const commitSave = useCallback(async (path: string, blob: Blob, overwriteConfirmed: boolean): Promise<StudioSaveResult> => {
    try {
      if (!overwriteConfirmed && await host.exists(path)) {
        const replace = await host.confirm("Заменить файл?", `Файл уже существует:\n${path}\n\nЗаменить его? Существующий файл не будет перезаписан без подтверждения.`);
        if (!replace) return "cancelled";
      }
      const isRmg = /\.rmg\.json$/i.test(path);
      const isText = isRmg || /\.json$/i.test(path) || blob.type.includes("json");
      const text = isText ? await blob.text() : "";
      if (isText) await host.writeText(path, text);
      else await host.writeBytes(path, new Uint8Array(await blob.arrayBuffer()));

      if (isRmg) {
        const next = upsertIndexEntry(indexRef.current, path, fileNameOf(path));
        await persistIndex(next);
        if (writePreviewRef.current) {
          try {
            const parsed = parseDesignOrTemplateFileResult(text);
            if (parsed.ok) {
              const preview = await generateMapPreviewImages(parsed.design, { format: "image/png" });
              const pngBytes = new Uint8Array(await preview.large.arrayBuffer());
              await host.writeBytes(previewPathFor(path), pngBytes);
            }
          } catch {
            await notify("Превью", "Шаблон записан, но файл превью PNG сохранить не удалось.");
          }
        }
        await notify("Шаблон сохранён", RESTART_GAME_MESSAGE);
      }
      return "saved";
    } catch (caught: unknown) {
      const message = isAccessDeniedMessage(caught) ? ACCESS_DENIED_MESSAGE : (caught instanceof Error ? caught.message : "Не удалось сохранить файл.");
      await notify("Сохранение", message);
      return "cancelled";
    }
  }, [host, notify, persistIndex]);

  const saveBlob = useCallback(async (name: string, blob: Blob): Promise<StudioSaveResult> => {
    const folder = indexRef.current.gameFolder ?? detectedRef.current;
    const templates = folder ? templatesDirFromGameFolder(folder) : host.kind === "browser" ? "browser://templates" : null;
    const suggested = templates ? joinPath(templates, name) : name;
    if (host.nativeDialogs) {
      const picked = await host.pickSavePath(suggested);
      if (!picked) return "cancelled";
      return commitSave(picked, blob, false);
    }
    const slash = Math.max(suggested.lastIndexOf("\\"), suggested.lastIndexOf("/"));
    const directory = slash >= 0 ? suggested.slice(0, slash) : "";
    const fileName = slash >= 0 ? suggested.slice(slash + 1) : suggested;
    return new Promise((resolve) => {
      setPendingSave({ directory, fileName, blob, resolve });
    });
  }, [commitSave, host]);

  const saveRef = useRef(saveBlob);
  saveRef.current = saveBlob;

  useEffect(() => {
    registerStudioSaver((name, blob) => saveRef.current(name, blob));
    return () => registerStudioSaver(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loaded = await readIndex(host);
      if (cancelled) return;
      setIndex(loaded);
      indexRef.current = loaded;
      setSettingsFolder(loaded.gameFolder ?? "");
      setWritePreview(loaded.writePreview);
      const found = await resolveOldenEraInstall(await host.steamPath(), host);
      if (!cancelled) setDetectedFolder(found?.gameFolder ?? null);
      if (host.nativeDialogs) {
        try {
          const updater = await import("@tauri-apps/plugin-updater");
          const foundUpdate = await updater.check();
          if (foundUpdate && await host.confirm("Обновление", `Доступна версия ${foundUpdate.version}. Установить сейчас?`)) {
            await foundUpdate.downloadAndInstall();
            const process = await import("@tauri-apps/plugin-process");
            await process.relaunch();
          }
        } catch {
          // The public key or a release may be missing; the editor still runs.
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [host]);

  const refreshLibrary = useCallback(async (): Promise<void> => {
    setLibraryLoading(true);
    setLibraryError(null);
    try {
      const folder = indexRef.current.gameFolder ?? detectedRef.current;
      const templates = folder ? templatesDirFromGameFolder(folder) : host.kind === "browser" ? "browser://templates" : null;
      const found = new Map<string, boolean>();
      for (const entry of indexRef.current.entries) found.set(entry.path, true);
      if (templates) {
        for (const file of await host.listRmg(templates)) {
          if (found.has(file.path)) continue;
          if (isOfficialTemplateFileName(file.name)) continue;
          found.set(file.path, false);
        }
      }
      const next: LibraryRow[] = [];
      for (const [path, savedByApp] of found) {
        const fileName = fileNameOf(path);
        try {
          const text = await host.readText(path);
          const parsed = parseTemplateDocument(text);
          if (!parsed.ok) {
            next.push({ path, fileName, savedByApp, fields: null, error: parsed.error, raw: null });
          } else {
            next.push({ path, fileName, savedByApp, fields: extractLibraryFields(parsed.value), error: null, raw: parsed.value });
          }
        } catch (caught: unknown) {
          next.push({
            path,
            fileName,
            savedByApp,
            fields: null,
            error: caught instanceof Error ? caught.message : "Файл не прочитан",
            raw: null
          });
        }
      }
      next.sort((left, right) => (left.fields?.name ?? left.fileName).localeCompare(right.fields?.name ?? right.fileName, "ru"));
      setRows(next);
    } catch (caught: unknown) {
      setLibraryError(caught instanceof Error ? caught.message : "Не удалось открыть библиотеку.");
    } finally {
      setLibraryLoading(false);
    }
  }, [host]);

  useEffect(() => {
    if (view === "library" || view === "compare") void refreshLibrary();
  }, [view, refreshLibrary, index]);

  async function buildCurrent(): Promise<{ design: TemplateDesign; fileName: string; blob: Blob } | null> {
    setError(null);
    const errors = quickStartErrors(draft);
    if (errors.length > 0) {
      setError(errors.join(" "));
      return null;
    }
    const design = buildQuickStartDesign(draft);
    const payload = serializeTemplate(designToTemplate(design));
    const fileName = `${sanitizeFileStem(design.templateName)}.rmg.json`;
    return { design, fileName, blob: new Blob([payload], { type: "application/json" }) };
  }

  async function handleContinue(): Promise<void> {
    setBusy(true);
    try {
      const built = await buildCurrent();
      if (!built) return;
      await saveBlob(built.fileName, built.blob);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Не удалось собрать шаблон.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenEditor(): Promise<void> {
    setBusy(true);
    try {
      const built = await buildCurrent();
      if (!built) return;
      setEditorDesign(built.design);
      setEditorKey((key) => key + 1);
      setEditorMounted(true);
      setView("editor");
      await saveBlob(built.fileName, built.blob);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Не удалось собрать шаблон.");
      setView("start");
    } finally {
      setBusy(false);
    }
  }

  function openRow(row: LibraryRow): void {
    if (!row.raw) return;
    const parsed = parseDesignOrTemplateFileResult(JSON.stringify(row.raw));
    if (!parsed.ok) {
      setLibraryError(parsed.errorMessage);
      return;
    }
    setEditorDesign(parsed.design);
    setEditorKey((key) => key + 1);
    setEditorMounted(true);
    setView("editor");
  }

  async function deleteRow(row: LibraryRow): Promise<void> {
    const label = row.fields?.name ?? row.fileName;
    const accepted = await host.confirm("Удалить шаблон?", `Удалить «${label}»? Файл будет стёрт. Это нельзя отменить.`);
    if (!accepted) return;
    try {
      if (await host.exists(row.path)) await host.remove(row.path);
      const png = previewPathFor(row.path);
      if (await host.exists(png)) await host.remove(png);
      await persistIndex(removeIndexEntry(indexRef.current, row.path));
    } catch (caught: unknown) {
      setLibraryError(isAccessDeniedMessage(caught) ? ACCESS_DENIED_MESSAGE : (caught instanceof Error ? caught.message : "Не удалось удалить файл."));
    }
  }

  async function detectGame(): Promise<void> {
    const found = await resolveOldenEraInstall(await host.steamPath(), host);
    setDetectedFolder(found?.gameFolder ?? null);
    setSettingsNotice(found ? `Найдена папка игры: ${found.gameFolder}` : "Steam не сообщил путь к Olden Era. Укажите папку вручную.");
  }

  async function saveSettings(): Promise<void> {
    const folder = settingsFolder.trim();
    const next: StudioIndex = { ...indexRef.current, gameFolder: folder || null, writePreview };
    await persistIndex(next);
    setSettingsNotice(folder ? "Путь к игре сохранён." : "Ручной путь сброшен. Будет использована папка, найденная в Steam, если она есть.");
  }

  return (
    <div className="studio-app">
      <nav className="studio-app__nav" aria-label="Разделы Olden Era Studio">
        <strong>Olden Era Studio</strong>
        <Button type="button" variant={view === "start" ? "gold" : "ghost"} onClick={() => setView("start")}>Старт</Button>
        <Button type="button" variant={view === "editor" ? "gold" : "ghost"} onClick={() => { setEditorMounted(true); setView("editor"); }}>Редактор</Button>
        <Button type="button" variant={view === "library" || view === "compare" ? "gold" : "ghost"} onClick={() => setView("library")}>Библиотека</Button>
        <Button type="button" variant={view === "settings" ? "gold" : "ghost"} onClick={() => setView("settings")}>Настройки</Button>
      </nav>
      {banner ? (
        <p className="studio-app__banner" role="status">
          {banner}
          <Button type="button" size="sm" variant="ghost" onClick={() => setBanner(null)}>Закрыть</Button>
        </p>
      ) : null}
      {view === "start" ? (
        <QuickStartScreen
          draft={draft}
          busy={busy}
          error={error}
          onChange={setDraft}
          onCancel={() => {
            setDraft(createQuickStartDraft());
            setError(null);
          }}
          onContinue={() => void handleContinue()}
          onEdit={() => void handleOpenEditor()}
        />
      ) : null}
      {view === "library" ? (
        <LibraryScreen
          rows={rows}
          loading={libraryLoading}
          error={libraryError}
          onRefresh={() => void refreshLibrary()}
          onOpen={openRow}
          onDelete={(row) => void deleteRow(row)}
          onCompare={(left, right) => {
            setCompare({ left: left.path, right: right.path });
            setView("compare");
          }}
        />
      ) : null}
      {view === "compare" && compare ? (
        <CompareScreen rows={rows} leftPath={compare.left} rightPath={compare.right} onBack={() => setView("library")} />
      ) : null}
      {view === "settings" ? (
        <SettingsScreen
          gameFolder={settingsFolder}
          detectedFolder={detectedFolder}
          writePreview={writePreview}
          notice={settingsNotice}
          onGameFolder={setSettingsFolder}
          onWritePreview={setWritePreview}
          onDetect={() => void detectGame()}
          onSave={() => void saveSettings()}
          onClear={() => {
            setSettingsFolder("");
            setSettingsNotice(null);
          }}
        />
      ) : null}
      {editorMounted ? (
        <div hidden={view !== "editor"}>
          <AppShell key={editorKey} initialDesign={editorDesign} />
        </div>
      ) : null}
      {pendingSave ? (
        <SaveSheet
          host={host}
          request={pendingSave}
          onCancel={() => {
            pendingSave.resolve("cancelled");
            setPendingSave(null);
          }}
          onSave={(path) => {
            const request = pendingSave;
            setPendingSave(null);
            void commitSave(path, request.blob, true).then(request.resolve);
          }}
        />
      ) : null}
    </div>
  );
}

function SaveSheet({
  host,
  request,
  onCancel,
  onSave
}: {
  host: StudioHost;
  request: PendingSave;
  onCancel(): void;
  onSave(path: string): void;
}): JSX.Element {
  const [directory, setDirectory] = useState(request.directory);
  const [fileName, setFileName] = useState(request.fileName);
  const [exists, setExists] = useState(false);
  const path = directory ? joinPath(directory, fileName) : fileName;

  useEffect(() => {
    let cancelled = false;
    void host.exists(path).then((value) => {
      if (!cancelled) setExists(value);
    });
    return () => {
      cancelled = true;
    };
  }, [host, path]);

  return (
    <div className="save-sheet" role="dialog" aria-modal="true" aria-labelledby="save-sheet-title">
      <form
        className="save-sheet__card"
        onSubmit={(event) => {
          event.preventDefault();
          if (!fileName.trim()) return;
          onSave(path);
        }}
      >
        <h2 id="save-sheet-title">Сохранить шаблон</h2>
        <p>В установленной версии Windows здесь открывается системный диалог. Сейчас можно выбрать имя и каталог вручную. По умолчанию это папка шаблонов игры.</p>
        <label>
          <span>Папка</span>
          <input value={directory} onChange={(event) => setDirectory(event.currentTarget.value)} />
        </label>
        <label>
          <span>Имя файла</span>
          <input value={fileName} onChange={(event) => setFileName(event.currentTarget.value)} />
        </label>
        {exists ? <p className="qs__error" role="alert">Файл уже существует и будет заменён только если вы подтвердите сохранение.</p> : null}
        <div className="settings__actions">
          <Button type="button" onClick={onCancel}>Отмена</Button>
          <Button type="submit" variant="gold">{exists ? "Заменить" : "Сохранить"}</Button>
        </div>
      </form>
    </div>
  );
}
