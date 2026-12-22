import {
  APIConnectionError,
  APIConnectionTimeoutError,
  AuthenticationError,
  BadRequestError,
  InternalServerError,
  NotFoundError,
  RateLimitError,
} from "openai";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppError, ERRORS } from "@/lib/errors";
import { getOpenAIConfig } from "@/lib/openai";
import { extractJson, normalizeMeetingResult, toAppError } from "@/lib/summarize";

const headers = new Headers();

describe("toAppError: ошибки OpenAI SDK → коды приложения", () => {
  it.each([
    ["таймаут", new APIConnectionTimeoutError(), "REQUEST_TIMEOUT"],
    ["нет соединения", new APIConnectionError({ message: "fetch failed" }), "PROVIDER_UNAVAILABLE"],
    ["429", new RateLimitError(429, undefined, "Rate limit", headers), "RATE_LIMITED"],
    ["500 у провайдера", new InternalServerError(500, undefined, "Server error", headers), "PROVIDER_UNAVAILABLE"],
    ["неверный ключ", new AuthenticationError(401, undefined, "Bad key", headers), "CONFIGURATION_ERROR"],
    ["неизвестная модель", new NotFoundError(404, undefined, "No such model", headers), "CONFIGURATION_ERROR"],
    ["невалидный JSON от модели", new SyntaxError("Unexpected token"), "INVALID_MODEL_RESPONSE"],
    ["неожиданная 400", new BadRequestError(400, undefined, "Bad request", headers), "INTERNAL_ERROR"],
    ["что-то непонятное", new Error("boom"), "INTERNAL_ERROR"],
  ] as const)("%s → %s", (_, error, code) => {
    const appError = toAppError(error);
    expect(appError.code).toBe(code);
    // Пользователь видит только наше сообщение, а не текст SDK.
    expect(appError.message).toBe(ERRORS[code].message);
  });

  it("AppError пропускается без изменений", () => {
    const original = new AppError("RATE_LIMITED");
    expect(toAppError(original)).toBe(original);
  });
});

describe("normalizeMeetingResult", () => {
  it("превращает пустые строки в null и убирает пробелы", () => {
    expect(
      normalizeMeetingResult({
        summary: "  Итоги  ",
        tasks: [{ title: " Подготовить макет ", assignee: "  ", deadline: "" }],
      }),
    ).toEqual({ summary: "Итоги", tasks: [{ title: "Подготовить макет", assignee: null, deadline: null }] });
  });

  it("отбрасывает задачи без названия", () => {
    const result = normalizeMeetingResult({
      summary: "Итоги",
      tasks: [{ title: "  ", assignee: "Аня", deadline: null }],
    });
    expect(result.tasks).toEqual([]);
  });

  it("считает пустое резюме некорректным ответом", () => {
    expect(() => normalizeMeetingResult({ summary: "   ", tasks: [] })).toThrow(
      expect.objectContaining({ code: "INVALID_MODEL_RESPONSE" }),
    );
  });
});

describe("extractJson", () => {
  const value = { summary: "Итоги", tasks: [] };

  it.each([
    ["чистый JSON", JSON.stringify(value)],
    ["JSON с пробелами вокруг", `\n  ${JSON.stringify(value)}  \n`],
    ["блок ```json", "```json\n" + JSON.stringify(value) + "\n```"],
    ["текст до и после", `Результат: ${JSON.stringify(value)} — готово.`],
  ])("%s", (_, text) => {
    expect(extractJson(text)).toEqual(value);
  });

  it.each([["Markdown", "### Резюме\n- пункт"], ["пустая строка", ""], ["оборванный JSON", '{"summary": "Ит']])(
    "%s → INVALID_MODEL_RESPONSE",
    (_, text) => {
      expect(() => extractJson(text)).toThrow(AppError);
      try {
        extractJson(text);
      } catch (error) {
        expect((error as AppError).code).toBe("INVALID_MODEL_RESPONSE");
      }
    },
  );
});

describe("getOpenAIConfig", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["нет ключа", { OPENAI_API_KEY: "", OPENAI_MODEL: "gpt-6.2-sol" }],
    ["нет модели", { OPENAI_API_KEY: "sk-test", OPENAI_MODEL: "" }],
  ])("%s → CONFIGURATION_ERROR", (_, env) => {
    vi.stubEnv("OPENAI_API_KEY", env.OPENAI_API_KEY);
    vi.stubEnv("OPENAI_MODEL", env.OPENAI_MODEL);
    expect(() => getOpenAIConfig()).toThrow(expect.objectContaining({ code: "CONFIGURATION_ERROR" }));
  });

  it("берет модель из OPENAI_MODEL и по умолчанию обращается к OpenAI", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.stubEnv("OPENAI_MODEL", "gpt-6.2-sol");
    vi.stubEnv("OPENAI_BASE_URL", "");
    const { client, model } = getOpenAIConfig();
    expect(model).toBe("gpt-6.2-sol");
    expect(client.baseURL).toBe("https://api.openai.com/v1");
  });

  it("использует OPENAI_BASE_URL для OpenAI-совместимого провайдера", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.stubEnv("OPENAI_MODEL", "deepseek/deepseek-v4-flash");
    vi.stubEnv("OPENAI_BASE_URL", "https://openrouter.ai/api/v1");
    expect(getOpenAIConfig().client.baseURL).toBe("https://openrouter.ai/api/v1");
  });
});
