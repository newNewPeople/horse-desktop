import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const horses = pgTable(
  "horses",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    horse_number: varchar("horse_number", { length: 50 }).notNull(),
    name: varchar("name", { length: 128 }).notNull(),
    breed: varchar("breed", { length: 64 }),
    age: integer("age"),
    gender: varchar("gender", { length: 16 }),
    discipline: varchar("discipline", { length: 64 }),
    training_level: varchar("training_level", { length: 64 }),
    coach: varchar("coach", { length: 128 }),
    stable: varchar("stable", { length: 128 }),
    medical_notes: text("medical_notes"),
    custom_attributes: jsonb("custom_attributes").default({}),
    is_active: boolean("is_active").default(true).notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("horses_horse_number_idx").on(table.horse_number),
    index("horses_name_idx").on(table.name),
    index("horses_is_active_idx").on(table.is_active),
  ]
);

export const recordings = pgTable(
  "recordings",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    horse_id: varchar("horse_id", { length: 36 })
      .notNull()
      .references(() => horses.id),
    video_key: varchar("video_key", { length: 512 }),
    thumbnail_key: varchar("thumbnail_key", { length: 512 }),
    collection_type: varchar("collection_type", { length: 32 }).notNull(),
    is_ridden: boolean("is_ridden"),
    is_pre_training: boolean("is_pre_training"),
    ground_type: varchar("ground_type", { length: 64 }),
    ground_condition: varchar("ground_condition", { length: 64 }),
    rider: varchar("rider", { length: 128 }),
    training_content: varchar("training_content", { length: 256 }),
    has_anomaly: boolean("has_anomaly"),
    has_intervention: boolean("has_intervention"),
    intervention_detail: text("intervention_detail"),
    collector: varchar("collector", { length: 128 }),
    notes: text("notes"),
    recorded_at: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("recordings_horse_id_idx").on(table.horse_id),
    index("recordings_collection_type_idx").on(table.collection_type),
    index("recordings_recorded_at_idx").on(table.recorded_at),
    index("recordings_horse_id_recorded_at_idx").on(table.horse_id, table.recorded_at),
  ]
);

export const tags = pgTable(
  "tags",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: varchar("name", { length: 64 }).notNull().unique(),
    category: varchar("category", { length: 64 }).notNull(),
    color: varchar("color", { length: 16 }),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("tags_category_idx").on(table.category)]
);

export const recordingTags = pgTable(
  "recording_tags",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recording_id: varchar("recording_id", { length: 36 })
      .notNull()
      .references(() => recordings.id, { onDelete: "cascade" }),
    tag_id: varchar("tag_id", { length: 36 })
      .notNull()
      .references(() => tags.id),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("recording_tags_recording_id_idx").on(table.recording_id),
    index("recording_tags_tag_id_idx").on(table.tag_id),
    index("recording_tags_recording_tag_idx").on(table.recording_id, table.tag_id),
  ]
);

export const scores = pgTable(
  "scores",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recording_id: varchar("recording_id", { length: 36 })
      .notNull()
      .references(() => recordings.id, { onDelete: "cascade" }),
    gait_score: integer("gait_score"),
    fatigue_score: integer("fatigue_score"),
    training_score: integer("training_score"),
    video_quality_score: integer("video_quality_score"),
    needs_review: boolean("needs_review").default(false),
    reviewer: varchar("reviewer", { length: 128 }),
    reviewer_role: varchar("reviewer_role", { length: 64 }),
    review_notes: text("review_notes"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("scores_recording_id_idx").on(table.recording_id),
    index("scores_reviewer_idx").on(table.reviewer),
  ]
);

export const screenshots = pgTable(
  "screenshots",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recording_id: varchar("recording_id", { length: 36 })
      .notNull()
      .references(() => recordings.id, { onDelete: "cascade" }),
    image_key: varchar("image_key", { length: 512 }).notNull(),
    timestamp_seconds: numeric("timestamp_seconds", { precision: 10, scale: 2 }),
    notes: text("notes"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("screenshots_recording_id_idx").on(table.recording_id)]
);

export const users = pgTable(
  "users",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: varchar("name", { length: 128 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    role: varchar("role", { length: 32 }).notNull().default("collector"),
    is_active: boolean("is_active").default(true).notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("users_email_idx").on(table.email),
    index("users_role_idx").on(table.role),
  ]
);

export const sensorData = pgTable(
  "sensor_data",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recording_id: varchar("recording_id", { length: 36 })
      .notNull()
      .references(() => recordings.id, { onDelete: "cascade" }),
    sensor_type: varchar("sensor_type", { length: 32 }).notNull(),
    data_key: varchar("data_key", { length: 512 }),
    metadata: jsonb("metadata"),
    notes: text("notes"),
    recorded_at: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sensor_data_recording_id_idx").on(table.recording_id),
    index("sensor_data_sensor_type_idx").on(table.sensor_type),
  ]
);

export const healthCheck = pgTable("health_check", {
  id: serial().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

export const aiAnalyses = pgTable(
  "ai_analyses",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recording_id: varchar("recording_id", { length: 36 })
      .notNull()
      .references(() => recordings.id, { onDelete: "cascade" }),
    analysis_type: varchar("analysis_type", { length: 64 }).notNull().default("comprehensive"),
    status: varchar("status", { length: 32 }).notNull().default("pending"),
    video_url: text("video_url"),
    gait_analysis: jsonb("gait_analysis"),
    injury_analysis: jsonb("injury_analysis"),
    overall_assessment: jsonb("overall_assessment"),
    suggestions: text("suggestions"),
    error_message: text("error_message"),
    model_used: varchar("model_used", { length: 128 }),
    analysis_metrics: jsonb("analysis_metrics"),
    review_status: varchar("review_status", { length: 32 }).default("pending"),
    is_golden: boolean("is_golden").default(false).notNull(),
    golden_by: varchar("golden_by", { length: 128 }),
    golden_at: timestamp("golden_at", { withTimezone: true }),
    revised_gait_analysis: jsonb("revised_gait_analysis"),
    revised_injury_analysis: jsonb("revised_injury_analysis"),
    revised_overall_assessment: jsonb("revised_overall_assessment"),
    revised_suggestions: text("revised_suggestions"),
    review_notes: text("review_notes"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    completed_at: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("ai_analyses_recording_id_idx").on(table.recording_id),
    index("ai_analyses_status_idx").on(table.status),
    index("ai_analyses_is_golden_idx").on(table.is_golden),
    index("ai_analyses_review_status_idx").on(table.review_status),
  ]
);

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    horse_id: varchar("horse_id", { length: 36 }).references(() => horses.id, {
      onDelete: "set null",
    }),
    recording_id: varchar("recording_id", { length: 36 }).references(() => recordings.id, {
      onDelete: "set null",
    }),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("ai_conversations_horse_id_idx").on(table.horse_id),
    index("ai_conversations_recording_id_idx").on(table.recording_id),
  ]
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    conversation_id: varchar("conversation_id", { length: 36 })
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 32 }).notNull(),
    content: text("content").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("ai_messages_conversation_id_idx").on(table.conversation_id)]
);

export const appSettings = pgTable(
  "app_settings",
  {
    id: varchar("id", { length: 64 }).primaryKey().default("default"),
    llm_provider: varchar("llm_provider", { length: 64 }).default("doubao"),
    llm_model: varchar("llm_model", { length: 128 }),
    llm_api_key: text("llm_api_key"),
    llm_base_url: text("llm_base_url"),
    llm_temperature: numeric("llm_temperature", { precision: 4, scale: 2 }).default("0.3"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [uniqueIndex("app_settings_id_uidx").on(table.id)]
);
