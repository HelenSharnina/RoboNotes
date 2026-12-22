import { expect, test } from "@playwright/test";

import { apiError, chooseExample, EXAMPLE, EXAMPLE_RESULT, mockSummarize, openApp } from "./helpers";

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

const transcriptField = (page: import("@playwright/test").Page) =>
  page.getByRole("textbox", { name: "Расшифровка встречи" });
const submitButton = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /Сформировать итоги|Обрабатываем встречу/ });
const resultRegion = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Результат" });

test("основной сценарий: пример → загрузка → резюме и задачи без выдуманных сроков", async ({ page }) => {
  const calls = await mockSummarize(page, { body: EXAMPLE_RESULT, delayMs: 800 });

  await expect(resultRegion(page).getByText("Здесь появятся итоги встречи")).toBeVisible();
  await chooseExample(page, "Короткий");
  await expect(transcriptField(page)).toHaveValue(EXAMPLE);

  await submitButton(page).click();

  // Загрузка: кнопка заблокирована и подписана, поле только для чтения, область помечена aria-busy.
  await expect(page.getByRole("button", { name: "Обрабатываем встречу…" })).toBeDisabled();
  await expect(transcriptField(page)).toHaveAttribute("readonly", "");
  await expect(resultRegion(page)).toHaveAttribute("aria-busy", "true");

  await expect(resultRegion(page).getByText(EXAMPLE_RESULT.summary)).toBeVisible();
  const tasks = resultRegion(page).getByRole("listitem");
  await expect(tasks).toHaveCount(2);
  await expect(tasks.nth(0)).toContainText("Подготовить макет");
  await expect(tasks.nth(0)).toContainText("Аня");
  await expect(tasks.nth(1)).toContainText("Борис");
  // У задач нет сроков — пятница относится к релизу, а не к задачам.
  await expect(resultRegion(page).getByText("Срок")).toHaveCount(0);
  await expect(resultRegion(page)).not.toContainText("null");

  await expect(transcriptField(page)).toHaveValue(EXAMPLE);
  await expect(submitButton(page)).toBeEnabled();
  expect(calls).toEqual([EXAMPLE]);
});

test("пустое поле: ошибка, фокус в поле, запрос не отправляется", async ({ page }) => {
  const calls = await mockSummarize(page, { body: EXAMPLE_RESULT });

  await submitButton(page).click();

  const field = transcriptField(page);
  await expect(page.getByText("Введите текст встречи.")).toBeVisible();
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAttribute("aria-describedby", /transcript-error/);

  // Ошибка исчезает после ввода корректного текста.
  await field.fill("Иван подготовит отчет.");
  await expect(page.getByText("Введите текст встречи.")).toHaveCount(0);
  await expect(field).not.toHaveAttribute("aria-invalid", "true");
  expect(calls).toHaveLength(0);
});

test("только пробелы, табуляция и переносы строк не отправляются", async ({ page }) => {
  const calls = await mockSummarize(page, { body: EXAMPLE_RESULT });

  await transcriptField(page).fill("   \t\n\n   ");
  await submitButton(page).click();

  await expect(page.getByText("Введите текст встречи.")).toBeVisible();
  expect(calls).toHaveLength(0);
});

test("превышение лимита: понятное сообщение и нет запроса", async ({ page }) => {
  const calls = await mockSummarize(page, { body: EXAMPLE_RESULT });

  await transcriptField(page).fill("а".repeat(30_001));
  await submitButton(page).click();

  await expect(page.getByText("Расшифровка слишком длинная. Сократите текст и попробуйте снова.")).toBeVisible();
  expect(calls).toHaveLength(0);
});

test("нет задач: резюме и явное сообщение", async ({ page }) => {
  await mockSummarize(page, { body: { summary: "Обсудили результаты квартала.", tasks: [] } });

  await transcriptField(page).fill("Обсудили результаты прошлого квартала. Новых поручений не было.");
  await submitButton(page).click();

  await expect(resultRegion(page).getByText("Обсудили результаты квартала.")).toBeVisible();
  await expect(resultRegion(page).getByText("На встрече не обсуждались конкретные задачи.")).toBeVisible();
  await expect(resultRegion(page).getByRole("alert")).toHaveCount(0);
});

test("необязательные поля: показываются только названные ответственный и срок", async ({ page }) => {
  await mockSummarize(page, {
    body: {
      summary: "Договорились обновить документацию.",
      tasks: [
        { title: "Обновить документацию", assignee: null, deadline: "до понедельника" },
        { title: "Подготовить отчет", assignee: "Иван", deadline: null },
        { title: "Собрать обратную связь", assignee: null, deadline: null },
      ],
    },
  });

  await transcriptField(page).fill("Текст встречи");
  await submitButton(page).click();

  const tasks = resultRegion(page).getByRole("listitem");
  await expect(tasks).toHaveCount(3);
  await expect(tasks.nth(0).getByText("до понедельника")).toBeVisible();
  await expect(tasks.nth(0).getByText("Ответственный")).toHaveCount(0);
  await expect(tasks.nth(1).getByText("Иван")).toBeVisible();
  await expect(tasks.nth(1).getByText("Срок")).toHaveCount(0);
  await expect(tasks.nth(2).locator("dl")).toHaveCount(0);
  await expect(resultRegion(page)).not.toContainText(/null|undefined|—/);
});

test("ошибка сервера: текст сохранен, повтор отправляет актуальный текст и показывает результат", async ({
  page,
}) => {
  const calls = await mockSummarize(
    page,
    { status: 500, body: apiError("INTERNAL_ERROR", "Не удалось обработать встречу. Попробуйте еще раз.") },
    { body: EXAMPLE_RESULT },
  );

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();

  const alert = resultRegion(page).getByRole("alert");
  await expect(alert).toContainText("Не удалось обработать встречу. Попробуйте еще раз.");
  await expect(transcriptField(page)).toHaveValue(EXAMPLE);
  await expect(submitButton(page)).toBeEnabled();

  await transcriptField(page).fill(`${EXAMPLE} Иван подготовит отчет.`);
  await page.getByRole("button", { name: "Повторить" }).click();

  await expect(resultRegion(page).getByText(EXAMPLE_RESULT.summary)).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(calls).toEqual([EXAMPLE, `${EXAMPLE} Иван подготовит отчет.`]);
});

test("нет сети: понятное сообщение и возможность повторить", async ({ page }) => {
  await mockSummarize(page, "abort");

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();

  await expect(resultRegion(page).getByRole("alert")).toContainText(
    "Не удалось подключиться к серверу. Проверьте интернет-соединение и попробуйте снова.",
  );
  await expect(page.getByRole("button", { name: "Повторить" })).toBeVisible();
  await expect(transcriptField(page)).toHaveValue(EXAMPLE);
});

test("ошибка конфигурации: без кнопки «Повторить», основная кнопка доступна", async ({ page }) => {
  await mockSummarize(page, {
    status: 500,
    body: apiError("CONFIGURATION_ERROR", "Сервис обработки не настроен. Обратитесь к администратору."),
  });

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();

  await expect(resultRegion(page).getByRole("alert")).toContainText("Сервис обработки не настроен");
  await expect(page.getByRole("button", { name: "Повторить" })).toHaveCount(0);
  await expect(submitButton(page)).toBeEnabled();
});

test("повторные нажатия во время загрузки не создают дублирующих запросов", async ({ page }) => {
  const calls = await mockSummarize(page, { body: EXAMPLE_RESULT, delayMs: 1000 });

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();
  await submitButton(page).click({ force: true });
  await submitButton(page).dispatchEvent("click");

  await expect(resultRegion(page).getByText(EXAMPLE_RESULT.summary)).toBeVisible();
  expect(calls).toHaveLength(1);
});

test("после изменения текста результат помечается устаревшим, запрос не уходит", async ({ page }) => {
  const calls = await mockSummarize(page, { body: EXAMPLE_RESULT });

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();
  await expect(resultRegion(page).getByText(EXAMPLE_RESULT.summary)).toBeVisible();

  await transcriptField(page).press("End");
  await transcriptField(page).pressSequentially(" Новое предложение.");

  await expect(page.getByText("Текст изменился. Сформируйте итоги повторно.")).toBeVisible();
  expect(calls).toHaveLength(1);
});

test("копирование: в буфере читаемый текст, подтверждение после успеха", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockSummarize(page, { body: EXAMPLE_RESULT });

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();
  await page.getByRole("button", { name: "Копировать" }).click();

  await expect(page.getByRole("button", { name: "Скопировано" })).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toBe(
    "Резюме встречи\nКоманда договорилась выпустить первую версию в пятницу.\n\nЗадачи\n• Аня — подготовить макет\n• Борис — проверить форму",
  );
});

test("копирование: при ошибке Clipboard API успех не показывается", async ({ page }) => {
  await mockSummarize(page, { body: EXAMPLE_RESULT });
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("denied"));
  });

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();
  await page.getByRole("button", { name: "Копировать" }).click();

  await expect(page.getByText("Не удалось скопировать")).toBeVisible();
  await expect(page.getByRole("button", { name: "Скопировано" })).toHaveCount(0);
});

test("вставка примера не перезаписывает текст без подтверждения", async ({ page }) => {
  await transcriptField(page).fill("Мой важный текст");
  await chooseExample(page, "Короткий");

  const dialog = page.getByRole("alertdialog", { name: "Заменить текст примером?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Отмена" }).click();
  await expect(transcriptField(page)).toHaveValue("Мой важный текст");

  await chooseExample(page, "Короткий");
  await dialog.getByRole("button", { name: "Заменить" }).click();
  await expect(transcriptField(page)).toHaveValue(EXAMPLE);
});

test("подробный пример: вставляется длинная встреча, примеры меняются без подтверждения, фокус в поле", async ({ page }) => {
  await chooseExample(page, "Подробный");
  const field = transcriptField(page);
  await expect(field).toHaveValue(/^Обсуждение запуска нового сервиса/);
  await expect(field).toHaveValue(/Марина: Спасибо всем, до встречи 11 января\.$/);
  await expect(field).toBeFocused();

  // Замена одного примера другим не требует подтверждения.
  await chooseExample(page, "Короткий");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(field).toHaveValue(EXAMPLE);
  await expect(field).toBeFocused();
});

test("очистка доступна только при наличии текста и сбрасывает результат", async ({ page }) => {
  await mockSummarize(page, { body: EXAMPLE_RESULT });
  await expect(page.getByRole("button", { name: "Очистить" })).toHaveCount(0);

  await transcriptField(page).fill(EXAMPLE);
  await submitButton(page).click();
  await expect(resultRegion(page).getByText(EXAMPLE_RESULT.summary)).toBeVisible();

  await page.getByRole("button", { name: "Очистить" }).click();
  await expect(transcriptField(page)).toHaveValue("");
  await expect(transcriptField(page)).toBeFocused();
  await expect(resultRegion(page).getByText("Здесь появятся итоги встречи")).toBeVisible();
});
