# ConvertCat Studio 🐱

เว็บแปลงไฟล์ **All-in-One ขั้นสุด** (PDF ภาษาไทย + เอกสาร Office + รูปภาพ/AI + เสียง/วิดีโอ + มินิเกม **Cat Jump**)

## เครื่องมือทั้งหมด 12 รายการ
### 1. หมวด PDF
- **PDF เป็น Word (.docx) ภาษาไทย**: คงฟอนต์, แก้สระลอย/วรรณยุกต์เพี้ยน/PUA (`U+F700–U+F71A`), Auto-OCR อ่านไฟล์สแกนรายหน้า (Local ฟรี + Optional Gemini Vision AI)
- **รวมไฟล์ PDF (Merge PDF)** — ประมวลผลบนเบราว์เซอร์ทันที
- **แยก / ลบ / หมุน / สลับหน้า PDF** — พรีวิวทุกหน้าเป็น Thumbnail, หมุน/ลบ/สลับ/แยกหน้าหรือแตกเป็น ZIP
- **รูปภาพ JPG / PNG / WebP เป็น PDF** — ตั้งขนาด A4/Letter/Fit, แนวตั้ง/แนวนอน, ขอบกระดาษ
- **PDF เป็นรูปภาพ (JPG / PNG / WebP)** — สูงสุด 300 DPI
- **บีบอัด PDF** — 3 ระดับ (Low / Medium / High)
- **ล็อกรหัส / ปลดล็อก / ใส่ลายน้ำ PDF** — AES-256 และลายน้ำรองรับภาษาไทย

### 2. หมวดเอกสาร Office
- **Word / Excel / PowerPoint / HTML / Markdown / TXT → PDF**

### 3. หมวดรูปภาพ & AI
- **ลบพื้นหลังรูปภาพด้วย AI** (`rembg`) — พร้อม Before/After Comparison Slider และเปลี่ยนพื้นหลังโปร่งใส/สีทึบ/ไล่สี
- **แปลงสกุล & ย่อรูปภาพแบบ Batch** — JPG, PNG, WebP, ICO, BMP, GIF

### 4. หมวดเสียง & วิดีโอ (FFmpeg)
- **แปลงวิดีโอเป็นเสียง / แปลงเสียง** — MP3, WAV, AAC, OGG, FLAC
- **แปลงสกุล / บีบอัดวิดีโอ / ทำ GIF** — MP4, WebM, MOV, Animated GIF

### 5. มินิเกม Cat Jump Arcade 🐱
- เด้งให้เล่นรออัตโนมัติระหว่างรอ Backend ประมวลผลไฟล์ (พร้อม Progress Bar และปุ่มดาวน์โหลดแจ้งเตือนเมื่อเสร็จ)
- เปิดเล่นเดี่ยวๆ ได้ตลอดจากปุ่ม **Cat Jump** บน Navbar พร้อมระบบ High Score (`localStorage`) และเสียงประกอบ

---

## การรัน Local Development (Windows)
```powershell
.\dev.ps1
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger Docs: `http://localhost:8000/docs`

---

## การ Deploy ขึ้น Cloud แยกส่วน (Vercel + Render / Railway / VPS)

### 1. Deploy Backend (`backend/`) บน Render / Railway / VPS
- เลือก Root Directory เป็น `backend` (ใช้ `backend/Dockerfile` ซึ่งติดตั้ง `FFmpeg`, `Tesseract ภาษาไทย`, `LibreOffice`, `ฟอนต์ไทย Sarabun` และ `rembg` ไว้ครบจบในตัว)
- ตั้งค่า Environment Variables:
  - `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
  - `MAX_FILE_SIZE_MB=100`
  - `FILE_TTL_MINUTES=30`
  - `GEMINI_API_KEY=` (Optional)

### 2. Deploy Frontend (`frontend/`) บน Vercel
- Import Repository แล้วตั้ง Root Directory เป็น `frontend`
- ตั้งค่า Environment Variable:
  - `NEXT_PUBLIC_API_URL=https://your-backend-url.onrender.com`
- กด Deploy ได้เลย!
