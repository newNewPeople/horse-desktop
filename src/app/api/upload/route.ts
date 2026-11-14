import { NextRequest, NextResponse } from "next/server";
import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
} from "@aws-sdk/client-s3";
import {
  appendLocalChunk,
  completeLocalMultipart,
  getStorage,
  getStorageBackend,
  uploadLocalFile,
} from "@/lib/storage";

function makeKey(type: string, fileName: string): string {
  return `${type}/${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fileName = searchParams.get("fileName");
    const fileType = searchParams.get("fileType") || "video/mp4";
    const type = searchParams.get("type") || "videos";

    if (!fileName) {
      // Soft response: cache-bust probes often hit /api/upload without query params
      return NextResponse.json({
        uploadUrl: null,
        local: getStorageBackend() === "local",
        skip: true,
      });
    }

    const key = makeKey(type, fileName);

    if (getStorageBackend() === "local") {
      // Frontend should fall back to FormData / chunked POST /api/upload
      return NextResponse.json({
        uploadUrl: null,
        key,
        local: true,
        message: "本地存储请使用 POST /api/upload 直传",
      });
    }

    const storage = getStorage();
    const uploadUrl = await storage.generatePresignedUrl({
      key,
      expireTime: 3600,
      method: "PUT",
      contentType: fileType,
    } as Parameters<typeof storage.generatePresignedUrl>[0]);

    return NextResponse.json({ uploadUrl, key });
  } catch (err) {
    const message = err instanceof Error ? err.message : "获取上传地址失败";
    console.error("[Upload] Presigned URL error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return handleJsonRequest(request);
  }

  return handleFormDataRequest(request);
}

async function handleJsonRequest(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body.action;

    if (action === "init-chunk") {
      const { fileName, fileType, totalChunks, totalSize, type } = body;
      if (!fileName || !totalChunks || !totalSize) {
        return NextResponse.json({ error: "缺少必要参数" }, { status: 400 });
      }

      const key = makeKey(type || "videos", fileName);

      if (getStorageBackend() === "local") {
        return NextResponse.json({
          uploadId: `local-${Date.now()}`,
          key,
          totalChunks,
          local: true,
        });
      }

      const storage = getStorage();
      const client = (storage as unknown as { getClient: () => unknown }).getClient();
      const command = new CreateMultipartUploadCommand({
        Bucket: process.env.COZE_BUCKET_NAME,
        Key: key,
        ContentType: fileType || "video/mp4",
      });
      const result = (await (
        client as { send: (cmd: unknown) => Promise<unknown> }
      ).send(command)) as { UploadId?: string };
      const uploadId = result.UploadId;
      if (!uploadId) throw new Error("Failed to get UploadId from S3");
      return NextResponse.json({ uploadId, key });
    }

    if (action === "complete-chunk") {
      const { uploadId, key, parts } = body;
      if (!uploadId || !key || !parts?.length) {
        return NextResponse.json({ error: "缺少必要参数" }, { status: 400 });
      }

      if (getStorageBackend() === "local" || String(uploadId).startsWith("local-")) {
        await completeLocalMultipart(key, parts.length);
        return NextResponse.json({ key });
      }

      const storage = getStorage();
      const client = (storage as unknown as { getClient: () => unknown }).getClient();
      const sortedParts = [...parts].sort(
        (a: { partNumber: number }, b: { partNumber: number }) =>
          a.partNumber - b.partNumber
      );
      const command = new CompleteMultipartUploadCommand({
        Bucket: process.env.COZE_BUCKET_NAME,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: {
          Parts: sortedParts.map((p: { partNumber: number; etag: string }) => ({
            PartNumber: p.partNumber,
            ETag: p.etag,
          })),
        },
      });
      await (client as { send: (cmd: unknown) => Promise<unknown> }).send(command);
      return NextResponse.json({ key });
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "操作失败";
    console.error("[Upload] JSON action error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleFormDataRequest(request: NextRequest) {
  try {
    const formData = await request.formData();
    const action = formData.get("action") as string | null;

    if (action === "upload-chunk") {
      const uploadId = formData.get("uploadId") as string;
      const key = formData.get("key") as string;
      const partNumber = parseInt(formData.get("partNumber") as string, 10);
      const chunk = formData.get("chunk") as File | null;

      if (!uploadId || !key || !partNumber || !chunk) {
        return NextResponse.json({ error: "缺少分片上传参数" }, { status: 400 });
      }

      const buffer = Buffer.from(await chunk.arrayBuffer());

      if (getStorageBackend() === "local" || String(uploadId).startsWith("local-")) {
        await appendLocalChunk(key, partNumber, buffer);
        return NextResponse.json({
          etag: `"local-part-${partNumber}"`,
          partNumber,
        });
      }

      const storage = getStorage();
      const client = (storage as unknown as { getClient: () => unknown }).getClient();
      const command = new UploadPartCommand({
        Bucket: process.env.COZE_BUCKET_NAME,
        Key: key,
        UploadId: uploadId,
        PartNumber: partNumber,
        Body: buffer,
      });
      const result = (await (
        client as { send: (cmd: unknown) => Promise<unknown> }
      ).send(command)) as { ETag?: string };
      if (!result.ETag) throw new Error("No ETag returned from S3");
      return NextResponse.json({ etag: result.ETag, partNumber });
    }

    const file = formData.get("file") as File | null;
    const type = (formData.get("type") as string) || "videos";

    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 });
    }

    const maxSize = 500 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ error: "文件大小超过500MB限制" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileContentType = file.type || "application/octet-stream";
    const key = makeKey(type, file.name);

    if (getStorageBackend() === "local") {
      await uploadLocalFile(key, buffer, fileContentType);
      return NextResponse.json({
        key,
        fileName: file.name,
        size: file.size,
      });
    }

    const storage = getStorage();
    const result = await storage.uploadFile({
      fileContent: buffer,
      fileName: key,
      contentType: fileContentType,
    });
    const resultKey = typeof result === "string" ? result : key;
    return NextResponse.json({
      key: resultKey,
      fileName: file.name,
      size: file.size,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "上传失败";
    console.error("[Upload] FormData error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
