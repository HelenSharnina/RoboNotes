import "server-only";

import OpenAI from "openai";

import { OPENAI_TIMEOUT_MS } from "./constants";
import { AppError } from "./errors";

/**
 * Создает клиент OpenAI из переменных окружения.
 * `server-only` не дает случайно импортировать модуль в клиентский компонент,
 * поэтому ключ физически не может попасть в браузерный бандл.
 */
export function getOpenAIConfig(): { client: OpenAI; model: string } {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();

  if (!apiKey || !model) {
    throw new AppError("CONFIGURATION_ERROR", undefined, {
      cause: new Error("OPENAI_API_KEY or OPENAI_MODEL is not set"),
    });
  }

  // Необязательный адрес OpenAI-совместимого API (например, OpenRouter).
  // Если не задан, SDK обращается напрямую к api.openai.com.
  const baseURL = process.env.OPENAI_BASE_URL?.trim() || undefined;

  const client = new OpenAI({
    apiKey,
    baseURL,
    timeout: OPENAI_TIMEOUT_MS,
    // Без автоматических повторов: иначе пользователь мог бы ждать в несколько раз дольше таймаута.
    maxRetries: 0,
  });

  return { client, model };
}
