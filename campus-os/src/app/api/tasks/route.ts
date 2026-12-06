import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import {
  createTaskSchema,
  listTasksQuerySchema,
} from "@/lib/validators/tasks";
import { createTask, listTasks } from "@/services/tasks.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = {
      status: searchParams.get("status") ?? undefined,
      priority: searchParams.get("priority") ?? undefined,
      category: searchParams.get("category") ?? undefined,
    };

    const parsed = listTasksQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const tasks = await listTasks(parsed.data);
    return NextResponse.json({ tasks });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load tasks");
  }
}

export async function POST(request: Request) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createTaskSchema.safeParse(body.data);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const task = await createTask(parsed.data);
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to create task");
  }
}
