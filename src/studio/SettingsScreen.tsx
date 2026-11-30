import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { templatesDirFromGameFolder } from "@/studio/steamPaths";

export function SettingsScreen({
  gameFolder,
  detectedFolder,
  writePreview,
  notice,
  onGameFolder,
  onWritePreview,
  onDetect,
  onSave,
  onClear
}: {
  gameFolder: string;
  detectedFolder: string | null;
  writePreview: boolean;
  notice: string | null;
  onGameFolder(value: string): void;
  onWritePreview(value: boolean): void;
  onDetect(): void;
  onSave(): void;
  onClear(): void;
}): JSX.Element {
  const effective = gameFolder.trim() || detectedFolder || "";
  const templates = effective ? templatesDirFromGameFolder(effective) : null;
  return (
    <section className="settings" aria-label="Настройки">
      <header className="lib__head">
        <div>
          <h1>Настройки</h1>
          <p>Папка установки Heroes of Might and Magic: Olden Era. Шаблоны пишутся в <code>HeroesOldenEra_Data\StreamingAssets\map_templates</code>.</p>
        </div>
      </header>
      <div className="settings__card">
        <Field label="Папка игры" help="Можно указать вручную, если Steam не нашёлся. Это каталог с HeroesOldenEra_Data, не сама папка шаблонов.">
          <Input
            value={gameFolder}
            placeholder={detectedFolder ?? "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Heroes of Might and Magic Olden Era"}
            onChange={(event) => onGameFolder(event.currentTarget.value)}
          />
        </Field>
        <p className="qs__note">Найдено через Steam: {detectedFolder ?? "нет (на Windows читается HKCU\\Software\\Valve\\Steam\\SteamPath, затем libraryfolders.vdf и appmanifest_3105440.acf)."}</p>
        <p className="qs__note">Каталог шаблонов: {templates ?? "не задан"}</p>
        <label className="qs__check">
          <input type="checkbox" checked={writePreview} onChange={(event) => onWritePreview(event.currentTarget.checked)} />
          Сохранять превью Name.png рядом с .rmg.json
        </label>
        <div className="settings__actions">
          <Button type="button" onClick={onDetect}>Найти игру в Steam</Button>
          <Button type="button" onClick={onClear}>Сбросить путь</Button>
          <Button type="button" variant="gold" onClick={onSave}>Сохранить настройки</Button>
        </div>
        {notice ? <p className="qs__note" role="status">{notice}</p> : null}
        <p className="qs__note">Если запись в Program Files запрещена, диалог сохранения покажет ошибку доступа. Укажите папку, куда у пользователя есть права, или подтвердите другой путь в самом диалоге.</p>
      </div>
    </section>
  );
}
