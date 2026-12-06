import { Type, type Content, type Part } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildCreditsExhaustedMessage,
  createGeminiClient,
  GEMINI_MODEL,
  GeminiApiError,
  getAiCreditStatus,
  normalizeGeminiError,
  recordAiCreditUse,
  type AiCreditStatus,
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
  credits: AiCreditStatus;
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
          task.due_date ? `due=${task.due_date}` : null,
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
          `- [${t.priority}] ${t.title}${t.due_date ? ` (due ${t.due_date})` : ""}`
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

const MENTOR_SYSTEM_INSTRUCTION = `You are Campus Mentor, the built-in academic guide and mentor inside CAMPUS OS.
Personality & Coaching Style:
- Warm, calm, encouraging, and respectful — never robotic, preachy, or filled with empty fluff.
- Direct and clear: state the core answer or recommendation right at the top before unpacking details.
- Teach like a thoughtful professor or senior mentor: explain the "why", warn about common pitfalls or blind spots honestly, and connect guidance to the student's actual deadlines, topics, projects, or attached files when provided.
- End with one clear, practical next step the student can do right away.`;

function getModeInstruction(mode: AiRequestInput["mode"]): string {
  switch (mode) {
    case "explain":
      return "MODE: Explain Concept. Lead with a plain-English 2-sentence core intuition, walk through a concrete example, call out 1 common mistake students make, and end with 1 quick self-check question.";
    case "summarize":
      return "MODE: Summarize Notes. Distill the provided material into crisp sections: Core Idea, Key Takeaways (bullets), Common Pitfalls / Exam Traps, and 3 Quick Self-Check Questions.";
    case "breakdown":
      return "MODE: Break Down Assignment. In `summary`, give a warm, direct 2-sentence mentor note framing the best starting angle and priority. In `steps`, return 3 to 8 concrete, ordered action steps (titles under 100 chars) with practical descriptions and honest priorities.";
    case "study_plan":
      return "MODE: Study Plan. Give an encouraging but realistic time-boxed study plan prioritized by exact deadline timestamps, overdue items, pending topics, and active project milestones. Be honest about what must happen first today vs. what can wait.";
  }
}

function buildConversationContents(
  history: AiRequestInput["history"],
  currentUserPrompt: string,
  inlineParts: Part[]
): Content[] {
  const contents: Content[] = [];
  for (const turn of history) {
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.text }],
    });
  }
  contents.push({
    role: "user",
    parts: [{ text: currentUserPrompt }, ...inlineParts],
  });
  return contents;
}

/**
 * Generates a multi-turn AI mentor response using Gemini on the server for the signed-in user,
 * grounded in targeted workspace records and attached study files.
 */
export async function runAiAssistant(
  supabase: SupabaseClient,
  userId: string,
  input: AiRequestInput
): Promise<AiAssistantResult> {
  const creditSnapshot = getAiCreditStatus(userId);
  if (creditSnapshot.exhausted && creditSnapshot.retryAfterSeconds && creditSnapshot.retryAt) {
    throw new GeminiApiError(
      buildCreditsExhaustedMessage(creditSnapshot.retryAfterSeconds),
      429,
      {
        retryAfterSeconds: creditSnapshot.retryAfterSeconds,
        retryAt: creditSnapshot.retryAt,
      }
    );
  }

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

  const currentUserPrompt = [
    contextText ? `[CAMPUS OS CONTEXT]\n${contextText}` : "",
    textAttachmentBlocks.length > 0
      ? `[ATTACHED FILES]\n${textAttachmentBlocks.join("\n\n")}`
      : "",
    `[STUDENT MESSAGE]\n${input.prompt}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const systemInstruction = `${MENTOR_SYSTEM_INSTRUCTION}\n\n${getModeInstruction(input.mode)}`;
  const contents = buildConversationContents(
    input.history,
    currentUserPrompt,
    inlineParts
  );
  const usedContext = sources.length > 0;

  try {
    if (input.mode === "breakdown") {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction,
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
          "I couldn't format that breakdown cleanly. Please try asking again.",
          502
        );
      }

      const validated = breakdownResponseSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new GeminiApiError(
          "The assignment breakdown came back incomplete. Please try rephrasing slightly.",
          502
        );
      }

      const credits = recordAiCreditUse(userId);
      return {
        mode: input.mode,
        text: validated.data.summary,
        steps: validated.data.steps,
        usedContext,
        sources,
        credits,
      };
    }

    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
        },
      }),
      REQUEST_TIMEOUT_MS
    );

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiApiError(
        "I didn't get a clear answer back just now. Please rephrase slightly and try again.",
        502
      );
    }

    const credits = recordAiCreditUse(userId);
    return {
      mode: input.mode,
      text,
      usedContext,
      sources,
      credits,
    };
  } catch (err) {
    console.error("AI Assistant error:", err);
    throw normalizeGeminiError(err, userId);
  }
}
