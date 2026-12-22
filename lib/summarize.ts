import "server-only";

import {
  APIConnectionError,
  APIConnectionTimeoutError,
  AuthenticationError,
  InternalServerError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitError,
} from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { ZodError } from "zod";

import { MIN_RETRY_BUDGET_MS, MODEL_ATTEMPTS, OPENAI_TIMEOUT_MS } from "./constants";
import { AppError } from "./errors";
import { getOpenAIConfig } from "./openai";
import { RESPONSE_FORMAT_PROMPT, SYSTEM_PROMPT } from "./prompts";
import { meetingResultSchema, type MeetingResult } from "./schemas";

type OpenAIClient = ReturnType<typeof getOpenAIConfig>["client"];

/**
 * Отправляет расшифровку модели и возвращает проверенный структурированный результат.
 * Если ответ модели не удалось разобрать, один раз повторяет запрос в пределах общего бюджета времени.
 */
export async function summarizeTranscript(transcript: string): Promise<MeetingResult> {
  const { client, model } = getOpenAIConfig();
  const deadline = Date.now() + OPENAI_TIMEOUT_MS;

  let lastError: AppError | undefined;
  for (let attempt = 1; attempt <= MODEL_ATTEMPTS; attempt++) {
    const remaining = deadline - Date.now();
    if (attempt > 1 && remaining < MIN_RETRY_BUDGET_MS) break;

    try {
      return await requestMeetingResult(client, model, transcript, remaining);
    } catch (error) {
      const appError = toAppError(error);
      // Сетевые ошибки, лимиты и ошибки настройки повтор не исправит.
      if (appError.code !== "INVALID_MODEL_RESPONSE") throw appError;
      lastError = appError;
    }
  }

  throw lastError ?? invalidResponse("no attempts left");
}

async function requestMeetingResult(
  client: OpenAIClient,
  model: string,
  transcript: string,
  timeout: number,
): Promise<MeetingResult> {
  const response = await client.responses.create(
    {
      model,
      input: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "system", content: RESPONSE_FORMAT_PROMPT },
        // Расшифровка — отдельное сообщение пользователя, а не часть системных инструкций.
        { role: "user", content: transcript },
      ],
      // Structured Outputs: у OpenAI гарантирует структуру ответа. Некоторые совместимые
      // провайдеры этот параметр игнорируют, поэтому ниже ответ все равно разбирается и проверяется.
      text: { format: zodTextFormat(meetingResultSchema, "meeting_result") },
    },
    { timeout },
  );

  if (response.status === "incomplete") {
    throw invalidResponse(`incomplete: ${response.incomplete_details?.reason ?? "unknown"}`);
  }

  const hasRefusal = response.output.some(
    (item) => item.type === "message" && item.content.some((part) => part.type === "refusal"),
  );
  if (hasRefusal) {
    throw invalidResponse("model refused");
  }

  const parsed = meetingResultSchema.safeParse(extractJson(response.output_text ?? ""));
  if (!parsed.success) {
    throw invalidResponse("output does not match schema");
  }

  return normalizeMeetingResult(parsed.data);
}

/**
 * Достает JSON-объект из текста ответа модели. Обычно это чистый JSON, но без поддержки
 * Structured Outputs модель может обернуть его в ```json или добавить текст вокруг.
 */
export function extractJson(text: string): unknown {
  const candidates = [text.trim()];

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fenced) candidates.push(fenced[1].trim());

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) candidates.push(text.slice(start, end + 1));

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Пробуем следующий вариант.
    }
  }

  throw invalidResponse("output is not JSON");
}

/**
 * Убирает лишние пробелы, превращает пустые строки в null и отбрасывает задачи без названия.
 * Пустое резюме считаем некорректным ответом модели.
 */
export function normalizeMeetingResult(result: MeetingResult): MeetingResult {
  const summary = result.summary.trim();
  if (!summary) {
    throw invalidResponse("empty summary");
  }

  const tasks = result.tasks
    .map((task) => ({
      title: task.title.trim(),
      assignee: emptyToNull(task.assignee),
      deadline: emptyToNull(task.deadline),
    }))
    .filter((task) => task.title.length > 0);

  return { summary, tasks };
}

/** Пустая строка или строка "null" вместо значения null означает, что поле не названо. */
function emptyToNull(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.toLowerCase() !== "null" ? trimmed : null;
}

/** Имя причины, текст которой мы формируем сами и потому можем безопасно логировать. */
export const MODEL_RESPONSE_ERROR = "ModelResponseError";

function invalidResponse(reason: string): AppError {
  const cause = new Error(reason);
  cause.name = MODEL_RESPONSE_ERROR;
  return new AppError("INVALID_MODEL_RESPONSE", undefined, { cause });
}

/** Переводит ошибки OpenAI SDK в коды приложения. Сообщения SDK пользователю не показываются. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // Порядок важен: таймаут — частный случай ошибки соединения.
  if (error instanceof APIConnectionTimeoutError) {
    return new AppError("REQUEST_TIMEOUT", undefined, { cause: error });
  }
  if (error instanceof APIConnectionError) {
    return new AppError("PROVIDER_UNAVAILABLE", undefined, { cause: error });
  }
  if (error instanceof RateLimitError) {
    return new AppError("RATE_LIMITED", undefined, { cause: error });
  }
  if (
    error instanceof AuthenticationError ||
    error instanceof PermissionDeniedError ||
    error instanceof NotFoundError
  ) {
    // Неверный ключ, нет доступа или неверно указана модель в OPENAI_MODEL.
    return new AppError("CONFIGURATION_ERROR", undefined, { cause: error });
  }
  if (error instanceof InternalServerError) {
    return new AppError("PROVIDER_UNAVAILABLE", undefined, { cause: error });
  }
  if (error instanceof SyntaxError || error instanceof ZodError) {
    // SDK не смог разобрать JSON модели или он не прошел проверку схемы.
    return new AppError("INVALID_MODEL_RESPONSE", undefined, { cause: error });
  }

  return new AppError("INTERNAL_ERROR", undefined, { cause: error });
}
