import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Onest } from "next/font/google";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
});

// Заголовки: геометрический гротеск в духе Efferd (у их шрифта Outfit нет кириллицы).
const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "RoboNotes — итоги встречи",
  description: "Превращает расшифровку рабочей встречи в краткое резюме и список задач.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`dark ${geistSans.variable} ${geistMono.variable} ${onest.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
