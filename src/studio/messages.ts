export const ACCESS_DENIED_MESSAGE =
  "Не удалось записать файл: нет доступа к папке. Так бывает, если игра стоит в Program Files или в другом защищённом каталоге. Выберите другую папку в диалоге сохранения или укажите в настройках каталог, куда у приложения есть права на запись.";

export const RESTART_GAME_MESSAGE =
  "Шаблон сохранён. Полностью перезапустите Heroes of Might and Magic: Olden Era — игра читает новые шаблоны только при запуске.";

export const TOURNAMENT_PLAYERS_MESSAGE =
  "Турнир доступен только для 2 игроков: игра сводит в бою ровно двух героев, а формат шаблона не задаёт пары для большего числа участников.";

export function isAccessDeniedMessage(error: unknown): boolean {
  const text = error instanceof Error ? error.message : String(error);
  return /access is denied|permission denied|os error 5|eacces|eperm|отказано в доступе/i.test(text);
}
