import fs from "fs/promises";
import path from "path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Upload } from "@aws-sdk/lib-storage";

export type StorageBackend = "local" | "s3";

export function getStorageBackend(): StorageBackend {
  const raw = (process.env.STORAGE_BACKEND || "local").toLowerCase();
  return raw === "s3" ? "s3" : "local";
}

export function getLocalStorageDir(): string {
  const dir = process.env.LOCAL_STORAGE_DIR || path.join("data", "uploads");
  if (path.isAbsolute(dir)) return dir;
  // Keep Turbopack from tracing the whole repo, including Windows CI runtime files.
  return path.join(/* turbopackIgnore: true */ process.cwd(), dir);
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

export function getS3BucketName(): string {
  const name = process.env.S3_BUCKET_NAME || "";
  if (!name) {
    throw new Error("S3_BUCKET_NAME is not configured");
  }
  return name;
}

let s3Client: S3Client | null = null;

export function getS3Client(): S3Client {
  if (!s3Client) {
    const endpoint = process.env.S3_ENDPOINT_URL || undefined;
    const region = process.env.S3_REGION || "us-east-1";
    const accessKeyId = process.env.S3_ACCESS_KEY || "";
    const secretAccessKey = process.env.S3_SECRET_KEY || "";

    s3Client = new S3Client({
      region,
      endpoint,
      forcePathStyle: Boolean(endpoint),
      credentials:
        accessKeyId && secretAccessKey
          ? { accessKeyId, secretAccessKey }
          : undefined,
    });
  }
  return s3Client;
}

export async function getFileUrl(key: string, expiresIn: number = 3600): Promise<string> {
  if (getStorageBackend() === "local") {
    return localPublicUrl(key);
  }
  const client = getS3Client();
  // Cast avoids smithy type skew across @aws-sdk minor versions.
  return getSignedUrl(
    client as never,
    new GetObjectCommand({ Bucket: getS3BucketName(), Key: key }),
    { expiresIn }
  );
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
  const client = getS3Client();
  return getSignedUrl(
    client as never,
    new PutObjectCommand({
      Bucket: getS3BucketName(),
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn }
  );
}

export async function uploadS3File(
  key: string,
  buffer: Buffer,
  contentType?: string
): Promise<string> {
  const client = getS3Client();
  const upload = new Upload({
    client,
    params: {
      Bucket: getS3BucketName(),
      Key: key,
      Body: buffer,
      ContentType: contentType || "application/octet-stream",
    },
  });
  await upload.done();
  return key;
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
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: getS3BucketName(),
      Key: key,
    })
  );
}

export async function readLocalFile(key: string): Promise<Buffer> {
  return fs.readFile(resolveLocalPath(key));
}

export function getAbsoluteLocalPath(key: string): string {
  return resolveLocalPath(key);
}
