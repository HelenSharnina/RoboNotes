import type { MeetingResult, MeetingTask } from "./schemas";

export const NO_TASKS_MESSAGE = "На встрече не обсуждались конкретные задачи.";

/** «Аня — подготовить макет — до среды». Пустые поля просто пропускаются. */
export function formatTaskLine(task: MeetingTask): string {
  const title = task.assignee ? lowercaseFirst(task.title) : task.title;
  return [task.assignee, title, task.deadline].filter(Boolean).join(" — ");
}

/** Текст для буфера обмена: читается в любом мессенджере или заметках. */
export function formatResultAsText(result: MeetingResult): string {
  const tasks =
    result.tasks.length > 0
      ? result.tasks.map((task) => `• ${formatTaskLine(task)}`).join("\n")
      : NO_TASKS_MESSAGE;

  return `Резюме встречи\n${result.summary}\n\nЗадачи\n${tasks}`;
}

/** «Подготовить» → «подготовить», но аббревиатуры вроде «API» или «QA» не трогаем. */
function lowercaseFirst(text: string): string {
  if (!/^\p{Lu}\p{Ll}/u.test(text)) return text;
  return text.charAt(0).toLocaleLowerCase("ru-RU") + text.slice(1);
}
