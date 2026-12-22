import { expect, test } from "@playwright/test";

import { chooseExample, EXAMPLE, EXAMPLE_RESULT, mockSummarize, openApp } from "./helpers";

const WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440, 1920];

test.describe("ширина страницы", () => {
  // В эмуляции телефона (isMobile) Chrome может расширить viewport под широкий контент,
  // и переполнение не будет видно. Поэтому ширину проверяем в обычном окне нужного размера.
  // reducedMotion: у кнопок shadcn есть transition-all, и при мгновенной смене ширины окна
  // их размер анимируется — без этого замер попадал бы в середину анимации.
  test.use({ isMobile: false, hasTouch: false, reducedMotion: "reduce" });

test("нет горизонтального скролла на всех контрольных ширинах", async ({ page }) => {
  await mockSummarize(page, {
    body: {
      summary: "Оченьдлинноесловобезпробелов".repeat(8),
      tasks: [
        {
          title: "Задача с очень длинным названием, которое должно переноситься на несколько строк без поломки",
          assignee: "Константин Константинопольский-Ивановский",
          deadline: "до конца следующего квартала включительно",
        },
      ],
    },
  });
  await openApp(page);
  await page.getByRole("textbox", { name: "Расшифровка встречи" }).fill(EXAMPLE);
  await page.getByRole("button", { name: "Сформировать итоги" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    // Даем браузеру два кадра, чтобы завершить пересчет стилей после смены ширины.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    // Возвращаем не только величину переполнения, но и элементы, которые вылезают за край, — для диагностики.
    const { overflow, offenders } = await page.evaluate(() => {
      const viewportWidth = document.documentElement.clientWidth;
      return {
        overflow: document.documentElement.scrollWidth - viewportWidth,
        offenders: [...document.querySelectorAll("body *")]
          .filter((element) => element.getBoundingClientRect().right > viewportWidth + 1)
          .slice(0, 5)
          .map((element) => `<${element.tagName.toLowerCase()}> «${element.textContent?.trim().slice(0, 40)}» right=${Math.round(element.getBoundingClientRect().right)}`),
      };
    });
    expect(overflow, `ширина ${width}px: ${offenders.join(" | ")}`).toBe(0);
  }
});
});

test("на телефоне основная кнопка во всю ширину, после нажатия видна область результата", async ({ page }) => {
  await mockSummarize(page, { body: EXAMPLE_RESULT, delayMs: 500 });
  await openApp(page);

  const button = page.getByRole("button", { name: "Сформировать итоги" });
  const viewport = page.viewportSize();
  const box = await button.boundingBox();
  expect(box && viewport && box.width).toBeGreaterThan((viewport?.width ?? 0) - 40);

  await chooseExample(page, "Короткий");
  await button.click();

  const result = page.getByRole("region", { name: "Результат" });
  await expect(result.getByText(EXAMPLE_RESULT.summary)).toBeInViewport();
});
