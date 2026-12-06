import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { updateTaskSchema, uuidSchema } from "@/lib/validators/tasks";
import { deleteTask, getTaskById, updateTask } from "@/services/tasks.service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return validationErrorResponse(parsedId.error);
  }

  try {
    const task = await getTaskById(parsedId.data);
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ task });
  } catch (err) {
    return serverErrorResponse(err, "Failed to fetch task");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return validationErrorResponse(parsedId.error);
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsedBody = updateTaskSchema.safeParse(body.data);
  if (!parsedBody.success) {
    return validationErrorResponse(parsedBody.error);
  }

  try {
    const task = await updateTask(parsedId.data, parsedBody.data);
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ task });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update task");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return validationErrorResponse(parsedId.error);
  }

  try {
    const deleted = await deleteTask(parsedId.data);
    if (!deleted) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id: parsedId.data });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete task");
  }
}
