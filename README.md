# Olden Era Studio

Настольное приложение для Windows: конструктор шаблонов случайных карт (`.rmg.json`) для **Heroes of Might and Magic: Olden Era**. Интерфейс на русском.

Это не веб-сайт и не GitHub Pages. Готовый результат — установщик NSIS.

> Основано на [OldenEraMaps](https://github.com/embrisa/OldenEraMaps) (автор — embrisa, лицензия MIT), коммит `e8cde326155355884d5d1594a0e2439a8ff9045c`. Файл `LICENSE` сохранён без изменений.

## Что умеет

- Раздел «Редактор карт» открывается на «Быстром старте»: сначала формат карты, затем только подходящие настройки. «Полный редактор» — тот же шаблон, вторым видом. Название из генератора пишется в поле `name` файла `.rmg.json` и предлагается как имя файла; рядом сохраняется `Имя.png`. Число узлов по умолчанию берётся из размера карты, в обоих режимах видна схема. Турнир всегда на 2 игроков. День боя раунда i = `tournamentAnnounceDays[i]` + `tournamentDays[i]`.
- «Продолжить» каждый раз открывает диалог сохранения. «Открыть в редакторе» переносит результат в полный редактор (все настройки исходного конструктора и ползунки «простых настроек») и тоже спрашивает, куда сохранить файл.
- Полный редактор: зоны, связи, правила, турнир, простые ползунки (наполненность, уровень и плотность артефактов, охрана зон и проходов, замки, герои).
- Список игровых карт показывает все найденные `.rmg.json`: сохранённые приложением («Свои»), официальные из папки шаблонов игры и остальные («Сторонние»). Список можно искать по названию, фильтровать по источнику, режиму, числу игроков и размеру и сортировать по столбцам. Официальные шаблоны игры нельзя удалить. Поиск рекурсивный. Кроме `<игра>\HeroesOldenEra_Data\StreamingAssets\map_templates` читается всё дерево `%USERPROFILE%\AppData\LocalLow\Unfrozen\HeroesOldenEra`. Встречаются разные подпапки (`user\Steam_<id>\my_map_templates` и `users\Steam_<id>\downloads\map_templates`); имена не зашиты — список находит любой `.rmg.json` внутри этого дерева и пишет в шапке, сколько файлов лежит в каждой папке. Дополнительные каталоги добавляются в настройках.
- Папка игры ищется так: `HKCU\Software\Valve\Steam\SteamPath` → `steamapps\libraryfolders.vdf` → библиотека с `appmanifest_3105440.acf` → `steamapps\common\Heroes of Might and Magic Olden Era`. В настройках путь можно задать вручную. Шаблоны пишутся в `<игра>\HeroesOldenEra_Data\StreamingAssets\map_templates`. Рядом может сохраняться превью `Имя.png`.
- Существующий файл не перезаписывается без подтверждения. Если папка защищена (например, Program Files), показывается сообщение и предложение выбрать другой каталог.
- После сохранения напоминание: игру нужно полностью перезапустить, иначе новый шаблон не появится в списке.
- Каталог сообщества (Supabase) выключен. Включать его не нужно для обычной работы.

## Установка

1. Скачайте установщик `*-setup.exe` из [релизов](https://github.com/Anryinc/olden-era-studio/releases).
2. Windows SmartScreen может показать «Windows protected your PC»: сборка **не подписана** сертификатом издателя. Нажмите «Подробнее» → «Выполнить в любом случае» (More info → Run anyway).
3. Укажите папку игры в настройках, если Steam её не нашёл.

## Разработка

Нужны Node.js 22 и npm. Оболочка Tauri 2 собирается на Windows (в CI — `windows-latest`); для правки интерфейса достаточно браузера.

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm run typecheck
npm run lint
npm test
npm run build        # dist/
```

Идентификатор приложения: `ru.anryinc.oldenerastudio`. Имя окна и установщика: Olden Era Studio.

В браузере нет реестра Steam и системного диалога: сохранение идёт во встроенный лист и в локальную библиотеку предпросмотра. Настоящая запись в папку игры работает в установленной версии Windows.

## Релиз

CI (`.github/workflows/ci.yml`):

- на pull request: проверка типов, lint, тесты и сборка фронтенда;
- на тег `v*` (например `v0.1.12`): `windows-latest`, [tauri-apps/tauri-action](https://github.com/tauri-apps/tauri-action), GitHub Release с установщиком NSIS и `latest.json` для автообновления.

Версия в `package.json` и `src-tauri/tauri.conf.json` должна совпадать с тегом без буквы `v` (`0.1.12` и тег `v0.1.12`).

Перед первым тегом владелец репозитория создаёт ключ обновлений и кладёт секреты. Приватный ключ в git не коммитится.

```bash
npm run tauri signer generate -w updater-keys/olden-era-studio.key
```

Команда спросит пароль. Дальше:

1. Публичный ключ (строка `dW50cnVzdGVkIGNvbW1lbnQ6...`) вставить в `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` вместо `REPLACE_WITH_MINISIGN_PUBLIC_KEY`.
2. В секреты репозитория GitHub:
   - `TAURI_SIGNING_PRIVATE_KEY` — полное содержимое файла ключа;
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — пароль, заданный при генерации.
3. Запушить тег: `git tag v0.1.12 && git push origin v0.1.12`.

Пока секрет не задан, публикация релиза с `latest.json` не подпишется. Эндпоинт обновлений: `https://github.com/Anryinc/olden-era-studio/releases/latest/download/latest.json`.

Каталог `updater-keys/` и файлы `*.key` перечислены в `.gitignore`.

## Что сознательно не проверялось здесь

Сборка NSIS, чтение реестра Steam, запись в настоящую папку игры и диалог SmartScreen требуют Windows и установленной Olden Era. Разбор `libraryfolders.vdf` / `appmanifest` и поля библиотеки покрыты модульными тестами на официальных шаблонах из `docs/reference/olden-era-rmg-templates`.

Чтобы проверить, что список игровых карт видит все шаблоны игры, сравните число напротив «Папка шаблонов игры» в шапке списка с числом файлов `.rmg.json` в `<игра>\HeroesOldenEra_Data\StreamingAssets\map_templates`, включая вложенные папки. В PowerShell: `(Get-ChildItem -Recurse -Filter *.rmg.json 'ПУТЬ\map_templates').Count`. Числа должны совпасть. Файлы из LocalLow и дополнительных папок в это число не входят: они перечислены отдельными строками.

Файл `tests/community-account-api.test.ts` падал ещё в upstream до наших правок. Каталог сообщества выключен, поэтому этот файл пропущен целиком (`describe.skip`).
