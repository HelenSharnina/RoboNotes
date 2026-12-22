"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { cn } from "@/lib/utils";

/**
 * Светящаяся «комета», которая медленно бежит по рамке родителя.
 * Техника — как у Border Beam из SmoothUI (https://smoothui.dev/docs/components/border-beam):
 * комета — это отрезок обводки по самому контуру рамки (stroke-dasharray), поэтому на скруглениях
 * она гнется вместе с рамкой и не прерывается. Комета — один сплошной отрезок акцентного цвета,
 * под ним — его же размытая широкая копия, которая дает свечение того же цвета.
 * Движение — CSS-анимация stroke-dashoffset, без библиотеки motion.
 * Родитель должен быть position: relative, с рамкой 1px и скруглением radius.
 * При включенном уменьшении движения блик не показывается.
 */
type BorderBeamProps = {
  /** Длина кометы вдоль рамки, px. */
  size?: number;
  /** Время одного круга, с. */
  duration?: number;
  /** Радиус скругления рамки родителя, px. */
  radius?: number;
  className?: string;
};

// Снизу вверх: широкое мягкое свечение, плотный ореол и сам яркий отрезок.
const GLOW_LAYERS = [
  { id: "glow", width: 4, opacity: 0.35, blur: 3 },
  { id: "halo", width: 1.5, opacity: 0.6, blur: 1 },
  { id: "core", width: 1, opacity: 1, blur: 0 },
];

export function BorderBeam({ size = 56, duration = 7, radius = 6, className }: BorderBeamProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  // Размер рамки нужен, чтобы нарисовать контур и посчитать его длину.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const { width, height } = svg.getBoundingClientRect();
      setBox((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    measure();
    return () => observer.disconnect();
  }, []);

  // Контур проходит по середине рамки толщиной 1px.
  const width = Math.max(0, box.width - 1);
  const height = Math.max(0, box.height - 1);
  const r = Math.min(Math.max(0, radius - 0.5), width / 2, height / 2);
  // Периметр скругленного прямоугольника: прямые участки плюс четыре четверти окружности.
  const perimeter = 2 * (width + height) - 8 * r + 2 * Math.PI * r;
  const ready = perimeter > 0;
  const length = Math.min(size, perimeter);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute -inset-px size-[calc(100%+2px)] overflow-visible motion-reduce:hidden", className)}
    >
      {ready &&
        GLOW_LAYERS.map((layer) => (
          <rect
            key={layer.id}
            x={0.5}
            y={0.5}
            width={width}
            height={height}
            rx={r}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth={layer.width}
            strokeLinecap="round"
            strokeOpacity={layer.opacity}
            strokeDasharray={`${length} ${perimeter - length}`}
            // Отрезок начинается за «головой» на свою длину и проходит весь контур за один круг.
            style={
              {
                "--beam-from": `${length}px`,
                "--beam-to": `${length - perimeter}px`,
                animation: `border-beam ${duration}s linear infinite`,
                filter: layer.blur ? `blur(${layer.blur}px)` : undefined,
              } as CSSProperties
            }
          />
        ))}
    </svg>
  );
}
