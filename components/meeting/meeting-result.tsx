import { Info } from "lucide-react";
import type { Ref } from "react";

import { formatResultAsText } from "@/lib/format";
import type { MeetingResult } from "@/lib/schemas";
import { cn } from "@/lib/utils";

import { CopyButton } from "./copy-button";
import type { RequestState } from "./meeting-workspace";
import { EmptyState, ErrorState, ResultSkeleton } from "./result-states";
import { TaskList } from "./task-list";

type MeetingResultPanelProps = {
  ref: Ref<HTMLElement>;
  state: RequestState;
  isStale: boolean;
  onRetry: () => void;
};

export function MeetingResultPanel({ ref, state, isStale, onRetry }: MeetingResultPanelProps) {
  const isLoading = state.status === "loading";

  return (
    <section
      ref={ref}
      aria-labelledby="result-heading"
      aria-busy={isLoading}
      className="flex min-w-0 scroll-mt-2 flex-col border-t lg:border-t-0 lg:border-l"
    >
      <div className="flex h-12 items-center justify-between gap-2 border-b px-4 sm:px-6">
        <h2 id="result-heading" className="flex items-center gap-2.5 text-sm font-medium">
          <span aria-hidden="true" className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
            02
          </span>
          Результат
        </h2>
        {state.status === "success" && <CopyButton text={formatResultAsText(state.result)} />}
      </div>

      {/* Короткие объявления для скринридеров о смене состояния. */}
      <p role="status" className="sr-only">
        {isLoading && "Обрабатываем встречу…"}
        {state.status === "success" && !isStale && "Итоги встречи готовы."}
      </p>

      {state.status === "idle" && <EmptyState />}
      {state.status === "loading" && <ResultSkeleton />}
      {state.status === "error" && (
        <ErrorState message={state.message} retryable={state.retryable} onRetry={onRetry} />
      )}
      {state.status === "success" && <ResultView result={state.result} isStale={isStale} />}
    </section>
  );
}

function ResultView({ result, isStale }: { result: MeetingResult; isStale: boolean }) {
  return (
    <div>
      {isStale && (
        <div className="flex items-start gap-2 border-b bg-warning px-4 py-2.5 text-[13px] leading-5 text-warning-foreground sm:px-6">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <p>Текст изменился. Сформируйте итоги повторно.</p>
        </div>
      )}

      <div className={cn("divide-y transition-opacity", isStale && "opacity-60")}>
        <section aria-labelledby="summary-heading" className="px-4 py-5 sm:px-6">
          <h3 id="summary-heading" className="text-sm font-medium text-muted-foreground">
            Резюме встречи
          </h3>
          <p className="mt-2 text-[15px] leading-7 wrap-anywhere whitespace-pre-line text-pretty">
            {result.summary}
          </p>
        </section>

        <section aria-labelledby="tasks-heading" className="px-4 py-5 sm:px-6">
          <h3 id="tasks-heading" className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            Задачи
            {result.tasks.length > 0 && (
              <span className="rounded-md border px-1.5 font-mono text-xs leading-5 tabular-nums">
                {result.tasks.length}
              </span>
            )}
          </h3>
          <TaskList tasks={result.tasks} />
        </section>
      </div>
    </div>
  );
}
