import { useState, type JSX } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { templatesDirFromGameFolder } from "@/studio/steamPaths";

export function SettingsScreen({
  gameFolder,
  detectedFolder,
  userDataDir,
  extraFolders,
  writePreview,
  notice,
  version,
  updateState,
  updateVersion,
  onCheckUpdates,
  onInstallUpdate,
  onGameFolder,
  onWritePreview,
  onDetect,
  onSave,
  onClear,
  onAddExtra,
  onRemoveExtra
}: {
  gameFolder: string;
  detectedFolder: string | null;
  userDataDir: string | null;
  extraFolders: readonly string[];
  writePreview: boolean;
  notice: string | null;
  version: string;
  updateState: "idle" | "checking" | "current" | "available" | "error" | "unsupported";
  updateVersion: string | null;
  onCheckUpdates(): void;
  onInstallUpdate(): void;
  onGameFolder(value: string): void;
  onWritePreview(value: boolean): void;
  onDetect(): void;
  onSave(): void;
  onClear(): void;
  onAddExtra(folder: string): void;
  onRemoveExtra(folder: string): void;
}): JSX.Element {
  const effective = gameFolder.trim() || detectedFolder || "";
  const templates = effective ? templatesDirFromGameFolder(effective) : null;
  const [extraDraft, setExtraDraft] = useState("");
  return (
    <section className="settings" aria-label="Настройки">
      <header className="lib__head">
        <div>
          <h1>Настройки</h1>
          <p>Папка установки Heroes of Might and Magic: Olden Era. Шаблоны пишутся в <code>HeroesOldenEra_Data\StreamingAssets\map_templates</code>.</p>
        </div>
      </header>
      <div className="settings__card">
        <section className="rmg__block" aria-label="Обновления">
          <h2>Обновления</h2>
          <p className="qs__note">Текущая версия: {version}</p>
          {updateState === "checking" ? <p className="qs__note" role="status">Проверяем GitHub Releases…</p> : null}
          {updateState === "current" ? <p className="qs__note" role="status">Установлена последняя версия.</p> : null}
          {updateState === "unsupported" ? <p className="qs__note" role="status">Проверка обновлений доступна в установленной версии для Windows. Здесь обновлятор не подключён.</p> : null}
          {updateState === "error" ? <p className="qs__note" role="alert">Не удалось проверить обновления. Проверьте сеть и попробуйте ещё раз.</p> : null}
          {updateState === "available" ? <p className="qs__note" role="status">Доступна версия {updateVersion}. Можно скачать и установить её.</p> : null}
          <div className="settings__actions">
            <Button type="button" onClick={onCheckUpdates} disabled={updateState === "checking"}>Проверить обновления</Button>
            {updateState === "available" ? <Button type="button" variant="gold" onClick={onInstallUpdate}>Установить обновление</Button> : null}
          </div>
        </section>
        <Field label="Папка игры" help="Можно указать вручную, если Steam не нашёлся. Это каталог с HeroesOldenEra_Data, не сама папка шаблонов.">
          <Input
            value={gameFolder}
            placeholder={detectedFolder ?? "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Heroes of Might and Magic Olden Era"}
            onChange={(event) => onGameFolder(event.currentTarget.value)}
          />
        </Field>
        <p className="qs__note">Найдено через Steam: {detectedFolder ?? "нет (на Windows читается HKCU\\Software\\Valve\\Steam\\SteamPath, затем libraryfolders.vdf и appmanifest_3105440.acf)."}</p>
        <p className="qs__note">Каталог шаблонов: {templates ?? "не задан"}</p>
        <p className="qs__note">Данные игрока: {userDataDir ?? "на этой системе папка LocalLow\\Unfrozen\\HeroesOldenEra недоступна"}. Список игровых карт обходит её целиком и сам находит подпапки с .rmg.json. В описаниях игры встречаются и <code>user\Steam_…\my_map_templates</code>, и <code>users\Steam_…\downloads\map_templates</code> — оба варианта попадут в список, если файлы там лежат.</p>
        <Field label="Дополнительные папки" help="Любой каталог с шаблонами, кроме папки игры и данных игрока. Поиск идёт по вложенным папкам. Путь сохраняется сразу.">
          <div className="settings__extras">
            {extraFolders.length === 0 ? <p className="qs__note">Дополнительных папок нет.</p> : (
              <ul className="lib__scan">
                {extraFolders.map((folder) => (
                  <li key={folder}>
                    <span>{folder}</span>
                    <Button type="button" size="sm" onClick={() => onRemoveExtra(folder)}>Убрать</Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="settings__actions">
              <Input
                value={extraDraft}
                aria-label="Путь дополнительной папки"
                placeholder="D:\\Templates"
                onChange={(event) => setExtraDraft(event.currentTarget.value)}
              />
              <Button type="button" onClick={() => { onAddExtra(extraDraft); setExtraDraft(""); }}>Добавить папку</Button>
            </div>
          </div>
        </Field>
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
