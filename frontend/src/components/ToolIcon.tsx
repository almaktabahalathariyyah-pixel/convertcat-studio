"use client";

import React from "react";
import {
  FileText,
  Layers,
  Scissors,
  Image as ImageIcon,
  Wand2,
  Images,
  Minimize2,
  ShieldCheck,
  FileSpreadsheet,
  RefreshCw,
  Music,
  Film,
  PenTool,
} from "lucide-react";

export function ToolIcon({ toolId, className = "h-5 w-5" }: { toolId: string; className?: string }) {
  switch (toolId) {
    case "pdf-to-word":
      return <FileText className={className} />;
    case "merge-pdf":
      return <Layers className={className} />;
    case "organize-pdf":
      return <Scissors className={className} />;
    case "images-to-pdf":
      return <ImageIcon className={className} />;
    case "remove-bg":
      return <Wand2 className={className} />;
    case "pdf-to-images":
      return <Images className={className} />;
    case "compress-pdf":
      return <Minimize2 className={className} />;
    case "protect-watermark-pdf":
      return <ShieldCheck className={className} />;
    case "office-to-pdf":
      return <FileSpreadsheet className={className} />;
    case "image-convert":
      return <RefreshCw className={className} />;
    case "audio-convert":
      return <Music className={className} />;
    case "video-convert":
      return <Film className={className} />;
    case "sign-pdf":
      return <PenTool className={className} />;
    default:
      return <FileText className={className} />;
  }
}
