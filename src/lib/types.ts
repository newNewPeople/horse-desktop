export interface Horse {
  id: string;
  horse_number: string;
  name: string;
  breed: string | null;
  age: number | null;
  gender: string | null;
  discipline: string | null;
  training_level: string | null;
  coach: string | null;
  stable: string | null;
  medical_notes: string | null;
  custom_attributes?: Record<string, unknown> | null;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface Recording {
  id: string;
  horse_id: string;
  video_key: string | null;
  video_url?: string | null;
  thumbnail_key: string | null;
  collection_type: string;
  is_ridden: boolean | null;
  is_pre_training: boolean | null;
  ground_type: string | null;
  ground_condition: string | null;
  rider: string | null;
  training_content: string | null;
  has_anomaly: boolean | null;
  has_intervention: boolean | null;
  intervention_detail: string | null;
  collector: string | null;
  notes: string | null;
  recorded_at: string;
  created_at: string;
  updated_at: string | null;
  horses?: Record<string, unknown> | null;
  recording_tags?: Record<string, unknown>[];
  scores?: Score[];
}

export interface Tag {
  id: string;
  name: string;
  category: string;
  color: string | null;
  created_at: string;
}

export interface RecordingTag {
  id: string;
  recording_id: string;
  tag_id: string;
  created_at: string;
}

export interface Score {
  id: string;
  recording_id: string;
  gait_score: number | null;
  fatigue_score: number | null;
  training_score: number | null;
  video_quality_score: number | null;
  needs_review: boolean;
  reviewer: string | null;
  reviewer_role: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface Screenshot {
  id: string;
  recording_id: string;
  image_key: string;
  image_url?: string | null;
  timestamp_seconds: string | null;
  notes: string | null;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "admin" | "researcher" | "collector";
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface SensorData {
  id: string;
  recording_id: string;
  sensor_type: string;
  data_key: string | null;
  metadata: Record<string, unknown> | null;
  notes: string | null;
  recorded_at: string;
  created_at: string;
}

export const COLLECTION_TYPES = [
  { value: "straight_toward", label: "直线正向" },
  { value: "straight_away", label: "直线背向" },
  { value: "left_circle", label: "左圈" },
  { value: "right_circle", label: "右圈" },
  { value: "other", label: "其他" },
] as const;

export const GENDER_OPTIONS = ["公", "母", "骟"] as const;
export const GROUND_TYPES = ["沙地", "草地", "纤维沙", "泥地", "硬地", "其他"] as const;
export const GROUND_CONDITIONS = ["干燥", "潮湿", "松软", "坚实", "泥泞"] as const;
export const USER_ROLES = [
  { value: "admin", label: "管理员" },
  { value: "researcher", label: "研究人员" },
  { value: "collector", label: "教练/采集员" },
] as const;

export interface TrendData {
  dates: string[];
  gait_scores: number[];
  fatigue_scores: number[];
  training_scores: number[];
  video_quality_scores: number[];
  total_recordings: number;
  avg_gait_score: number | null;
  avg_fatigue_score: number | null;
  anomaly_count: number;
  anomaly_dates: string[];
}

export type ReviewStatus = "pending" | "approved" | "revised";

export interface AiAnalysis {
  id: string;
  recording_id: string;
  analysis_type: string;
  status: string;
  video_url?: string | null;
  gait_analysis: Record<string, unknown> | null;
  injury_analysis: Record<string, unknown> | null;
  overall_assessment: Record<string, unknown> | null;
  suggestions: string | null;
  error_message: string | null;
  model_used: string | null;
  created_at: string;
  completed_at: string | null;
  review_status?: ReviewStatus | null;
  is_golden?: boolean;
  golden_by: string | null;
  golden_at: string | null;
  revised_gait_analysis: Record<string, unknown> | null;
  revised_injury_analysis: Record<string, unknown> | null;
  revised_overall_assessment: Record<string, unknown> | null;
  revised_suggestions: string | null;
  review_notes: string | null;
}
