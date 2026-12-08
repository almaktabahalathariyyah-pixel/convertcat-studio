"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { Archive, Download, FileDown, Images, UploadCloud } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatBytes } from "@/lib/tools";
import { rewardPetForConversion } from "@/lib/pet";

interface RenderedPage {
  pageNum: number;
  name: string;
  url: string;
  size: number;
}

function parsePageRange(raw: string, total: number): number[] {
  const trimmed = raw.trim();
  if (!trimmed) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set<number>();
  for (const part of trimmed.split(",")) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes("-")) {
      const [a, b] = token.split("-").map((s) => parseInt(s.trim(), 10));
      if (!isNaN(a) && !isNaN(b)) {
        const start = Math.max(1, Math.min(a, b));
        const end = Math.min(total, Math.max(a, b));
        for (let p = start; p <= end; p++) set.add(p);
      }
    } else {
      const p = parseInt(token, 10);
      if (!isNaN(p) && p >= 1 && p <= total) set.add(p);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export default function PdfToImagesTool({ initialFile }: { initialFile?: File | null }) {
  const { lang, pushHistory } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageScope, setPageScope] = useState<"all" | "custom">("all");
  const [pageRange, setPageRange] = useState("");
  const [fmt, setFmt] = useState<"png" | "jpg" | "webp">("png");
  const [scale, setScale] = useState<number>(2);
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [renderedPages, setRenderedPages] = useState<RenderedPage[]>([]);
  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const [zipName, setZipName] = useState("images.zip");
  const [zipSize, setZipSize] = useState(0);
  const [error, setError] = useState("");

  const urlsToRevokeRef = useRef<string[]>([]);

  const cleanupUrls = () => {
    urlsToRevokeRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsToRevokeRef.current = [];
  };

  useEffect(() => () => cleanupUrls(), []);

  const inspectFile = async (f: File) => {
    cleanupUrls();
    setFile(f);
    setZipUrl(null);
    setRenderedPages([]);
    setError("");
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
      const buf = await f.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: buf }).promise;
      setTotalPages(pdf.numPages);
    } catch {
      setTotalPages(0);
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith(".pdf")) {
      inspectFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const selectedPages = useMemo(() => {
    if (!totalPages) return [];
    if (pageScope === "all") return Array.from({ length: totalPages }, (_, i) => i + 1);
    return parsePageRange(pageRange, totalPages);
  }, [pageScope, pageRange, totalPages]);

  const handleConvert = async () => {
    if (!file) return;
    cleanupUrls();
    setConverting(true);
    setProgress(5);
    setError("");
    setRenderedPages([]);
    setZipUrl(null);

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

      const buf = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: buf }).promise;
      const pagesToRender =
        pageScope === "custom" && pageRange.trim()
          ? parsePageRange(pageRange, pdf.numPages)
          : Array.from({ length: pdf.numPages }, (_, i) => i + 1);

      if (pagesToRender.length === 0) {
        throw new Error(
          lang === "th"
            ? `ไม่พบหน้าที่ระบุ (ไฟล์นี้มีทั้งหมด ${pdf.numPages} หน้า)`
            : `No valid pages matched (PDF has ${pdf.numPages} pages)`
        );
      }

      const mime = fmt === "jpg" ? "image/jpeg" : fmt === "webp" ? "image/webp" : "image/png";
      const stem = file.name.replace(/\.pdf$/i, "");
      const results: RenderedPage[] = [];
      const zip = new JSZip();

      for (let idx = 0; idx < pagesToRender.length; idx++) {
        const pageNum = pagesToRender[idx];
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          if (fmt === "jpg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
        const blob = await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b!), mime, 0.92)
        );
        const pageName = `${stem}_page_${String(pageNum).padStart(3, "0")}.${fmt}`;
        const url = URL.createObjectURL(blob);
        urlsToRevokeRef.current.push(url);
        results.push({ pageNum, name: pageName, url, size: blob.size });
        zip.file(pageName, blob);
        setProgress(Math.round(((idx + 1) / pagesToRender.length) * 88));
      }

      setRenderedPages(results);

      let outSize = results[0].size;
      if (results.length > 1) {
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const zUrl = URL.createObjectURL(zipBlob);
        urlsToRevokeRef.current.push(zUrl);
        setZipUrl(zUrl);
        setZipName(`${stem}_images.zip`);
        setZipSize(zipBlob.size);
        outSize = zipBlob.size;
      }

      setProgress(100);
      rewardPetForConversion();
      pushHistory({
        id: `pdf2img-${Date.now()}`,
        toolId: "pdf-to-images",
        toolNameTh: "PDF เป็นรูปภาพ",
        toolNameEn: "PDF to Images",
        filename: results.length === 1 ? results[0].name : `${stem}_images.zip`,
        outputSize: outSize,
        createdAt: new Date().toISOString(),
        mode: "client",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setConverting(false);
    }
  };

  const downloadAllIndividual = () => {
    renderedPages.forEach((p, idx) => {
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = p.url;
        a.download = p.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, idx * 180);
    });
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
          if (f && f.name.toLowerCase().endsWith(".pdf")) inspectFile(f);
        }}
        className={`minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
            : "border-neutral-300/90 hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white"
        }`}
      >
        <UploadCloud className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2.5 text-sm font-bold text-neutral-900 dark:text-white">
          {file
            ? `${file.name} (${formatBytes(file.size)}${totalPages ? ` • ${totalPages} ${lang === "th" ? "หน้า" : "pages"}` : ""})`
            : lang === "th"
            ? "คลิกหรือลากไฟล์ PDF มาวางที่นี่ (แปลงไวในเครื่องทันที!)"
            : "Click or drop a PDF here (Instant in-browser conversion!)"}
        </span>
        <input
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) inspectFile(f);
          }}
        />
      </label>

      <div className="minimal-card space-y-4 rounded-[24px] p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
              {lang === "th" ? "สกุลรูปภาพ" : "Image Format"}
            </label>
            <select
              value={fmt}
              onChange={(e) => setFmt(e.target.value as "png" | "jpg" | "webp")}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            >
              <option value="png">PNG (คมชัดสูงสุด)</option>
              <option value="jpg">JPG (ไฟล์เล็ก ส่งไลน์ไว)</option>
              <option value="webp">WebP (ไฟล์เล็กมาก)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
              {lang === "th" ? "ความคมชัด" : "Quality"}
            </label>
            <select
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
            >
              <option value={1.5}>{lang === "th" ? "มาตรฐาน (ไวสุด ไฟล์เล็ก)" : "Standard (Fastest)"}</option>
              <option value={2}>{lang === "th" ? "คมชัดสูง (แนะนำ)" : "High (Recommended)"}</option>
              <option value={3}>{lang === "th" ? "คมชัดระดับสิ่งพิมพ์" : "Print Quality"}</option>
            </select>
          </div>
        </div>

        {/* Specific Page Range Picker */}
        <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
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

          {totalPages > 0 && pageScope === "custom" && pageRange.trim() && (
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {lang === "th"
                ? `เลือก ${selectedPages.length} จาก ${totalPages} หน้า`
                : `${selectedPages.length} of ${totalPages} pages`}
            </span>
          )}
        </div>
      </div>

      {converting && (
        <div className="minimal-card rounded-2xl p-4">
          <div className="flex justify-between text-xs font-bold">
            <span>{lang === "th" ? "กำลังแปลงหน้า PDF เป็นรูปภาพ..." : "Rendering pages..."}</span>
            <span className="font-mono">{progress}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <div
              className="h-full rounded-full bg-neutral-900 transition-all dark:bg-white"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-600">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleConvert}
          disabled={converting || !file}
          className="squish-btn inline-flex items-center gap-2 rounded-full bg-neutral-900 px-7 py-3 text-sm font-extrabold text-white shadow-md disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          <Images className="h-4 w-4" />
          {converting
            ? lang === "th" ? "กำลังแปลง..." : "Converting..."
            : lang === "th" ? "แปลงเป็นรูปภาพทันที →" : "Convert to Images →"}
        </button>

        {/* Download Option 1: Single file OR ZIP */}
        {renderedPages.length === 1 && (
          <a
            href={renderedPages[0].url}
            download={renderedPages[0].name}
            className="squish-btn inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            {lang === "th"
              ? `ดาวน์โหลดไฟล์รูป (${formatBytes(renderedPages[0].size)})`
              : `Download Image (${formatBytes(renderedPages[0].size)})`}
          </a>
        )}

        {renderedPages.length > 1 && zipUrl && (
          <>
            <a
              href={zipUrl}
              download={zipName}
              className="squish-btn inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-xs font-extrabold text-white shadow-md hover:bg-emerald-700"
            >
              <Archive className="h-4 w-4" />
              {lang === "th"
                ? `ดาวน์โหลดรวม ZIP (${formatBytes(zipSize)})`
                : `Download ZIP (${formatBytes(zipSize)})`}
            </a>

            <button
              type="button"
              onClick={downloadAllIndividual}
              className="squish-btn inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs font-extrabold text-neutral-800 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            >
              <FileDown className="h-4 w-4" />
              {lang === "th"
                ? `ดาวน์โหลดไฟล์ดิบแยกทีละรูป (${renderedPages.length} ไฟล์)`
                : `Download Raw Files (${renderedPages.length})`}
            </button>
          </>
        )}
      </div>

      {/* Every page preview card has its own 1-click raw file download button */}
      {renderedPages.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {renderedPages.map((item) => (
            <div key={item.pageNum} className="minimal-card flex flex-col justify-between overflow-hidden rounded-2xl p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={`Page ${item.pageNum}`}
                className="h-40 w-full rounded-xl bg-neutral-50 object-contain dark:bg-neutral-800"
              />
              <div className="mt-2 flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-bold text-neutral-500">
                  #{item.pageNum} • {formatBytes(item.size)}
                </span>
                <a
                  href={item.url}
                  download={item.name}
                  className="squish-btn inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-[10px] font-bold text-white dark:bg-white dark:text-neutral-900"
                >
                  <Download className="h-3 w-3" />
                  {fmt.toUpperCase()}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
