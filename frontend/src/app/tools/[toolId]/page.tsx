"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Cloud, Zap } from "lucide-react";
import { getToolById } from "@/lib/tools";
import { useApp } from "@/components/AppContext";
import { ToolIcon } from "@/components/ToolIcon";
import MergePdfTool from "@/components/tools/MergePdfTool";
import OrganizePdfTool from "@/components/tools/OrganizePdfTool";
import ImagesToPdfTool from "@/components/tools/ImagesToPdfTool";
import PdfToImagesTool from "@/components/tools/PdfToImagesTool";
import SignPdfTool from "@/components/tools/SignPdfTool";
import BackendStudioTool from "@/components/tools/BackendStudioTool";

export default function ToolPage() {
  const params = useParams<{ toolId: string }>();
  const { lang, t, pendingFile, setPendingFile } = useApp();
  const [handoffFile, setHandoffFile] = useState<File | null>(null);

  const tool = getToolById(params.toolId);

  useEffect(() => {
    if (pendingFile) {
      setHandoffFile(pendingFile);
      setPendingFile(null);
    }
  }, [pendingFile, setPendingFile]);

  if (!tool) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold">Tool not found</h1>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.backHome}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-600 transition hover:border-neutral-900 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.backHome}
      </Link>

      <div className="animate-fade-up minimal-card mt-4 flex flex-wrap items-start justify-between gap-4 rounded-[26px] p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900">
            <ToolIcon toolId={tool.id} className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-neutral-900 sm:text-2xl dark:text-white">
              {lang === "th" ? tool.nameTh : tool.nameEn}
            </h1>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {lang === "th" ? tool.descTh : tool.descEn}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
          {tool.mode === "client" ? <Zap className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
          {tool.mode === "client" ? t.clientBadge : t.serverBadge}
        </span>
      </div>

      <div className="mt-6">
        {tool.id === "merge-pdf" ? (
          <MergePdfTool initialFile={handoffFile} />
        ) : tool.id === "organize-pdf" ? (
          <OrganizePdfTool initialFile={handoffFile} />
        ) : tool.id === "images-to-pdf" ? (
          <ImagesToPdfTool initialFile={handoffFile} />
        ) : tool.id === "pdf-to-images" ? (
          <PdfToImagesTool initialFile={handoffFile} />
        ) : tool.id === "sign-pdf" ? (
          <SignPdfTool initialFile={handoffFile} />
        ) : (
          <BackendStudioTool tool={tool} initialFile={handoffFile} />
        )}
      </div>
    </div>
  );
}
