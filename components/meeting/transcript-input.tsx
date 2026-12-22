"use client";

import { ChevronDown, CircleAlert, FileText, LoaderCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type Ref } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ProgressiveBlur from "@/components/smoothui/progressive-blur";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/constants";
import { isExampleText, TRANSCRIPT_EXAMPLES, type TranscriptExample } from "@/lib/examples";
import { cn } from "@/lib/utils";

const TEXTAREA_ID = "transcript";
const ERROR_ID = "transcript-error";
const COUNTER_ID = "transcript-counter";
const PRIVACY_ID = "transcript-privacy";

type TranscriptInputProps = {
  ref: Ref<HTMLTextAreaElement>;
  value: string;
  error: string | null;
  isLoading: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onInsertExample: (example: string) => void;
};

export function TranscriptInput({
  ref,
  value,
  error,
  isLoading,
  onChange,
  onSubmit,
  onClear,
  onInsertExample,
}: TranscriptInputProps) {
  // Пример, который ждет подтверждения замены текста. null — диалог закрыт.
  const [pendingExample, setPendingExample] = useState<TranscriptExample | null>(null);
  // После вставки примера фокус должен оказаться в поле, а не вернуться на кнопку меню или диалога.
  const shouldFocusTextarea = useRef(false);

  // Собственная ссылка на поле нужна размытию краев; ссылку от родителя тоже заполняем.
  const textareaNode = useRef<HTMLTextAreaElement | null>(null);
  const setTextareaRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      textareaNode.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Размытие пересчитывает края по событию scroll. Вставка текста его не вызывает,
  // поэтому после изменения текста просим пересчитать края явно.
  useEffect(() => {
    textareaNode.current?.dispatchEvent(new Event("scroll"));
  }, [value]);

  function focusTextareaAfterClose(event: Event) {
    if (!shouldFocusTextarea.current) return;
    shouldFocusTextarea.current = false;
    event.preventDefault();
    document.getElementById(TEXTAREA_ID)?.focus();
  }

  function insertExample(example: TranscriptExample) {
    shouldFocusTextarea.current = true;
    onInsertExample(example.text);
  }

  const isOverLimit = value.length > MAX_TRANSCRIPT_LENGTH;
  const hasText = value.length > 0;
  const describedBy = [error ? ERROR_ID : null, COUNTER_ID, PRIVACY_ID].filter(Boolean).join(" ");

  function handleExampleSelect(example: TranscriptExample) {
    // Пользовательский текст без подтверждения не перезаписываем. Другой пример — можно.
    if (value.trim() && !isExampleText(value)) {
      setPendingExample(example);
    } else {
      insertExample(example);
    }
  }

  return (
    <form
      noValidate
      aria-labelledby="transcript-heading"
      className="flex min-w-0 flex-col lg:sticky lg:top-0 lg:self-start"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex h-12 items-center justify-between gap-2 border-b px-4 sm:px-6">
        {/* Заголовок колонки одновременно служит label для поля ввода. */}
        <h2 id="transcript-heading" className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="font-mono text-xs text-muted-foreground tabular-nums">
            01
          </span>
          <Label htmlFor={TEXTAREA_ID} className="text-sm font-medium whitespace-nowrap">
            Расшифровка встречи
          </Label>
        </h2>
        <div className="-mr-2 flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={isLoading}>
              <Button type="button" variant="ghost">
                <FileText aria-hidden="true" />
                <span className="sm:hidden">Пример</span>
                <span className="max-sm:hidden">Вставить пример</span>
                <ChevronDown aria-hidden="true" className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64" onCloseAutoFocus={focusTextareaAfterClose}>
              {TRANSCRIPT_EXAMPLES.map((example) => (
                <DropdownMenuItem
                  key={example.id}
                  onSelect={() => handleExampleSelect(example)}
                  className="flex-col items-start gap-0.5 py-2"
                >
                  <span className="font-medium">{example.label}</span>
                  <span className="text-xs text-muted-foreground">{example.description}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {hasText && (
            <Button type="button" variant="ghost" disabled={isLoading} onClick={onClear}>
              <X aria-hidden="true" />
              {/* На телефоне остается только иконка, но название кнопки доступно скринридеру. */}
              <span className="max-sm:sr-only">Очистить</span>
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="relative">
          <Textarea
            ref={setTextareaRef}
            id={TEXTAREA_ID}
            // Без name: если нажать кнопку до загрузки JS, браузер не положит текст встречи в URL.
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Вставьте текст вашей встречи сюда…"
            // Во время обработки текст можно читать и выделять, но не менять.
            readOnly={isLoading}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            spellCheck
            className={cn(
              // Фиксированная высота и внутренний скролл: вставка длинного текста не двигает страницу.
              "h-[clamp(12rem,34vh,22rem)] resize-none lg:h-[22rem] overflow-y-auto [field-sizing:fixed]",
              "px-3.5 py-3 text-[15px] leading-6 md:text-[15px]",
              isLoading && "text-muted-foreground",
            )}
          />
          {/* Прогрессивное размытие у краев, за которыми есть еще текст. Исчезает, когда край достигнут. */}
          <ProgressiveBlur
            scrollRef={textareaNode}
            direction="auto"
            blur={6}
            layers={5}
            extent={16}
            className="inset-px overflow-hidden rounded-[calc(var(--radius-lg)-1px)]"
          />
        </div>

        <div className="flex min-h-5 items-start justify-between gap-4 text-[13px] leading-5">
          {error ? (
            <p id={ERROR_ID} className="flex items-start gap-1.5 text-destructive">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : (
            <span />
          )}
          <p
            id={COUNTER_ID}
            className={cn(
              "shrink-0 font-mono text-xs leading-5 tabular-nums text-muted-foreground",
              isOverLimit && "text-destructive",
            )}
          >
            <span className="sr-only">Символов: </span>
            {value.length.toLocaleString("ru-RU")} / {MAX_TRANSCRIPT_LENGTH.toLocaleString("ru-RU")}
          </p>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 px-4 pt-3 pb-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-6">
        <p id={PRIVACY_ID} className="text-xs leading-5 text-balance text-muted-foreground">
          Для формирования итогов текст передается языковой модели.
        </p>
        <Button
          type="submit"
          size="lg"
          disabled={isLoading}
          // Фиксированная ширина: при смене подписи на «Обрабатываем встречу…» ничего не сдвигается.
          // Во время загрузки кнопка остается контрастной, чтобы спиннер был заметен.
          className="group/submit relative isolate h-10 hover:bg-primary overflow-hidden px-4 text-sm shadow-[inset_0_1px_0_--theme(--color-white/.4),0_8px_24px_-12px_var(--color-primary)] disabled:opacity-75 max-sm:w-full sm:w-56"
          // Световое пятно следует за курсором: запоминаем его положение внутри кнопки.
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
            event.currentTarget.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
          }}
        >
          {/* Мягкий блик при наведении или фокусе с клавиатуры. По умолчанию — сверху по центру. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(100px_circle_at_var(--spot-x,50%)_var(--spot-y,0%),--theme(--color-white/.75),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover/submit:opacity-100 group-focus-visible/submit:opacity-100 group-disabled/submit:opacity-0"
          />
          {isLoading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          {isLoading ? "Обрабатываем встречу…" : "Сформировать итоги"}
        </Button>
      </div>

      <AlertDialog
        open={pendingExample !== null}
        onOpenChange={(open) => {
          if (!open) setPendingExample(null);
        }}
      >
        <AlertDialogContent onCloseAutoFocus={focusTextareaAfterClose}>
          <AlertDialogHeader>
            <AlertDialogTitle>Заменить текст примером?</AlertDialogTitle>
            <AlertDialogDescription>
              Текущая расшифровка в поле будет заменена. Это действие нельзя отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingExample) insertExample(pendingExample);
              }}
            >
              Заменить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
