import { expect, test, type Page } from "@playwright/test";

import { apiError, chooseExample, EXAMPLE, EXAMPLE_RESULT, mockSummarize, openApp } from "./helpers";

/**
 * Не тест, а генератор скриншотов для README и дизайн-ревью: `pnpm screenshots`.
 * Ответ API подменен, поэтому на скриншотах — не результат настоящей модели.
 */
test.skip(!process.env.SCREENSHOTS, "Запускается только через pnpm screenshots");

const DIR = "docs/screenshots";

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${DIR}/${name}.png`, animations: "disabled" });
}

test.use({ viewport: { width: 1440, height: 900 } });

test("состояния интерфейса", async ({ page }) => {
  await mockSummarize(
    page,
    { body: EXAMPLE_RESULT, delayMs: 1500 },
    { body: { summary: "Обсудили результаты прошлого квартала: продажи выросли на 15%. Новых поручений не было.", tasks: [] } },
    { status: 503, body: apiError("PROVIDER_UNAVAILABLE", "Не удалось связаться с сервисом обработки. Проверьте подключение к интернету и попробуйте еще раз.") },
  );
  await openApp(page);
  await shot(page, "01-initial");

  const field = page.getByRole("textbox", { name: "Расшифровка встречи" });
  const submit = page.getByRole("button", { name: /Сформировать итоги/ });

  await submit.click();
  await shot(page, "02-validation");

  await chooseExample(page, "Короткий");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await shot(page, "03-filled");

  await submit.click();
  await expect(page.getByRole("button", { name: "Обрабатываем встречу…" })).toBeVisible();
  await shot(page, "04-loading");

  await expect(page.getByText(EXAMPLE_RESULT.summary)).toBeVisible();
  await shot(page, "05-success");

  await field.press("End");
  await field.pressSequentially(" Иван подготовит отчет.");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await shot(page, "06-stale");

  await field.fill("Обсудили результаты прошлого квартала. Продажи выросли на 15%. Новых поручений не было.");
  await submit.click();
  await expect(page.getByText("На встрече не обсуждались конкретные задачи.")).toBeVisible();
  await shot(page, "07-no-tasks");

  await field.fill(EXAMPLE);
  await submit.click();
  await expect(page.getByText("Не удалось связаться с сервисом обработки. Проверьте подключение к интернету и попробуйте еще раз.")).toBeVisible();
  await shot(page, "08-error");
});

test("мобильная версия", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockSummarize(page, { body: EXAMPLE_RESULT });
  await openApp(page);
  await shot(page, "09-mobile-initial");

  await chooseExample(page, "Короткий");
  await page.getByRole("button", { name: "Сформировать итоги" }).click();
  await expect(page.getByText(EXAMPLE_RESULT.summary)).toBeVisible();
  await page.screenshot({ path: `${DIR}/10-mobile-result.png`, fullPage: true, animations: "disabled" });
});
