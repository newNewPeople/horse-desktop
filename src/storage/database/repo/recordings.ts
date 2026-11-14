import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../db";
import { horses, recordingTags, recordings, scores, tags } from "../shared/schema";
import { serializeRow, serializeRows } from "../serialize";

type HorseField =
  | "name"
  | "horse_number"
  | "breed"
  | "discipline"
  | "age"
  | "gender";

function pickHorse(
  h: typeof horses.$inferSelect | undefined,
  fields: HorseField[]
): Record<string, unknown> | null {
  if (!h) return null;
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    out[f] = h[f];
  }
  return out;
}

async function attachRecordingExtras(
  rows: (typeof recordings.$inferSelect)[],
  horseFields: HorseField[]
) {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((r) => r.id);
  const horseIds = [...new Set(rows.map((r) => r.horse_id))];

  const allHorses = await db.select().from(horses).where(inArray(horses.id, horseIds));
  const horseMap = new Map(allHorses.map((h) => [h.id, h]));

  const allTagLinks = await db
    .select({
      id: recordingTags.id,
      recording_id: recordingTags.recording_id,
      tag_id: recordingTags.tag_id,
      created_at: recordingTags.created_at,
      t_id: tags.id,
      t_name: tags.name,
      t_category: tags.category,
      t_color: tags.color,
    })
    .from(recordingTags)
    .innerJoin(tags, eq(recordingTags.tag_id, tags.id))
    .where(inArray(recordingTags.recording_id, ids));

  const allScores = await db.select().from(scores).where(inArray(scores.recording_id, ids));

  const tagsByRec = new Map<string, Record<string, unknown>[]>();
  for (const t of allTagLinks) {
    const list = tagsByRec.get(t.recording_id) || [];
    list.push({
      id: t.id,
      recording_id: t.recording_id,
      tag_id: t.tag_id,
      created_at: t.created_at,
      tags: {
        id: t.t_id,
        name: t.t_name,
        category: t.t_category,
        color: t.t_color,
      },
    });
    tagsByRec.set(t.recording_id, list);
  }

  const scoresByRec = new Map<string, (typeof scores.$inferSelect)[]>();
  for (const s of allScores) {
    const list = scoresByRec.get(s.recording_id) || [];
    list.push(s);
    scoresByRec.set(s.recording_id, list);
  }

  return rows.map((r) =>
    serializeRow({
      ...r,
      horses: pickHorse(horseMap.get(r.horse_id), horseFields),
      recording_tags: serializeRows(
        (tagsByRec.get(r.id) || []) as Record<string, unknown>[]
      ),
      scores: serializeRows(
        (scoresByRec.get(r.id) || []) as unknown as Record<string, unknown>[]
      ),
    })
  );
}

export async function listRecordings(filters: {
  horseId?: string | null;
  collectionType?: string | null;
}) {
  const db = getDb();
  const conditions = [];
  if (filters.horseId) conditions.push(eq(recordings.horse_id, filters.horseId));
  if (filters.collectionType) {
    conditions.push(eq(recordings.collection_type, filters.collectionType));
  }
  const rows = await db
    .select()
    .from(recordings)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(recordings.recorded_at));
  return attachRecordingExtras(rows, ["name", "horse_number"]);
}

export async function getRecordingById(id: string, horseFields: HorseField[] = ["name", "horse_number"]) {
  const db = getDb();
  const rows = await db.select().from(recordings).where(eq(recordings.id, id)).limit(1);
  if (rows.length === 0) return null;
  const [enriched] = await attachRecordingExtras(rows, horseFields);
  return enriched;
}

export async function getRecordingForAnalyze(id: string) {
  return getRecordingById(id, ["name", "horse_number", "breed", "discipline"]);
}

export async function getRecordingForChat(id: string) {
  return getRecordingById(id, [
    "name",
    "horse_number",
    "breed",
    "discipline",
    "age",
    "gender",
  ]);
}
