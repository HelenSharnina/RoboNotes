import { NotebookPen } from "lucide-react";

import { BorderBeam } from "@/components/border-beam";
import { BottomUpLetters } from "@/components/bottom-up-letters";
import { DecorIcon } from "@/components/decor-icon";
import { FullWidthDivider } from "@/components/full-width-divider";
import { MeetingWorkspace } from "@/components/meeting/meeting-workspace";
import { cn } from "@/lib/utils";

const STEPS = [
  { number: "01", title: "Вставьте расшифровку", text: "Текст встречи или один из примеров." },
  { number: "02", title: "Получите итоги", text: "Резюме, задачи, ответственные и сроки." },
  { number: "03", title: "Скопируйте результат", text: "В заметки, трекер или чат команды." },
];

// Заголовок собирается по буквам примерно за 1,6 с; шаги начинают появляться к его концу.
const TITLE_DELAY_MS = 150;
const STEPS_START_MS = 1400;
const STEPS_STAGGER_MS = 260;

// Плавное появление блоков при загрузке. При включенном уменьшении движения анимации отключены в globals.css.
const appear = "fade-in slide-in-from-bottom-4 animate-in fill-mode-backwards duration-500 ease-out";

// Страница — серверный компонент: интерактивна только рабочая область.
export default function HomePage() {
  return (
    // overflow-x-clip обрезает линии FullWidthDivider (они шириной 100vw) и не мешает position: sticky.
    <div className="overflow-x-clip">
      <div className="frame flex min-h-dvh flex-col">
        <header className="relative flex h-14 shrink-0 items-center gap-2.5 px-4 sm:px-6">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-[inset_0_1px_0_--theme(--color-white/.35)]">
            <NotebookPen className="size-4" aria-hidden="true" />
          </span>
          <span className="font-heading text-[15px] font-medium tracking-tight">RoboNotes</span>
          <FullWidthDivider position="bottom" />
        </header>

        <main className="flex-1">
          <section className="relative isolate overflow-hidden">
            {/* Мягкий свет сверху и вертикальные линии по краям — как в hero-блоках Efferd. */}
            <div aria-hidden="true" className="absolute inset-0 -z-10">
              <div className="absolute inset-x-0 top-0 h-80 bg-[radial-gradient(45%_70%_at_20%_-10%,--theme(--color-primary/.08),transparent_70%)]" />
              <div className="absolute inset-y-0 left-3 hidden w-px bg-linear-to-b from-transparent via-border to-border sm:block" />
              <div className="absolute inset-y-0 right-3 hidden w-px bg-linear-to-b from-transparent via-border to-border sm:block" />
            </div>

            <div className="grid gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:gap-12">
              <div>
                <p
                  className={cn(
                    "relative flex w-fit items-center gap-2.5 rounded-sm border bg-card/60 p-1 pr-3 text-xs text-muted-foreground shadow-sm",
                    appear,
                  )}
                >
                  <span className="rounded-xs border bg-background px-1.5 py-0.5 font-mono text-[11px] tracking-wide text-primary uppercase">
                    v1
                  </span>
                  Резюме и задачи из расшифровки встречи
                  <BorderBeam size={48} duration={8} radius={6} />
                </p>

                <h1 className="mt-4 font-heading text-[2rem] leading-[1.1] tracking-tight text-balance sm:text-[2.75rem] sm:leading-[1.05]">
                  <BottomUpLetters
                    delay={TITLE_DELAY_MS}
                    segments={[
                      // Неразрывный пробел не дает тире перенестись в начало строки.
                      { text: "Встреча закончилась\u00a0—", className: "text-muted-foreground" },
                      {
                        text: "итоги уже готовы",
                        className: "text-shadow-[0_0_40px_--theme(--color-foreground/.25)]",
                      },
                    ]}
                  />
                </h1>

                <p
                  className={cn(
                    "mt-3 max-w-xl text-[15px] leading-6 text-muted-foreground text-pretty",
                    appear,
                    "delay-200",
                  )}
                >
                  Вставьте расшифровку встречи, чтобы получить краткое резюме и список задач. Ответственные и сроки
                  появятся, только если их назвали на встрече.
                </p>
              </div>

              <ol className="hidden self-end md:grid md:grid-cols-3 md:gap-px lg:grid-cols-1">
                {STEPS.map((step, index) => (
                  <li
                    key={step.number}
                    // Шаги появляются друг за другом сразу после того, как собрался заголовок.
                    style={{ animationDelay: `${STEPS_START_MS + index * STEPS_STAGGER_MS}ms` }}
                    className="flex animate-[step-in_0.9s_cubic-bezier(0.22,1,0.36,1)_both] gap-4 border-t py-2.5 first:border-t-0 md:border-t-0 lg:border-t lg:first:border-t-0"
                  >
                    <span className="pt-0.5 font-mono text-xs text-primary tabular-nums">{step.number}</span>
                    <div>
                      <p className="text-sm font-medium">{step.title}</p>
                      <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <FullWidthDivider position="bottom" />
          </section>

          <div className="relative">
            <DecorIcon position="top-left" className="size-4" />
            <DecorIcon position="top-right" className="size-4" />
            <MeetingWorkspace />
            <DecorIcon position="bottom-left" className="size-4" />
            <DecorIcon position="bottom-right" className="size-4" />
            <FullWidthDivider position="bottom" />
          </div>
        </main>

        <footer className="flex flex-col gap-1 px-4 py-6 text-xs leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="font-heading text-sm text-foreground/80">RoboNotes</span>
          <span>Приложение не хранит текст встречи: он передается языковой модели только для формирования итогов.</span>
        </footer>
      </div>
    </div>
  );
}
