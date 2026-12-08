"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  Search,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { ToolIcon } from "@/components/ToolIcon";
import CatMascot from "@/components/CatMascot";
import CatJumpGame from "@/components/game/CatJumpGame";
import {
  CATEGORY_META,
  formatBytes,
  suggestToolsForFile,
  ToolCategory,
  TOOLS,
} from "@/lib/tools";

export default function HomePage() {
  const { lang, t, setPendingFile } = useApp();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [category, setCategory] = useState<ToolCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [dragging, setDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);

  const suggestedTools = useMemo(
    () => (droppedFile ? suggestToolsForFile(droppedFile.name) : []),
    [droppedFile]
  );

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      if (category !== "all" && tool.category !== category) return false;
      if (!q) return true;
      return (
        tool.nameTh.toLowerCase().includes(q) ||
        tool.nameEn.toLowerCase().includes(q) ||
        tool.descTh.toLowerCase().includes(q) ||
        tool.descEn.toLowerCase().includes(q) ||
        tool.extensions.some((e) => e.includes(q))
      );
    });
  }, [category, query]);

  const handleUniversalFile = (file: File | undefined) => {
    if (!file) return;
    setDroppedFile(file);
  };

  const launchToolWithFile = (toolId: string) => {
    if (droppedFile) setPendingFile(droppedFile);
    router.push(`/tools/${toolId}`);
  };

  const quickChips = [
    { id: "pdf-to-word", label: "PDF → Word" },
    { id: "merge-pdf", label: lang === "th" ? "รวม PDF" : "Merge PDF" },
    { id: "organize-pdf", label: lang === "th" ? "แยก / หมุนหน้า" : "Organize" },
    { id: "images-to-pdf", label: lang === "th" ? "รูป → PDF" : "Image → PDF" },
    { id: "remove-bg", label: lang === "th" ? "ลบพื้นหลัง AI" : "Remove BG" },
    { id: "audio-convert", label: "MP4 → MP3" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      {/* 01 / Minimal Split Hero Card */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleUniversalFile(e.dataTransfer.files?.[0]);
        }}
        className={`animate-fade-up minimal-card relative overflow-hidden rounded-[28px] p-6 transition-all sm:p-10 ${
          dragging ? "ring-2 ring-neutral-900 dark:ring-white" : ""
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => handleUniversalFile(e.target.files?.[0])}
        />

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-neutral-400">
              {lang === "th" ? "ConvertCat Studio คืออะไร?" : "What is ConvertCat Studio?"}
            </p>

            <h1 className="mt-3 text-3xl font-extrabold leading-[1.2] tracking-tight text-neutral-900 sm:text-5xl dark:text-white">
              {lang === "th" ? (
                <>
                  รวมเครื่องมือจัดการ{" "}
                  <span className="font-editorial italic font-normal text-4xl sm:text-6xl">
                    PDF
                  </span>
                  <span className="block">และไฟล์ทุกสกุลฟรีในเว็บเดียว</span>
                </>
              ) : (
                <>
                  All-in-one{" "}
                  <span className="font-editorial italic font-normal text-4xl sm:text-6xl">
                    PDF
                  </span>{" "}
                  &amp; File
                  <span className="block">Converter Studio</span>
                </>
              )}
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">
              {lang === "th"
                ? "แปลง PDF ภาษาไทยแก้สระลอย + OCR อ่านไฟล์สแกน รวม/แยก/หมุนหน้า ลบพื้นหลัง AI แปลงรูป Office เสียง & วิดีโอ • ไม่ติดลายน้ำ • ไม่ต้องสมัครสมาชิก • มีเกมแมวให้เล่นรอ"
                : "Thai PDF to Word with floating-vowel fix & Auto-OCR, merge/split/rotate PDF, AI background removal, Office, Image, Audio & Video — no watermark, no login, with Cat Jump mini-game."}
            </p>

            {/* Quick Tool Chips */}
            <div className="mt-6 flex flex-wrap gap-2">
              {quickChips.map((chip) => (
                <Link
                  key={chip.id}
                  href={`/tools/${chip.id}`}
                  className="squish-btn rounded-full border border-neutral-200/80 bg-neutral-100/80 px-3.5 py-1.5 text-xs font-bold text-neutral-700 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white dark:border-neutral-800 dark:bg-neutral-800/80 dark:text-neutral-200 dark:hover:bg-white dark:hover:text-neutral-900"
                >
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Cute Mascot Drop Card */}
          <div className="lg:col-span-5">
            <div
              className={`flex flex-col items-center justify-center rounded-[24px] border-2 border-dashed p-6 text-center transition-all ${
                dragging
                  ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
                  : "border-neutral-200/90 bg-neutral-50/90 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900/70"
              }`}
            >
              <CatMascot
                mood={dragging ? "excited" : droppedFile ? "celebrate" : "happy"}
                size={126}
                lang={lang}
                bubbleText={
                  dragging
                    ? lang === "th" ? "ปล่อยไฟล์เลย เมี้ยว~" : "Drop it here~"
                    : droppedFile
                    ? lang === "th" ? "เจอไฟล์แล้ว เลือกด้านล่างเลย!" : "File ready! Pick a tool"
                    : lang === "th" ? "ส่งไฟล์มาได้เลย เมี้ยว~" : "Drop any file here~"
                }
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="squish-btn mt-4 inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {lang === "th" ? "ลองใช้งานฟรีเลย →" : "Choose a File →"}
              </button>
              <p className="mt-2 text-[11px] text-neutral-400">
                {lang === "th" ? "หรือลากไฟล์มาวางตรงนี้ได้เลย" : "or drag & drop any file here"}
              </p>
            </div>
          </div>
        </div>

        {/* Smart File Suggestion Panel (appears when a file is dropped/picked) */}
        {droppedFile && (
          <div className="animate-fade-up mt-6 rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4 dark:border-neutral-800 dark:bg-neutral-900/80">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-neutral-900 dark:text-white">
                  {droppedFile.name}
                </div>
                <div className="text-xs text-neutral-500">{formatBytes(droppedFile.size)}</div>
              </div>
              <button
                type="button"
                onClick={() => setDroppedFile(null)}
                className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
              >
                <X className="h-3.5 w-3.5" />
                {t.clearFile}
              </button>
            </div>

            <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              {t.suggestedFor}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {suggestedTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => launchToolWithFile(tool.id)}
                  className="squish-btn flex items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-left hover:border-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-white"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900">
                      <ToolIcon toolId={tool.id} className="h-4 w-4" />
                    </span>
                    <span className="truncate text-xs font-bold text-neutral-900 dark:text-white">
                      {lang === "th" ? tool.nameTh : tool.nameEn}
                    </span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Subtle Scroll Hint */}
      <div className="mt-5 flex items-center justify-between px-2 text-xs text-neutral-400">
        <span>{lang === "th" ? "ครบทั้งงานเอกสาร PDF รูปภาพ และเสียง/วิดีโอ" : "Documents, PDF, AI Images & Media"}</span>
        <a href="#all-tools" className="inline-flex items-center gap-1 font-bold text-neutral-700 hover:text-neutral-900 dark:text-neutral-300">
          {lang === "th" ? "ดูฟีเจอร์ทั้งหมดด้านล่าง" : "Explore all tools"}
          <ArrowDown className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* 02 / Thai PDF -> Word Minimal Before/After Showcase */}
      <section className="mt-14">
        <div className="mb-5 flex items-center justify-between">
          <span className="rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-bold text-neutral-700 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
            {lang === "th" ? "ฟีเจอร์หลัก • PDF → Word" : "Flagship • Thai PDF → Word"}
          </span>
          <span className="font-mono text-xs text-neutral-400">01 / 03</span>
        </div>

        <h2 className="text-2xl font-extrabold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
          {lang === "th"
            ? "ภาษาไทยเป๊ะเหมือนต้นฉบับ สระไม่ลอย ไฟล์สแกนก็อ่านได้"
            : "Crisp Thai typography, zero floating vowels, Auto-OCR ready"}
        </h2>
        <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
          {lang === "th"
            ? "คงฟอนต์ ระยะห่างบรรทัด ตัวหนา + สลับ OCR ภาษาไทยให้อัตโนมัติ (รองรับ Gemini Vision AI ฟรี)"
            : "Preserves fonts & layout + fixes legacy PUA glyphs + automatic per-page Thai OCR"}
        </p>

        <div className="mt-5 space-y-3">
          {/* Generic converter (broken Thai) */}
          <div className="rounded-[22px] border border-neutral-200/70 bg-white/65 px-6 py-5 dark:border-neutral-800 dark:bg-neutral-900/50">
            <div className="text-[11px] font-semibold text-neutral-400">
              {lang === "th" ? "เว็บแปลงไฟล์ทั่วไป" : "Typical converter"}
            </div>
            <div className="mt-1.5 text-base tracking-widest text-neutral-400 line-through decoration-neutral-300">
              บัน ทึก ข้อ ความ ๊ เพี้ยน สระ ลอย
            </div>
          </div>

          {/* ConvertCat Studio (clean Thai) */}
          <Link
            href="/tools/pdf-to-word"
            className="minimal-card squish-btn group relative block overflow-hidden rounded-[22px] px-6 py-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-neutral-900 px-3 py-1 text-[11px] font-bold text-white dark:bg-white dark:text-neutral-900">
                ConvertCat Studio
              </span>
              <span className="text-xs font-medium text-neutral-400">
                ซ่อม PUA + Hybrid OCR + Gemini AI
              </span>
            </div>
            <div className="mt-3 pr-20">
              <div className="text-lg font-extrabold text-neutral-900 dark:text-white">
                บันทึกข้อความ
              </div>
              <p className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">
                <strong>เรื่อง</strong> ทดสอบการคงระยะห่างบรรทัดและฟอนต์ต้นฉบับ — สระ วรรณยุกต์ และตัวหนาครบถ้วน พร้อมแก้ไขต่อใน Word ทันที
              </p>
            </div>
            {/* Peeking Cat */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/cat-mascot.png?v=2"
              alt=""
              className="group-hover-wiggle pointer-events-none absolute -bottom-2 right-4 h-20 w-20 object-contain opacity-95"
            />
          </Link>
        </div>
      </section>

      {/* 03 / All 12 Tools Directory */}
      <section id="all-tools" className="mt-16 scroll-mt-20">
        <div className="mb-5 flex items-center justify-between">
          <span className="rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-bold text-neutral-700 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
            {lang === "th" ? "ระบบทั้งหมดในเว็บ" : "All Studio Tools"}
          </span>
          <span className="font-mono text-xs text-neutral-400">02 / 03</span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
              {lang === "th" ? "ไม่ได้มีแค่ PDF → Word แต่เรายังมีอีกเพียบ!" : "Not just PDF → Word — 12 tools in one place"}
            </h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {lang === "th" ? "ครบ 12 เครื่องมือในเว็บเดียว กดสลับใช้งานได้ทันที" : "Switch seamlessly between PDF, Office, AI Image & Media tools"}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-full border border-neutral-200 bg-white py-2 pl-10 pr-4 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {(["all", "pdf", "office", "image", "media"] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`squish-btn rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    : "border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
                }`}
              >
                {cat === "all"
                  ? `${t.allTools} (${TOOLS.length})`
                  : lang === "th"
                  ? CATEGORY_META[cat].labelTh
                  : CATEGORY_META[cat].labelEn}
              </button>
            );
          })}
        </div>

        {/* Minimal Numbered Tool Cards */}
        <div className="minimal-card mt-5 rounded-[28px] p-3 sm:p-5">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {filteredTools.map((tool, idx) => {
              const num = String(idx + 1).padStart(2, "0");
              const isHighlight = idx === 0 && category === "all" && !query;
              return (
                <Link
                  key={tool.id}
                  href={`/tools/${tool.id}`}
                  style={{ animationDelay: `${Math.min(idx * 35, 350)}ms` }}
                  className={`animate-fade-up group flex items-center justify-between gap-3 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
                    isHighlight
                      ? "bg-neutral-900 text-white shadow-md dark:bg-white dark:text-neutral-900"
                      : "border border-neutral-200/70 bg-neutral-50/70 text-neutral-900 hover:border-neutral-900 hover:bg-white dark:border-neutral-800 dark:bg-neutral-900/70 dark:text-white dark:hover:border-neutral-500"
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`group-hover-wiggle flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-extrabold ${
                        isHighlight
                          ? "bg-white text-neutral-900 dark:bg-neutral-900 dark:text-white"
                          : "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      }`}
                    >
                      {num}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-extrabold">
                          {lang === "th" ? tool.nameTh : tool.nameEn}
                        </span>
                        {tool.mode === "client" && (
                          <span
                            title={t.clientBadge}
                            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isHighlight
                                ? "bg-white/15 text-white"
                                : "bg-neutral-200/80 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                            }`}
                          >
                            <Zap className="h-2.5 w-2.5" />
                            {lang === "th" ? "ไว" : "Fast"}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 truncate text-xs ${
                          isHighlight
                            ? "text-neutral-300 dark:text-neutral-600"
                            : "text-neutral-500 dark:text-neutral-400"
                        }`}
                      >
                        {lang === "th" ? tool.descTh : tool.descEn}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1 ${
                      isHighlight ? "text-white dark:text-neutral-900" : "text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white"
                    }`}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 04 / Cat Jump Minimal Arcade Section */}
      <section className="mt-16">
        <div className="mb-5 flex items-center justify-between">
          <span className="rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-bold text-neutral-700 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
            {lang === "th" ? "ลูกเล่นพิเศษ • Cat Jump" : "Mini-Game • Cat Jump"}
          </span>
          <span className="font-mono text-xs text-neutral-400">03 / 03</span>
        </div>

        <h2 className="text-2xl font-extrabold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
          {lang === "th" ? "รอนานใช่ไหม? มีเกมแมวให้เล่นรอด้วย!" : "Waiting for a file? Play Cat Jump!"}
        </h2>
        <p className="mt-1.5 mb-5 text-sm text-neutral-500 dark:text-neutral-400">
          {lang === "th"
            ? "พาน้องแมวกระโดดหลบกองเอกสารและกรรไกรได้ทุกหน้าเลย"
            : "Jump over stacks of documents & scissors right here or while your files convert"}
        </p>

        <CatJumpGame lang={lang} />
      </section>
    </div>
  );
}
