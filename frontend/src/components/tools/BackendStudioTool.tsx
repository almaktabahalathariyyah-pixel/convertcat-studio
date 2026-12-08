"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, SlidersHorizontal, Sparkles, UploadCloud, X } from "lucide-react";
import { fetchHealth, JobResponse, submitJob } from "@/lib/api";
import { formatBytes, ToolDef } from "@/lib/tools";
import { useApp } from "@/components/AppContext";
import BackendJobRunner from "@/components/tools/BackendJobRunner";
import CatMascot from "@/components/CatMascot";

export default function BackendStudioTool({
  tool,
  initialFile,
}: {
  tool: ToolDef;
  initialFile?: File | null;
}) {
  const { lang } = useApp();
  const isMulti = tool.id === "image-convert";

  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [beforePreview, setBeforePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [activeJob, setActiveJob] = useState<JobResponse | null>(null);

  // Tool-specific options
  const [ocrMode, setOcrMode] = useState<"auto" | "force" | "off">("auto");
  const [fixThai, setFixThai] = useState(true);
  const [thaiFont, setThaiFont] = useState("Sarabun");
  const [useGemini, setUseGemini] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");
  const [rememberGeminiKey, setRememberGeminiKey] = useState(true);
  const [serverHasGemini, setServerHasGemini] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pageScope, setPageScope] = useState<"all" | "custom">("all");
  const [pageRange, setPageRange] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("convertcat_gemini_key");
    if (saved) setGeminiKey(saved);
    fetchHealth().then((h) => {
      if (h?.engines?.ocr?.gemini_env_configured) {
        setServerHasGemini(true);
        setUseGemini(true);
      }
    });
  }, []);

  const [bgMode, setBgMode] = useState<"transparent" | "solid" | "gradient">("transparent");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [bgColor2, setBgColor2] = useState("#6366f1");
  const [bgFormat, setBgFormat] = useState("png");

  const [pdfImgFmt, setPdfImgFmt] = useState("png");
  const [pdfDpi, setPdfDpi] = useState(150);

  const [compressLevel, setCompressLevel] = useState<"low" | "medium" | "high">("medium");

  const [secTab, setSecTab] = useState<"watermark" | "protect" | "unlock">("watermark");
  const [wmText, setWmText] = useState("ConvertCat Studio");
  const [wmOpacity, setWmOpacity] = useState(0.25);
  const [wmAngle, setWmAngle] = useState(35);
  const [pdfPassword, setPdfPassword] = useState("");

  const [imgTargetFmt, setImgTargetFmt] = useState("webp");
  const [imgQuality, setImgQuality] = useState(85);
  const [imgMaxW, setImgMaxW] = useState("");

  const [audioFmt, setAudioFmt] = useState("mp3");
  const [audioBitrate, setAudioBitrate] = useState("192k");

  const [videoFmt, setVideoFmt] = useState("mp4");
  const [videoRes, setVideoRes] = useState("original");
  const [videoCrf, setVideoCrf] = useState(26);

  useEffect(() => {
    if (initialFile) {
      setFiles([initialFile]);
      if (initialFile.type.startsWith("image/")) {
        setBeforePreview(URL.createObjectURL(initialFile));
      }
    }
  }, [initialFile]);

  const onSelectFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const picked = Array.from(list);
    setFiles(isMulti ? [...files, ...picked] : [picked[0]]);
    if (picked[0].type.startsWith("image/")) {
      setBeforePreview(URL.createObjectURL(picked[0]));
    }
    setError("");
  };

  const handleSubmit = async () => {
    if (files.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      const fd = new FormData();
      let endpoint = "";
      const headers: Record<string, string> = {};

      if (tool.id === "pdf-to-word") {
        endpoint = "/api/pdf/to-word";
        fd.append("file", files[0]);
        fd.append("ocr_mode", ocrMode);
        fd.append("fix_thai_vowels", String(fixThai));
        fd.append("font_name", thaiFont);
        fd.append("use_gemini_ocr", String(useGemini));
        if (pageScope === "custom" && pageRange.trim()) {
          fd.append("page_range", pageRange.trim());
        }
        if (useGemini && geminiKey.trim()) {
          headers["X-Gemini-Api-Key"] = geminiKey.trim();
          if (rememberGeminiKey) {
            localStorage.setItem("convertcat_gemini_key", geminiKey.trim());
          } else {
            localStorage.removeItem("convertcat_gemini_key");
          }
        }
      } else if (tool.id === "remove-bg") {
        endpoint = "/api/image/remove-bg";
        fd.append("file", files[0]);
        fd.append("bg_mode", bgMode);
        fd.append("bg_color", bgColor);
        fd.append("bg_color2", bgColor2);
        fd.append("output_format", bgFormat);
      } else if (tool.id === "pdf-to-images") {
        endpoint = "/api/pdf/to-images";
        fd.append("file", files[0]);
        fd.append("fmt", pdfImgFmt);
        fd.append("dpi", String(pdfDpi));
      } else if (tool.id === "compress-pdf") {
        endpoint = "/api/pdf/compress";
        fd.append("file", files[0]);
        fd.append("level", compressLevel);
      } else if (tool.id === "protect-watermark-pdf") {
        fd.append("file", files[0]);
        if (secTab === "watermark") {
          endpoint = "/api/pdf/watermark";
          fd.append("text", wmText || "CONFIDENTIAL");
          fd.append("opacity", String(wmOpacity));
          fd.append("angle", String(wmAngle));
        } else {
          if (!pdfPassword.trim()) {
            setError(lang === "th" ? "กรุณากรอกรหัสผ่าน" : "Password is required");
            setSubmitting(false);
            return;
          }
          endpoint = "/api/pdf/security";
          fd.append("mode", secTab);
          fd.append("password", pdfPassword);
        }
      } else if (tool.id === "office-to-pdf") {
        endpoint = "/api/office/to-pdf";
        fd.append("file", files[0]);
      } else if (tool.id === "image-convert") {
        endpoint = "/api/image/convert";
        files.forEach((f) => fd.append("files", f));
        fd.append("target_format", imgTargetFmt);
        fd.append("quality", String(imgQuality));
        if (imgMaxW.trim() && Number(imgMaxW) > 0) {
          fd.append("max_width", imgMaxW.trim());
        }
      } else if (tool.id === "audio-convert") {
        endpoint = "/api/media/convert";
        fd.append("file", files[0]);
        fd.append("target_format", audioFmt);
        fd.append("audio_bitrate", audioBitrate);
      } else if (tool.id === "video-convert") {
        endpoint = "/api/media/convert";
        fd.append("file", files[0]);
        fd.append("target_format", videoFmt);
        fd.append("video_resolution", videoRes);
        fd.append("crf", String(videoCrf));
      }

      const job = await submitJob(endpoint, fd, headers);
      setActiveJob(job);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (activeJob) {
    return (
      <BackendJobRunner
        job={activeJob}
        tool={tool}
        beforeImageUrl={beforePreview}
        onReset={() => {
          setActiveJob(null);
          setFiles([]);
          setBeforePreview(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* File Dropzone (supports both click & drag-and-drop) */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) onSelectFiles(e.dataTransfer.files);
        }}
        className={`minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
            : "border-neutral-300/90 hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white"
        }`}
      >
        <UploadCloud className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2.5 text-sm font-bold text-neutral-900 dark:text-white">
          {lang === "th"
            ? isMulti
              ? "คลิกหรือลากไฟล์หลายไฟล์มาวางที่นี่"
              : "คลิกหรือลากไฟล์มาวางที่นี่"
            : isMulti
            ? "Click or drop multiple files here"
            : "Click or drop your file here"}
        </span>
        <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {tool.extensions.map((e) => `.${e.toUpperCase()}`).join(" • ")}
        </span>
        <input
          type="file"
          accept={tool.accept}
          multiple={isMulti}
          className="hidden"
          onChange={(e) => onSelectFiles(e.target.files)}
        />
      </label>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f, i) => (
            <div
              key={`${f.name}-${i}`}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {f.name}
                </div>
                <div className="text-xs text-slate-500">{formatBytes(f.size)}</div>
              </div>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tool-specific Option Panels */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        {tool.id === "pdf-to-word" && (
          <div className="space-y-4">
            {/* Simple 2-button preset for everyday users */}
            <div>
              <div className="mb-2 text-xs font-bold text-neutral-500 dark:text-neutral-400">
                {lang === "th" ? "เลือกรูปแบบการแปลง (ปกติไม่ต้องปรับเพิ่ม กดแปลงได้เลย)" : "Choose conversion mode"}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setOcrMode("auto");
                    setFixThai(true);
                    if (serverHasGemini) setUseGemini(true);
                  }}
                  className={`squish-btn rounded-2xl border p-4 text-left transition ${
                    ocrMode !== "off"
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-neutral-900"
                      : "border-neutral-200 bg-neutral-50/70 text-neutral-800 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-800/60 dark:text-neutral-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">
                      ✨ {lang === "th" ? "อัตโนมัติ (แนะนำ)" : "Smart Auto (Recommended)"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        ocrMode !== "off"
                          ? "bg-white/20 text-white dark:bg-neutral-900/15 dark:text-neutral-900"
                          : "bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300"
                      }`}
                    >
                      {lang === "th" ? "สระไม่ลอย" : "Best"}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs ${
                      ocrMode !== "off"
                        ? "text-neutral-300 dark:text-neutral-600"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {lang === "th"
                      ? "แก้สระลอยภาษาไทย + อ่านไฟล์สแกนหรือรูปถ่ายเอกสารให้อัตโนมัติ"
                      : "Auto-fixes Thai vowels and reads scanned pages automatically"}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOcrMode("off");
                    setFixThai(true);
                    setUseGemini(false);
                  }}
                  className={`squish-btn rounded-2xl border p-4 text-left transition ${
                    ocrMode === "off"
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-neutral-900"
                      : "border-neutral-200 bg-neutral-50/70 text-neutral-800 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-800/60 dark:text-neutral-200"
                  }`}
                >
                  <div className="text-sm font-extrabold">
                    📄 {lang === "th" ? "เอกสารพิมพ์ทั่วไป (เร็วสุด)" : "Typed Document (Fastest)"}
                  </div>
                  <p
                    className={`mt-1 text-xs ${
                      ocrMode === "off"
                        ? "text-neutral-300 dark:text-neutral-600"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {lang === "th"
                      ? "เน้นคงหน้าตาและตารางเหมือนเดิม เหมาะกับไฟล์ที่ไม่ได้สแกน"
                      : "Preserves original layout & tables for digital (non-scanned) PDFs"}
                  </p>
                </button>
              </div>
            </div>

            {/* Page Range Selection (All vs Specific Pages) */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                {lang === "th" ? "หน้าที่ต้องการแปลง:" : "Pages:"}
              </span>
              <button
                type="button"
                onClick={() => setPageScope("all")}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  pageScope === "all"
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    : "border border-neutral-200 bg-white text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                {lang === "th" ? "ทุกหน้า" : "All pages"}
              </button>
              <button
                type="button"
                onClick={() => setPageScope("custom")}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  pageScope === "custom"
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    : "border border-neutral-200 bg-white text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                {lang === "th" ? "เลือกเฉพาะบางหน้า" : "Specific pages"}
              </button>

              {pageScope === "custom" && (
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  placeholder={lang === "th" ? "เช่น 1-3, 5, 8" : "e.g. 1-3, 5, 8"}
                  className="animate-fade-up w-44 rounded-full border border-neutral-300 bg-white px-3.5 py-1 text-xs font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
              )}
            </div>

            {/* Collapsible Advanced Settings for power users */}
            <div className="border-t border-neutral-100 pt-3 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {lang === "th" ? "ตั้งค่าเพิ่มเติม (สำหรับปรับละเอียด)" : "Advanced settings"}
                {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              {showAdvanced && (
                <div className="animate-fade-up mt-3 space-y-3 rounded-2xl border border-neutral-200/80 bg-neutral-50/80 p-4 dark:border-neutral-800 dark:bg-neutral-800/40">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                        {lang === "th" ? "ฟอนต์ภาษาไทยใน Word" : "Thai Word Font"}
                      </label>
                      <select
                        value={thaiFont}
                        onChange={(e) => setThaiFont(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                      >
                        <option value="Sarabun">Sarabun (สารบัญ — แนะนำ)</option>
                        <option value="TH Sarabun New">TH Sarabun New</option>
                        <option value="Tahoma">Tahoma</option>
                        <option value="Angsana New">Angsana New</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                        {lang === "th" ? "การอ่านไฟล์สแกน" : "Scanned Page Mode"}
                      </label>
                      <select
                        value={ocrMode}
                        onChange={(e) => setOcrMode(e.target.value as "auto" | "force" | "off")}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                      >
                        <option value="auto">{lang === "th" ? "ตรวจจับหน้าสแกนอัตโนมัติ" : "Auto-detect"}</option>
                        <option value="force">{lang === "th" ? "อ่านจากภาพทุกหน้า (กรณีไฟล์สแกนทั้งเล่ม)" : "Read every page as image"}</option>
                        <option value="off">{lang === "th" ? "ปิดการอ่านภาพ (ใช้ข้อความในไฟล์อย่างเดียว)" : "Text layer only"}</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={fixThai}
                      onChange={(e) => setFixThai(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-neutral-900"
                    />
                    {lang === "th" ? "ซ่อมสระลอยและวรรณยุกต์ภาษาไทยอัตโนมัติ" : "Auto-fix Thai floating vowels"}
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useGemini}
                        onChange={(e) => setUseGemini(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-neutral-900"
                      />
                      {lang === "th" ? "ใช้ AI ช่วยอ่านเอกสารสแกนที่ตัวหนังสือไม่ชัด" : "Use AI for hard-to-read scans"}
                    </label>
                    {serverHasGemini ? (
                      <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-neutral-900">
                        {lang === "th" ? "พร้อมใช้ ✓" : "Ready ✓"}
                      </span>
                    ) : (
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-neutral-900"
                      >
                        {lang === "th" ? "ขอคีย์ AI ฟรี" : "Free AI Key"}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>

                  {useGemini && !serverHasGemini && (
                    <div className="space-y-1.5">
                      <input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder={lang === "th" ? "วาง Gemini API Key ที่นี่ (ไม่เก็บบนเซิร์ฟเวอร์)" : "Paste Gemini API Key"}
                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                      />
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rememberGeminiKey}
                          onChange={(e) => setRememberGeminiKey(e.target.checked)}
                          className="h-3 w-3 accent-neutral-900"
                        />
                        {lang === "th" ? "จำคีย์ไว้ในเครื่องนี้" : "Remember on this device"}
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tool.id === "remove-bg" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {lang === "th" ? "พื้นหลังใหม่" : "Background"}
              </label>
              <select
                value={bgMode}
                onChange={(e) => setBgMode(e.target.value as "transparent" | "solid" | "gradient")}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="transparent">{lang === "th" ? "โปร่งใส (Transparent)" : "Transparent"}</option>
                <option value="solid">{lang === "th" ? "สีทึบ (Solid Color)" : "Solid Color"}</option>
                <option value="gradient">{lang === "th" ? "ไล่สี (Gradient)" : "Gradient"}</option>
              </select>
            </div>
            {bgMode !== "transparent" && (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {lang === "th" ? "สีหลัก" : "Color 1"}
                  </label>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="mt-1 h-10 w-full cursor-pointer rounded-xl border border-slate-200"
                  />
                </div>
                {bgMode === "gradient" && (
                  <div className="flex-1">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {lang === "th" ? "สีที่ 2" : "Color 2"}
                    </label>
                    <input
                      type="color"
                      value={bgColor2}
                      onChange={(e) => setBgColor2(e.target.value)}
                      className="mt-1 h-10 w-full cursor-pointer rounded-xl border border-slate-200"
                    />
                  </div>
                )}
              </div>
            )}
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {lang === "th" ? "สกุลไฟล์ผลลัพธ์" : "Output Format"}
              </label>
              <select
                value={bgFormat}
                onChange={(e) => setBgFormat(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="png">PNG (รองรับโปร่งใส)</option>
                <option value="webp">WebP (ไฟล์เล็ก รองรับโปร่งใส)</option>
                <option value="jpg">JPG</option>
              </select>
            </div>
          </div>
        )}

        {tool.id === "pdf-to-images" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Format</label>
              <select
                value={pdfImgFmt}
                onChange={(e) => setPdfImgFmt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="png">PNG (คมชัดสูงสุด)</option>
                <option value="jpg">JPG (ไฟล์เล็ก)</option>
                <option value="webp">WebP</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {lang === "th" ? "ความคมชัด (DPI)" : "Resolution (DPI)"}
              </label>
              <select
                value={pdfDpi}
                onChange={(e) => setPdfDpi(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={100}>100 DPI (เร็ว / ไฟล์เล็ก)</option>
                <option value={150}>150 DPI (มาตรฐาน)</option>
                <option value={220}>220 DPI (คมชัดสูง)</option>
                <option value={300}>300 DPI (ระดับสิ่งพิมพ์)</option>
              </select>
            </div>
          </div>
        )}

        {tool.id === "compress-pdf" && (
          <div className="grid grid-cols-3 gap-3">
            {(["low", "medium", "high"] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setCompressLevel(lvl)}
                className={`rounded-2xl border p-3 text-center text-xs font-bold transition ${
                  compressLevel === lvl
                    ? "border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300"
                    : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                }`}
              >
                {lvl === "low"
                  ? lang === "th" ? "บีบอัดน้อย (คมชัดสุด)" : "Low (Best Quality)"
                  : lvl === "medium"
                  ? lang === "th" ? "สมดุล (แนะนำ)" : "Medium (Balanced)"
                  : lang === "th" ? "บีบอัดสูงสุด (ไฟล์เล็กสุด)" : "High (Smallest Size)"}
              </button>
            ))}
          </div>
        )}

        {tool.id === "protect-watermark-pdf" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              {(["watermark", "protect", "unlock"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSecTab(tab)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold ${
                    secTab === tab
                      ? "bg-slate-900 text-white dark:bg-orange-500"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tab === "watermark"
                    ? lang === "th" ? "ใส่ลายน้ำ" : "Watermark"
                    : tab === "protect"
                    ? lang === "th" ? "ล็อกรหัสผ่าน" : "Protect PDF"
                    : lang === "th" ? "ปลดล็อกรหัสผ่าน" : "Unlock PDF"}
                </button>
              ))}
            </div>

            {secTab === "watermark" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  placeholder="ข้อความลายน้ำ (รองรับภาษาไทย)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <div>
                  <label className="text-xs font-bold text-slate-500">
                    Opacity: {Math.round(wmOpacity * 100)}%
                  </label>
                  <input
                    type="range"
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    value={wmOpacity}
                    onChange={(e) => setWmOpacity(Number(e.target.value))}
                    className="w-full accent-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500">Angle: {wmAngle}°</label>
                  <input
                    type="range"
                    min={-60}
                    max={60}
                    step={5}
                    value={wmAngle}
                    onChange={(e) => setWmAngle(Number(e.target.value))}
                    className="w-full accent-orange-500"
                  />
                </div>
              </div>
            ) : (
              <input
                type="password"
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
                placeholder={lang === "th" ? "กรอกรหัสผ่าน PDF" : "Enter PDF password"}
                className="w-full max-w-sm rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            )}
          </div>
        )}

        {tool.id === "office-to-pdf" && (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {lang === "th"
              ? "รองรับ Word (.docx/.doc), Excel (.xlsx/.xls), PowerPoint (.pptx/.ppt), HTML, Markdown (.md) และ Text (.txt) แปลงเป็น PDF พร้อมฟอนต์ภาษาไทย"
              : "Supports Word, Excel, PowerPoint, HTML, Markdown, and Text files to PDF with Thai typography."}
          </p>
        )}

        {tool.id === "image-convert" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Target Format</label>
              <select
                value={imgTargetFmt}
                onChange={(e) => setImgTargetFmt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="webp">WebP (ไฟล์เล็กมาก)</option>
                <option value="jpg">JPG</option>
                <option value="png">PNG</option>
                <option value="ico">ICO (Favicon)</option>
                <option value="bmp">BMP</option>
                <option value="gif">GIF</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Quality: {imgQuality}%
              </label>
              <input
                type="range"
                min={20}
                max={100}
                value={imgQuality}
                onChange={(e) => setImgQuality(Number(e.target.value))}
                className="mt-2.5 w-full accent-violet-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {lang === "th" ? "ความกว้างสูงสุด (px, เว้นว่าง=เดิม)" : "Max Width (px, optional)"}
              </label>
              <input
                type="number"
                value={imgMaxW}
                onChange={(e) => setImgMaxW(e.target.value)}
                placeholder="e.g. 1920"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        )}

        {tool.id === "audio-convert" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Audio Format</label>
              <select
                value={audioFmt}
                onChange={(e) => setAudioFmt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="mp3">MP3</option>
                <option value="wav">WAV (Lossless)</option>
                <option value="aac">AAC</option>
                <option value="ogg">OGG</option>
                <option value="flac">FLAC (Lossless)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Bitrate</label>
              <select
                value={audioBitrate}
                onChange={(e) => setAudioBitrate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="128k">128 kbps</option>
                <option value="192k">192 kbps (แนะนำ)</option>
                <option value="320k">320 kbps (สูงสุด)</option>
              </select>
            </div>
          </div>
        )}

        {tool.id === "video-convert" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Video Format</label>
              <select
                value={videoFmt}
                onChange={(e) => setVideoFmt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="mp4">MP4 (H.264)</option>
                <option value="webm">WebM (VP9)</option>
                <option value="mov">MOV</option>
                <option value="gif">Animated GIF</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Resolution</label>
              <select
                value={videoRes}
                onChange={(e) => setVideoRes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="original">{lang === "th" ? "ขนาดเดิม (Original)" : "Original"}</option>
                <option value="1080">1080p Full HD</option>
                <option value="720">720p HD</option>
                <option value="480">480p (ไฟล์เล็ก)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                {lang === "th" ? "ขนาดไฟล์ / คุณภาพวิดีโอ" : "Video Quality"}
              </label>
              <select
                value={videoCrf}
                onChange={(e) => setVideoCrf(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                <option value={20}>{lang === "th" ? "คมชัดสูงสุด (ไฟล์ใหญ่หน่อย)" : "High Quality"}</option>
                <option value={26}>{lang === "th" ? "สมดุล (แนะนำ — ชัดและไฟล์กำลังดี)" : "Balanced (Recommended)"}</option>
                <option value={32}>{lang === "th" ? "ไฟล์เล็กสุด (ส่งไลน์/แชตไว)" : "Smallest Size"}</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || files.length === 0}
          className="squish-btn inline-flex items-center gap-2 rounded-full bg-neutral-900 px-7 py-3.5 text-sm font-extrabold text-white shadow-md hover:bg-neutral-800 disabled:opacity-40 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          <Sparkles className="h-4 w-4" />
          {submitting
            ? lang === "th" ? "กำลังส่งไฟล์ให้น้องแมว..." : "Uploading..."
            : lang === "th" ? "เริ่มแปลงไฟล์เลย →" : "Start Conversion →"}
        </button>
        {files.length > 0 && (
          <CatMascot
            mood="excited"
            size={60}
            interactive={false}
          />
        )}
      </div>
    </div>
  );
}
