import { relations } from "drizzle-orm";
import {
  horses,
  recordings,
  tags,
  recordingTags,
  scores,
  screenshots,
  aiAnalyses,
  aiConversations,
  aiMessages,
} from "./schema";

export const horsesRelations = relations(horses, ({ many }) => ({
  recordings: many(recordings),
}));

export const recordingsRelations = relations(recordings, ({ one, many }) => ({
  horses: one(horses, {
    fields: [recordings.horse_id],
    references: [horses.id],
  }),
  recording_tags: many(recordingTags),
  scores: many(scores),
  screenshots: many(screenshots),
  ai_analyses: many(aiAnalyses),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  recording_tags: many(recordingTags),
}));

export const recordingTagsRelations = relations(recordingTags, ({ one }) => ({
  recording: one(recordings, {
    fields: [recordingTags.recording_id],
    references: [recordings.id],
  }),
  tags: one(tags, {
    fields: [recordingTags.tag_id],
    references: [tags.id],
  }),
}));

export const scoresRelations = relations(scores, ({ one }) => ({
  recordings: one(recordings, {
    fields: [scores.recording_id],
    references: [recordings.id],
  }),
}));

export const screenshotsRelations = relations(screenshots, ({ one }) => ({
  recordings: one(recordings, {
    fields: [screenshots.recording_id],
    references: [recordings.id],
  }),
}));

export const aiAnalysesRelations = relations(aiAnalyses, ({ one }) => ({
  recordings: one(recordings, {
    fields: [aiAnalyses.recording_id],
    references: [recordings.id],
  }),
}));

export const aiConversationsRelations = relations(aiConversations, ({ many }) => ({
  messages: many(aiMessages),
}));

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiMessages.conversation_id],
    references: [aiConversations.id],
  }),
}));
