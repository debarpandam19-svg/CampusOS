import { Type } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createGeminiClient,
  GEMINI_MODEL,
  GeminiApiError,
  normalizeGeminiError,
} from "@/lib/gemini/client";
import {
  breakdownResponseSchema,
  type AiRequestInput,
  type BreakdownStep,
} from "@/lib/validators/ai";
import { listSubjectsWithTopics } from "@/services/learning.service";
import { listTasks } from "@/services/tasks.service";

export interface AiAssistantResult {
  mode: AiRequestInput["mode"];
  text: string;
  steps?: BreakdownStep[];
  usedContext: boolean;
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

async function buildStudyContext(supabase: SupabaseClient): Promise<string> {
  const [tasks, subjects] = await Promise.all([
    listTasks(supabase),
    listSubjectsWithTopics(supabase),
  ]);

  const openTasks = tasks
    .filter((t) => t.status !== "completed")
    .slice(0, 12)
    .map(
      (t) =>
        `- [${t.priority}] ${t.title}${t.due_date ? ` (due ${t.due_date.slice(0, 10)})` : ""}`
    );

  const subjectSummaries = subjects.slice(0, 10).map((s) => {
    const pendingTopics = s.topics
      .filter((topic) => !topic.is_completed)
      .slice(0, 5)
      .map((topic) => topic.title);
    return `- ${s.name}${s.code ? ` (${s.code})` : ""}: ${s.progressPercent}% complete${
      pendingTopics.length > 0
        ? `; pending topics: ${pendingTopics.join(", ")}`
        : ""
    }`;
  });

  return [
    "Student's current open tasks:",
    openTasks.length > 0 ? openTasks.join("\n") : "- None",
    "",
    "Student's current subjects:",
    subjectSummaries.length > 0 ? subjectSummaries.join("\n") : "- None",
  ].join("\n");
}

/**
 * Generates an AI response using Gemini on the server for the signed-in user.
 */
export async function runAiAssistant(
  supabase: SupabaseClient,
  input: AiRequestInput
): Promise<AiAssistantResult> {
  const ai = createGeminiClient();

  try {
    if (input.mode === "breakdown") {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: [
            "You are CAMPUS OS Assistant helping a college student break down an assignment or project into concrete, actionable tasks.",
            "Return 3 to 8 focused steps ordered logically. Keep each step title concise (under 100 chars).",
            "",
            `Assignment / Goal:\n${input.prompt}`,
          ].join("\n"),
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
        usedContext: false,
      };
    }

    let systemPrompt = "";
    let contextBlock = "";
    let usedContext = false;

    if (input.mode === "explain") {
      systemPrompt =
        "You are CAMPUS OS Assistant, a friendly engineering & academic tutor. Explain the concept clearly in plain language with a concrete example and 3 short key takeaways.";
    } else if (input.mode === "summarize") {
      systemPrompt =
        "You are CAMPUS OS Assistant. Summarise the provided notes into clean sections: Core Idea, Key Bullet Points, and 3 Self-Check Questions.";
    } else {
      systemPrompt =
        "You are CAMPUS OS Assistant, an academic planner. Create a practical, realistic study plan prioritised by deadlines and pending topics.";
      if (input.includeContext) {
        contextBlock = await buildStudyContext(supabase);
        usedContext = true;
      }
    }

    const fullPrompt = [
      systemPrompt,
      contextBlock ? `\nContext from CAMPUS OS:\n${contextBlock}` : "",
      `\nStudent Request:\n${input.prompt}`,
    ]
      .filter(Boolean)
      .join("\n");

    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: fullPrompt,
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
    };
  } catch (err) {
    console.error("AI Assistant error:", err);
    throw normalizeGeminiError(err);
  }
}
