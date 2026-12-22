import { describe, expect, it } from "vitest";

import { MAX_TRANSCRIPT_LENGTH } from "@/lib/constants";
import { meetingResultSchema, validateSummarizeRequest } from "@/lib/schemas";

describe("validateSummarizeRequest", () => {
  it("принимает обычный текст встречи", () => {
    const result = validateSummarizeRequest({ transcript: "Аня подготовит макет." });
    expect(result).toEqual({ ok: true, data: { transcript: "Аня подготовит макет." } });
  });

  it("не обрезает текст незаметно для пользователя", () => {
    const result = validateSummarizeRequest({ transcript: "  Текст с пробелами  " });
    expect(result.ok && result.data.transcript).toBe("  Текст с пробелами  ");
  });

  it.each([
    ["пустая строка", ""],
    ["пробелы", "     "],
    ["табуляция и переносы строк", "\t\n  \r\n\t"],
  ])("отклоняет: %s", (_, transcript) => {
    expect(validateSummarizeRequest({ transcript })).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Введите текст встречи.",
    });
  });

  it("принимает текст ровно на лимите", () => {
    const transcript = "а".repeat(MAX_TRANSCRIPT_LENGTH);
    expect(validateSummarizeRequest({ transcript }).ok).toBe(true);
  });

  it("отклоняет текст длиннее лимита с кодом INPUT_TOO_LONG", () => {
    const transcript = "а".repeat(MAX_TRANSCRIPT_LENGTH + 1);
    expect(validateSummarizeRequest({ transcript })).toMatchObject({
      ok: false,
      code: "INPUT_TOO_LONG",
    });
  });

  it.each([
    ["нет поля transcript", {}],
    ["число вместо строки", { transcript: 42 }],
    ["null", { transcript: null }],
    ["массив", { transcript: ["текст"] }],
    ["тело не объект", "просто строка"],
    ["тело null", null],
  ])("отклоняет некорректный тип: %s", (_, body) => {
    expect(validateSummarizeRequest(body)).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
  });
});

describe("meetingResultSchema", () => {
  it("принимает задачи с null в ответственном и сроке", () => {
    const result = meetingResultSchema.safeParse({
      summary: "Команда договорилась выпустить первую версию в пятницу.",
      tasks: [
        { title: "Подготовить макет", assignee: "Аня", deadline: null },
        { title: "Обновить документацию", assignee: null, deadline: "до понедельника" },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("принимает пустой список задач", () => {
    expect(meetingResultSchema.safeParse({ summary: "Итоги", tasks: [] }).success).toBe(true);
  });

  it.each([
    ["нет tasks", { summary: "Итоги" }],
    ["нет поля deadline", { summary: "Итоги", tasks: [{ title: "Задача", assignee: null }] }],
    ["undefined вместо null", { summary: "Итоги", tasks: [{ title: "Задача", assignee: undefined, deadline: null }] }],
    ["summary не строка", { summary: 1, tasks: [] }],
  ])("отклоняет: %s", (_, value) => {
    expect(meetingResultSchema.safeParse(value).success).toBe(false);
  });
});
