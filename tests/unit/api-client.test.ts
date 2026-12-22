import { afterEach, describe, expect, it, vi } from "vitest";

import { requestSummary } from "@/lib/api-client";
import { ERRORS } from "@/lib/errors";

function mockFetch(implementation: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(implementation));
}

function json(body: unknown, status = 200) {
  return Promise.resolve(Response.json(body, { status }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requestSummary", () => {
  it("возвращает проверенный результат", async () => {
    const body = { summary: "Итоги", tasks: [{ title: "Задача", assignee: null, deadline: null }] };
    mockFetch(() => json(body));
    await expect(requestSummary("текст")).resolves.toEqual(body);
  });

  it("отправляет POST с JSON-телом", async () => {
    mockFetch(() => json({ summary: "Итоги", tasks: [] }));
    await requestSummary("Аня подготовит макет.");

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe("/api/summarize");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ transcript: "Аня подготовит макет." }));
  });

  it("показывает сообщение сервера при HTTP-ошибке (fetch сам ее не бросает)", async () => {
    mockFetch(() => json({ error: { code: "RATE_LIMITED", message: ERRORS.RATE_LIMITED.message } }, 429));
    await expect(requestSummary("текст")).rejects.toMatchObject({ code: "RATE_LIMITED", retryable: true });
  });

  it("обрабатывает ответ не в формате API (например, HTML от прокси)", async () => {
    mockFetch(() => Promise.resolve(new Response("<html>Bad gateway</html>", { status: 502 })));
    await expect(requestSummary("текст")).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
  });

  it("неизвестная 500 → общая понятная ошибка", async () => {
    mockFetch(() => Promise.resolve(new Response("oops", { status: 500 })));
    await expect(requestSummary("текст")).rejects.toMatchObject({
      code: "INTERNAL_ERROR",
      message: ERRORS.INTERNAL_ERROR.message,
    });
  });

  it("сеть недоступна → NETWORK_ERROR", async () => {
    mockFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(requestSummary("текст")).rejects.toMatchObject({ code: "NETWORK_ERROR", retryable: true });
  });

  it("истек таймаут браузера → REQUEST_TIMEOUT", async () => {
    mockFetch(() => Promise.reject(new DOMException("signal timed out", "TimeoutError")));
    await expect(requestSummary("текст")).rejects.toMatchObject({ code: "REQUEST_TIMEOUT" });
  });

  it("не отрисовывает успешный ответ неожиданной формы", async () => {
    mockFetch(() => json({ summary: "Итоги", tasks: [{ title: "Задача" }] }));
    await expect(requestSummary("текст")).rejects.toMatchObject({ code: "INVALID_MODEL_RESPONSE" });
  });
});
