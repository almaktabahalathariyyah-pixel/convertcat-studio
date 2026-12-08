export type ToolCategory = "pdf" | "office" | "image" | "media";

export interface ToolDef {
  id: string;
  category: ToolCategory;
  nameTh: string;
  nameEn: string;
  descTh: string;
  descEn: string;
  badgeTh?: string;
  badgeEn?: string;
  accept: string;
  extensions: string[];
  mode: "client" | "backend";
  featured?: boolean;
}

export const CATEGORY_META: Record<
  ToolCategory,
  {
    labelTh: string;
    labelEn: string;
    gradient: string;
    softBg: string;
    text: string;
    border: string;
  }
> = {
  pdf: {
    labelTh: "เครื่องมือ PDF",
    labelEn: "PDF Tools",
    gradient: "from-rose-500 to-orange-500",
    softBg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-600 dark:text-rose-400",
    border: "border-rose-200 dark:border-rose-900/60",
  },
  office: {
    labelTh: "เอกสาร Office",
    labelEn: "Office Docs",
    gradient: "from-blue-500 to-indigo-600",
    softBg: "bg-blue-50 dark:bg-blue-950/40",
    text: "text-blue-600 dark:text-blue-400",
    border: "border-blue-200 dark:border-blue-900/60",
  },
  image: {
    labelTh: "รูปภาพ & AI",
    labelEn: "Image & AI",
    gradient: "from-violet-500 to-fuchsia-500",
    softBg: "bg-violet-50 dark:bg-violet-950/40",
    text: "text-violet-600 dark:text-violet-400",
    border: "border-violet-200 dark:border-violet-900/60",
  },
  media: {
    labelTh: "เสียง & วิดีโอ",
    labelEn: "Audio & Video",
    gradient: "from-emerald-500 to-teal-500",
    softBg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-900/60",
  },
};

export const TOOLS: ToolDef[] = [
  {
    id: "pdf-to-word",
    category: "pdf",
    nameTh: "PDF เป็น Word (ภาษาไทย)",
    nameEn: "Thai PDF to Word",
    descTh: "คงฟอนต์ แก้สระลอย/PUA + OCR อ่านไฟล์สแกนอัตโนมัติ (รองรับ Gemini AI)",
    descEn: "Preserve fonts, fix Thai floating vowels + Auto OCR (optional Gemini AI)",
    badgeTh: "ยอดนิยม",
    badgeEn: "Popular",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "backend",
    featured: true,
  },
  {
    id: "merge-pdf",
    category: "pdf",
    nameTh: "รวมไฟล์ PDF",
    nameEn: "Merge PDF",
    descTh: "รวม PDF หลายไฟล์เป็นไฟล์เดียว ลากสลับลำดับได้ ประมวลผลไวในเครื่อง",
    descEn: "Combine multiple PDFs in order instantly right in your browser",
    badgeTh: "ไวมาก",
    badgeEn: "Instant",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "client",
    featured: true,
  },
  {
    id: "organize-pdf",
    category: "pdf",
    nameTh: "แยก / ลบ / หมุน / สลับหน้า PDF",
    nameEn: "Organize & Split PDF",
    descTh: "ดูพรีวิวทุกหน้า ลากสลับหน้า หมุน ลบ หรือแยกเฉพาะหน้าที่ต้องการ",
    descEn: "Preview thumbnails, reorder, rotate, delete or extract specific pages",
    badgeTh: "ครบจบ",
    badgeEn: "Visual",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "client",
    featured: true,
  },
  {
    id: "images-to-pdf",
    category: "pdf",
    nameTh: "รูปภาพ JPG / PNG เป็น PDF",
    nameEn: "Images to PDF",
    descTh: "รวมรูปภาพหลายรูปเป็นไฟล์ PDF เลือกขนาด A4 แนวตั้ง/แนวนอนและขอบได้",
    descEn: "Convert JPG/PNG/WebP images into a clean A4 or custom PDF",
    badgeTh: "ไวมาก",
    badgeEn: "Instant",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    extensions: ["jpg", "jpeg", "png", "webp"],
    mode: "client",
    featured: true,
  },
  {
    id: "remove-bg",
    category: "image",
    nameTh: "ลบพื้นหลังรูปภาพด้วย AI",
    nameEn: "AI Background Remover",
    descTh: "ตัดพื้นหลังเนียนกริบ เปรียบเทียบก่อน/หลัง เปลี่ยนสีหรือไล่สีพื้นหลังได้",
    descEn: "Clean AI cutout with before/after slider & custom background colors",
    badgeTh: "AI",
    badgeEn: "AI",
    accept: "image/*,.jpg,.jpeg,.png,.webp",
    extensions: ["jpg", "jpeg", "png", "webp", "bmp"],
    mode: "backend",
    featured: true,
  },
  {
    id: "pdf-to-images",
    category: "pdf",
    nameTh: "PDF เป็นรูปภาพ (JPG / PNG)",
    nameEn: "PDF to Images",
    descTh: "แปลงทุกหน้าใน PDF เป็นรูปภาพคมชัดทันทีในเบราว์เซอร์ โหลดเป็น ZIP",
    descEn: "Render PDF pages to crisp PNG, JPG, or WebP images instantly in browser",
    badgeTh: "ไวมาก",
    badgeEn: "Instant",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "client",
  },
  {
    id: "compress-pdf",
    category: "pdf",
    nameTh: "บีบอัดขนาด PDF",
    nameEn: "Compress PDF",
    descTh: "ลดขนาดไฟล์ PDF ให้ส่งไลน์/อีเมลง่าย เลือกระดับการบีบอัดได้ 3 ระดับ",
    descEn: "Shrink PDF file size with Low, Medium, or High compression",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "backend",
  },
  {
    id: "protect-watermark-pdf",
    category: "pdf",
    nameTh: "ล็อกรหัส / ปลดล็อก / ลายน้ำ PDF",
    nameEn: "Protect, Unlock & Watermark",
    descTh: "ใส่รหัสผ่าน AES-256 ปลดล็อกไฟล์ หรือประทับลายน้ำภาษาไทยลงทุกหน้า",
    descEn: "Encrypt with AES-256, unlock PDFs, or stamp Thai/EN watermarks",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "backend",
  },
  {
    id: "sign-pdf",
    category: "pdf",
    nameTh: "เซ็นชื่อบน PDF (Sign PDF)",
    nameEn: "Sign PDF",
    descTh: "วาดลายเซ็นด้วยเมาส์/นิ้ว หรืออัปโหลด PNG แล้วคลิกวางลงหน้าเอกสารทันที",
    descEn: "Draw or upload your signature and place it anywhere on a PDF instantly",
    badgeTh: "ใหม่",
    badgeEn: "New",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    mode: "client",
  },
  {
    id: "office-to-pdf",
    category: "office",
    nameTh: "Word / Excel / PPT / MD เป็น PDF",
    nameEn: "Office & Docs to PDF",
    descTh: "แปลงไฟล์ DOCX, XLSX, PPTX, HTML, Markdown, TXT เป็น PDF",
    descEn: "Convert Word, Excel, PowerPoint, HTML, Markdown & TXT to PDF",
    accept: ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.md,.html,.htm,.txt",
    extensions: ["doc", "docx", "xls", "xlsx", "ppt", "pptx", "md", "html", "htm", "txt"],
    mode: "backend",
  },
  {
    id: "image-convert",
    category: "image",
    nameTh: "แปลงสกุล & ย่อรูปภาพ (Batch)",
    nameEn: "Image Converter & Compressor",
    descTh: "แปลงรูปหลายไฟล์พร้อมกัน JPG, PNG, WebP, ICO, BMP, GIF พร้อมปรับขนาด",
    descEn: "Batch convert & resize JPG, PNG, WebP, ICO, BMP, and GIF",
    accept: "image/*,.jpg,.jpeg,.png,.webp,.bmp,.gif,.ico",
    extensions: ["jpg", "jpeg", "png", "webp", "bmp", "gif", "ico"],
    mode: "backend",
  },
  {
    id: "audio-convert",
    category: "media",
    nameTh: "แปลงวิดีโอเป็นเสียง / แปลงเสียง",
    nameEn: "Video to Audio & Audio Converter",
    descTh: "ดึงเสียงจาก MP4/MOV/MKV หรือแปลงเป็น MP3, WAV, AAC, OGG, FLAC",
    descEn: "Extract audio from video or convert between MP3, WAV, AAC, OGG, FLAC",
    accept: "video/*,audio/*,.mp4,.mov,.mkv,.webm,.mp3,.wav,.m4a,.ogg,.flac",
    extensions: ["mp4", "mov", "mkv", "webm", "avi", "mp3", "wav", "m4a", "aac", "ogg", "flac"],
    mode: "backend",
  },
  {
    id: "video-convert",
    category: "media",
    nameTh: "แปลงสกุล / บีบอัดวิดีโอ / ทำ GIF",
    nameEn: "Video Converter & GIF Maker",
    descTh: "แปลงวิดีโอเป็น MP4, WebM, MOV หรือ GIF ปรับความละเอียดและลดขนาดได้",
    descEn: "Convert & compress video to MP4, WebM, MOV, or animated GIF",
    accept: "video/*,.mp4,.mov,.mkv,.webm,.avi",
    extensions: ["mp4", "mov", "mkv", "webm", "avi"],
    mode: "backend",
  },
];

export function getToolById(id: string): ToolDef | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function suggestToolsForFile(filename: string): ToolDef[] {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  if (!ext) return TOOLS.slice(0, 5);
  return TOOLS.filter((t) => t.extensions.includes(ext));
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
