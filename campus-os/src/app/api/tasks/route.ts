import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import {
  createTaskSchema,
  listTasksQuerySchema,
} from "@/lib/validators/tasks";
import {
  createTask,
  listTasks,
  RelatedRecordNotFoundError,
} from "@/services/tasks.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { searchParams } = new URL(request.url);
    const parsed = listTasksQuerySchema.safeParse({
      status: searchParams.get("status") ?? undefined,
      priority: searchParams.get("priority") ?? undefined,
      category: searchParams.get("category") ?? undefined,
    });
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const tasks = await listTasks(supabase, parsed.data);
    return NextResponse.json({ tasks });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load tasks");
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = createTaskSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const task = await createTask(supabase, parsed.data);
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    if (err instanceof RelatedRecordNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return serverErrorResponse(err, "Failed to create task");
  }
}
