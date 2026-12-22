import { MAX_TRANSCRIPT_LENGTH } from "@/lib/constants";
import { AppError, ERRORS, type ErrorCode } from "@/lib/errors";
import { validateSummarizeRequest, type ApiErrorBody } from "@/lib/schemas";
import { MODEL_RESPONSE_ERROR, summarizeTranscript } from "@/lib/summarize";

// Запас сверху к таймауту OpenAI (60 с), чтобы платформа не оборвала функцию раньше.
export const maxDuration = 75;

// Грубый предохранитель до разбора JSON: тело заметно больше лимита расшифровки не читаем целиком в Zod.
const MAX_BODY_LENGTH = MAX_TRANSCRIPT_LENGTH * 2 + 1_000;

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_LENGTH) {
      return errorResponse("INPUT_TOO_LONG");
    }
    body = JSON.parse(rawBody);
  } catch {
    return errorResponse("VALIDATION_ERROR", "Тело запроса должно быть корректным JSON.");
  }

  // Серверная проверка обязательна: к API можно обратиться в обход интерфейса.
  const validation = validateSummarizeRequest(body);
  if (!validation.ok) {
    return errorResponse(validation.code, validation.message);
  }

  try {
    const result = await summarizeTranscript(validation.data.transcript);
    return Response.json(result);
  } catch (error) {
    const appError = error instanceof AppError ? error : new AppError("INTERNAL_ERROR", undefined, { cause: error });
    logError(appError);
    return errorResponse(appError.code);
  }
}

function errorResponse(code: ErrorCode, message = ERRORS[code].message): Response {
  const body: ApiErrorBody = { error: { code, message } };
  return Response.json(body, { status: ERRORS[code].status });
}

/**
 * Логируем только код, тип причины и HTTP-статус провайдера. Текст ошибки не пишем:
 * например, SyntaxError от JSON.parse может содержать фрагмент ответа модели, а значит и встречи.
 */
function logError(error: AppError): void {
  const cause = error.cause;
  const details =
    cause instanceof Error
      ? {
          name: cause.name,
          status: "status" in cause ? cause.status : undefined,
          // Причины вида «model refused» формируем мы сами — в них нет пользовательских данных.
          reason: cause.name === MODEL_RESPONSE_ERROR ? cause.message : undefined,
          // Системный код сетевой ошибки (ENOTFOUND, ECONNRESET, UND_ERR_SOCKET…) — без текста встречи.
          network: networkErrorCode(cause),
        }
      : undefined;
  console.error(`[api/summarize] ${error.code}`, details);
}

/** Достает системный код из цепочки причин ошибки соединения, например ENOTFOUND или ECONNRESET. */
function networkErrorCode(error: Error): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = current.cause;
  }
  return undefined;
}
