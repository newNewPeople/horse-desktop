/** Convert Date / numeric values to JSON-friendly shapes matching prior Supabase responses. */
export function serializeRow<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) {
      out[key] = value.toISOString();
    } else if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      out[key] = serializeRow(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) =>
        item !== null && typeof item === "object"
          ? serializeRow(item as Record<string, unknown>)
          : item
      );
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

export function serializeRows<T extends Record<string, unknown>>(rows: T[]): T[] {
  return rows.map(serializeRow);
}
