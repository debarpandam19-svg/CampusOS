export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type TaskCategory = "assignment" | "reminder" | "general";
export type ProjectStatus = "planning" | "in_progress" | "completed" | "on_hold";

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
