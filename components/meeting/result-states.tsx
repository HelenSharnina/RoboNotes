import { CircleAlert, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Небольшой блок по центру колонки: используется для пустого состояния и ошибки. */
function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center lg:py-10">
      {children}
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="relative flex flex-1 flex-col">
      {/* Точечная сетка, которая плавно растворяется к краям. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(--theme(--color-foreground/.09)_1px,transparent_1px)] bg-size-[18px_18px] mask-radial-from-10% mask-radial-to-70%"
      />
      <CenteredMessage>
        <ResultWireframe />
        <h3 className="mt-6 text-[15px] font-medium">Здесь появятся итоги встречи</h3>
        <p className="mt-1 max-w-xs text-sm leading-5 text-muted-foreground text-pretty">
          Добавьте расшифровку и запустите обработку.
        </p>
      </CenteredMessage>
    </div>
  );
}

/** Схематичный набросок результата: резюме и несколько задач. Только декорация. */
function ResultWireframe() {
  return (
    <div
      aria-hidden="true"
      className="relative w-full max-w-64 rounded-lg border bg-card/70 p-3.5 text-left shadow-lg shadow-black/40"
    >
      <div className="h-1.5 w-12 rounded-full bg-muted-foreground/40" />
      <div className="mt-2.5 space-y-1.5">
        <div className="h-1.5 w-full rounded-full bg-muted" />
        <div className="h-1.5 w-4/5 rounded-full bg-muted" />
      </div>
      <div className="mt-3.5 space-y-2.5 border-t pt-3">
        {[70, 52, 62].map((width, index) => (
          <div key={width} className="flex items-center gap-2">
            <span className="font-mono text-[9px] leading-none text-primary/80">0{index + 1}</span>
            <div className="h-1.5 rounded-full bg-muted" style={{ width: `${width}%` }} />
            {index !== 1 && <div className="ml-auto h-2.5 w-8 rounded-sm border bg-muted/40" />}
          </div>
        ))}
      </div>
    </div>
  );
}

type ErrorStateProps = {
  message: string;
  retryable: boolean;
  onRetry: () => void;
};

export function ErrorState({ message, retryable, onRetry }: ErrorStateProps) {
  return (
    <CenteredMessage>
      <div role="alert" className="flex flex-col items-center">
        <span className="flex size-10 items-center justify-center rounded-lg border border-destructive/25 bg-destructive/10 text-destructive">
          <CircleAlert className="size-5" aria-hidden="true" />
        </span>
        <h3 className="mt-4 text-[15px] font-medium">Не удалось сформировать итоги</h3>
        <p className="mt-1 max-w-sm text-sm leading-5 text-muted-foreground text-pretty">{message}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Текст расшифровки сохранен.</p>
      </div>
      {retryable && (
        <Button type="button" variant="outline" className="mt-5" onClick={onRetry}>
          <RotateCcw aria-hidden="true" />
          Повторить
        </Button>
      )}
    </CenteredMessage>
  );
}

/** Повторяет форму настоящего результата, чтобы при появлении данных ничего не прыгало. */
export function ResultSkeleton() {
  return (
    <div aria-hidden="true" className="divide-y">
      <div className="px-4 py-5 sm:px-6">
        <Skeleton className="h-4 w-28" />
        <div className="mt-3 space-y-2.5">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-[92%]" />
          <Skeleton className="h-3.5 w-[64%]" />
        </div>
      </div>
      <div className="px-4 py-5 sm:px-6">
        <Skeleton className="h-4 w-16" />
        <div className="mt-4 space-y-5">
          {[72, 58, 66].map((width) => (
            <div key={width} className="flex gap-3">
              <Skeleton className="h-3.5 w-5" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5" style={{ width: `${width}%` }} />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
