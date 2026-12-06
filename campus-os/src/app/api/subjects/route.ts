import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { createSubjectSchema } from "@/lib/validators/learning";
import {
  createSubject,
  listSubjectsWithTopics,
} from "@/services/learning.service";

export async function GET() {
  try {
    const subjects = await listSubjectsWithTopics();
    return NextResponse.json({ subjects });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load subjects");
  }
}

export async function POST(request: Request) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createSubjectSchema.safeParse(body.data);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const subject = await createSubject(parsed.data);
    return NextResponse.json({ subject }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to create subject");
  }
}
