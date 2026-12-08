"use client";

import React, { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowLeft, ArrowRight, Download, ImagePlus, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatBytes } from "@/lib/tools";
import { rewardPetForConversion } from "@/lib/pet";

interface ImgItem {
  id: string;
  file: File;
  preview: string;
}

export default function ImagesToPdfTool({ initialFile }: { initialFile?: File | null }) {
  const { lang, pushHistory } = useApp();
  const [images, setImages] = useState<ImgItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pageSize, setPageSize] = useState<"a4" | "letter" | "fit">("a4");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [margin, setMargin] = useState<number>(24);
  const [building, setBuilding] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState(0);
  const [error, setError] = useState("");

  const addImages = (files: FileList | File[]) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    const items = valid.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...items]);
    setResultUrl(null);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith("image/")) {
      addImages([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const move = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const fileToPngOrJpgBytes = async (file: File): Promise<{ bytes: ArrayBuffer; isPng: boolean }> => {
    if (file.type === "image/png") {
      return { bytes: await file.arrayBuffer(), isPng: true };
    }
    if (file.type === "image/jpeg" || file.type === "image/jpg") {
      return { bytes: await file.arrayBuffer(), isPng: false };
    }
    // Convert WebP/other images via canvas to PNG
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(bmp, 0, 0);
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), "image/png")
    );
    return { bytes: await blob.arrayBuffer(), isPng: true };
  };

  const handleBuild = async () => {
    if (images.length === 0) return;
    setBuilding(true);
    setError("");
    try {
      const doc = await PDFDocument.create();

      for (const item of images) {
        const { bytes, isPng } = await fileToPngOrJpgBytes(item.file);
        const embedded = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const iw = embedded.width;
        const ih = embedded.height;

        let pw = iw + margin * 2;
        let ph = ih + margin * 2;

        if (pageSize !== "fit") {
          const baseW = pageSize === "a4" ? 595.28 : 612;
          const baseH = pageSize === "a4" ? 841.89 : 792;
          pw = orientation === "portrait" ? baseW : baseH;
          ph = orientation === "portrait" ? baseH : baseW;
        }

        const page = doc.addPage([pw, ph]);
        const maxW = Math.max(10, pw - margin * 2);
        const maxH = Math.max(10, ph - margin * 2);
        const scale = Math.min(maxW / iw, maxH / ih);
        const drawW = iw * scale;
        const drawH = ih * scale;
        page.drawImage(embedded, {
          x: (pw - drawW) / 2,
          y: (ph - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      }

      const outBytes = await doc.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      setResultUrl(URL.createObjectURL(blob));
      setResultSize(blob.size);
      rewardPetForConversion();
      pushHistory({
        id: `img2pdf-${Date.now()}`,
        toolId: "images-to-pdf",
        toolNameTh: "รูปภาพเป็น PDF",
        toolNameEn: "Images to PDF",
        filename: "images_convertcat.pdf",
        outputSize: blob.size,
        createdAt: new Date().toISOString(),
        mode: "client",
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setBuilding(false);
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
          if (e.dataTransfer.files?.length) addImages(e.dataTransfer.files);
        }}
        className={`minimal-card flex cursor-pointer flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-neutral-900 bg-neutral-100 dark:border-white dark:bg-neutral-800"
            : "border-neutral-300/90 hover:border-neutral-900 dark:border-neutral-700 dark:hover:border-white"
        }`}
      >
        <ImagePlus className="h-9 w-9 text-neutral-800 dark:text-neutral-200" />
        <span className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
          {lang === "th" ? "เลือกรูปภาพ JPG / PNG / WebP หลายรูปพร้อมกัน" : "Select JPG / PNG / WebP images"}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && addImages(e.target.files)}
        />
      </label>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
            {lang === "th" ? "ขนาดกระดาษ" : "Page Size"}
          </label>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as "a4" | "letter" | "fit")}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="fit">{lang === "th" ? "พอดีขนาดรูป" : "Fit Image"}</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
            {lang === "th" ? "แนวกระดาษ" : "Orientation"}
          </label>
          <select
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as "portrait" | "landscape")}
            disabled={pageSize === "fit"}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="portrait">{lang === "th" ? "แนวตั้ง (Portrait)" : "Portrait"}</option>
            <option value="landscape">{lang === "th" ? "แนวนอน (Landscape)" : "Landscape"}</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
            {lang === "th" ? "ขอบกระดาษ" : "Margin"}: {margin}px
          </label>
          <input
            type="range"
            min={0}
            max={64}
            step={8}
            value={margin}
            onChange={(e) => setMargin(Number(e.target.value))}
            className="mt-2.5 w-full accent-orange-500"
          />
        </div>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((item, idx) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="h-32 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.preview} alt={item.file.name} className="h-full w-full object-contain" />
              </div>
              <div className="mt-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  className="rounded-lg bg-slate-100 p-1 text-slate-600 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <span className="truncate text-[11px] font-bold text-slate-500">#{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === images.length - 1}
                  className="rounded-lg bg-slate-100 p-1 text-slate-600 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setImages((p) => p.filter((x) => x.id !== item.id))}
                  className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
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
          onClick={handleBuild}
          disabled={building || images.length === 0}
          className="squish-btn inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3 text-sm font-extrabold text-white shadow-md disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          {building
            ? lang === "th" ? "กำลังสร้าง PDF..." : "Building PDF..."
            : lang === "th" ? `สร้าง PDF จาก ${images.length} รูป` : `Create PDF (${images.length} images)`}
        </button>

        {resultUrl && (
          <a
            href={resultUrl}
            download="images_convertcat.pdf"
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
