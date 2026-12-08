"""
Audio & Video Media Converter Engine (FFmpeg)
- Auto-resolves system `ffmpeg` or bundled `imageio-ffmpeg`
- Video -> Audio / Audio -> Audio (MP3, WAV, AAC, OGG, FLAC)
- Video Converter & Compressor (MP4 H.264, WebM, MOV, Animated GIF)
"""

import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, Optional

ProgressCb = Callable[[int, str, str], None]


def resolve_ffmpeg() -> Optional[str]:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def convert_media(
    input_file: Path,
    work_dir: Path,
    progress_cb: ProgressCb,
    target_format: str = "mp3",  # mp3, wav, aac, ogg, flac, mp4, webm, mov, gif
    audio_bitrate: str = "192k",
    video_resolution: str = "original",  # original | 1080 | 720 | 480
    crf: int = 26,
) -> Dict[str, Any]:
    ffmpeg_bin = resolve_ffmpeg()
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg is not installed on this server")

    fmt = target_format.lower().strip(".")
    audio_formats = {"mp3", "wav", "aac", "ogg", "flac"}
    video_formats = {"mp4", "webm", "mov", "gif"}
    if fmt not in audio_formats and fmt not in video_formats:
        raise ValueError(f"Unsupported media target format: {fmt}")

    out_path = work_dir / f"{input_file.stem}.{fmt}"
    cmd = [ffmpeg_bin, "-y", "-i", str(input_file)]

    if fmt in audio_formats:
        progress_cb(25, f"กำลังแปลงไฟล์เสียงเป็น {fmt.upper()}...", f"Converting audio to {fmt.upper()}...")
        cmd += ["-vn"]
        if fmt == "mp3":
            cmd += ["-c:a", "libmp3lame", "-b:a", audio_bitrate]
        elif fmt == "wav":
            cmd += ["-c:a", "pcm_s16le"]
        elif fmt == "aac":
            cmd += ["-c:a", "aac", "-b:a", audio_bitrate]
        elif fmt == "ogg":
            cmd += ["-c:a", "libvorbis", "-b:a", audio_bitrate]
        elif fmt == "flac":
            cmd += ["-c:a", "flac"]
    elif fmt == "gif":
        progress_cb(25, "กำลังสร้างภาพเคลื่อนไหว GIF...", "Generating animated GIF...")
        scale_h = "480" if video_resolution == "original" else video_resolution
        vf = f"fps=12,scale=-2:{scale_h}:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse"
        cmd += ["-vf", vf]
    else:
        progress_cb(25, f"กำลังแปลงและบีบอัดวิดีโอเป็น {fmt.upper()}...", f"Converting & compressing video to {fmt.upper()}...")
        crf_val = str(max(18, min(36, crf)))
        if video_resolution in ("1080", "720", "480"):
            cmd += ["-vf", f"scale=-2:{video_resolution}"]
        if fmt == "mp4":
            cmd += ["-c:v", "libx264", "-preset", "fast", "-crf", crf_val, "-c:a", "aac", "-b:a", audio_bitrate, "-movflags", "+faststart"]
        elif fmt == "webm":
            cmd += ["-c:v", "libvpx-vp9", "-crf", crf_val, "-b:v", "0", "-c:a", "libopus", "-b:a", "128k"]
        elif fmt == "mov":
            cmd += ["-c:v", "libx264", "-preset", "fast", "-crf", crf_val, "-c:a", "aac", "-b:a", audio_bitrate]

    cmd.append(str(out_path))
    progress_cb(55, "FFmpeg กำลังประมวลผลไฟล์...", "FFmpeg is encoding media...")

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if proc.returncode != 0 or not out_path.exists():
        err_tail = (proc.stderr or "")[-400:]
        raise RuntimeError(f"FFmpeg failed: {err_tail}")

    orig_size = input_file.stat().st_size
    new_size = out_path.stat().st_size
    return {
        "output_path": out_path,
        "filename": out_path.name,
        "meta": {
            "target_format": fmt,
            "original_size": orig_size,
            "converted_size": new_size,
            "audio_bitrate": audio_bitrate,
            "video_resolution": video_resolution,
        },
    }
