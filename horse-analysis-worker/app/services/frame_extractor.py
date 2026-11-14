import base64
import json
import logging
import subprocess
import tempfile
from pathlib import Path

from app.config import get_settings

logger = logging.getLogger(__name__)


def _get_video_duration(video_url: str) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        video_url,
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True, timeout=120)
    data = json.loads(result.stdout)
    duration = float(data.get("format", {}).get("duration", 0))
    if duration <= 0:
        raise RuntimeError("无法获取视频时长")
    return duration


def extract_frames_as_base64(video_url: str, frame_count: int | None = None) -> list[str]:
    """Extract evenly spaced frames from video URL, return base64-encoded JPEG strings."""
    settings = get_settings()
    count = frame_count or settings["frame_extract_count"]

    duration = _get_video_duration(video_url)
    interval = duration / (count + 1)

    frames: list[str] = []
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        for i in range(count):
            timestamp = interval * (i + 1)
            output_file = tmp_path / f"frame_{i:03d}.jpg"
            # Downscale + higher compression so VLM fits in Ollama default ctx (4096)
            cmd = [
                "ffmpeg",
                "-ss",
                str(timestamp),
                "-i",
                video_url,
                "-frames:v",
                "1",
                "-vf",
                "scale='min(512,iw)':-2",
                "-q:v",
                "6",
                "-y",
                str(output_file),
            ]
            try:
                subprocess.run(
                    cmd,
                    capture_output=True,
                    check=True,
                    timeout=60,
                )
            except subprocess.CalledProcessError as exc:
                logger.warning(
                    "Frame extraction failed at t=%.2f: %s",
                    timestamp,
                    exc.stderr.decode() if exc.stderr else exc,
                )
                continue

            if output_file.exists() and output_file.stat().st_size > 0:
                encoded = base64.b64encode(output_file.read_bytes()).decode("utf-8")
                frames.append(encoded)

    if not frames:
        raise RuntimeError("视频抽帧失败，未提取到任何帧")

    logger.info("Extracted %d frames from video (duration=%.2fs)", len(frames), duration)
    return frames
