"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CopyStatus = "idle" | "copied" | "failed";

export function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<CopyStatus>("idle");

  // Подтверждение показываем недолго, затем возвращаем кнопку в исходный вид.
  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), status === "copied" ? 2000 : 4000);
    return () => clearTimeout(timer);
  }, [status]);

  async function handleCopy() {
    try {
      // Clipboard API недоступен без HTTPS и может быть запрещен браузером.
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span
        role="status"
        className={cn("text-xs text-destructive", status !== "failed" && "sr-only")}
      >
        {status === "failed" && "Не удалось скопировать"}
        {status === "copied" && "Итоги скопированы"}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
        {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {status === "copied" ? "Скопировано" : "Копировать"}
      </Button>
    </div>
  );
}
