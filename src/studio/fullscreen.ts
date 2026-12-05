/** Desktop window starts fullscreen from tauri.conf.json. This toggles it back. Browser tests never import Tauri. */
export async function applyFullscreen(enabled: boolean, native: boolean): Promise<void> {
  if (native) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setFullscreen(enabled);
    return;
  }
  const root = document.documentElement;
  if (enabled) {
    if (typeof root.requestFullscreen === "function") await root.requestFullscreen();
    return;
  }
  if (document.fullscreenElement && typeof document.exitFullscreen === "function") await document.exitFullscreen();
}
