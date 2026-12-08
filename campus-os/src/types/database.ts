export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type TaskCategory = "assignment" | "reminder" | "general";
export type ProjectStatus = "planning" | "in_progress" | "completed" | "on_hold";
export type ColorMode = "light" | "dark" | "system";
export type ThemeId = "emerald" | "ocean" | "lavender" | "amber" | "graphite";
export type WeekStartsOn = "monday" | "sunday";
export type TimeFormatPreference = "system" | "12h" | "24h";
export type PreferredAiMode = "explain" | "summarize" | "breakdown" | "study_plan";

export interface Subject {
  id: string;
  user_id?: string;
  name: string;
  code: string | null;
  color: string;
  created_at: string;
}

export interface Topic {
  id: string;
  subject_id: string;
  title: string;
  notes: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  display_name: string | null;
  color_mode: ColorMode;
  theme_id: ThemeId;
  week_starts_on: WeekStartsOn;
  time_format: TimeFormatPreference;
  default_ai_mode: PreferredAiMode;
  ai_include_overview: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface Project {
  id: string;
  user_id?: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  target_date: string | null;
  links: string[];
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
  created_at: string;
}

export interface Task {
  id: string;
  user_id?: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
  due_date: string | null;
  subject_id: string | null;
  project_id: string | null;
  created_at: string;
  updated_at: string;
}
