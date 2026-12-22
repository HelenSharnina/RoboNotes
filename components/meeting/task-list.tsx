import { CalendarClock, UserRound } from "lucide-react";

import { NO_TASKS_MESSAGE } from "@/lib/format";
import type { MeetingTask } from "@/lib/schemas";

export function TaskList({ tasks }: { tasks: MeetingTask[] }) {
  if (tasks.length === 0) {
    // Отсутствие задач — нормальный результат, а не ошибка.
    return <p className="text-[15px] leading-6 text-muted-foreground">{NO_TASKS_MESSAGE}</p>;
  }

  return (
    <ol className="-my-3 divide-y">
      {tasks.map((task, index) => (
        <li key={index} className="flex gap-3 py-3">
          <span
            className="w-5 shrink-0 pt-px font-mono text-xs leading-6 tabular-nums text-primary/80"
            aria-hidden="true"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-6 font-medium wrap-anywhere">{task.title}</p>
            {(task.assignee || task.deadline) && (
              <dl className="mt-1.5 flex flex-wrap gap-1.5 text-[13px] leading-5 text-muted-foreground">
                {task.assignee && (
                  <div className="flex min-w-0 items-center gap-1.5 rounded-md border bg-muted/30 px-2 py-0.5">
                    <dt>
                      <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">Ответственный</span>
                    </dt>
                    <dd className="min-w-0 wrap-anywhere text-foreground/80">{task.assignee}</dd>
                  </div>
                )}
                {task.deadline && (
                  <div className="flex min-w-0 items-center gap-1.5 rounded-md border bg-muted/30 px-2 py-0.5">
                    <dt>
                      <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">Срок</span>
                    </dt>
                    <dd className="min-w-0 wrap-anywhere text-foreground/80">{task.deadline}</dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
