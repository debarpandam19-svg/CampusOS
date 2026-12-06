import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";
import { updateTaskSchema } from "@/lib/validators/tasks";
import {
  deleteTask,
  getTaskById,
  RelatedRecordNotFoundError,
  updateTask,
} from "@/services/tasks.service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }

    const task = await getTaskById(supabase, parsedId.data);
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ task });
  } catch (err) {
    return serverErrorResponse(err, "Failed to fetch task");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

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

    const task = await updateTask(supabase, parsedId.data, parsedBody.data);
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ task });
  } catch (err) {
    if (err instanceof RelatedRecordNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return serverErrorResponse(err, "Failed to update task");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }

    const deleted = await deleteTask(supabase, parsedId.data);
    if (!deleted) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id: parsedId.data });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete task");
  }
}
