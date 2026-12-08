"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { deleteJob, getDownloadUrl, getJob, JobResponse } from "@/lib/api";
import { formatBytes, ToolDef } from "@/lib/tools";
import { useApp } from "@/components/AppContext";
import CatJumpGame from "@/components/game/CatJumpGame";
import CatMascot from "@/components/CatMascot";
import { rewardPetForConversion } from "@/lib/pet";

interface BackendJobRunnerProps {
  job: JobResponse;
  tool: ToolDef;
  beforeImageUrl?: string | null;
  onReset: () => void;
}

export default function BackendJobRunner({
  job: initialJob,
  tool,
  beforeImageUrl,
  onReset,
}: BackendJobRunnerProps) {
  const { lang, t, pushHistory } = useApp();
  const [job, setJob] = useState<JobResponse>(initialJob);
  const [deleted, setDeleted] = useState(false);
  const [sliderPos, setSliderPos] = useState(50);

  useEffect(() => {
    setJob(initialJob);
    setDeleted(false);
  }, [initialJob]);

  useEffect(() => {
    if (job.status === "completed" || job.status === "failed") return;
    let consecutiveErrors = 0;
    const timer = setInterval(async () => {
      try {
        const latest = await getJob(job.job_id);
        consecutiveErrors = 0;
        setJob(latest);
        if (latest.status === "completed" && latest.download_url) {
          rewardPetForConversion();
          pushHistory({
            id: latest.job_id,
            toolId: tool.id,
            toolNameTh: tool.nameTh,
            toolNameEn: tool.nameEn,
            filename: latest.filename || "output",
            outputSize: latest.output_size || undefined,
            createdAt: latest.created_at,
            mode: "backend",
            downloadUrl: getDownloadUrl(latest.download_url),
            expiresAt: latest.expires_at,
          });
        }
      } catch (e) {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 8) {
          const msg =
            lang === "th"
              ? "เชื่อมต่อเซิร์ฟเวอร์ขาดหายชั่วคราว (อาจเกิดจากไฟล์ขนาดใหญ่เกินหน่วยความจำฟรี หรือเซิร์ฟเวอร์กำลังตื่น) กรุณาลองใหม่อีกครั้ง"
              : `Connection interrupted (${String(e)}). Please try again.`;
          setJob((prev) => ({ ...prev, status: "failed", error: msg }));
        }
      }
    }, 1200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.job_id, job.status]);

  const handleDeleteNow = async () => {
    try {
      await deleteJob(job.job_id);
      setDeleted(true);
    } catch {
      setDeleted(true);
    }
  };

  const downloadHref = job.download_url ? getDownloadUrl(job.download_url) : null;
  const isImageResult =
    tool.id === "remove-bg" &&
    job.status === "completed" &&
    downloadHref &&
    beforeImageUrl;

  return (
    <div className="space-y-5">
      {/* Status Banner */}
      {job.status === "queued" || job.status === "processing" ? (
        <div className="animate-fade-up minimal-card rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CatMascot mood="working" size={62} interactive={false} />
              <div>
                <div className="flex items-center gap-2 text-sm font-extrabold text-neutral-900 dark:text-white">
                  <Loader2 className="h-4 w-4 animate-spin text-neutral-700 dark:text-neutral-300" />
                  {lang === "th" ? job.stage_th : job.stage_en}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t.playWhileWait}
                </div>
              </div>
            </div>
            <span className="font-mono text-lg font-extrabold text-neutral-900 dark:text-white">
              {job.progress}%
            </span>
          </div>
          <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
            <div
              className="shimmer-progress h-full rounded-full bg-gradient-to-r from-neutral-700 via-neutral-900 to-neutral-700 transition-all duration-300 dark:from-neutral-300 dark:via-white dark:to-neutral-300"
              style={{ width: `${Math.max(8, job.progress)}%` }}
            />
          </div>
        </div>
      ) : job.status === "completed" ? (
        <div className="animate-fade-up minimal-card relative overflow-hidden rounded-[24px] p-5">
          {/* Subtle Confetti Burst */}
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-8">
            {["✨", "🐾", "🤍", "⭐", "✨"].map((emo, i) => (
              <span
                key={i}
                className="animate-confetti absolute text-sm"
                style={
                  {
                    "--tx": `${(i - 2) * 38}px`,
                    "--ty": `${-28 - (i % 3) * 20}px`,
                    animationDelay: `${i * 75}ms`,
                  } as React.CSSProperties
                }
              >
                {emo}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CatMascot mood="celebrate" size={64} />
              <div>
                <div className="flex items-center gap-1.5 text-base font-extrabold text-neutral-900 dark:text-white">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                  {t.readyTitle}
                </div>
                <div className="mt-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {job.filename}
                  {job.output_size ? ` • ${formatBytes(job.output_size)}` : ""}
                  {typeof job.meta?.saved_percent === "number" && job.meta.saved_percent > 0
                    ? ` (${lang === "th" ? "ลดขนาดลง" : "Saved"} ${job.meta.saved_percent}%)`
                    : ""}
                  {typeof job.meta?.fixed_thai_runs === "number"
                    ? ` • ${lang === "th" ? "แก้สระ/ฟอนต์ไทย" : "Thai fixes"}: ${job.meta.fixed_thai_runs}`
                    : ""}
                  {typeof job.meta?.ocr_pages === "number" && job.meta.ocr_pages > 0
                    ? ` • OCR: ${job.meta.ocr_pages} ${lang === "th" ? "หน้า" : "pages"}`
                    : ""}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {downloadHref && !deleted && (
                <a
                  href={downloadHref}
                  download={job.filename || "output"}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md hover:bg-emerald-600"
                >
                  <Download className="h-4 w-4" />
                  {t.downloadBtn}
                </a>
              )}
              {!deleted ? (
                <button
                  type="button"
                  onClick={handleDeleteNow}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t.deleteNowBtn}
                </button>
              ) : (
                <span className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {t.deletedMsg}
                </span>
              )}
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t.convertAnother}
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
            <ShieldAlert className="h-3.5 w-3.5" />
            {t.autoDeleteNote}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-900 dark:bg-rose-950/30">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 shrink-0 text-rose-500" />
              <div>
                <div className="text-sm font-extrabold text-rose-900 dark:text-rose-200">
                  {lang === "th" ? job.stage_th : job.stage_en}
                </div>
                <div className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                  {job.error || "Unknown error"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onReset}
              className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-600"
            >
              {lang === "th" ? "ลองใหม่" : "Try Again"}
            </button>
          </div>
        </div>
      )}

      {/* Before / After Slider for AI Background Removal */}
      {isImageResult && !deleted && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{lang === "th" ? "เปรียบเทียบ ก่อน / หลัง ลบพื้นหลัง" : "Before / After Comparison"}</span>
            <span>{sliderPos}%</span>
          </div>
          <div className="checkerboard-bg relative mx-auto h-80 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
            {/* After image (full) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={downloadHref}
              alt="After"
              className="absolute inset-0 h-full w-full object-contain"
            />
            {/* Before image (clipped) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={beforeImageUrl}
                alt="Before"
                className="h-full w-full object-contain bg-white dark:bg-slate-900"
              />
            </div>
            <div
              className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-orange-500 shadow"
              style={{ left: `${sliderPos}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={sliderPos}
            onChange={(e) => setSliderPos(Number(e.target.value))}
            className="mx-auto mt-3 block w-full max-w-xl accent-orange-500"
          />
        </div>
      )}

      {/* Cat Jump Mini-game while waiting (kept alive even after completion so we don't interrupt high-score runs!) */}
      <CatJumpGame
        compact
        lang={lang}
        readyDownloadUrl={job.status === "completed" && !deleted ? downloadHref : null}
        readyFilename={job.filename}
      />
    </div>
  );
}
