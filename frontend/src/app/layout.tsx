import type { Metadata } from "next";
import { Anuphan, Instrument_Serif, Sarabun } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppContext";
import Navbar from "@/components/Navbar";
import FloatingPetWidget from "@/components/FloatingPetWidget";
import { Analytics } from "@vercel/analytics/react";

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-anuphan",
});

const sarabun = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sarabun",
});

const editorial = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
});

export const metadata: Metadata = {
  title: "ConvertCat Studio — แปลงไฟล์ PDF ภาษาไทย & All-in-One File Converter",
  description:
    "แปลง PDF ภาษาไทยเป็น Word แก้สระลอย คงฟอนต์ + Auto OCR, รวม/แยก/หมุน/สลับหน้า PDF, แปลงรูปเป็น PDF, ลบพื้นหลัง AI, แปลงไฟล์ Office เสียง & วิดีโอ พร้อมมินิเกม Cat Jump",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      className={`${anuphan.variable} ${sarabun.variable} ${editorial.variable}`}
    >
      <body className="min-h-screen flex flex-col antialiased selection:bg-neutral-900 selection:text-white dark:selection:bg-white dark:selection:text-neutral-900">
        <AppProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <FloatingPetWidget />
          <Analytics />
          <footer className="mt-16 border-t border-neutral-200/70 bg-white/60 py-7 text-center text-xs text-neutral-500 backdrop-blur-xs dark:border-neutral-800/80 dark:bg-neutral-950/60 dark:text-neutral-400">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
              <span>ฟรี 100% • ไม่ติดลายน้ำ • ลบไฟล์อัตโนมัติใน 30 นาที</span>
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                ConvertCat Studio
              </span>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
