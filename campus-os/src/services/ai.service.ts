import { Type, type Part } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createGeminiClient,
  GEMINI_MODEL,
  GeminiApiError,
  normalizeGeminiError,
} from "@/lib/gemini/client";
import {
  breakdownResponseSchema,
  type AiContextInput,
  type AiRequestInput,
  type BreakdownStep,
} from "@/lib/validators/ai";
import {
  listSubjectsWithTopics,
  type SubjectWithTopics,
} from "@/services/learning.service";
import {
  listProjectsWithMilestones,
  type ProjectWithMilestones,
} from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";
import type { Task } from "@/types/database";

export interface AiContextSource {
  type: "task" | "subject" | "project" | "file" | "workspace";
  id?: string;
  label: string;
}

export interface AiAssistantResult {
  mode: AiRequestInput["mode"];
  text: string;
  steps?: BreakdownStep[];
  usedContext: boolean;
  sources: AiContextSource[];
}

const REQUEST_TIMEOUT_MS = 25_000;

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new GeminiApiError("Gemini request timeout", 504)),
          ms
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function truncateText(text: string | null | undefined, maxLen: number): string {
  if (!text) return "";
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen)}…`;
}

function normalizeContextInput(input: AiRequestInput): AiContextInput {
  if (input.context) {
    return input.context;
  }
  return {
    taskIds: [],
    subjectIds: [],
    projectIds: [],
    includeOverview: Boolean(
      input.includeContext ?? input.mode === "study_plan"
    ),
  };
}

async function buildResolvedContext(
  supabase: SupabaseClient,
  ctxInput: AiContextInput
): Promise<{
  contextText: string;
  sources: AiContextSource[];
}> {
  const hasSpecificTasks = ctxInput.taskIds.length > 0;
  const hasSpecificSubjects = ctxInput.subjectIds.length > 0;
  const hasSpecificProjects = ctxInput.projectIds.length > 0;
  const includeOverview = ctxInput.includeOverview;

  const needTasks = hasSpecificTasks || includeOverview;
  const needSubjects =
    hasSpecificSubjects || hasSpecificTasks || includeOverview;
  const needProjects =
    hasSpecificProjects || hasSpecificTasks || includeOverview;

  const [allTasks, allSubjects, allProjects]: [
    Task[],
    SubjectWithTopics[],
    ProjectWithMilestones[],
  ] = await Promise.all([
    needTasks ? listTasks(supabase) : Promise.resolve([]),
    needSubjects ? listSubjectsWithTopics(supabase) : Promise.resolve([]),
    needProjects ? listProjectsWithMilestones(supabase) : Promise.resolve([]),
  ]);

  const subjectById = new Map(allSubjects.map((s) => [s.id, s]));
  const projectById = new Map(allProjects.map((p) => [p.id, p]));
  const taskById = new Map(allTasks.map((t) => [t.id, t]));

  const sections: string[] = [];
  const sources: AiContextSource[] = [];

  // 1. Targeted Tasks / Assignments
  if (hasSpecificTasks) {
    const selectedTasks = ctxInput.taskIds
      .map((id) => taskById.get(id))
      .filter((t): t is Task => Boolean(t));

    if (selectedTasks.length > 0) {
      const lines = selectedTasks.map((task) => {
        sources.push({ type: "task", id: task.id, label: task.title });
        const linkedSub = task.subject_id
          ? subjectById.get(task.subject_id)
          : undefined;
        const linkedProj = task.project_id
          ? projectById.get(task.project_id)
          : undefined;

        const meta = [
          `status=${task.status}`,
          `priority=${task.priority}`,
          `category=${task.category}`,
          task.due_date ? `due=${task.due_date.slice(0, 10)}` : null,
          linkedSub
            ? `subject=${linkedSub.name}${linkedSub.code ? ` (${linkedSub.code})` : ""}`
            : null,
          linkedProj ? `project=${linkedProj.title}` : null,
        ]
          .filter(Boolean)
          .join(", ");

        const desc = truncateText(task.description, 1000);
        return [
          `- Task: ${task.title} [${meta}]`,
          desc ? `  Details: ${desc}` : null,
        ]
          .filter(Boolean)
          .join("\n");
      });

      sections.push(`Selected Tasks / Assignments:\n${lines.join("\n")}`);
    }
  }

  // 2. Targeted Subjects & Topic Notes
  if (hasSpecificSubjects) {
    const selectedSubjects = ctxInput.subjectIds
      .map((id) => subjectById.get(id))
      .filter((s): s is SubjectWithTopics => Boolean(s));

    if (selectedSubjects.length > 0) {
      const lines = selectedSubjects.map((subject) => {
        const label = subject.code
          ? `${subject.code}: ${subject.name}`
          : subject.name;
        sources.push({ type: "subject", id: subject.id, label });

        const topicLines = subject.topics.slice(0, 20).map((topic) => {
          const notes = truncateText(topic.notes, 450);
          return `  * [${topic.is_completed ? "done" : "pending"}] ${topic.title}${
            notes ? ` — Notes: ${notes}` : ""
          }`;
        });

        return [
          `- Subject: ${label} (${subject.completedTopics}/${subject.totalTopics} topics completed, ${subject.progressPercent}%)`,
          topicLines.length > 0
            ? topicLines.join("\n")
            : "  * No topics added yet",
        ].join("\n");
      });

      sections.push(`Selected Subjects & Topics:\n${lines.join("\n")}`);
    }
  }

  // 3. Targeted Projects & Milestones
  if (hasSpecificProjects) {
    const selectedProjects = ctxInput.projectIds
      .map((id) => projectById.get(id))
      .filter((p): p is ProjectWithMilestones => Boolean(p));

    if (selectedProjects.length > 0) {
      const lines = selectedProjects.map((project) => {
        sources.push({
          type: "project",
          id: project.id,
          label: project.title,
        });

        const milestoneLines = project.milestones.slice(0, 20).map((m) => {
          return `  * [${m.is_completed ? "done" : "pending"}] ${m.title}`;
        });

        const meta = [
          `status=${project.status}`,
          project.target_date ? `target=${project.target_date}` : null,
          `progress=${project.progressPercent}%`,
        ]
          .filter(Boolean)
          .join(", ");

        const desc = truncateText(project.description, 1000);
        const linksLine =
          project.links.length > 0
            ? `  Links: ${project.links.slice(0, 5).join(", ")}`
            : null;

        return [
          `- Project: ${project.title} [${meta}]`,
          desc ? `  Description: ${desc}` : null,
          linksLine,
          milestoneLines.length > 0
            ? `  Milestones:\n${milestoneLines.join("\n")}`
            : "  Milestones: None yet",
        ]
          .filter(Boolean)
          .join("\n");
      });

      sections.push(`Selected Projects & Milestones:\n${lines.join("\n")}`);
    }
  }

  // 4. Optional Global Workspace Summary
  if (includeOverview) {
    sources.push({ type: "workspace", label: "Workspace Overview" });

    const openTasks = allTasks
      .filter((t) => t.status !== "completed")
      .slice(0, 10)
      .map(
        (t) =>
          `- [${t.priority}] ${t.title}${t.due_date ? ` (due ${t.due_date.slice(0, 10)})` : ""}`
      );

    const subjectSummaries = allSubjects.slice(0, 8).map((s) => {
      const pendingTopics = s.topics
        .filter((topic) => !topic.is_completed)
        .slice(0, 4)
        .map((topic) => topic.title);
      return `- ${s.name}${s.code ? ` (${s.code})` : ""}: ${s.progressPercent}% complete${
        pendingTopics.length > 0
          ? `; pending: ${pendingTopics.join(", ")}`
          : ""
      }`;
    });

    const activeProjects = allProjects
      .filter((p) => p.status === "planning" || p.status === "in_progress")
      .slice(0, 6)
      .map(
        (p) =>
          `- ${p.title} (${p.status}, ${p.progressPercent}% milestones done)`
      );

    sections.push(
      [
        "Workspace Overview:",
        "Open tasks:",
        openTasks.length > 0 ? openTasks.join("\n") : "- None",
        "Subjects:",
        subjectSummaries.length > 0 ? subjectSummaries.join("\n") : "- None",
        "Active projects:",
        activeProjects.length > 0 ? activeProjects.join("\n") : "- None",
      ].join("\n")
    );
  }

  return {
    contextText: sections.join("\n\n"),
    sources,
  };
}

function getModeInstruction(mode: AiRequestInput["mode"]): string {
  switch (mode) {
    case "explain":
      return "You are CAMPUS OS Assistant, a friendly engineering & academic tutor. Use any provided CAMPUS OS context or attached files to tailor your explanation clearly in plain language with a concrete example and 3 short key takeaways.";
    case "summarize":
      return "You are CAMPUS OS Assistant. Summarise the provided notes, context, or attached files into clean sections: Core Idea, Key Bullet Points, and 3 Self-Check Questions.";
    case "breakdown":
      return "You are CAMPUS OS Assistant helping a college student break down an assignment, project, or attached file into concrete, actionable tasks. Return 3 to 8 focused steps ordered logically. Keep each step title concise (under 100 chars).";
    case "study_plan":
      return "You are CAMPUS OS Assistant, an academic planner. Create a practical, realistic study plan prioritised by deadlines, pending topics, and active project milestones.";
  }
}

/**
 * Generates an AI response using Gemini on the server for the signed-in user,
 * grounded in targeted workspace records and attached study files.
 */
export async function runAiAssistant(
  supabase: SupabaseClient,
  input: AiRequestInput
): Promise<AiAssistantResult> {
  const ai = createGeminiClient();
  const ctxInput = normalizeContextInput(input);

  const { contextText, sources } = await buildResolvedContext(
    supabase,
    ctxInput
  );

  const textAttachmentBlocks: string[] = [];
  const inlineParts: Part[] = [];

  for (const attachment of input.attachments) {
    sources.push({ type: "file", label: attachment.name });
    if (attachment.kind === "text") {
      textAttachmentBlocks.push(
        `--- Attached File: ${attachment.name} (${attachment.mimeType}) ---\n${attachment.content}`
      );
    } else {
      inlineParts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
    }
  }

  const promptParts = [
    getModeInstruction(input.mode),
    contextText ? `\n[CAMPUS OS CONTEXT]\n${contextText}` : "",
    textAttachmentBlocks.length > 0
      ? `\n[ATTACHED FILES]\n${textAttachmentBlocks.join("\n\n")}`
      : "",
    `\n[STUDENT REQUEST]\n${input.prompt}`,
  ]
    .filter(Boolean)
    .join("\n");

  const contents: Part[] = [{ text: promptParts }, ...inlineParts];
  const usedContext = sources.length > 0;

  try {
    if (input.mode === "breakdown") {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                steps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      priority: {
                        type: Type.STRING,
                        enum: ["low", "medium", "high"],
                      },
                    },
                    required: ["title", "description", "priority"],
                  },
                },
              },
              required: ["summary", "steps"],
            },
          },
        }),
        REQUEST_TIMEOUT_MS
      );

      const rawText = response.text?.trim() ?? "";
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new GeminiApiError(
          "Gemini returned an invalid structured response. Please try again.",
          502
        );
      }

      const validated = breakdownResponseSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new GeminiApiError(
          "Gemini breakdown response did not match the expected format.",
          502
        );
      }

      return {
        mode: input.mode,
        text: validated.data.summary,
        steps: validated.data.steps,
        usedContext,
        sources,
      };
    }

    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
      }),
      REQUEST_TIMEOUT_MS
    );

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiApiError(
        "Gemini returned an empty response. Please rephrase and try again.",
        502
      );
    }

    return {
      mode: input.mode,
      text,
      usedContext,
      sources,
    };
  } catch (err) {
    console.error("AI Assistant error:", err);
    throw normalizeGeminiError(err);
  }
}
