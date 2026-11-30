import { BookOpenText, Compass, Languages, Download, FileJson, FolderOpen, HardDriveDownload, Menu, Plus, RotateCcw, Save, Share2, Sparkles, Star, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { toast, Toaster } from "sonner";
import { analyzeTemplate } from "@/analysis/templateAnalysis";
import { getMap } from "@/community/communityApi";
import { builderExportBaseName, downloadText } from "@/components/appShell/templateDownloads";
import { BuilderWorkspacePage } from "@/components/builder/BuilderWorkspacePage";
import { Alert } from "@/components/builder/formHelpers";
import { AccountMenu } from "@/components/community/AccountMenu";
import { BrowsePage } from "@/components/community/BrowsePage";
import { DeleteAccountDialog } from "@/components/community/DeleteAccountDialog";
import { EditAuthorNameDialog } from "@/components/community/EditAuthorNameDialog";
import { MapDetailDialog } from "@/components/community/MapDetailDialog";
import { MyMapsPage } from "@/components/community/MyMapsPage";
import { SignInDialog } from "@/components/community/SignInDialog";
import { UploadMapDialog } from "@/components/community/UploadMapDialog";
import { InstallationGuidePage } from "@/components/install/InstallationGuidePage";
import { RmgJsonReferencePage } from "@/components/reference/RmgJsonReferencePage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle, TooltipProvider } from "@/components/ui/radix";
import { StatCard } from "@/components/ui/stat-card";
import { designToTemplate, parseDesignOrTemplateFileResult, serializeDesignFile, type TemplateDesign } from "@/design";
import { validateDesign } from "@/design/validation";
import { serializeTemplate } from "@/generator";
import { useAppRoute } from "@/hooks/useAppRoute";
import { useBuilderJsonWorkflow } from "@/hooks/useBuilderJsonWorkflow";
import { useBuilderWorkspace } from "@/hooks/useBuilderWorkspace";
import { useCommunityAuth } from "@/hooks/useCommunityAuth";
import { useCommunityBrowse } from "@/hooks/useCommunityBrowse";
import { useMyMaps } from "@/hooks/useMyMaps";
import { useTemplateDownload } from "@/hooks/useTemplateDownload";
import { collectRmgDiagnostics } from "@/rmgDiagnostics";

import { COMMUNITY_ENABLED } from "@/config";

import { getLocale, setLocale, t } from "@/i18n";

export function AppShell({
  initialDesign,
  design: controlledDesign,
  onDesignChange,
  onSaveDesign
}: {
  initialDesign?: TemplateDesign | null;
  /** Live template shared with the quick-start wizard. */
  design?: TemplateDesign | null;
  onDesignChange?: (design: TemplateDesign) => void;
  onSaveDesign?: (design: TemplateDesign) => void;
} = {}): JSX.Element {
  const [designBoardCanvas, setDesignBoardCanvas] = useState<HTMLCanvasElement | null>(null);
  const [topbarMenuOpen, setTopbarMenuOpen] = useState(false);
  const [balancedRandomOpen, setBalancedRandomOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const topbarMenuRef = useRef<HTMLDivElement>(null);

  const route = useAppRoute();

  const auth = useCommunityAuth({
    onUploadOpen: () => browse.setUploadOpen(true)
  });

  const workspace = useBuilderWorkspace({
    initialDesign: controlledDesign ?? initialDesign,
    controlled: Boolean(onDesignChange),
    onDesignChange,
    getJsonDirty: () => json.jsonDirty,
    requestConfirmation: (confirmation) => download.requestConfirmation(confirmation),
    onGenerateSuccess: () => setBalancedRandomOpen(false),
    onSyncJsonSnapshot: (next) => json.syncJsonSnapshot(next),
    onClearJsonMessages: () => json.clearJsonMessages()
  });
  const workspaceDesign = useRef(workspace.design);
  workspaceDesign.current = workspace.design;
  const replaceDesignRef = useRef(workspace.replaceDesign);
  replaceDesignRef.current = workspace.replaceDesign;
  useEffect(() => {
    if (!controlledDesign || controlledDesign === workspaceDesign.current) return;
    replaceDesignRef.current(controlledDesign);
  }, [controlledDesign]);

  const validation = useMemo(() => validateDesign(workspace.design), [workspace.design]);
  const templateDiagnostics = useMemo(() => {
    try {
      return collectRmgDiagnostics(designToTemplate(workspace.design));
    } catch {
      return { diagnostics: [], errors: [], warnings: [], infos: [] };
    }
  }, [workspace.design]);
  const templateAnalysis = useMemo(() => {
    if (validation.errors.length > 0) return null;
    try {
      return analyzeTemplate(designToTemplate(workspace.design));
    } catch {
      return null;
    }
  }, [workspace.design, validation.errors.length]);

  const exportJson = useMemo(() => {
    if (validation.errors.length > 0) return "";
    try {
      return serializeTemplate(designToTemplate(workspace.design));
    } catch {
      // An empty payload disables export/share; never ship an error message as template JSON.
      return "";
    }
  }, [workspace.design, validation.errors.length]);

  const forceExportJson = useMemo(() => {
    if (validation.errors.length === 0) return "";
    try {
      return serializeTemplate(designToTemplate(workspace.design, { skipValidation: true }));
    } catch {
      return "";
    }
  }, [workspace.design, validation.errors.length]);

  const exportHasBlockingIssues = validation.errors.length > 0 || templateDiagnostics.errors.length > 0;

  const json = useBuilderJsonWorkflow({
    design: workspace.design,
    selectedZoneId: workspace.selectedZoneId,
    commit: workspace.commit
  });

  const exportBaseName = builderExportBaseName(workspace.design.templateName);
  const exportFileName = `${exportBaseName}.rmg.json`;
  const exportPreviewFileName = `${exportBaseName}.png`;
  const saveFileName = `${exportBaseName}.oetd.json`;
  const previewAvailable = validation.errors.length === 0 && exportJson !== "";

  const download = useTemplateDownload({
    design: workspace.design,
    validation,
    templateDiagnostics,
    exportFileName,
    exportJson,
    forceExportJson,
    exportPreviewFileName,
    previewAvailable,
    designBoardCanvas
  });

  const browse = useCommunityBrowse({
    page: route.page,
    authState: auth.authState,
    design: workspace.design,
    exportJson,
    exportHasBlockingIssues,
    selectedZoneId: workspace.selectedZoneId,
    designBoardCanvas,
    commit: workspace.commit,
    requestSignIn: auth.requestSignIn,
    requestSignInForUpload: auth.requestSignInForUpload,
    requestConfirmation: (confirmation) => download.requestConfirmation(confirmation),
    navigate: route.navigate,
    runAfterDiscardingUnsavedChanges: (action) => download.runAfterDiscardingUnsavedChanges(action, workspace.dirty || json.jsonDirty)
  });

  const myMaps = useMyMaps({
    page: route.page,
    authState: auth.authState,
    requestConfirmation: (confirmation) => download.requestConfirmation(confirmation),
    openMapInBuilder: browse.openMapInBuilder
  });

  useEffect(() => {
    if (!topbarMenuOpen) return;

    function closeOnPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && topbarMenuRef.current?.contains(event.target)) return;
      setTopbarMenuOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") setTopbarMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [topbarMenuOpen]);

  useEffect(() => {
    // Builder undo only belongs on the builder page; elsewhere it would silently revert the design.
    if (route.page !== "builder") return;

    function handleKeyDown(event: KeyboardEvent): void {
      if (!isUndoShortcut(event) || isTextEditingTarget(event.target)) return;
      if (!workspace.canUndoDesignChange) return;
      event.preventDefault();
      workspace.undoDesignChange();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [route.page, workspace]);

  const handleSaveDesign = useCallback(async (): Promise<void> => {
    const savedDesign = workspace.design;
    const result = await downloadText(saveFileName, serializeDesignFile(savedDesign), "application/json", { preferSavePicker: true });
    if (result === "cancelled") return;
    workspace.markSaved(savedDesign);
    toast.success(t(result === "saved" ? "Saved {file}" : "Downloading {file}", { file: saveFileName }));
  }, [saveFileName, workspace]);

  const handleImportFile = useCallback((file: File | undefined): void => {
    if (!file) return;
    download.runAfterDiscardingUnsavedChanges(() => {
      void file.text().then((text) => {
        const result = parseDesignOrTemplateFileResult(text);
        if (!result.ok) {
          browse.setCommunityError(result.errorMessage);
          return;
        }
        browse.setCommunityError(undefined);
        workspace.loadDesign(result.design, true);
      }).catch((error: unknown) => {
        browse.setCommunityError(error instanceof Error ? error.message : "Failed to read import file.");
      });
    }, workspace.dirty || json.jsonDirty);
  }, [browse, download, json.jsonDirty, workspace]);

  const fileName = `${workspace.dirty || json.jsonDirty ? "* " : ""}${saveFileName}`;
  const exportHasWarnings = templateDiagnostics.warnings.length > 0;
  const showExportChecklist = !exportHasBlockingIssues && exportHasWarnings;

  return (
    <TooltipProvider>
      <Toaster theme="dark" position="bottom-right" closeButton toastOptions={{ className: "oe-toast" }} />
      <main className={`studio-shell studio-shell--${route.page}`}>
        <input
          ref={fileInputRef}
          hidden
          type="file"
          accept=".json,.rmg.json,.oetd.json,application/json"
          onChange={(event) => {
            handleImportFile(event.currentTarget.files?.[0]);
            // Reset so choosing the same file again still fires a change event.
            event.currentTarget.value = "";
          }}
        />
        <header className="studio-topbar">
          <div className="brand-lockup">
            <img src="/assets/olden-era/factions/temple-icon.png" alt="" />
            <div>
              <span>{t("Template Builder")}</span>
              <strong>{t("Olden Era RMG Studio")}</strong>
            </div>
          </div>
          <nav className="topbar-nav desktop-navigation" aria-label={t("Main navigation")}>
            <Button className="topbar-nav__item" variant="ghost" aria-current={route.page === "builder" ? "page" : undefined} onClick={() => route.navigate("builder")}><FileJson size={16} />{t("Builder")}</Button>
            {COMMUNITY_ENABLED ? <Button className="topbar-nav__item" variant="ghost" aria-current={route.page === "browse" ? "page" : undefined} onClick={() => route.navigate("browse")}><Compass size={16} />{t("Browse")}</Button> : null}
            <Button className="topbar-nav__item" variant="ghost" aria-current={route.page === "reference" ? "page" : undefined} onClick={() => route.navigate("reference")}><BookOpenText size={16} />{t("Reference")}</Button>
            <Button className="topbar-nav__item" variant="ghost" aria-current={route.page === "install" ? "page" : undefined} onClick={() => route.navigate("install")}><HardDriveDownload size={16} />{t("Install")}</Button>
          </nav>
          <div className="topbar-context">
            <div className="topbar-stats">
              {route.page === "browse" ? (
                <>
                  <StatCard
                    compact
                    label={t("Public maps")}
                    value={browse.communityStats.mapCount}
                    icon={<FileJson className="stat-icon text-gold" size={14} />}
                  />
                  <StatCard
                    compact
                    label={t("Ratings")}
                    value={browse.communityStats.ratingCount}
                    icon={<Star className="stat-icon text-blue" size={14} />}
                  />
                  <StatCard
                    compact
                    label={t("Avg score")}
                    value={browse.communityStats.averageRating.toFixed(1)}
                    icon={<Sparkles className="stat-icon text-violet" size={14} />}
                  />
                </>
              ) : null}
            </div>
          </div>
          {route.page === "builder" ? (
            <div className="topbar-file-actions">
              <Button size="sm" onClick={() => fileInputRef.current?.click()}><FolderOpen size={14} />{t("Open")}</Button>
              <Button size="sm" onClick={() => { if (onSaveDesign) onSaveDesign(workspace.design); else void handleSaveDesign(); }}><Save size={14} />{t("Save")}</Button>
              <Button size="sm" onClick={() => void download.handleExportPreviewImageClick()} disabled={!previewAvailable}>{t("Preview PNG")}</Button>
              {COMMUNITY_ENABLED ? <Button size="sm" variant="blue" onClick={browse.handleShareMapClick} disabled={validation.errors.length > 0}><Share2 size={14} />{t("Share")}</Button> : null}
              <Button size="sm" variant="primary" onClick={download.handleExportClick} disabled={download.exportPayload === ""}>
                <Download size={14} />{t("Export")}</Button>
            </div>
          ) : null}
          <div className="topbar-menu" ref={topbarMenuRef}>
            <Button
              className="topbar-menu__trigger"
              size="icon"
              aria-label={topbarMenuOpen ? "Close header menu" : "Open header menu"}
              aria-controls="topbar-action-menu"
              aria-expanded={topbarMenuOpen}
              onClick={() => setTopbarMenuOpen((open) => !open)}
            >
              {topbarMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </Button>
            {topbarMenuOpen ? (
              <div id="topbar-action-menu" className="topbar-actions" aria-label={t("Header actions")} onClick={() => setTopbarMenuOpen(false)}>
                <div className="topbar-actions__group" aria-label={t("Header navigation")}>
                  <Button variant="ghost" aria-current={route.page === "builder" ? "page" : undefined} onClick={() => route.navigate("builder")}><FileJson size={16} />{t("Builder")}</Button>
                  {COMMUNITY_ENABLED ? <Button variant="ghost" aria-current={route.page === "browse" ? "page" : undefined} onClick={() => route.navigate("browse")}><Compass size={16} />{t("Browse")}</Button> : null}
                  <Button variant="ghost" aria-current={route.page === "reference" ? "page" : undefined} onClick={() => route.navigate("reference")}><BookOpenText size={16} />{t("Reference")}</Button>
                  <Button variant="ghost" aria-current={route.page === "install" ? "page" : undefined} onClick={() => route.navigate("install")}><HardDriveDownload size={16} />{t("Install")}</Button>
                </div>
                {route.page === "builder" ? (
                  <Button onClick={workspace.handleNew}><Plus size={16} />{t("New")}</Button>
                ) : null}
                <Button
                  variant="ghost"
                  className="locale-switch"
                  title={getLocale() === "ru" ? "Switch to English" : "Переключить на русский"}
                  onClick={() => {
                    setLocale(getLocale() === "ru" ? "en" : "ru", true);
                    window.location.reload();
                  }}
                >
                  <Languages size={16} />
                  <span className="button-text">{getLocale() === "ru" ? "English" : "Русский"}</span>
                </Button>
                {COMMUNITY_ENABLED ? <AccountMenu
                  status={auth.authState.status}
                  profile={auth.authState.profile}
                  onSignIn={() => auth.requestSignIn()}
                  onSignOut={auth.handleSignOut}
                  onMyMaps={() => route.navigate("my-maps")}
                  onEditProfile={() => {
                    auth.setEditAuthorNameError(undefined);
                    auth.setEditAuthorNameOpen(true);
                  }}
                  onDeleteAccount={auth.handleDeleteAccount}
                /> : null}
              </div>
            ) : null}
          </div>
          {workspace.autosaveRecovery ? (
            <section className="autosave-recovery" role="status" aria-label={t("Autosaved design available")}>
              <div>
                <strong>{t("Autosaved design available")}</strong>
                <span>{workspace.autosaveRecovery.design.templateName}</span>
              </div>
              <div className="autosave-recovery__actions">
                <Button size="sm" variant="gold" onClick={workspace.handleRecover}><RotateCcw size={14} />{t("Recover")}</Button>
                <Button size="sm" variant="ghost" onClick={workspace.handleDismissRecovery}>{t("Dismiss")}</Button>
              </div>
            </section>
          ) : null}
        </header>

        {browse.communityNotice ? (
          <section className="community-notice alert alert--success" role="status">
            {browse.communityNotice}
          </section>
        ) : null}

        {browse.communityError ? (
          <section className="community-notice alert alert--danger" role="alert">
            {browse.communityError}
            <Button size="sm" variant="ghost" onClick={() => browse.setCommunityError(undefined)} aria-label={t("Dismiss error")}>
              <X size={14} />
            </Button>
          </section>
        ) : null}

        {route.page === "builder" ? (
          <BuilderWorkspacePage
            design={workspace.design}
            selectedConnectionId={workspace.selectedConnectionId}
            dirty={workspace.dirty}
            fileName={fileName}
            selectedZone={workspace.selectedZone}
            zoneLimitReached={workspace.zoneLimitReached}
            zoneLimitMessage={workspace.zoneLimitMessage}
            validation={validation}
            templateDiagnostics={templateDiagnostics}
            templateAnalysis={templateAnalysis}
            jsonDraft={json.jsonDraft}
            jsonDirty={json.jsonDirty}
            jsonParseError={json.jsonParseError}
            jsonApplyError={json.jsonApplyError}
            jsonValidationErrors={json.jsonValidationErrors}
            canUndoDesignChange={workspace.canUndoDesignChange}
            undoDesignChange={workspace.undoDesignChange}
            handleNew={workspace.handleNew}
            handleGlobal={workspace.handleGlobal}
            handlePlayerCount={workspace.handlePlayerCount}
            handleMapDimension={workspace.handleMapDimension}
            handleLockMapDimensions={workspace.handleLockMapDimensions}
            handleHero={workspace.handleHero}
            handleGameEnd={workspace.handleGameEnd}
            updateZone={workspace.updateZone}
            updateConnection={workspace.updateConnection}
            handleAddReversePortal={workspace.handleAddReversePortal}
            updateDesign={workspace.updateDesign}
            handleAddZone={workspace.handleAddZone}
            handleDuplicate={workspace.handleDuplicate}
            handleTransferZoneSettings={workspace.handleTransferZoneSettings}
            handleDelete={workspace.handleDelete}
            handleMoveZone={workspace.handleMoveZone}
            handleSelectZone={workspace.handleSelectZone}
            handleSelectConnection={workspace.handleSelectConnection}
            handleDeleteConnection={workspace.handleDeleteConnection}
            handleEditConnection={workspace.handleEditConnection}
            handleGenerateBalancedRandomMap={workspace.handleGenerateBalancedRandomMap}
            balancedRandomOpen={balancedRandomOpen}
            onBalancedRandomOpenChange={setBalancedRandomOpen}
            getMandatoryContentNames={workspace.getMandatoryContentNames}
            onCanvasChange={setDesignBoardCanvas}
            commit={workspace.commit}
            handleJsonChange={json.handleJsonChange}
          />
        ) : route.page === "browse" ? (
          <BrowsePage
            status={browse.browseStatus}
            result={browse.browseResult}
            maps={browse.browseMaps}
            stats={browse.communityStats}
            errorMessage={browse.browseError}
            query={browse.browseQuery}
            sort={browse.browseSort}
            selectedTagSlugs={browse.browseSelectedTags}
            rangeFilters={browse.browseRangeFilters}
            getViewerRating={browse.getViewerRating}
            onRate={browse.handleRateMap}
            canRate={auth.authState.status === "signed-in"}
            viewerUserId={auth.authState.profile?.userId ?? null}
            onDownload={browse.handleDownloadBrowseMap}
            onDownloadImage={browse.handleDownloadBrowseMapImage}
            onOpenInBuilder={browse.handleOpenBrowseMap}
            onViewDetail={(map) => void browse.handleViewMapDetail(map)}
            onQueryChange={(query) => { browse.setBrowseQuery(query); browse.setBrowsePage(1); }}
            onSortChange={(sort) => { browse.setBrowseSort(sort); browse.setBrowsePage(1); }}
            onTagToggle={(slug) => { browse.setBrowseSelectedTags((current) => current.includes(slug) ? current.filter((candidate) => candidate !== slug) : [...current, slug]); browse.setBrowsePage(1); }}
            onTagRemove={(slug) => { browse.setBrowseSelectedTags((current) => current.filter((candidate) => candidate !== slug)); browse.setBrowsePage(1); }}
            onRangeChange={(key, range) => {
              browse.setBrowseRangeFilters((current) => ({ ...current, [key]: range }));
              browse.setBrowsePage(1);
            }}
            onRangeRemove={(key) => {
              browse.setBrowseRangeFilters((current) => {
                const next = { ...current };
                delete next[key];
                return next;
              });
              browse.setBrowsePage(1);
            }}
            onPageChange={browse.setBrowsePage}
            onRetry={() => void browse.loadBrowseMaps()}
          />
        ) : route.page === "install" ? (
          <InstallationGuidePage />
        ) : route.page === "my-maps" ? (
          auth.authState.status === "signed-in" ? (
            <MyMapsPage
              status={myMaps.myMapsStatus}
              maps={myMaps.myMaps}
              errorMessage={myMaps.myMapsError}
              onDismissError={myMaps.dismissMyMapsError}
              onRefresh={() => void myMaps.loadMyMaps()}
              onUpdateListing={myMaps.handleUpdateOwnedMapListing}
              onHide={myMaps.handleHideOwnedMap}
              onRestore={myMaps.handleRestoreOwnedMap}
              onDelete={myMaps.handleDeleteOwnedMap}
              onDownload={myMaps.handleDownloadOwnedMap}
              onDownloadImage={myMaps.handleDownloadOwnedMapImage}
              onOpenInBuilder={myMaps.handleOpenOwnedMap}
            />
          ) : (
            <section className="community-layout my-maps-page">
              <Card className="community-stats-card">
                <CardHeader>
                  <div>
                    <CardTitle><FileJson size={18} />{t("My maps")}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="reference-stack">
                  <p className="reference-note">{t("Manage your uploaded map templates after signing in.")}</p>
                  <div className="dialog-actions">
                    <Button variant="primary" onClick={() => auth.requestSignIn("Sign in to manage your uploaded maps.")}>{t("Sign in")}</Button>
                  </div>
                </CardContent>
              </Card>
            </section>
          )
        ) : (
          <RmgJsonReferencePage />
        )}

        <footer className="site-footer" aria-label={t("Olden Era Maps footer")}>
          <div className="site-footer__brand">
            <img src="/assets/olden-era/factions/temple-icon.png" alt="" />
            <div>
              <strong>{t("Olden Era Maps")}</strong>
              <p>{t("Create, export, and share Heroes of Might and Magic: Olden Era map templates for the .rmg.json generator workflow.")}</p>
            </div>
          </div>
          <nav className="site-footer__nav" aria-label={t("Footer navigation")}>
            <a href="/" onClick={(event) => { event.preventDefault(); route.navigate("builder"); }}>{t("RMG Template Builder")}</a>
            {COMMUNITY_ENABLED ? <a href="/browse" onClick={(event) => { event.preventDefault(); route.navigate("browse"); }}>{t("Browse Community Maps")}</a> : null}
            <a href="/reference" onClick={(event) => { event.preventDefault(); route.navigate("reference"); }}>{t("RMG JSON Reference Guide")}</a>
            <a href="/install" onClick={(event) => { event.preventDefault(); route.navigate("install"); }}>{t("Installation Guide")}</a>
            <a href="https://github.com/embrisa/OldenEraMaps" rel="noreferrer">{t("GitHub Project")}</a>
          </nav>
          <p className="site-footer__meta">{t("Fan-made tooling for Olden Era map creators. Exported templates still need in-game validation before competitive or public use.")}</p>
        </footer>

        <Dialog open={download.exportWarningOpen} onOpenChange={download.setExportWarningOpen}>
          <DialogContent className="auth-dialog export-checklist-dialog">
            {exportHasBlockingIssues ? (
              <>
                <div className="dialog-heading">
                  <div>
                    <DialogTitle>{t("Export with validation errors?")}</DialogTitle>
                    <DialogDescription>{t("This file can be exported, but these issues may prevent it from working in game.")}</DialogDescription>
                  </div>
                </div>
                <div className="messages">
                  {validation.errors.map((message) => <Alert key={message} tone="danger">{message}</Alert>)}
                  {templateDiagnostics.errors.map((diagnostic) => <Alert key={`${diagnostic.code}-${diagnostic.message}`} tone="danger">{diagnostic.message}</Alert>)}
                </div>
                <div className="dialog-actions">
                  <Button onClick={() => download.setExportWarningOpen(false)}>{t("Cancel")}</Button>
                  <Button variant="danger" onClick={() => void download.handleForceExportClick()} disabled={download.exportPayload === ""}>
                    <HardDriveDownload size={14} />{t("Force Export")}</Button>
                </div>
              </>
            ) : showExportChecklist ? (
              <>
                <div className="dialog-heading">
                  <div>
                    <DialogTitle>{t("Export checklist")}</DialogTitle>
                    <DialogDescription>{t("File name: ")}{exportFileName}
                    </DialogDescription>
                  </div>
                </div>
                <div className="messages export-checklist">
                  <Alert tone="warning">{t("Warnings exist, but you can still export the JSON template.")}</Alert>
                  <Alert tone="info">{t("Preview PNG: ")}{previewAvailable ? exportPreviewFileName : t("Not available until the template validates cleanly.")}</Alert>
                  <Alert tone="info">{t("Preview freshness: ")}{t(download.previewFresh ? "Up to date with the latest board changes." : "Regenerate after your latest board edits.")}</Alert>
                  <p>{t("Refer to the")}{" "}
                    <a
                      href="/install"
                      onClick={(event) => {
                        event.preventDefault();
                        route.navigate("install");
                        download.setExportWarningOpen(false);
                      }}
                    >{t("Installation Guide")}</a>{" "}{t("for details on where to place the JSON and preview image files.")}</p>
                </div>
                <div className="dialog-actions">
                  <Button onClick={() => download.setExportWarningOpen(false)}>{t("Cancel")}</Button>
                  {previewAvailable ? <Button variant="blue" onClick={() => void download.handleExportPreviewImageClick()}>{t("Export PNG")}</Button> : null}
                  <Button variant="primary" onClick={() => void download.handleForceExportClick()}>{t("Export JSON")}</Button>
                </div>
              </>
            ) : null}
          </DialogContent>
        </Dialog>
        <UploadMapDialog
          open={browse.uploadOpen}
          onOpenChange={browse.setUploadOpen}
          templateName={workspace.design.templateName}
          templateDescription={workspace.design.templateDescription}
          zoneCount={workspace.design.zones.length}
          connectionCount={workspace.design.connections.length}
          canShare={validation.errors.length === 0 && exportJson !== ""}
          signedIn={auth.authState.status === "signed-in"}
          defaultAuthorName={auth.authState.profile?.displayName ?? "Anonymous Cartographer"}
          submitting={browse.uploadSubmitting}
          error={browse.uploadError}
          onSubmit={browse.handleShareMap}
        />
        <SignInDialog
          open={auth.signInOpen}
          onOpenChange={auth.setSignInOpen}
          message={auth.signInMessage}
          error={auth.authState.error}
          onProvider={auth.handleSignInWithProvider}
        />
        <DeleteAccountDialog
          open={auth.deleteAccountOpen}
          onOpenChange={auth.setDeleteAccountOpen}
          submitting={auth.deleteAccountSubmitting}
          error={auth.deleteAccountError}
          onConfirm={auth.confirmDeleteAccount}
        />
        <EditAuthorNameDialog
          open={auth.editAuthorNameOpen}
          onOpenChange={auth.setEditAuthorNameOpen}
          currentName={auth.authState.profile?.displayName ?? "Anonymous Cartographer"}
          submitting={auth.editAuthorNameSubmitting}
          error={auth.editAuthorNameError}
          onSubmit={(displayName) => auth.handleEditAuthorName(displayName, () => {
            browse.setCommunityNotice(t("Author name updated."));
            if (route.page === "browse") void browse.loadBrowseMaps();
            if (route.page === "my-maps") void myMaps.loadMyMaps();
            if (browse.detailMap?.ownerId && browse.detailMap.ownerId === auth.authState.profile?.userId) {
              void getMap(browse.detailMap.id)
                .then((updated) => browse.setDetailMap(updated))
                .catch((error: unknown) => {
                  browse.setCommunityError(error instanceof Error ? error.message : "Failed to refresh map details.");
                });
            }
          })}
        />
        <MapDetailDialog
          map={browse.detailMap}
          open={browse.detailOpen}
          onOpenChange={browse.setDetailOpen}
          viewerRating={browse.detailMap ? browse.getViewerRating(browse.detailMap.id) : undefined}
          canRate={auth.authState.status === "signed-in" && !Boolean(browse.detailMap?.ownerId && auth.authState.profile?.userId === browse.detailMap.ownerId)}
          isOwner={Boolean(browse.detailMap?.ownerId && auth.authState.profile?.userId === browse.detailMap.ownerId)}
          onRate={browse.handleRateMap}
          onDownload={browse.handleDownloadDetailMap}
          onDownloadImage={browse.handleDownloadDetailMapImage}
          onOpenInBuilder={(map) => {
            browse.setDetailOpen(false);
            browse.handleOpenBrowseMap(map);
          }}
          onUpdateListing={browse.handleUpdateMapListing}
          onHide={browse.handleHideMap}
        />
        <Dialog open={Boolean(download.pendingConfirmation)} onOpenChange={(open) => !open && download.setPendingConfirmation(null)}>
          <DialogContent className="auth-dialog">
            <div className="dialog-heading">
              <div>
                <DialogTitle>{download.pendingConfirmation?.title}</DialogTitle>
                <DialogDescription>
                  {download.pendingConfirmation?.message}
                </DialogDescription>
              </div>
            </div>
            <div className="dialog-actions">
              <Button variant="ghost" onClick={() => download.setPendingConfirmation(null)}>{t("Cancel")}</Button>
              <Button
                variant={download.pendingConfirmation?.confirmVariant ?? "primary"}
                onClick={() => {
                  download.pendingConfirmation?.onConfirm();
                  download.setPendingConfirmation(null);
                }}
              >
                {download.pendingConfirmation?.confirmLabel}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </TooltipProvider>
  );
}

function isUndoShortcut(event: KeyboardEvent): boolean {
  return event.key.toLowerCase() === "z" && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey;
}

const TEXT_INPUT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number"]);

// Only text fields keep the browser's own undo; sliders, checkboxes and selects defer to builder undo.
function isTextEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type);
}
