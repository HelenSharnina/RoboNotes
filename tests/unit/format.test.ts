import { describe, expect, it } from "vitest";

import { formatResultAsText, formatTaskLine } from "@/lib/format";

describe("formatTaskLine", () => {
  it("ответственный и задача", () => {
    expect(formatTaskLine({ title: "Подготовить макет", assignee: "Аня", deadline: null })).toBe(
      "Аня — подготовить макет",
    );
  });

  it("ответственный, задача и срок", () => {
    expect(formatTaskLine({ title: "Проверить форму", assignee: "Борис", deadline: "до четверга" })).toBe(
      "Борис — проверить форму — до четверга",
    );
  });

  it("без ответственного название остается с заглавной буквы", () => {
    expect(formatTaskLine({ title: "Обновить документацию", assignee: null, deadline: "до понедельника" })).toBe(
      "Обновить документацию — до понедельника",
    );
  });

  it("не портит аббревиатуры", () => {
    expect(formatTaskLine({ title: "API обновить", assignee: "Иван", deadline: null })).toBe("Иван — API обновить");
  });
});

describe("formatResultAsText", () => {
  it("форматирует резюме и задачи без null и пустых полей", () => {
    const text = formatResultAsText({
      summary: "Команда договорилась выпустить первую версию в пятницу.",
      tasks: [
        { title: "Подготовить макет", assignee: "Аня", deadline: null },
        { title: "Проверить форму", assignee: "Борис", deadline: null },
      ],
    });

    expect(text).toBe(
      [
        "Резюме встречи",
        "Команда договорилась выпустить первую версию в пятницу.",
        "",
        "Задачи",
        "• Аня — подготовить макет",
        "• Борис — проверить форму",
      ].join("\n"),
    );
    expect(text).not.toContain("null");
  });

  it("явно сообщает об отсутствии задач", () => {
    const text = formatResultAsText({ summary: "Обсудили квартал.", tasks: [] });
    expect(text).toContain("Задачи\nНа встрече не обсуждались конкретные задачи.");
  });
});
