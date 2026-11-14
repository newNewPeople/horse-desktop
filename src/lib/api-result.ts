/** True when value is a plain object (not null, not array). */
export function isEntity(data: unknown): data is Record<string, unknown> {
  return !!data && typeof data === "object" && !Array.isArray(data);
}

/** Return a non-empty string id from an API entity, or null. */
export function getEntityId(data: unknown): string | null {
  if (!isEntity(data)) return null;
  const id = data.id;
  if (typeof id !== "string") return null;
  const trimmed = id.trim();
  if (!trimmed || trimmed === "undefined" || trimmed === "null") return null;
  return trimmed;
}
