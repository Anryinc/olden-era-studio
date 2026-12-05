import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { Button } from "@/components/ui/button";
import { HelpIcon } from "@/components/ui/form-controls";
import { TooltipProvider } from "@/components/ui/radix";
import { applyFullscreen } from "@/studio/fullscreen";
import { MapFlowScreen, type FlowDepth } from "@/studio/MapFlowScreen";
import { StudioErrorBoundary } from "@/studio/StudioErrorBoundary";
import { createDefaultDesign, designToTemplate, parseDesignOrTemplateFileResult, type TemplateDesign } from "@/design";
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
import { LibraryScreen, type LibraryFolderReport, type LibraryRow, type LibraryScanReport } from "@/studio/LibraryScreen";
import {
  classifyLibraryFile,
  countByRelativeFolder,
  isPathInside,
  libraryPathKey,
  planLibraryRoots,
  sourceDirectoryLabel
} from "@/studio/libraryScan";
import { templateDigest } from "@/studio/templateCanonical";
import { ACCESS_DENIED_MESSAGE, RESTART_GAME_MESSAGE, isAccessDeniedMessage } from "@/studio/messages";
import { isOfficialTemplateFileName } from "@/studio/officialTemplateNames";
import { type QuickStartDraft } from "@/studio/quickStart";
import { applyNodeCount, draftFromDesign, patchDesignWithDraft } from "@/studio/quickStartSync";
import { automaticNodeCount, layoutIsSimple, nodeVictory } from "@/studio/nodeLayout";
import { registerStudioSaver, type StudioSaveResult } from "@/studio/saveBridge";
import { SettingsScreen } from "@/studio/SettingsScreen";
import { STUDIO_VERSION } from "@/studio/version";
import { fileNameOf, joinPath, normalizeRmgSavePath, previewPathFor, resolveOldenEraInstall, templateFileName, templatesDirFromGameFolder } from "@/studio/steamPaths";

type View = "editor" | "library" | "compare" | "settings";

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

/** Tooltips and the crash screen wrap every studio view, including a direct <StudioApp/> render. */
export function StudioApp(): JSX.Element {
  const [session, setSession] = useState(0);
  return (
    <TooltipProvider delayDuration={200}>
      <StudioErrorBoundary key={session} onRestart={() => setSession((value) => value + 1)}>
        <StudioSession />
      </StudioErrorBoundary>
    </TooltipProvider>
  );
}

export function createStudioDesign(): TemplateDesign {
  const design = createDefaultDesign();
  design.templateName = "Новый шаблон";
  design.nodeCountMode = "auto";
  return design;
}

function StudioSession(): JSX.Element {
  const host = useMemo(() => createStudioHost(), []);
  const [view, setView] = useState<View>("editor");
  const [flow, setFlow] = useState<FlowDepth>("start");
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [design, setDesign] = useState<TemplateDesign>(() => createStudioDesign());
  const [pickingFormat, setPickingFormat] = useState(true);
  const wizardMemory = useRef<{ playersAside: number | null; alliancesAside: boolean | null; heroesAside: QuickStartDraft["heroesAside"] }>({
    playersAside: null,
    alliancesAside: null,
    heroesAside: null
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState<StudioIndex>(() => emptyStudioIndex());
  const [detectedFolder, setDetectedFolder] = useState<string | null>(null);
  const [rows, setRows] = useState<LibraryRow[]>([]);
  const [scanReport, setScanReport] = useState<LibraryScanReport>({ steam: "unknown", detectedGameFolder: null, savedGameFolder: null, folders: [] });
  const [userDataDir, setUserDataDir] = useState<string | null>(null);
  const [steamStatus, setSteamStatus] = useState<LibraryScanReport["steam"]>("unknown");
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [compare, setCompare] = useState<{ left: string; right: string } | null>(null);
  const [settingsFolder, setSettingsFolder] = useState("");
  const [writePreview, setWritePreview] = useState(true);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [updateState, setUpdateState] = useState<"idle" | "checking" | "current" | "available" | "error" | "unsupported">("idle");
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const pendingUpdate = useRef<{ version: string; downloadAndInstall(): Promise<void> } | null>(null);
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const derived = useMemo(() => draftFromDesign(design), [design]);
  const draft = useMemo<QuickStartDraft>(() => ({
    ...derived.draft,
    pickingFormat,
    playersAside: wizardMemory.current.playersAside,
    alliancesAside: wizardMemory.current.alliancesAside,
    heroesAside: wizardMemory.current.heroesAside
  }), [derived.draft, pickingFormat]);

  useEffect(() => {
    if (!host.nativeDialogs) return;
    setFullscreen(true);
    void applyFullscreen(true, true);
  }, [host.nativeDialogs]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "F11") return;
      event.preventDefault();
      setFullscreen((current) => {
        const next = !current;
        void applyFullscreen(next, host.nativeDialogs).catch(() => setFullscreen(current));
        return next;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [host.nativeDialogs]);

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
      return commitSave(normalizeRmgSavePath(picked, fileNameOf(suggested)), blob, false);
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
      const steam = await host.steamPath();
      const userData = await host.userDataDir();
      const found = await resolveOldenEraInstall(steam, host);
      if (cancelled) return;
      setUserDataDir(userData);
      setSteamStatus(steam ? "detected" : "missing");
      setDetectedFolder(found?.gameFolder ?? null);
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
      const savedGameFolder = indexRef.current.gameFolder;
      const detectedGameFolder = detectedRef.current;
      const userData = await host.userDataDir();
      setUserDataDir(userData);
      const roots = planLibraryRoots({
        savedGameFolder,
        detectedGameFolder,
        userDataDir: userData,
        extraFolders: indexRef.current.extraFolders,
        browserFallback: host.kind === "browser" ? "browser://templates" : null
      });
      const gameTemplates = roots.find((root) => root.role === "game")?.path ?? null;
      const indexed = new Map(indexRef.current.entries.map((entry) => [libraryPathKey(entry.path), entry.path]));
      const found = new Map<string, { path: string; savedByApp: boolean; inGameTemplates: boolean }>();
      for (const [key, path] of indexed) found.set(key, { path, savedByApp: true, inGameTemplates: gameTemplates != null && isPathInside(gameTemplates, path) });
      const folders: LibraryFolderReport[] = [];
      for (const root of roots) {
        let present = false;
        let files: { name: string; path: string }[] = [];
        let folderError: string | null = null;
        try {
          present = await host.exists(root.path);
          files = await host.listRmg(root.path);
          if (files.length > 0) present = true;
        } catch (caught: unknown) {
          folderError = caught instanceof Error ? caught.message : "Папка не прочитана";
        }
        folders.push({
          label: root.label,
          path: root.path,
          present,
          found: files.length,
          groups: countByRelativeFolder(root.path, files),
          error: folderError
        });
        const inGame = root.role === "game";
        for (const file of files) {
          const key = libraryPathKey(file.path);
          const previous = found.get(key);
          if (previous?.savedByApp) {
            if (inGame) previous.inGameTemplates = true;
            continue;
          }
          if (previous) continue;
          found.set(key, { path: file.path, savedByApp: false, inGameTemplates: inGame });
        }
      }
      const next: LibraryRow[] = [];
      for (const item of found.values()) {
        const fileName = fileNameOf(item.path);
        let fields: LibraryRow["fields"] = null;
        let raw: unknown = null;
        let rowError: string | null = null;
        let digest: string | null = null;
        try {
          const text = await host.readText(item.path);
          if (item.inGameTemplates && !isOfficialTemplateFileName(fileName)) digest = await templateDigest(text);
          const parsed = parseTemplateDocument(text);
          if (!parsed.ok) rowError = parsed.error;
          else {
            raw = parsed.value;
            fields = extractLibraryFields(parsed.value);
          }
        } catch (caught: unknown) {
          rowError = caught instanceof Error ? caught.message : "Файл не прочитан";
        }
        next.push({
          path: item.path,
          fileName,
          savedByApp: item.savedByApp,
          category: classifyLibraryFile({
            savedByApp: item.savedByApp,
            fileName,
            inGameTemplates: item.inGameTemplates,
            digest
          }),
          source: sourceDirectoryLabel(item.path),
          fields,
          error: rowError,
          raw
        });
      }
      next.sort((left, right) => (left.fields?.name ?? left.fileName).localeCompare(right.fields?.name ?? right.fileName, "ru"));
      setRows(next);
      setScanReport({
        steam: steamStatus,
        detectedGameFolder,
        savedGameFolder,
        folders
      });
    } catch (caught: unknown) {
      setLibraryError(caught instanceof Error ? caught.message : "Не удалось открыть библиотеку.");
    } finally {
      setLibraryLoading(false);
    }
  }, [host, steamStatus]);

  useEffect(() => {
    if (view === "library" || view === "compare") void refreshLibrary();
  }, [view, refreshLibrary, index, detectedFolder, steamStatus]);

  function resetWizardMemory(): void {
    wizardMemory.current = { playersAside: null, alliancesAside: null, heroesAside: null };
  }

  function onWizardChange(next: QuickStartDraft): void {
    const leavingPicker = pickingFormat && !next.pickingFormat;
    wizardMemory.current = {
      playersAside: next.playersAside,
      alliancesAside: next.alliancesAside,
      heroesAside: next.heroesAside
    };
    setPickingFormat(next.pickingFormat);
    setError(null);
    setDesign((current) => {
      let patched = patchDesignWithDraft(current, draftFromDesign(current).draft, next);
      if (leavingPicker && patched.nodeCountMode !== "manual" && layoutIsSimple(patched)) {
        const auto = automaticNodeCount(patched.mapWidth, patched.playerCount, nodeVictory(patched));
        patched = patched.zones.length === auto ? { ...patched, nodeCountMode: "auto" } : applyNodeCount(patched, auto, "auto");
      }
      return patched;
    });
  }

  function onUpdateDesign(recipe: (design: TemplateDesign) => TemplateDesign): void {
    setError(null);
    setDesign((current) => recipe(current));
  }

  async function saveDesignFile(current: TemplateDesign): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      if (pickingFormat || !draftFromDesign(current).draft.format) {
        setError("Выберите тип игры.");
        setFlow("start");
        return;
      }
      const generatorName = current.templateName.trim() || "Новый шаблон";
      const named = generatorName === current.templateName ? current : { ...current, templateName: generatorName };
      const payload = serializeTemplate(designToTemplate(named));
      const fileName = templateFileName(generatorName);
      await saveBlob(fileName, new Blob([payload], { type: "application/json" }));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Не удалось собрать шаблон.");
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
    resetWizardMemory();
    setDesign(parsed.design);
    setPickingFormat(false);
    setSelectedZoneId(null);
    setFlow("minimal");
    setView("editor");
  }

  async function deleteRow(row: LibraryRow): Promise<void> {
    const label = row.fields?.name ?? row.fileName;
    const question = row.category === "mine"
      ? `Удалить «${label}»? Файл будет стёрт. Это нельзя отменить.`
      : `«${label}» не сохранён этим приложением. Это ${row.category === "official" ? "официальный шаблон из папки игры" : "сторонний шаблон"}. Удалить файл с диска? Это нельзя отменить.`;
    const accepted = await host.confirm(row.category === "mine" ? "Удалить шаблон?" : "Удалить чужой шаблон?", question);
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
    const steam = await host.steamPath();
    setSteamStatus(steam ? "detected" : "missing");
    const found = await resolveOldenEraInstall(steam, host);
    setDetectedFolder(found?.gameFolder ?? null);
    setSettingsNotice(found ? `Найдена папка игры: ${found.gameFolder}` : "Steam не сообщил путь к Olden Era. Укажите папку вручную.");
  }

  async function saveSettings(): Promise<void> {
    const folder = settingsFolder.trim();
    const next: StudioIndex = { ...indexRef.current, gameFolder: folder || null, writePreview };
    await persistIndex(next);
    setSettingsNotice(folder ? "Путь к игре сохранён." : "Ручной путь сброшен. Будет использована папка, найденная в Steam, если она есть.");
  }

  async function checkForUpdates(): Promise<void> {
    if (!host.nativeDialogs) {
      setUpdateState("unsupported");
      return;
    }
    setUpdateState("checking");
    setUpdateVersion(null);
    pendingUpdate.current = null;
    try {
      const updater = await import("@tauri-apps/plugin-updater");
      const found = await updater.check();
      if (!found) {
        setUpdateState("current");
        return;
      }
      pendingUpdate.current = found;
      setUpdateVersion(found.version);
      setUpdateState("available");
    } catch {
      setUpdateState("error");
    }
  }

  async function installUpdate(): Promise<void> {
    const found = pendingUpdate.current;
    if (!found) return;
    setUpdateState("checking");
    try {
      await found.downloadAndInstall();
      const process = await import("@tauri-apps/plugin-process");
      await process.relaunch();
    } catch {
      setUpdateState("error");
    }
  }

  return (
    <div className="studio-app">
      <nav className="studio-app__nav" aria-label="Разделы Olden Era Studio">
        <strong>Olden Era Studio</strong>
        <Button type="button" variant={view === "editor" ? "gold" : "ghost"} onClick={() => setView("editor")}>Редактор карт</Button>
        <Button type="button" variant={view === "library" || view === "compare" ? "gold" : "ghost"} onClick={() => setView("library")}>Библиотека</Button>
        <Button type="button" variant={view === "settings" ? "gold" : "ghost"} onClick={() => setView("settings")}>Настройки</Button>
        <span className="rmg__footer-action studio-app__fullscreen">
          <Button
            type="button"
            variant="ghost"
            aria-pressed={fullscreen}
            onClick={() => {
              const next = !fullscreen;
              setFullscreen(next);
              void applyFullscreen(next, host.nativeDialogs).catch(() => setFullscreen(!next));
            }}
          >
            {fullscreen ? "Обычное окно" : "Во весь экран"}
          </Button>
          <HelpIcon tooltip="Окно программы открывается на весь экран. F11 или эта кнопка возвращают обычный размер, чтобы из полноэкранного режима можно было выйти." />
        </span>
      </nav>
      {banner ? (
        <p className="studio-app__banner" role="status">
          {banner}
          <Button type="button" size="sm" variant="ghost" onClick={() => setBanner(null)}>Закрыть</Button>
        </p>
      ) : null}
      {view === "editor" ? (
        <div className="studio-editor">
          <MapFlowScreen
            design={design}
            draft={draft}
            mixed={derived.mixed}
            busy={busy}
            error={error}
            depth={flow}
            selectedZoneId={selectedZoneId}
            onDepth={(depth) => {
              if (depth !== "advanced") setSelectedZoneId(null);
              if (depth === "start") {
                resetWizardMemory();
                setPickingFormat(true);
              }
              setFlow(depth);
            }}
            onSelectZone={setSelectedZoneId}
            onChange={onWizardChange}
            onUpdateDesign={onUpdateDesign}
            onSave={() => void saveDesignFile(design)}
          />
        </div>
      ) : null}
      {view === "library" ? (
        <LibraryScreen
          rows={rows}
          scan={scanReport}
          loading={libraryLoading}
          error={libraryError}
          onRefresh={() => void refreshLibrary()}
          onOpen={openRow}
          onDelete={(row) => void deleteRow(row)}
          onCompare={(left, right) => {
            setCompare({ left: left.path, right: right.path });
            setView("compare");
          }}
          onOpenSettings={() => setView("settings")}
        />
      ) : null}
      {view === "compare" && compare ? (
        <CompareScreen rows={rows} leftPath={compare.left} rightPath={compare.right} onBack={() => setView("library")} />
      ) : null}
      {view === "settings" ? (
        <SettingsScreen
          gameFolder={settingsFolder}
          detectedFolder={detectedFolder}
          userDataDir={userDataDir}
          extraFolders={index.extraFolders}
          writePreview={writePreview}
          notice={settingsNotice}
          version={STUDIO_VERSION}
          updateState={updateState}
          updateVersion={updateVersion}
          onCheckUpdates={() => void checkForUpdates()}
          onInstallUpdate={() => void installUpdate()}
          onGameFolder={setSettingsFolder}
          onWritePreview={setWritePreview}
          onDetect={() => void detectGame()}
          onSave={() => void saveSettings()}
          onClear={() => {
            setSettingsFolder("");
            setSettingsNotice(null);
          }}
          onAddExtra={(folder) => {
            const trimmed = folder.trim();
            if (!trimmed) return;
            if (indexRef.current.extraFolders.some((item) => libraryPathKey(item) === libraryPathKey(trimmed))) return;
            void persistIndex({ ...indexRef.current, extraFolders: [...indexRef.current.extraFolders, trimmed] });
          }}
          onRemoveExtra={(folder) => {
            void persistIndex({
              ...indexRef.current,
              extraFolders: indexRef.current.extraFolders.filter((item) => libraryPathKey(item) !== libraryPathKey(folder))
            });
          }}
        />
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
            void commitSave(normalizeRmgSavePath(path, request.fileName), request.blob, true).then(request.resolve);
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
