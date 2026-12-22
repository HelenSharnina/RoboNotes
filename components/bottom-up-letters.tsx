import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/**
 * Буквы поднимаются снизу «лесенкой», одна за другой.
 * Эффект — Bottom Up Letters из SmoothUI (https://smoothui.dev/docs/components/bottom-up-letters),
 * переписанный на CSS: без библиотеки motion и без JavaScript на клиенте.
 * Анимация отключается, если в системе включено уменьшение движения (см. globals.css).
 */
type Segment = {
  text: string;
  className?: string;
};

type BottomUpLettersProps = {
  /** Части текста с собственным оформлением, например серая и белая половины заголовка. */
  segments: Segment[];
  /** Задержка перед первой буквой, мс. */
  delay?: number;
  /** Пауза между соседними буквами, мс. */
  stagger?: number;
};

export function BottomUpLetters({ segments, delay = 0, stagger = 30 }: BottomUpLettersProps) {
  let index = 0;

  return (
    <>
      {/* Скринридер читает текст целиком, а не по буквам. */}
      <span className="sr-only">{segments.map((segment) => segment.text).join(" ")}</span>
      <span aria-hidden="true">
        {segments.map((segment, segmentIndex) => (
          <span key={segmentIndex} className={segment.className}>
            {segmentIndex > 0 && " "}
            {/* Делим по обычным пробелам: слово не разрывается посреди, а неразрывный пробел остается внутри слова. */}
            {segment.text.split(/( +)/).map((word, wordIndex) =>
              /^ +$/.test(word) ? (
                word
              ) : (
                <span key={wordIndex} className="inline-block whitespace-nowrap">
                  {Array.from(word).map((char) => {
                    const style = { animationDelay: `${delay + index++ * stagger}ms` } as CSSProperties;
                    return (
                      <span
                        key={index}
                        style={style}
                        className={cn(
                          "inline-block whitespace-pre",
                          "animate-[bottom-up-letter_0.4s_cubic-bezier(0.18,1,0.32,1)_both]",
                        )}
                      >
                        {char}
                      </span>
                    );
                  })}
                </span>
              ),
            )}
          </span>
        ))}
      </span>
    </>
  );
}
