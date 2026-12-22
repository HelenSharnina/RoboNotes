import type { Page, Route } from "@playwright/test";

export const EXAMPLE =
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

export const EXAMPLE_RESULT = {
  summary: "Команда договорилась выпустить первую версию в пятницу.",
  tasks: [
    { title: "Подготовить макет", assignee: "Аня", deadline: null },
    { title: "Проверить форму", assignee: "Борис", deadline: null },
  ],
};

type MockReply = { status?: number; body: unknown; delayMs?: number } | "abort";

/**
 * Перехватывает POST /api/summarize в браузере. Ответы выдаются по очереди
 * (последний повторяется), счетчик показывает, сколько запросов реально ушло.
 */
export async function mockSummarize(page: Page, ...replies: MockReply[]) {
  const calls: string[] = [];

  await page.route("**/api/summarize", async (route: Route) => {
    calls.push(route.request().postDataJSON().transcript);
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)];

    if (reply === "abort") {
      await route.abort("internetdisconnected");
      return;
    }
    if (reply.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
    }
    await route.fulfill({ status: reply.status ?? 200, json: reply.body });
  });

  return calls;
}

export function apiError(code: string, message: string) {
  return { error: { code, message } };
}

export async function openApp(page: Page) {
  await page.goto("/");
  // Ждем гидратации: до нее кнопка — обычная HTML-форма без нашей логики.
  // React при гидратации добавляет DOM-узлам служебные свойства __reactProps$….
  await page.waitForFunction(() => {
    const form = document.querySelector("form");
    return !!form && Object.keys(form).some((key) => key.startsWith("__reactProps"));
  });
}

/**
 * Вставляет пример через меню «Вставить пример». На телефоне кнопка подписана «Пример»,
 * поэтому ищем ее по началу названия.
 */
export async function chooseExample(page: Page, label: "Короткий" | "Подробный") {
  await page.getByRole("button", { name: /пример/i }).click();
  await page.getByRole("menuitem", { name: new RegExp(`^${label}`) }).click();
}
