import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CreateTaskInput,
  ListTasksFilters,
  UpdateTaskInput,
} from "@/lib/validators/tasks";
import type { Task } from "@/types/database";

export class RelatedRecordNotFoundError extends Error {
  constructor(message = "Linked subject or project not found") {
    super(message);
    this.name = "RelatedRecordNotFoundError";
  }
}

function isForeignKeyOrRlsRelationError(code?: string): boolean {
  return code === "23503" || code === "42501";
}

/**
 * Lists tasks ordered by nearest due date first (nulls last), then newest created.
 */
export async function listTasks(
  supabase: SupabaseClient,
  filters: ListTasksFilters = {}
): Promise<Task[]> {
  let query = supabase
    .from("tasks")
    .select("*")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.priority) {
    query = query.eq("priority", filters.priority);
  }
  if (filters.category) {
    query = query.eq("category", filters.category);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch tasks: ${error.message}`);
  }

  return (data ?? []) as Task[];
}

/**
 * Fetches a single task by UUID, returning null if it does not exist.
 */
export async function getTaskById(
  supabase: SupabaseClient,
  id: string
): Promise<Task | null> {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch task: ${error.message}`);
  }

  return (data as Task | null) ?? null;
}

/**
 * Inserts a new validated task into Supabase PostgreSQL (user_id defaults to auth.uid()).
 */
export async function createTask(
  supabase: SupabaseClient,
  input: CreateTaskInput
): Promise<Task> {
  const payload = {
    title: input.title,
    description: input.description ?? null,
    priority: input.priority,
    status: input.status,
    category: input.category,
    due_date: input.due_date ?? null,
    subject_id: input.subject_id ?? null,
    project_id: input.project_id ?? null,
  };

  const { data, error } = await supabase
    .from("tasks")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    if (isForeignKeyOrRlsRelationError(error.code)) {
      throw new RelatedRecordNotFoundError();
    }
    throw new Error(`Failed to create task: ${error.message}`);
  }

  return data as Task;
}

/**
 * Updates an existing task by UUID, returning null if no matching task exists.
 */
export async function updateTask(
  supabase: SupabaseClient,
  id: string,
  input: UpdateTaskInput
): Promise<Task | null> {
  const { data, error } = await supabase
    .from("tasks")
    .update(input)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    if (isForeignKeyOrRlsRelationError(error.code)) {
      throw new RelatedRecordNotFoundError();
    }
    throw new Error(`Failed to update task: ${error.message}`);
  }

  return (data as Task | null) ?? null;
}

/**
 * Deletes a task by UUID, returning false if no matching task existed.
 */
export async function deleteTask(
  supabase: SupabaseClient,
  id: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to delete task: ${error.message}`);
  }

  return Boolean(data);
}
