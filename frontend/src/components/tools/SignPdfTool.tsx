"use client";

import React, { useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  PenTool,
  UploadCloud,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatBytes } from "@/lib/tools";
import { rewardPetForConversion } from "@/lib/pet";

export default function SignPdfTool({ initialFile }: { initialFile?: File | null }) {
  const { lang, pushHistory } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagePreviewUrl, setPagePreviewUrl] = useState<string | null>(null);
  const [pageDims, setPageDims] = useState({ w: 595, h: 842 });

  // Signature pad state
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [inkColor, setInkColor] = useState("#1d4ed8"); // Classic blue pen
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);

  // Placement state (normalized 0..1 relative to page)
  const [sigX, setSigX] = useState(0.68);
  const [sigY, setSigY] = useState(0.82);
  const [sigWidthPct, setSigWidthPct] = useState(24); // % of page width

  const [saving, setSaving] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState(0);
  const [error, setError] = useState("");

  const renderPagePreview = async (f: File, pageNum: number) => {
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
      const buf = await f.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: buf }).promise;
      setTotalPages(pdf.numPages);
      const safePage = Math.max(1, Math.min(pageNum, pdf.numPages));
      setCurrentPage(safePage);

      const page = await pdf.getPage(safePage);
      const baseVp = page.getViewport({ scale: 1 });
      setPageDims({ w: baseVp.width, h: baseVp.height });

      const viewport = page.getViewport({ scale: 1.4 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
      setPagePreviewUrl(canvas.toDataURL("image/png"));
    } catch (e) {
      setError(String(e));
    }
  };

  const handleSelectPdf = (f: File) => {
    setFile(f);
    setResultUrl(null);
    setError("");
    renderPagePreview(f, 1);
  };

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith(".pdf")) {
      handleSelectPdf(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const changePage = (nextPage: number) => {
    if (!file || nextPage < 1 || nextPage > totalPages) return;
    renderPagePreview(file, nextPage);
  };

  // Drawing handlers on signature pad
  const getPadCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onPadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    isDrawingRef.current = true;
    const { x, y } = getPadCoords(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const onPadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = padRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getPadCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const onPadUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = padRef.current;
    if (canvas) {
      setSigDataUrl(canvas.toDataURL("image/png"));
    }
  };

  const clearPad = () => {
    const canvas = padRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSigDataUrl(null);
  };

  const handleUploadSigImage = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSigDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(f);
  };

  const handlePlaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    setSigX(nx);
    setSigY(ny);
  };

  const handleSaveSignedPdf = async () => {
    if (!file || !sigDataUrl) {
      setError(
        lang === "th"
          ? "กรุณาเลือกไฟล์ PDF และวาด (หรืออัปโหลด) ลายเซ็นก่อนครับ"
          : "Please select a PDF and draw or upload a signature first"
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const pdfBytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const sigRes = await fetch(sigDataUrl);
      const sigBytes = await sigRes.arrayBuffer();
      const sigImg = await doc.embedPng(sigBytes);

      const page = doc.getPage(currentPage - 1);
      const { width: pw, height: ph } = page.getSize();
      const drawW = (pw * sigWidthPct) / 100;
      const drawH = (sigImg.height / sigImg.width) * drawW;

      // PDF coordinates have origin at bottom-left
      const pdfX = sigX * pw - drawW / 2;
      const pdfY = (1 - sigY) * ph - drawH / 2;

      page.drawImage(sigImg, {
        x: Math.max(0, Math.min(pw - drawW, pdfX)),
        y: Math.max(0, Math.min(ph - drawH, pdfY)),
        width: drawW,
        height: drawH,
      });

      const outBytes = await doc.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const stem = file.name.replace(/\.pdf$/i, "");
      setResultUrl(URL.createObjectURL(blob));
      setResultSize(blob.size);
      rewardPetForConversion();
      pushHistory({
        id: `sign-${Date.now()}`,
        toolId: "sign-pdf",
        toolNameTh: "เซ็นชื่อบน PDF",
        toolNameEn: "Sign PDF",
        filename: `${stem}_signed.pdf`,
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

  return (
    <div className="space-y-5">
      {/* PDF Dropzone */}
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
          if (f && f.name.toLowerCase().endsWith(".pdf")) handleSelectPdf(f);
        }}
        className={`minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-7 text-center transition ${
          dragging
            ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
            : "border-neutral-300/90 hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white"
        }`}
      >
        <UploadCloud className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2 text-sm font-bold text-neutral-900 dark:text-white">
          {file
            ? `${file.name} (${formatBytes(file.size)})`
            : lang === "th"
            ? "คลิกหรือลากไฟล์ PDF ที่ต้องการเซ็นชื่อมาวางที่นี่"
            : "Click or drop a PDF to sign"}
        </span>
        <input
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleSelectPdf(e.target.files[0])}
        />
      </label>

      {/* Signature Pad */}
      <div className="minimal-card rounded-[24px] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-extrabold text-neutral-900 dark:text-white">
            1. {lang === "th" ? "วาดลายเซ็นของคุณ (หรืออัปโหลดรูป PNG)" : "Draw your signature (or upload PNG)"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { color: "#1d4ed8", label: "น้ำเงิน" },
              { color: "#111111", label: "ดำ" },
              { color: "#dc2626", label: "แดง" },
            ].map((c) => (
              <button
                key={c.color}
                type="button"
                onClick={() => setInkColor(c.color)}
                className={`h-6 w-6 rounded-full border-2 transition ${
                  inkColor === c.color ? "scale-110 border-neutral-900 dark:border-white" : "border-transparent"
                }`}
                style={{ backgroundColor: c.color }}
                title={c.label}
              />
            ))}
            <input
              type="range"
              min={1.5}
              max={6}
              step={0.5}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-16 accent-neutral-900"
              title="Stroke width"
            />
            <label className="cursor-pointer rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-bold text-neutral-700 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
              {lang === "th" ? "อัปโหลด PNG" : "Upload PNG"}
              <input
                type="file"
                accept="image/png"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleUploadSigImage(e.target.files[0])}
              />
            </label>
            <button
              type="button"
              onClick={clearPad}
              className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-bold text-neutral-600 hover:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
            >
              <Eraser className="h-3 w-3" />
              {lang === "th" ? "ล้าง" : "Clear"}
            </button>
          </div>
        </div>

        <canvas
          ref={padRef}
          width={560}
          height={160}
          onPointerDown={onPadDown}
          onPointerMove={onPadMove}
          onPointerUp={onPadUp}
          onPointerLeave={onPadUp}
          className="h-36 w-full cursor-crosshair touch-none rounded-2xl border border-dashed border-neutral-300 bg-white dark:border-neutral-700"
        />
      </div>

      {/* Live PDF Page Placement Preview */}
      {pagePreviewUrl && (
        <div className="minimal-card rounded-[24px] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-extrabold text-neutral-900 dark:text-white">
              2. {lang === "th" ? "คลิกบนหน้าเอกสารเพื่อวางตำแหน่งลายเซ็น" : "Click on the page to place your signature"}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-500">
                <span>{lang === "th" ? "ขนาด:" : "Size:"}</span>
                <input
                  type="range"
                  min={10}
                  max={50}
                  value={sigWidthPct}
                  onChange={(e) => setSigWidthPct(Number(e.target.value))}
                  className="w-24 accent-neutral-900"
                />
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => changePage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    className="rounded-full border border-neutral-200 p-1 disabled:opacity-30 dark:border-neutral-700"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-xs font-bold">
                    {currentPage}/{totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => changePage(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                    className="rounded-full border border-neutral-200 p-1 disabled:opacity-30 dark:border-neutral-700"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            onClick={handlePlaceClick}
            style={{ aspectRatio: `${pageDims.w} / ${pageDims.h}` }}
            className="relative mx-auto max-w-lg cursor-crosshair overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pagePreviewUrl} alt="PDF Page" className="h-full w-full select-none object-contain" />
            {sigDataUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={sigDataUrl}
                alt="Signature"
                style={{
                  left: `${sigX * 100}%`,
                  top: `${sigY * 100}%`,
                  width: `${sigWidthPct}%`,
                  transform: "translate(-50%, -50%)",
                }}
                className="pointer-events-none absolute rounded border border-dashed border-neutral-400/70 bg-white/10"
              />
            )}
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
          onClick={handleSaveSignedPdf}
          disabled={saving || !file || !sigDataUrl}
          className="squish-btn inline-flex items-center gap-2 rounded-full bg-neutral-900 px-7 py-3 text-sm font-extrabold text-white shadow-md disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          <PenTool className="h-4 w-4" />
          {saving
            ? lang === "th" ? "กำลังบันทึกลายเซ็น..." : "Signing PDF..."
            : lang === "th" ? "บันทึก PDF ที่เซ็นชื่อแล้ว →" : "Save Signed PDF →"}
        </button>

        {resultUrl && (
          <a
            href={resultUrl}
            download={`${(file?.name || "document").replace(/\.pdf$/i, "")}_signed.pdf`}
            className="squish-btn inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            {lang === "th" ? `ดาวน์โหลด (${formatBytes(resultSize)})` : `Download (${formatBytes(resultSize)})`}
          </a>
        )}
      </div>
    </div>
  );
}
