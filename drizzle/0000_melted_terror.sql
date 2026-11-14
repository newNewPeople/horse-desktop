CREATE TABLE "ai_analyses" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recording_id" varchar(36) NOT NULL,
	"analysis_type" varchar(64) DEFAULT 'comprehensive' NOT NULL,
	"status" varchar(32) DEFAULT 'pending' NOT NULL,
	"video_url" text,
	"gait_analysis" jsonb,
	"injury_analysis" jsonb,
	"overall_assessment" jsonb,
	"suggestions" text,
	"error_message" text,
	"model_used" varchar(128),
	"analysis_metrics" jsonb,
	"review_status" varchar(32) DEFAULT 'pending',
	"is_golden" boolean DEFAULT false NOT NULL,
	"golden_by" varchar(128),
	"golden_at" timestamp with time zone,
	"revised_gait_analysis" jsonb,
	"revised_injury_analysis" jsonb,
	"revised_overall_assessment" jsonb,
	"revised_suggestions" text,
	"review_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ai_conversations" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"horse_id" varchar(36),
	"recording_id" varchar(36),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ai_messages" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" varchar(36) NOT NULL,
	"role" varchar(32) NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" varchar(64) PRIMARY KEY DEFAULT 'default' NOT NULL,
	"llm_provider" varchar(64) DEFAULT 'doubao',
	"llm_model" varchar(128),
	"llm_api_key" text,
	"llm_base_url" text,
	"llm_temperature" numeric(4, 2) DEFAULT '0.3',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "health_check" (
	"id" serial NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "horses" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"horse_number" varchar(50) NOT NULL,
	"name" varchar(128) NOT NULL,
	"breed" varchar(64),
	"age" integer,
	"gender" varchar(16),
	"discipline" varchar(64),
	"training_level" varchar(64),
	"coach" varchar(128),
	"stable" varchar(128),
	"medical_notes" text,
	"custom_attributes" jsonb DEFAULT '{}'::jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "recording_tags" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recording_id" varchar(36) NOT NULL,
	"tag_id" varchar(36) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recordings" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"horse_id" varchar(36) NOT NULL,
	"video_key" varchar(512),
	"thumbnail_key" varchar(512),
	"collection_type" varchar(32) NOT NULL,
	"is_ridden" boolean,
	"is_pre_training" boolean,
	"ground_type" varchar(64),
	"ground_condition" varchar(64),
	"rider" varchar(128),
	"training_content" varchar(256),
	"has_anomaly" boolean,
	"has_intervention" boolean,
	"intervention_detail" text,
	"collector" varchar(128),
	"notes" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "scores" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recording_id" varchar(36) NOT NULL,
	"gait_score" integer,
	"fatigue_score" integer,
	"training_score" integer,
	"video_quality_score" integer,
	"needs_review" boolean DEFAULT false,
	"reviewer" varchar(128),
	"reviewer_role" varchar(64),
	"review_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "screenshots" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recording_id" varchar(36) NOT NULL,
	"image_key" varchar(512) NOT NULL,
	"timestamp_seconds" numeric(10, 2),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sensor_data" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recording_id" varchar(36) NOT NULL,
	"sensor_type" varchar(32) NOT NULL,
	"data_key" varchar(512),
	"metadata" jsonb,
	"notes" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(64) NOT NULL,
	"category" varchar(64) NOT NULL,
	"color" varchar(16),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tags_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar(36) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(128) NOT NULL,
	"email" varchar(255) NOT NULL,
	"role" varchar(32) DEFAULT 'collector' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_recording_id_recordings_id_fk" FOREIGN KEY ("recording_id") REFERENCES "public"."recordings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_horse_id_horses_id_fk" FOREIGN KEY ("horse_id") REFERENCES "public"."horses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_recording_id_recordings_id_fk" FOREIGN KEY ("recording_id") REFERENCES "public"."recordings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_ai_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."ai_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recording_tags" ADD CONSTRAINT "recording_tags_recording_id_recordings_id_fk" FOREIGN KEY ("recording_id") REFERENCES "public"."recordings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recording_tags" ADD CONSTRAINT "recording_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_horse_id_horses_id_fk" FOREIGN KEY ("horse_id") REFERENCES "public"."horses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scores" ADD CONSTRAINT "scores_recording_id_recordings_id_fk" FOREIGN KEY ("recording_id") REFERENCES "public"."recordings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "screenshots" ADD CONSTRAINT "screenshots_recording_id_recordings_id_fk" FOREIGN KEY ("recording_id") REFERENCES "public"."recordings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sensor_data" ADD CONSTRAINT "sensor_data_recording_id_recordings_id_fk" FOREIGN KEY ("recording_id") REFERENCES "public"."recordings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_analyses_recording_id_idx" ON "ai_analyses" USING btree ("recording_id");--> statement-breakpoint
CREATE INDEX "ai_analyses_status_idx" ON "ai_analyses" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ai_analyses_is_golden_idx" ON "ai_analyses" USING btree ("is_golden");--> statement-breakpoint
CREATE INDEX "ai_analyses_review_status_idx" ON "ai_analyses" USING btree ("review_status");--> statement-breakpoint
CREATE INDEX "ai_conversations_horse_id_idx" ON "ai_conversations" USING btree ("horse_id");--> statement-breakpoint
CREATE INDEX "ai_conversations_recording_id_idx" ON "ai_conversations" USING btree ("recording_id");--> statement-breakpoint
CREATE INDEX "ai_messages_conversation_id_idx" ON "ai_messages" USING btree ("conversation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "app_settings_id_uidx" ON "app_settings" USING btree ("id");--> statement-breakpoint
CREATE INDEX "horses_horse_number_idx" ON "horses" USING btree ("horse_number");--> statement-breakpoint
CREATE INDEX "horses_name_idx" ON "horses" USING btree ("name");--> statement-breakpoint
CREATE INDEX "horses_is_active_idx" ON "horses" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "recording_tags_recording_id_idx" ON "recording_tags" USING btree ("recording_id");--> statement-breakpoint
CREATE INDEX "recording_tags_tag_id_idx" ON "recording_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "recording_tags_recording_tag_idx" ON "recording_tags" USING btree ("recording_id","tag_id");--> statement-breakpoint
CREATE INDEX "recordings_horse_id_idx" ON "recordings" USING btree ("horse_id");--> statement-breakpoint
CREATE INDEX "recordings_collection_type_idx" ON "recordings" USING btree ("collection_type");--> statement-breakpoint
CREATE INDEX "recordings_recorded_at_idx" ON "recordings" USING btree ("recorded_at");--> statement-breakpoint
CREATE INDEX "recordings_horse_id_recorded_at_idx" ON "recordings" USING btree ("horse_id","recorded_at");--> statement-breakpoint
CREATE INDEX "scores_recording_id_idx" ON "scores" USING btree ("recording_id");--> statement-breakpoint
CREATE INDEX "scores_reviewer_idx" ON "scores" USING btree ("reviewer");--> statement-breakpoint
CREATE INDEX "screenshots_recording_id_idx" ON "screenshots" USING btree ("recording_id");--> statement-breakpoint
CREATE INDEX "sensor_data_recording_id_idx" ON "sensor_data" USING btree ("recording_id");--> statement-breakpoint
CREATE INDEX "sensor_data_sensor_type_idx" ON "sensor_data" USING btree ("sensor_type");--> statement-breakpoint
CREATE INDEX "tags_category_idx" ON "tags" USING btree ("category");--> statement-breakpoint
CREATE INDEX "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");