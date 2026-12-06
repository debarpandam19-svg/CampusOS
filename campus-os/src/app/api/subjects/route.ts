import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSubjectSchema } from "@/lib/validators/learning";
import {
  createSubject,
  listSubjectsWithTopics,
} from "@/services/learning.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);
    const subjects = await listSubjectsWithTopics(supabase);
    return NextResponse.json({ subjects });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load subjects");
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = createSubjectSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const subject = await createSubject(supabase, parsed.data);
    return NextResponse.json({ subject }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to create subject");
  }
}
