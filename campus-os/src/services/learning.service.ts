import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  CreateSubjectInput,
  CreateTopicInput,
  UpdateSubjectInput,
  UpdateTopicInput,
} from "@/lib/validators/learning";
import type { Subject, Topic } from "@/types/database";

export interface SubjectWithTopics extends Subject {
  topics: Topic[];
  totalTopics: number;
  completedTopics: number;
  progressPercent: number;
}

export class RelatedRecordNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RelatedRecordNotFoundError";
  }
}

export function buildSubjectWithTopics(
  subject: Subject,
  topics: Topic[]
): SubjectWithTopics {
  const totalTopics = topics.length;
  const completedTopics = topics.filter((t) => t.is_completed).length;
  const progressPercent =
    totalTopics === 0 ? 0 : Math.round((completedTopics / totalTopics) * 100);

  return {
    ...subject,
    topics,
    totalTopics,
    completedTopics,
    progressPercent,
  };
}

/**
 * Fetches all subjects with their nested topics and computed progress metrics.
 */
export async function listSubjectsWithTopics(): Promise<SubjectWithTopics[]> {
  const supabase = createServerSupabaseClient();

  const [subjectsRes, topicsRes] = await Promise.all([
    supabase
      .from("subjects")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase.from("topics").select("*").order("created_at", { ascending: true }),
  ]);

  if (subjectsRes.error) {
    throw new Error(`Failed to fetch subjects: ${subjectsRes.error.message}`);
  }
  if (topicsRes.error) {
    throw new Error(`Failed to fetch topics: ${topicsRes.error.message}`);
  }

  const subjects = (subjectsRes.data ?? []) as Subject[];
  const topics = (topicsRes.data ?? []) as Topic[];

  const topicsBySubject = new Map<string, Topic[]>();
  for (const topic of topics) {
    const bucket = topicsBySubject.get(topic.subject_id) ?? [];
    bucket.push(topic);
    topicsBySubject.set(topic.subject_id, bucket);
  }

  return subjects.map((subject) =>
    buildSubjectWithTopics(subject, topicsBySubject.get(subject.id) ?? [])
  );
}

export async function createSubject(
  input: CreateSubjectInput
): Promise<Subject> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("subjects")
    .insert({
      name: input.name,
      code: input.code ?? null,
      color: input.color,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Failed to create subject: ${error.message}`);
  }

  return data as Subject;
}

export async function updateSubject(
  id: string,
  input: UpdateSubjectInput
): Promise<Subject | null> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("subjects")
    .update(input)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update subject: ${error.message}`);
  }

  return (data as Subject | null) ?? null;
}

export async function deleteSubject(id: string): Promise<boolean> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to delete subject: ${error.message}`);
  }

  return Boolean(data);
}

export async function listTopics(subjectId?: string): Promise<Topic[]> {
  const supabase = createServerSupabaseClient();

  let query = supabase
    .from("topics")
    .select("*")
    .order("created_at", { ascending: true });

  if (subjectId) {
    query = query.eq("subject_id", subjectId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch topics: ${error.message}`);
  }

  return (data ?? []) as Topic[];
}

export async function createTopic(input: CreateTopicInput): Promise<Topic> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("topics")
    .insert({
      subject_id: input.subject_id,
      title: input.title,
      notes: input.notes ?? null,
      is_completed: input.is_completed,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23503") {
      throw new RelatedRecordNotFoundError("Subject not found");
    }
    throw new Error(`Failed to create topic: ${error.message}`);
  }

  return data as Topic;
}

export async function updateTopic(
  id: string,
  input: UpdateTopicInput
): Promise<Topic | null> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("topics")
    .update(input)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update topic: ${error.message}`);
  }

  return (data as Topic | null) ?? null;
}

export async function deleteTopic(id: string): Promise<boolean> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase
    .from("topics")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to delete topic: ${error.message}`);
  }

  return Boolean(data);
}
