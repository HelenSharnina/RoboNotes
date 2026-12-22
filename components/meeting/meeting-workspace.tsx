"use client";

import { useRef, useState } from "react";

import { requestSummary } from "@/lib/api-client";
import { AppError } from "@/lib/errors";
import { validateSummarizeRequest, type MeetingResult } from "@/lib/schemas";

import { MeetingResultPanel } from "./meeting-result";
import { TranscriptInput } from "./transcript-input";

/**
 * Состояние запроса — один discriminated union вместо набора boolean-флагов:
 * невозможно одновременно оказаться в loading и error.
 * В success храним текст, по которому получен результат, чтобы понять, устарел ли он.
 */
export type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; result: MeetingResult; transcript: string }
  | { status: "error"; message: string; retryable: boolean };

export function MeetingWorkspace() {
  const [transcript, setTranscript] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [requestState, setRequestState] = useState<RequestState>({ status: "idle" });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  // Синхронная защита от двойного клика: state обновится только после перерисовки,
  // а ref — сразу, поэтому второй запрос не уйдет даже при очень быстрых нажатиях.
  const isRequestInFlight = useRef(false);

  const isLoading = requestState.status === "loading";
  const isStale = requestState.status === "success" && requestState.transcript !== transcript;

  function handleTranscriptChange(value: string) {
    setTranscript(value);
    if (validationError && validateSummarizeRequest({ transcript: value }).ok) {
      setValidationError(null);
    }
  }

  async function handleSubmit() {
    if (isRequestInFlight.current) return;

    const validation = validateSummarizeRequest({ transcript });
    if (!validation.ok) {
      // Запрос на сервер не отправляем: объясняем ошибку и возвращаем фокус в поле.
      setValidationError(validation.message);
      textareaRef.current?.focus();
      return;
    }

    isRequestInFlight.current = true;
    const submittedTranscript = transcript;
    setValidationError(null);
    setRequestState({ status: "loading" });
    scrollToResultOnMobile(resultRef.current);

    try {
      const result = await requestSummary(submittedTranscript);
      setRequestState({ status: "success", result, transcript: submittedTranscript });
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError("INTERNAL_ERROR");
      setRequestState({ status: "error", message: appError.message, retryable: appError.retryable });
    } finally {
      isRequestInFlight.current = false;
    }
  }

  function handleClear() {
    setTranscript("");
    setValidationError(null);
    setRequestState({ status: "idle" });
    textareaRef.current?.focus();
  }

  function handleInsertExample(example: string) {
    handleTranscriptChange(example);
    textareaRef.current?.focus();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]">
      <TranscriptInput
        ref={textareaRef}
        value={transcript}
        error={validationError}
        isLoading={isLoading}
        onChange={handleTranscriptChange}
        onSubmit={handleSubmit}
        onClear={handleClear}
        onInsertExample={handleInsertExample}
      />
      <MeetingResultPanel
        ref={resultRef}
        state={requestState}
        isStale={isStale}
        onRetry={handleSubmit}
      />
    </div>
  );
}

/**
 * На узких экранах результат находится под полем ввода. Прокручиваем к нему сразу
 * после нажатия кнопки — это ожидаемая реакция на действие, а не неожиданный скачок.
 */
function scrollToResultOnMobile(element: HTMLElement | null) {
  if (!element || window.matchMedia("(min-width: 1024px)").matches) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}
