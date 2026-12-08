"use client";

import React, { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowDown, ArrowUp, Download, FilePlus2, Layers, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatBytes } from "@/lib/tools";
import { rewardPetForConversion } from "@/lib/pet";

interface PdfEntry {
  id: string;
  file: File;
  pages: number;
}

export default function MergePdfTool({ initialFile }: { initialFile?: File | null }) {
  const { lang, pushHistory } = useApp();
  const [entries, setEntries] = useState<PdfEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState(0);

  const addFiles = async (files: FileList | File[]) => {
    setError("");
    const arr = Array.from(files).filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    const next: PdfEntry[] = [];
    for (const file of arr) {
      try {
        const bytes = await file.arrayBuffer();
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        next.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          pages: doc.getPageCount(),
        });
      } catch {
        setError(lang === "th" ? `ไม่สามารถอ่านไฟล์ ${file.name}` : `Cannot read ${file.name}`);
      }
    }
    setEntries((prev) => [...prev, ...next]);
    setResultUrl(null);
  };

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith(".pdf")) {
      addFiles([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const move = (idx: number, dir: -1 | 1) => {
    setEntries((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleMerge = async () => {
    if (entries.length < 2) {
      setError(lang === "th" ? "กรุณาเลือกไฟล์ PDF อย่างน้อย 2 ไฟล์" : "Please select at least 2 PDF files");
      return;
    }
    setMerging(true);
    setError("");
    try {
      const merged = await PDFDocument.create();
      for (const entry of entries) {
        const bytes = await entry.file.arrayBuffer();
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const outBytes = await merged.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResultUrl(url);
      setResultSize(blob.size);
      rewardPetForConversion();
      pushHistory({
        id: `merge-${Date.now()}`,
        toolId: "merge-pdf",
        toolNameTh: "รวมไฟล์ PDF",
        toolNameEn: "Merge PDF",
        filename: "merged_convertcat.pdf",
        outputSize: blob.size,
        createdAt: new Date().toISOString(),
        mode: "client",
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-5">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
        }}
        className={`minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
            : "border-neutral-300/90 hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white"
        }`}
      >
        <FilePlus2 className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
          {lang === "th" ? "คลิกหรือลากไฟล์ PDF หลายไฟล์มาวางที่นี่" : "Click or drop multiple PDF files here"}
        </span>
        <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {lang === "th" ? "รวมไฟล์บนเบราว์เซอร์ทันที ไม่ต้องอัปโหลดขึ้นเซิร์ฟเวอร์" : "Merged instantly in your browser — 100% private"}
        </span>
        <input
          type="file"
          accept=".pdf,application/pdf"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
      </label>

      {entries.length > 0 && (
        <div className="space-y-2">
          {entries.map((entry, idx) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-xs font-extrabold text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {entry.file.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {entry.pages} {lang === "th" ? "หน้า" : "pages"} • {formatBytes(entry.file.size)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === entries.length - 1}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEntries((p) => p.filter((x) => x.id !== entry.id))}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleMerge}
          disabled={merging || entries.length < 2}
          className="squish-btn inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3 text-sm font-extrabold text-white shadow-md disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          <Layers className="h-4 w-4" />
          {merging
            ? lang === "th" ? "กำลังรวมไฟล์..." : "Merging..."
            : lang === "th" ? `รวม ${entries.length} ไฟล์เป็น PDF เดียว` : `Merge ${entries.length} PDFs`}
        </button>

        {resultUrl && (
          <a
            href={resultUrl}
            download="merged_convertcat.pdf"
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-emerald-600"
          >
            <Download className="h-4 w-4" />
            {lang === "th" ? `ดาวน์โหลด (${formatBytes(resultSize)})` : `Download (${formatBytes(resultSize)})`}
          </a>
        )}
      </div>
    </div>
  );
}
