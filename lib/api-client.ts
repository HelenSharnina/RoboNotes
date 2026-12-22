import { CLIENT_TIMEOUT_MS } from "./constants";
import { AppError, isErrorCode } from "./errors";
import { apiErrorSchema, meetingResultSchema, type MeetingResult } from "./schemas";

/**
 * Отправляет расшифровку на наш сервер. При любой проблеме бросает AppError
 * с понятным пользователю сообщением.
 */
export async function requestSummary(transcript: string): Promise<MeetingResult> {
  let response: Response;
  try {
    response = await fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
      // Браузер сам оборвет запрос, если сервер не ответил за отведенное время.
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new AppError("REQUEST_TIMEOUT");
    }
    throw new AppError("NETWORK_ERROR");
  }

  const body: unknown = await response.json().catch(() => null);

  // fetch не бросает исключение на 4xx/5xx — статус нужно проверять самостоятельно.
  if (!response.ok) {
    throw toClientError(response.status, body);
  }

  // Проверяем ответ сервера той же Zod-схемой, чтобы не отрисовать неожиданные данные.
  const result = meetingResultSchema.safeParse(body);
  if (!result.success) {
    throw new AppError("INVALID_MODEL_RESPONSE");
  }
  return result.data;
}

function toClientError(status: number, body: unknown): AppError {
  const parsed = apiErrorSchema.safeParse(body);
  if (parsed.success && isErrorCode(parsed.data.error.code)) {
    return new AppError(parsed.data.error.code, parsed.data.error.message);
  }

  // Ответ пришел не от нашего API (например, прокси или платформа вернули HTML).
  if (status === 429) return new AppError("RATE_LIMITED");
  if (status === 504) return new AppError("REQUEST_TIMEOUT");
  if (status === 502 || status === 503) return new AppError("PROVIDER_UNAVAILABLE");
  return new AppError("INTERNAL_ERROR");
}
