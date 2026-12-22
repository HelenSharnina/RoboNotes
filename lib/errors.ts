/**
 * Коды ошибок API и сообщения для пользователя.
 * Модуль общий для клиента и сервера: в нем нет секретов и серверных зависимостей.
 */

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "INPUT_TOO_LONG"
  | "CONFIGURATION_ERROR"
  | "RATE_LIMITED"
  | "REQUEST_TIMEOUT"
  | "PROVIDER_UNAVAILABLE"
  | "INVALID_MODEL_RESPONSE"
  | "NETWORK_ERROR"
  | "INTERNAL_ERROR";

type ErrorInfo = {
  /** HTTP-статус, с которым сервер возвращает ошибку. */
  status: number;
  message: string;
  /** Есть ли смысл просто повторить тот же запрос. */
  retryable: boolean;
};

export const ERRORS: Record<ErrorCode, ErrorInfo> = {
  VALIDATION_ERROR: {
    status: 400,
    message: "Введите текст встречи.",
    retryable: false,
  },
  INPUT_TOO_LONG: {
    status: 413,
    message: "Расшифровка слишком длинная. Сократите текст и попробуйте снова.",
    retryable: false,
  },
  CONFIGURATION_ERROR: {
    status: 500,
    message: "Сервис обработки не настроен. Обратитесь к администратору.",
    retryable: false,
  },
  RATE_LIMITED: {
    status: 429,
    message: "Сервис временно перегружен. Попробуйте немного позже.",
    retryable: true,
  },
  REQUEST_TIMEOUT: {
    status: 504,
    message: "Обработка заняла слишком много времени. Попробуйте еще раз.",
    retryable: true,
  },
  PROVIDER_UNAVAILABLE: {
    status: 503,
    message: "Не удалось связаться с сервисом обработки. Проверьте подключение к интернету и попробуйте еще раз.",
    retryable: true,
  },
  INVALID_MODEL_RESPONSE: {
    status: 502,
    message: "Не удалось сформировать итоги встречи. Попробуйте еще раз.",
    retryable: true,
  },
  // Сервер этот код не возвращает: его выставляет клиент, если fetch не дошел до сервера.
  NETWORK_ERROR: {
    status: 0,
    message:
      "Не удалось подключиться к серверу. Проверьте интернет-соединение и попробуйте снова.",
    retryable: true,
  },
  INTERNAL_ERROR: {
    status: 500,
    message: "Не удалось обработать встречу. Попробуйте еще раз.",
    retryable: true,
  },
};

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && Object.hasOwn(ERRORS, value);
}

/** Ошибка приложения с известным кодом. Внутренние детали хранятся в cause и не уходят клиенту. */
export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message = ERRORS[code].message, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AppError";
    this.code = code;
  }

  get retryable(): boolean {
    return ERRORS[this.code].retryable;
  }
}
