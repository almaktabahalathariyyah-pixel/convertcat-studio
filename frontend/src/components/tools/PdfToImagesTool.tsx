"use client";

import React, { useEffect, useState } from "react";
import JSZip from "jszip";
import { Download, Images, UploadCloud } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatBytes } from "@/lib/tools";
import { rewardPetForConversion } from "@/lib/pet";

export default function PdfToImagesTool({ initialFile }: { initialFile?: File | null }) {
  const { lang, pushHistory } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [fmt, setFmt] = useState<"png" | "jpg" | "webp">("png");
  const [scale, setScale] = useState<number>(2); // 1.5=normal, 2=sharp, 3=print
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previews, setPreviews] = useState<string[]>([]);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState("images.zip");
  const [downloadSize, setDownloadSize] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith(".pdf")) {
      setFile(initialFile);
    }
  }, [initialFile]);

  const handleConvert = async () => {
    if (!file) return;
    setConverting(true);
    setProgress(5);
    setError("");
    setPreviews([]);
    setDownloadUrl(null);

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

      const buf = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: buf }).promise;
      const total = pdf.numPages;
      const mime = fmt === "jpg" ? "image/jpeg" : fmt === "webp" ? "image/webp" : "image/png";
      const stem = file.name.replace(/\.pdf$/i, "");

      const blobs: { name: string; blob: Blob; url: string }[] = [];

      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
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
        const pageName = `${stem}_page_${String(i).padStart(3, "0")}.${fmt}`;
        blobs.push({ name: pageName, blob, url: URL.createObjectURL(blob) });
        setProgress(Math.round((i / total) * 90));
      }

      setPreviews(blobs.slice(0, 8).map((b) => b.url));

      if (blobs.length === 1) {
        setDownloadUrl(blobs[0].url);
        setDownloadName(blobs[0].name);
        setDownloadSize(blobs[0].blob.size);
      } else {
        const zip = new JSZip();
        blobs.forEach((b) => zip.file(b.name, b.blob));
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const outName = `${stem}_images.zip`;
        setDownloadUrl(URL.createObjectURL(zipBlob));
        setDownloadName(outName);
        setDownloadSize(zipBlob.size);
      }

      setProgress(100);
      rewardPetForConversion();
      pushHistory({
        id: `pdf2img-${Date.now()}`,
        toolId: "pdf-to-images",
        toolNameTh: "PDF เป็นรูปภาพ",
        toolNameEn: "PDF to Images",
        filename: blobs.length === 1 ? blobs[0].name : `${stem}_images.zip`,
        outputSize: downloadSize || blobs[0].blob.size,
        createdAt: new Date().toISOString(),
        mode: "client",
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-5">
      <label className="minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed border-neutral-300/90 p-8 text-center transition hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white">
        <UploadCloud className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2.5 text-sm font-bold text-neutral-900 dark:text-white">
          {file
            ? `${file.name} (${formatBytes(file.size)})`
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
            if (f) {
              setFile(f);
              setDownloadUrl(null);
              setPreviews([]);
            }
          }}
        />
      </label>

      <div className="minimal-card grid grid-cols-1 gap-4 rounded-[24px] p-5 sm:grid-cols-2">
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

      <div className="flex flex-wrap items-center gap-3">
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

        {downloadUrl && (
          <a
            href={downloadUrl}
            download={downloadName}
            className="squish-btn inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            {lang === "th" ? `ดาวน์โหลด (${formatBytes(downloadSize)})` : `Download (${formatBytes(downloadSize)})`}
          </a>
        )}
      </div>

      {previews.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {previews.map((src, i) => (
            <div key={i} className="minimal-card overflow-hidden rounded-2xl p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Page ${i + 1}`} className="h-40 w-full object-contain rounded-xl bg-neutral-50" />
              <div className="mt-1.5 text-center font-mono text-[10px] font-bold text-neutral-400">
                #{i + 1}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
