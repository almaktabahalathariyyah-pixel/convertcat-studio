"use client";

import React, { useEffect, useState } from "react";
import { degrees, PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import {
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Download,
  RotateCw,
  Scissors,
  Square,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatBytes } from "@/lib/tools";
import { rewardPetForConversion } from "@/lib/pet";

interface PageItem {
  id: string;
  origIndex: number;
  rotation: number;
  selected: boolean;
  thumb: string;
}

export default function OrganizePdfTool({ initialFile }: { initialFile?: File | null }) {
  const { lang, pushHistory } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [splitRawFiles, setSplitRawFiles] = useState<{ name: string; url: string; size: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState("organized.pdf");
  const [downloadSize, setDownloadSize] = useState(0);

  const loadPdf = async (f: File) => {
    setFile(f);
    setLoading(true);
    setError("");
    setDownloadUrl(null);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

      const buf = await f.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: buf }).promise;
      const items: PageItem[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.4 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
        items.push({
          id: `p-${i}-${Date.now()}`,
          origIndex: i - 1,
          rotation: 0,
          selected: true,
          thumb: canvas.toDataURL("image/jpeg", 0.75),
        });
      }
      setPages(items);
    } catch (e) {
      setError(lang === "th" ? `ไม่สามารถโหลดหน้า PDF: ${String(e)}` : `Failed to load PDF: ${String(e)}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith(".pdf")) {
      loadPdf(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const rotatePage = (idx: number) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const rotateAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 })));
  };

  const deletePage = (idx: number) => {
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    setPages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const toggleSelect = (idx: number) => {
    setPages((prev) => prev.map((p, i) => (i === idx ? { ...p, selected: !p.selected } : p)));
  };

  const buildPdf = async (onlySelected: boolean) => {
    if (!file) return;
    const chosen = onlySelected ? pages.filter((p) => p.selected) : pages;
    if (chosen.length === 0) {
      setError(lang === "th" ? "ไม่มีหน้าที่เลือกไว้" : "No pages selected");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const srcBytes = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
      const outDoc = await PDFDocument.create();

      for (const item of chosen) {
        const [copied] = await outDoc.copyPages(srcDoc, [item.origIndex]);
        if (item.rotation) {
          const cur = copied.getRotation().angle;
          copied.setRotation(degrees((cur + item.rotation) % 360));
        }
        outDoc.addPage(copied);
      }

      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const stem = file.name.replace(/\.pdf$/i, "");
      const outName = `${stem}_${onlySelected ? "extracted" : "organized"}.pdf`;
      setDownloadUrl(URL.createObjectURL(blob));
      setDownloadName(outName);
      setDownloadSize(blob.size);
      setSplitRawFiles([]);
      rewardPetForConversion();
      pushHistory({
        id: `org-${Date.now()}`,
        toolId: "organize-pdf",
        toolNameTh: "จัดหน้า / แยก PDF",
        toolNameEn: "Organize & Split PDF",
        filename: outName,
        outputSize: blob.size,
        createdAt: new Date().toISOString(),
        mode: "client",
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const splitEachPageZip = async () => {
    if (!file || pages.length === 0) return;
    setSaving(true);
    setError("");
    try {
      const srcBytes = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
      const zip = new JSZip();
      const stem = file.name.replace(/\.pdf$/i, "");

      const rawList: { name: string; url: string; size: number }[] = [];
      for (let i = 0; i < pages.length; i++) {
        const item = pages[i];
        const single = await PDFDocument.create();
        const [copied] = await single.copyPages(srcDoc, [item.origIndex]);
        if (item.rotation) {
          copied.setRotation(degrees((copied.getRotation().angle + item.rotation) % 360));
        }
        single.addPage(copied);
        const bytes = await single.save();
        const pName = `${stem}_page_${String(i + 1).padStart(3, "0")}.pdf`;
        const pBlob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
        rawList.push({ name: pName, url: URL.createObjectURL(pBlob), size: pBlob.size });
        zip.file(pName, bytes);
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const outName = `${stem}_split_pages.zip`;
      setSplitRawFiles(rawList);
      setDownloadUrl(URL.createObjectURL(zipBlob));
      setDownloadName(outName);
      setDownloadSize(zipBlob.size);
      rewardPetForConversion();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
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
          const f = e.dataTransfer.files?.[0];
          if (f && f.name.toLowerCase().endsWith(".pdf")) loadPdf(f);
        }}
        className={`minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-7 text-center transition ${
          dragging
            ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
            : "border-neutral-300/90 hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white"
        }`}
      >
        <UploadCloud className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
          {file
            ? file.name
            : lang === "th"
            ? "เลือกไฟล์ PDF เพื่อพรีวิว แยก ลบ หมุน และสลับหน้า"
            : "Choose a PDF to preview, split, delete, rotate & reorder pages"}
        </span>
        <input
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && loadPdf(e.target.files[0])}
        />
      </label>

      {loading && (
        <div className="rounded-2xl bg-slate-100 p-6 text-center text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {lang === "th" ? "กำลังสร้างพรีวิวทุกหน้า..." : "Rendering page thumbnails..."}
        </div>
      )}

      {pages.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {lang === "th"
                ? `ทั้งหมด ${pages.length} หน้า (เลือกไว้ ${pages.filter((p) => p.selected).length} หน้า)`
                : `${pages.length} pages (${pages.filter((p) => p.selected).length} selected)`}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={rotateAll}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCw className="h-3.5 w-3.5" />
                {lang === "th" ? "หมุนทุกหน้า 90°" : "Rotate All 90°"}
              </button>
              <button
                type="button"
                onClick={() => setPages((p) => p.map((x) => ({ ...x, selected: true })))}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {lang === "th" ? "เลือกทั้งหมด" : "Select All"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                className={`rounded-2xl border p-2.5 transition ${
                  p.selected
                    ? "border-orange-400 bg-orange-50/40 dark:border-orange-600 dark:bg-orange-950/20"
                    : "border-slate-200 bg-white opacity-75 dark:border-slate-800 dark:bg-slate-900"
                }`}
              >
                <div className="mb-2 flex items-center justify-between text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => toggleSelect(idx)}
                    className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200"
                  >
                    {p.selected ? (
                      <CheckSquare className="h-4 w-4 text-orange-500" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                    #{idx + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePage(idx)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950"
                    title="Delete page"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex h-40 items-center justify-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.thumb}
                    alt={`Page ${idx + 1}`}
                    style={{ transform: `rotate(${p.rotation}deg)` }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                </div>

                <div className="mt-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => movePage(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotatePage(idx)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-100 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <RotateCw className="h-3 w-3" />
                    {p.rotation}°
                  </button>
                  <button
                    type="button"
                    onClick={() => movePage(idx, 1)}
                    disabled={idx === pages.length - 1}
                    className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => buildPdf(false)}
              disabled={saving}
              className="squish-btn inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-extrabold text-white shadow-md disabled:opacity-40 dark:bg-white dark:text-neutral-900"
            >
              <Scissors className="h-4 w-4" />
              {lang === "th" ? "บันทึกไฟล์ที่จัดหน้าใหม่" : "Save Organized PDF"}
            </button>

            <button
              type="button"
              onClick={() => buildPdf(true)}
              disabled={saving}
              className="squish-btn inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-sm font-bold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            >
              {lang === "th" ? "แยกเฉพาะหน้าที่ติ๊กเลือก" : "Extract Selected Pages"}
            </button>

            <button
              type="button"
              onClick={splitEachPageZip}
              disabled={saving}
              className="squish-btn inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-sm font-bold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            >
              {lang === "th" ? "แยกทุกหน้าเป็นไฟล์เดี่ยว (ZIP / ไฟล์ดิบ)" : "Split Every Page (ZIP / Raw)"}
            </button>
          </div>
        </>
      )}

      {error && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {downloadUrl && (
        <div className="minimal-card space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-neutral-900 dark:text-white">{downloadName}</div>
              <div className="text-xs text-neutral-500">{formatBytes(downloadSize)}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={downloadUrl}
                download={downloadName}
                className="squish-btn inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                {splitRawFiles.length > 0
                  ? lang === "th" ? "ดาวน์โหลดรวม ZIP" : "Download ZIP"
                  : lang === "th" ? "ดาวน์โหลด" : "Download"}
              </a>
              {splitRawFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    splitRawFiles.forEach((f, idx) => {
                      setTimeout(() => {
                        const a = document.createElement("a");
                        a.href = f.url;
                        a.download = f.name;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      }, idx * 180);
                    });
                  }}
                  className="squish-btn inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-bold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  {lang === "th" ? `โหลดไฟล์ดิบแยกทุกหน้า (${splitRawFiles.length})` : `Download All Raw (${splitRawFiles.length})`}
                </button>
              )}
            </div>
          </div>

          {splitRawFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-neutral-100 pt-3 dark:border-neutral-800">
              {splitRawFiles.map((f, i) => (
                <a
                  key={f.name}
                  href={f.url}
                  download={f.name}
                  className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-bold text-neutral-700 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                >
                  <Download className="h-3 w-3" />
                  {lang === "th" ? `หน้า ${i + 1}` : `Page ${i + 1}`}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
