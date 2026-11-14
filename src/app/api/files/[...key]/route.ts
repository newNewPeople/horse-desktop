import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { getAbsoluteLocalPath, getStorageBackend } from "@/lib/storage";

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  try {
    if (getStorageBackend() !== "local") {
      return NextResponse.json({ error: "仅本地存储支持此接口" }, { status: 400 });
    }

    const { key: parts } = await params;
    const key = parts.map((p) => decodeURIComponent(p)).join("/");
    const fullPath = getAbsoluteLocalPath(key);

    const stat = await fs.stat(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = CONTENT_TYPES[ext] || "application/octet-stream";
    const range = request.headers.get("range");

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? parseInt(match[2], 10) : Math.min(start + 1024 * 1024 - 1, stat.size - 1);
        const chunk = Buffer.alloc(end - start + 1);
        const fh = await fs.open(fullPath, "r");
        await fh.read(chunk, 0, chunk.length, start);
        await fh.close();
        return new NextResponse(chunk, {
          status: 206,
          headers: {
            "Content-Range": `bytes ${start}-${end}/${stat.size}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(chunk.length),
            "Content-Type": contentType,
          },
        });
      }
    }

    const data = await fs.readFile(fullPath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(stat.size),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("[Files] read error:", error);
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }
}
