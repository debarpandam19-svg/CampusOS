import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";
import { createTopicSchema } from "@/lib/validators/learning";
import {
  createTopic,
  listTopics,
  RelatedRecordNotFoundError,
} from "@/services/learning.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { searchParams } = new URL(request.url);
    const subjectIdParam = searchParams.get("subject_id");

    let subjectId: string | undefined;
    if (subjectIdParam !== null) {
      const parsedId = uuidSchema.safeParse(subjectIdParam);
      if (!parsedId.success) {
        return validationErrorResponse(parsedId.error);
      }
      subjectId = parsedId.data;
    }

    const topics = await listTopics(supabase, subjectId);
    return NextResponse.json({ topics });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load topics");
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = createTopicSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const topic = await createTopic(supabase, parsed.data);
    return NextResponse.json({ topic }, { status: 201 });
  } catch (err) {
    if (err instanceof RelatedRecordNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return serverErrorResponse(err, "Failed to create topic");
  }
}
