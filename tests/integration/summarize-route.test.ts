import { APIConnectionTimeoutError, InternalServerError, RateLimitError } from "openai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/summarize/route";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/constants";
import { RESPONSE_FORMAT_PROMPT, SYSTEM_PROMPT } from "@/lib/prompts";

/**
 * Интеграционный тест Route Handler: настоящие валидация, обработка ответа и ошибок,
 * подменен только сетевой вызов OpenAI (responses.create).
 */
const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@/lib/openai", () => ({
  getOpenAIConfig: () => ({ client: { responses: { create } }, model: "test-model" }),
}));

const EXAMPLE = "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

const EXAMPLE_RESULT = {
  summary: "Команда договорилась выпустить первую версию в пятницу.",
  tasks: [
    { title: "Подготовить макет", assignee: "Аня", deadline: null },
    { title: "Проверить форму", assignee: "Борис", deadline: null },
  ],
};

/** Ответ в том виде, в котором его возвращает SDK после responses.create. */
function textResponse(text: string, overrides: Record<string, unknown> = {}) {
  return {
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text }] }],
    output_text: text,
    ...overrides,
  };
}

function modelResponse(parsed: unknown, overrides: Record<string, unknown> = {}) {
  return textResponse(parsed === null ? "" : JSON.stringify(parsed), overrides);
}

const MARKDOWN_ANSWER = "### Резюме\n- Аня подготовит макет.\n\n### Задачи\n| Ответственный | Задача |\n|---|---|\n| Аня | Макет |";

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  create.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/summarize — успешная обработка", () => {
  it("возвращает 200 и результат модели", async () => {
    create.mockResolvedValue(modelResponse(EXAMPLE_RESULT));

    const response = await post({ transcript: EXAMPLE });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(EXAMPLE_RESULT);
  });

  it("передает системный промпт и расшифровку отдельными сообщениями", async () => {
    create.mockResolvedValue(modelResponse(EXAMPLE_RESULT));
    await post({ transcript: EXAMPLE });

    const request = create.mock.calls[0][0];
    expect(request.model).toBe("test-model");
    expect(request.input).toEqual([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "system", content: RESPONSE_FORMAT_PROMPT },
      { role: "user", content: EXAMPLE },
    ]);
    expect(request.text.format.type).toBe("json_schema");
    expect(request.text.format.strict).toBe(true);
  });

  it("пустой список задач — это успешный ответ", async () => {
    create.mockResolvedValue(modelResponse({ summary: "Обсудили квартал.", tasks: [] }));
    const response = await post({ transcript: "Обсудили результаты квартала." });
    expect(response.status).toBe(200);
    expect((await response.json()).tasks).toEqual([]);
  });

  it("разбирает JSON, обернутый в ```json и текст вокруг", async () => {
    create.mockResolvedValue(
      textResponse("Вот результат:\n```json\n" + JSON.stringify(EXAMPLE_RESULT) + "\n```\nГотово."),
    );
    const response = await post({ transcript: EXAMPLE });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(EXAMPLE_RESULT);
  });

  it("превращает строку \"null\" в null", async () => {
    create.mockResolvedValue(
      modelResponse({ summary: "Итоги.", tasks: [{ title: "Подготовить макет", assignee: "Аня", deadline: "null" }] }),
    );
    const response = await post({ transcript: EXAMPLE });
    expect((await response.json()).tasks[0].deadline).toBeNull();
  });

  it("повторяет запрос один раз, если ответ модели не разобрался", async () => {
    create.mockResolvedValueOnce(textResponse(MARKDOWN_ANSWER)).mockResolvedValueOnce(modelResponse(EXAMPLE_RESULT));

    const response = await post({ transcript: EXAMPLE });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(EXAMPLE_RESULT);
    expect(create).toHaveBeenCalledTimes(2);
  });
});

describe("POST /api/summarize — некорректный запрос, модель не вызывается", () => {
  it.each([
    ["пустая строка", { transcript: "" }, 400, "VALIDATION_ERROR"],
    ["только пробелы", { transcript: " \n\t " }, 400, "VALIDATION_ERROR"],
    ["нет transcript", {}, 400, "VALIDATION_ERROR"],
    ["число вместо строки", { transcript: 123 }, 400, "VALIDATION_ERROR"],
    ["некорректный JSON", "{transcript:", 400, "VALIDATION_ERROR"],
    ["превышен лимит", { transcript: "а".repeat(MAX_TRANSCRIPT_LENGTH + 1) }, 413, "INPUT_TOO_LONG"],
    ["огромное тело", { transcript: "а".repeat(MAX_TRANSCRIPT_LENGTH * 3) }, 413, "INPUT_TOO_LONG"],
  ])("%s → %i %s", async (_, body, status, code) => {
    const response = await post(body);

    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
    expect(create).not.toHaveBeenCalled();
  });
});

describe("POST /api/summarize — ошибки провайдера и ответа модели", () => {
  it.each([
    ["таймаут", new APIConnectionTimeoutError(), 504, "REQUEST_TIMEOUT"],
    ["лимит запросов", new RateLimitError(429, undefined, "Rate limit reached for sk-secret", new Headers()), 429, "RATE_LIMITED"],
    ["сбой провайдера", new InternalServerError(500, undefined, "Internal error", new Headers()), 503, "PROVIDER_UNAVAILABLE"],
    ["неожиданная ошибка", new Error("boom"), 500, "INTERNAL_ERROR"],
  ])("%s → %i %s", async (_, error, status, code) => {
    create.mockRejectedValue(error);

    const response = await post({ transcript: EXAMPLE });
    const body = await response.json();

    expect(response.status).toBe(status);
    expect(body.error.code).toBe(code);
    // Внутренние сообщения SDK и stack trace клиенту не уходят.
    expect(JSON.stringify(body)).not.toMatch(/sk-secret|Rate limit reached|Internal error|boom|at /);
  });

  it.each([
    ["ответ оборван (incomplete)", modelResponse(null, { status: "incomplete", incomplete_details: { reason: "max_output_tokens" } })],
    [
      "отказ модели",
      {
        status: "completed",
        output: [{ type: "message", content: [{ type: "refusal", refusal: "I can't help with that" }] }],
        output_text: "",
      },
    ],
    ["пустой ответ", modelResponse(null)],
    ["Markdown вместо JSON", textResponse(MARKDOWN_ANSWER)],
    ["не соответствует схеме", modelResponse({ summary: "Итоги", tasks: [{ title: "Задача" }] })],
    ["пустое резюме", modelResponse({ summary: "  ", tasks: [] })],
  ])("%s → 502 INVALID_MODEL_RESPONSE", async (_, response) => {
    create.mockResolvedValue(response);

    const result = await post({ transcript: EXAMPLE });

    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({
      error: { code: "INVALID_MODEL_RESPONSE", message: "Не удалось сформировать итоги встречи. Попробуйте еще раз." },
    });
  });

  it("после двух неразборчивых ответов возвращает 502 и больше не повторяет", async () => {
    create.mockResolvedValue(textResponse(MARKDOWN_ANSWER));

    const response = await post({ transcript: EXAMPLE });

    expect(response.status).toBe(502);
    expect((await response.json()).error.code).toBe("INVALID_MODEL_RESPONSE");
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("не повторяет запрос при лимите провайдера", async () => {
    create.mockRejectedValue(new RateLimitError(429, undefined, "Rate limit", new Headers()));
    const response = await post({ transcript: EXAMPLE });
    expect(response.status).toBe(429);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("не логирует текст встречи", async () => {
    create.mockRejectedValue(new Error("boom"));
    await post({ transcript: EXAMPLE });

    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain("Аня");
  });
});
