export type StudioSaveResult = "saved" | "downloaded" | "cancelled";

type StudioSaver = (name: string, blob: Blob) => Promise<StudioSaveResult | null>;

let saver: StudioSaver | null = null;

/** Registered by the desktop shell so Export/Save use the native dialog. */
export function registerStudioSaver(next: StudioSaver | null): void {
  saver = next;
}

export async function saveWithStudio(name: string, blob: Blob): Promise<StudioSaveResult | null> {
  if (!saver) return null;
  return saver(name, blob);
}
