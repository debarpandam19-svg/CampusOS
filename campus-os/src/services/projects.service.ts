import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  CreateMilestoneInput,
  CreateProjectInput,
  UpdateMilestoneInput,
  UpdateProjectInput,
} from "@/lib/validators/projects";
import type { Milestone, Project, ProjectStatus } from "@/types/database";

export interface ProjectWithMilestones extends Project {
  milestones: Milestone[];
  totalMilestones: number;
  completedMilestones: number;
  progressPercent: number;
}

export class ProjectNotFoundError extends Error {
  constructor(message = "Project not found") {
    super(message);
    this.name = "ProjectNotFoundError";
  }
}

export function buildProjectWithMilestones(
  project: Project,
  milestones: Milestone[]
): ProjectWithMilestones {
  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.is_completed).length;
  const progressPercent =
    totalMilestones === 0
      ? 0
      : Math.round((completedMilestones / totalMilestones) * 100);

  return {
    ...project,
    milestones,
    totalMilestones,
    completedMilestones,
    progressPercent,
  };
}

/**
 * Fetches projects (optionally filtered by status) along with ordered milestones.
 */
export async function listProjectsWithMilestones(
  statusFilter?: ProjectStatus
): Promise<ProjectWithMilestones[]> {
  const supabase = createServerSupabaseClient();

  let projectQuery = supabase
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (statusFilter) {
    projectQuery = projectQuery.eq("status", statusFilter);
  }

  const [projectsRes, milestonesRes] = await Promise.all([
    projectQuery,
    supabase
      .from("milestones")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (projectsRes.error) {
    throw new Error(`Failed to fetch projects: ${projectsRes.error.message}`);
  }
  if (milestonesRes.error) {
    throw new Error(
      `Failed to fetch milestones: ${milestonesRes.error.message}`
    );
  }

  const projects = (projectsRes.data ?? []) as Project[];
  const milestones = (milestonesRes.data ?? []) as Milestone[];

  const byProject = new Map<string, Milestone[]>();
  for (const milestone of milestones) {
    const bucket = byProject.get(milestone.project_id) ?? [];
    bucket.push(milestone);
    byProject.set(milestone.project_id, bucket);
  }

  return projects.map((project) =>
    buildProjectWithMilestones(project, byProject.get(project.id) ?? [])
  );
}

export async function createProject(
  input: CreateProjectInput
): Promise<Project> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("projects")
    .insert({
      title: input.title,
      description: input.description ?? null,
      status: input.status,
      target_date: input.target_date ?? null,
      links: input.links,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Failed to create project: ${error.message}`);
  }

  return data as Project;
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput
): Promise<Project | null> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("projects")
    .update(input)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update project: ${error.message}`);
  }

  return (data as Project | null) ?? null;
}

export async function deleteProject(id: string): Promise<boolean> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to delete project: ${error.message}`);
  }

  return Boolean(data);
}

export async function listMilestones(projectId?: string): Promise<Milestone[]> {
  const supabase = createServerSupabaseClient();

  let query = supabase
    .from("milestones")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (projectId) {
    query = query.eq("project_id", projectId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch milestones: ${error.message}`);
  }

  return (data ?? []) as Milestone[];
}

export async function createMilestone(
  input: CreateMilestoneInput
): Promise<Milestone> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("milestones")
    .insert({
      project_id: input.project_id,
      title: input.title,
      is_completed: input.is_completed,
      sort_order: input.sort_order,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23503") {
      throw new ProjectNotFoundError();
    }
    throw new Error(`Failed to create milestone: ${error.message}`);
  }

  return data as Milestone;
}

export async function updateMilestone(
  id: string,
  input: UpdateMilestoneInput
): Promise<Milestone | null> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("milestones")
    .update(input)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update milestone: ${error.message}`);
  }

  return (data as Milestone | null) ?? null;
}

export async function deleteMilestone(id: string): Promise<boolean> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("milestones")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to delete milestone: ${error.message}`);
  }

  return Boolean(data);
}
