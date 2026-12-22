import { z } from "zod";

import { MAX_TRANSCRIPT_LENGTH } from "./constants";
import { ERRORS, type ErrorCode } from "./errors";

/* ---------- Запрос: POST /api/summarize ---------- */

export const summarizeRequestSchema = z.object({
  transcript: z
    .string({ error: "Поле transcript обязательно и должно быть строкой." })
    // Пустой текст и текст только из пробелов, табуляций и переносов строк — одна и та же ошибка.
    .refine((value) => value.trim().length > 0, { error: ERRORS.VALIDATION_ERROR.message })
    .max(MAX_TRANSCRIPT_LENGTH, { error: ERRORS.INPUT_TOO_LONG.message }),
});

export type SummarizeRequest = z.infer<typeof summarizeRequestSchema>;

type ValidationResult =
  | { ok: true; data: SummarizeRequest }
  | { ok: false; code: Extract<ErrorCode, "VALIDATION_ERROR" | "INPUT_TOO_LONG">; message: string };

/** Одна функция проверки для клиента и сервера, чтобы правила не разошлись. */
export function validateSummarizeRequest(body: unknown): ValidationResult {
  const result = summarizeRequestSchema.safeParse(body);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  const isTooLong = result.error.issues.some((issue) => issue.code === "too_big");
  if (isTooLong) {
    return { ok: false, code: "INPUT_TOO_LONG", message: ERRORS.INPUT_TOO_LONG.message };
  }

  return {
    ok: false,
    code: "VALIDATION_ERROR",
    message: result.error.issues[0]?.message ?? ERRORS.VALIDATION_ERROR.message,
  };
}

/* ---------- Ответ: результат обработки встречи ---------- */

// Эта же схема передается модели как Structured Output (через zodTextFormat),
// поэтому описания полей — часть инструкции для модели.
export const meetingTaskSchema = z.object({
  title: z.string().describe("Конкретное действие, начинается с глагола. Например: «Подготовить макет»."),
  assignee: z
    .string()
    .nullable()
    .describe("Имя ответственного, только если оно явно названо для этой задачи. Иначе null."),
  deadline: z
    .string()
    .nullable()
    .describe(
      "Срок в исходной формулировке («до среды»), только если он явно относится к этой задаче. Иначе null.",
    ),
});

export const meetingResultSchema = z.object({
  summary: z.string().describe("Краткое резюме встречи: решения, договоренности, итоги."),
  tasks: z.array(meetingTaskSchema).describe("Конкретные задачи. Пустой массив, если задач нет."),
});

export type MeetingTask = z.infer<typeof meetingTaskSchema>;
export type MeetingResult = z.infer<typeof meetingResultSchema>;

/* ---------- Ошибка API ---------- */

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type ApiErrorBody = {
  error: { code: ErrorCode; message: string };
};
