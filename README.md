# Olden Era Studio

Настольное приложение для Windows: конструктор шаблонов случайных карт (`.rmg.json`) для **Heroes of Might and Magic: Olden Era**. Интерфейс на русском.

Это не веб-сайт и не GitHub Pages. Готовый результат — установщик NSIS.

> Основано на [OldenEraMaps](https://github.com/embrisa/OldenEraMaps) (автор — embrisa, лицензия MIT), коммит `e8cde326155355884d5d1594a0e2439a8ff9045c`. Файл `LICENSE` сохранён без изменений.

## Что умеет

- Стартовый экран «Настройка случайной карты» повторяет группировку встроенного диалога игры: режим (классика / один герой), стартовое и максимальное число героев, размер S–G, игроки, переключатель союзов, богатство и сложность, симметрия, список условий победы. Турнир — только для 2 игроков, с таблицей раундов: день боя раунда i = `tournamentAnnounceDays[i]` + `tournamentDays[i]`.
- «Продолжить» каждый раз открывает диалог сохранения. «Открыть в редакторе» переносит результат в полный редактор (все настройки исходного конструктора и ползунки «простых настроек») и тоже спрашивает, куда сохранить файл.
- Полный редактор: зоны, связи, правила, турнир, простые ползунки (наполненность, уровень и плотность артефактов, охрана зон и проходов, замки, герои).
- Библиотека своих шаблонов: индекс в данных приложения плюс файлы `.rmg.json` из папки шаблонов игры, если имя не совпадает с официальным шаблоном. Сравнение двух файлов подсвечивает отличающиеся поля.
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
- на тег `v*` (например `v0.1.0`): `windows-latest`, [tauri-apps/tauri-action](https://github.com/tauri-apps/tauri-action), GitHub Release с установщиком NSIS и `latest.json` для автообновления.

Версия в `package.json` и `src-tauri/tauri.conf.json` должна совпадать с тегом без буквы `v` (`0.1.0` и тег `v0.1.0`).

Перед первым тегом владелец репозитория создаёт ключ обновлений и кладёт секреты. Приватный ключ в git не коммитится.

```bash
npm run tauri signer generate -w updater-keys/olden-era-studio.key
```

Команда спросит пароль. Дальше:

1. Публичный ключ (строка `dW50cnVzdGVkIGNvbW1lbnQ6...`) вставить в `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` вместо `REPLACE_WITH_MINISIGN_PUBLIC_KEY`.
2. В секреты репозитория GitHub:
   - `TAURI_SIGNING_PRIVATE_KEY` — полное содержимое файла ключа;
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — пароль, заданный при генерации.
3. Запушить тег: `git tag v0.1.0 && git push origin v0.1.0`.

Пока секрет не задан, публикация релиза с `latest.json` не подпишется. Эндпоинт обновлений: `https://github.com/Anryinc/olden-era-studio/releases/latest/download/latest.json`.

Каталог `updater-keys/` и файлы `*.key` перечислены в `.gitignore`.

## Что сознательно не проверялось здесь

Сборка NSIS, чтение реестра Steam, запись в настоящую папку игры и диалог SmartScreen требуют Windows и установленной Olden Era. Разбор `libraryfolders.vdf` / `appmanifest` и поля библиотеки покрыты модульными тестами на официальных шаблонах из `docs/reference/olden-era-rmg-templates`.

Файл `tests/community-account-api.test.ts` падал ещё в upstream до наших правок. Каталог сообщества выключен, поэтому этот файл пропущен целиком (`describe.skip`).
