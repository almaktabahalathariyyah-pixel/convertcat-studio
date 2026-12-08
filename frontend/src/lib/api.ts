export const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export interface JobResponse {
  job_id: string;
  tool: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  stage_th: string;
  stage_en: string;
  filename?: string | null;
  output_size?: number | null;
  input_size?: number | null;
  download_url?: string | null;
  meta: Record<string, unknown>;
  error?: string | null;
  created_at: string;
  expires_at: string;
}

export interface HealthResponse {
  status: string;
  version: string;
  engines: {
    ocr: {
      tesseract: boolean;
      rapidocr: boolean;
      easyocr: boolean;
      gemini_env_configured: boolean;
    };
    rembg_ai: boolean;
    ffmpeg: boolean;
    libreoffice: boolean;
  };
  file_ttl_minutes: number;
  max_file_size_mb: number;
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function submitJob(
  endpoint: string,
  formData: FormData,
  extraHeaders?: Record<string, string>
): Promise<JobResponse> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "POST",
    body: formData,
    headers: extraHeaders,
  });
  if (!res.ok) {
    let detail = `Server error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson.detail) detail = String(errJson.detail);
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return await res.json();
}

export async function getJob(jobId: string): Promise<JobResponse> {
  const res = await fetch(`${API_BASE_URL}/api/jobs/${jobId}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Job not found or expired");
  }
  return await res.json();
}

export async function deleteJob(jobId: string): Promise<void> {
  await fetch(`${API_BASE_URL}/api/jobs/${jobId}`, { method: "DELETE" });
}

export function getDownloadUrl(relativePath: string): string {
  if (relativePath.startsWith("http")) return relativePath;
  return `${API_BASE_URL}${relativePath}`;
}
