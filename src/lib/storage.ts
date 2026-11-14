import fs from "fs/promises";
import path from "path";
import { S3Storage } from "coze-coding-dev-sdk";

export type StorageBackend = "local" | "s3";

export function getStorageBackend(): StorageBackend {
  const raw = (process.env.STORAGE_BACKEND || "local").toLowerCase();
  return raw === "s3" ? "s3" : "local";
}

export function getLocalStorageDir(): string {
  const dir = process.env.LOCAL_STORAGE_DIR || "./data/uploads";
  return path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
}

function localPublicUrl(key: string): string {
  const encoded = key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `/api/files/${encoded}`;
}

export async function ensureLocalStorageDir(): Promise<string> {
  const root = getLocalStorageDir();
  await fs.mkdir(root, { recursive: true });
  return root;
}

function resolveLocalPath(key: string): string {
  const root = getLocalStorageDir();
  const normalized = key.replace(/^\/+/, "").replace(/\.\./g, "");
  const full = path.resolve(root, normalized);
  if (!full.startsWith(path.resolve(root))) {
    throw new Error("Invalid storage key");
  }
  return full;
}

let s3Instance: S3Storage | null = null;

function getS3Storage(): S3Storage {
  if (!s3Instance) {
    s3Instance = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });
  }
  return s3Instance;
}

/** @deprecated Prefer getFileUrl / uploadLocalFile. Kept for S3 fallback. */
export function getStorage(): S3Storage {
  return getS3Storage();
}

export async function getFileUrl(key: string, expiresIn: number = 3600): Promise<string> {
  if (getStorageBackend() === "local") {
    return localPublicUrl(key);
  }
  const storage = getS3Storage();
  return storage.generatePresignedUrl({
    key,
    expireTime: expiresIn,
  });
}

export async function getPresignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
  return getFileUrl(key, expiresIn);
}

export async function getPresignedUploadUrl(
  key: string,
  contentType: string,
  expiresIn: number = 3600
): Promise<string> {
  if (getStorageBackend() === "local") {
    // Client should POST multipart to /api/upload instead
    return `/api/upload?localKey=${encodeURIComponent(key)}&contentType=${encodeURIComponent(contentType)}`;
  }
  const storage = getS3Storage();
  return storage.generatePresignedUrl({
    key,
    expireTime: expiresIn,
    method: "PUT",
    contentType,
  } as Parameters<typeof storage.generatePresignedUrl>[0]);
}

export async function uploadLocalFile(
  key: string,
  buffer: Buffer,
  _contentType?: string
): Promise<string> {
  await ensureLocalStorageDir();
  const full = resolveLocalPath(key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buffer);
  return key;
}

export async function appendLocalChunk(
  key: string,
  partNumber: number,
  buffer: Buffer
): Promise<void> {
  await ensureLocalStorageDir();
  const partPath = resolveLocalPath(`${key}.parts/${String(partNumber).padStart(6, "0")}`);
  await fs.mkdir(path.dirname(partPath), { recursive: true });
  await fs.writeFile(partPath, buffer);
}

export async function completeLocalMultipart(key: string, totalParts: number): Promise<string> {
  const partsDir = resolveLocalPath(`${key}.parts`);
  const chunks: Buffer[] = [];
  for (let i = 1; i <= totalParts; i++) {
    const partPath = path.join(partsDir, String(i).padStart(6, "0"));
    chunks.push(await fs.readFile(partPath));
  }
  const full = resolveLocalPath(key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, Buffer.concat(chunks));
  await fs.rm(partsDir, { recursive: true, force: true });
  return key;
}

export async function deleteStoredFile(key: string): Promise<void> {
  if (getStorageBackend() === "local") {
    try {
      await fs.unlink(resolveLocalPath(key));
    } catch {
      // ignore missing
    }
    return;
  }
  const storage = getS3Storage();
  await storage.deleteFile({ fileKey: key });
}

export async function readLocalFile(key: string): Promise<Buffer> {
  return fs.readFile(resolveLocalPath(key));
}

export function getAbsoluteLocalPath(key: string): string {
  return resolveLocalPath(key);
}
